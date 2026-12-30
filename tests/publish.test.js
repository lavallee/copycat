// Guarded publishing (src/publish.js). The release command here is a stand-in that writes a
// receipt file into the temporary source folder: nothing is deployed, pushed or fetched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { SourceStore, hash } from '../src/source.js';
import { ReviewStore } from '../src/review.js';
import { SharedDrafts } from '../src/draft.js';
import { Publisher, publishConfig, artifactStatus } from '../src/publish.js';

const url = 'https://owned.test/article/';
const RECEIPT = 'require("node:fs").writeFileSync("released.json", JSON.stringify({ url: process.env.COPYCAT_PUBLISH_URL, files: JSON.parse(process.env.COPYCAT_PUBLISH_FILES), state: process.env.COPYCAT_STATE_DIR, cwd: process.cwd() }))';
// A page with one saved change waiting to be published, unless `saved` is false.
async function setup(t, { script = RECEIPT, page: extra = {}, publish = {}, files = {}, saved = true, config: more = {} } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-publish-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'page.tsx'), '<p>Original text.</p>');
  await writeFile(path.join(dir, 'release.cjs'), script);
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(dir, name), text);
  const config = { root: dir, pages: [{ url, name: 'Article', sources: [{ file: 'page.tsx', jsx: true }],
    publish: { command: [process.execPath, path.join(dir, 'release.cjs')], ...publish }, ...extra }], ...more };
  const state = path.join(dir, '.state');
  const store = new SourceStore(config, state), drafts = new SharedDrafts(config, state);
  const publisher = new Publisher(config, store, state, { drafts }); await publisher.init();
  let page = await store.page(url);
  if (saved) page = (await store.save({ url, files: page.files, changes: [{ id: page.nodes.find(n => n.file === 'page.tsx').id, text: 'Saved text.' }] })).page;
  const released = () => readFile(path.join(dir, 'released.json'), 'utf8').then(JSON.parse, () => null);
  return { dir, state, config, store, drafts, publisher, page, released, review: new ReviewStore(store) };
}
async function finish(publisher, store, id) {
  await store.queue;
  return publisher.status({ url, id });
}
const textNode = page => page.nodes.find(n => n.file === 'page.tsx');

test('publication runs asynchronously with trusted context, private logs and durable status', async t => {
  const { dir, state, store, publisher, page, released, config } = await setup(t, { script: `setTimeout(() => { console.log(process.env.COPYCAT_PUBLISH_URL); ${RECEIPT} }, 150)` });
  const info = await publisher.info(url);
  assert.deepEqual([info.enabled, info.ready, info.unpublished, info.reasons], [true, true, true, []]);
  const job = await publisher.start({ url, files: page.files });
  assert.equal(job.status, 'running');
  assert.deepEqual(Object.keys(job).sort(), ['currentSource', 'finishedAt', 'id', 'log', 'message', 'startedAt', 'status', 'url']);
  assert.equal(await released(), null, 'the answer comes before the release has finished');
  const done = await finish(publisher, store, job.id); assert.equal(done.status, 'succeeded');
  assert.deepEqual(await released(), { url, files: page.files, state, cwd: dir });
  const logFile = path.join(state, job.log);
  assert.ok((await readFile(logFile, 'utf8')).includes(url));
  assert.equal((await stat(logFile)).mode & 0o077, 0, 'the log is private');
  assert.equal((await stat(path.join(state, 'publishes', `${job.id}.json`))).mode & 0o077, 0);
  const restarted = new Publisher(config, store, state); await restarted.init();
  assert.equal((await restarted.info(url)).job.status, 'succeeded');
  assert.equal(store.writeBlock, null);
});

test('rejects client commands, paths, unknown pages and stale or extra file hashes', async t => {
  const { publisher, page, released, store } = await setup(t);
  for (const extra of [{ command: ['/bin/sh'] }, { path: '/tmp/other' }, { changes: [] }, { cwd: '/' }, { checks: [] }, { allowDraft: true }])
    await assert.rejects(publisher.start({ url, files: page.files, ...extra }), /Unexpected/);
  await assert.rejects(publisher.preview({ url, command: ['/bin/sh'] }), /Unexpected/);
  await assert.rejects(publisher.start({ url: 'https://unowned.test/', files: page.files }), /not connected/);
  await assert.rejects(publisher.start({ url, files: { ...page.files, '/etc/passwd': 'hash' } }), /source changed/);
  await assert.rejects(publisher.start({ url, files: { 'page.tsx': 'stale' } }), /source changed/);
  await assert.rejects(publisher.start({ url }), /source changed/);
  await assert.rejects(publisher.status({ url, id: '../../private', path: '/tmp' }), /Unexpected/);
  await assert.rejects(publisher.status({ url, id: '../../private' }), /not found/);
  await store.queue;
  assert.equal(await released(), null);
  assert.equal(publisher.active, false);
});

test('publishing excludes duplicate jobs and holds later source saves until it is done', async t => {
  const { store, publisher, page } = await setup(t, { script: 'setTimeout(() => process.exit(0), 200)' });
  const job = await publisher.start({ url, files: page.files });
  await assert.rejects(publisher.start({ url, files: page.files }), /already running/);
  assert.ok((await publisher.info(url)).reasons.some(r => /already running/.test(r)));
  let saved = false;
  const save = store.save({ url, files: page.files, changes: [{ id: textNode(page).id, text: 'After publishing.' }] }).then(() => { saved = true; });
  await new Promise(resolve => setTimeout(resolve, 40)); assert.equal(saved, false);
  await save;
  const published = await publisher.status({ url, id: job.id });
  assert.equal(published.status, 'succeeded'); assert.equal(published.currentSource, false);
  assert.equal(textNode(await store.page(url)).text, 'After publishing.');
  assert.equal((await publisher.info(url)).unpublished, true, 'the later save is waiting to be published');
});

test('refuses while a save is waiting or running, and rechecks revisions at the head of the queue', async t => {
  const { dir, store, publisher, page, released } = await setup(t);
  const save = store.save({ url, files: page.files, changes: [{ id: textNode(page).id, text: 'Newer saved text.' }] });
  assert.equal(store.saving, 1);
  assert.ok((await publisher.info(url)).reasons.some(r => /save is in progress/.test(r)));
  await assert.rejects(publisher.start({ url, files: page.files }), /save is in progress/);
  await save; assert.equal(store.saving, 0);
  // Something else in the queue changes the file after the request was accepted: the release is not run.
  const reviewed = (await store.page(url)).files;
  const other = store.serial(() => writeFile(path.join(dir, 'page.tsx'), '<p>Changed by another writer.</p>'));
  await assert.rejects(publisher.start({ url, files: reviewed }), /source changed/);
  await other;
  assert.equal(await released(), null);
  // A failed save does not leave the counter up.
  await assert.rejects(store.save({ url, files: {}, changes: [{ id: 'none', text: 'x' }] }));
  assert.equal(store.saving, 0);
});

test('Publish is offered for any known change: a first release, a save, or a change made outside; never for none', async t => {
  const { dir, store, publisher, page, released } = await setup(t, { saved: false });
  // Never published from here: the source counts as changed, with no save needed.
  let info = await publisher.info(url);
  assert.deepEqual([info.enabled, info.ready, info.unpublished], [true, true, true]);
  let preview = await publisher.preview({ url });
  assert.deepEqual([preview.first, preview.outside, preview.saves.length], [true, true, 0]);
  const first = await publisher.start({ url, files: page.files });
  assert.equal((await finish(publisher, store, first.id)).status, 'succeeded');
  info = await publisher.info(url);
  assert.deepEqual([info.ready, info.unpublished, info.job.currentSource], [false, false, true]);
  await assert.rejects(publisher.start({ url, files: page.files }), /Nothing in this page’s source has changed/);
  // A save made here.
  const saved = await store.save({ url, files: page.files, changes: [{ id: textNode(page).id, text: 'First saved text.' }] });
  preview = await publisher.preview({ url });
  assert.equal(preview.ready, true); assert.equal(preview.saves.length, 1); assert.deepEqual(preview.saves[0].files, ['page.tsx']);
  assert.deepEqual([preview.first, preview.outside], [false, false]);
  assert.deepEqual(preview.files, [{ file: 'page.tsx', revision: saved.page.files['page.tsx'].slice(0, 12) }]);
  assert.ok(!JSON.stringify(preview).includes('release.cjs'), 'the command is not shown to the browser');
  const job = await publisher.start({ url, files: saved.page.files });
  assert.equal((await finish(publisher, store, job.id)).status, 'succeeded');
  await assert.rejects(publisher.start({ url, files: saved.page.files }), /Nothing in this page’s source has changed/);
  // A change made outside Copycat (an agent, an editor, a pull) is a known change too.
  const file = path.join(dir, 'page.tsx');
  await writeFile(file, (await readFile(file, 'utf8')).replace('First saved text.', 'Changed outside.'));
  preview = await publisher.preview({ url });
  assert.deepEqual([preview.ready, preview.outside, preview.saves.length, preview.changed.length], [true, true, 0, 1]);
  const fresh = await store.page(url);
  const third = await publisher.start({ url, files: fresh.files });
  assert.equal((await finish(publisher, store, third.id)).status, 'succeeded');
  assert.ok(await released());
});

test('failed releases keep the source, say only what is known, and an interrupted one pauses writing', async t => {
  const { dir, state, store, drafts, publisher, page, config } = await setup(t, { script: 'console.error("private failure detail"); process.exit(7)' });
  const job = await publisher.start({ url, files: page.files });
  const result = await finish(publisher, store, job.id);
  assert.equal(result.status, 'failed'); assert.match(result.message, /exit 7/); assert.ok(!result.message.includes('private failure detail'));
  assert.ok(!/Published/.test(result.message));
  assert.equal(textNode(await store.page(url)).text, 'Saved text.');
  assert.equal((await publisher.info(url)).ready, true, 'a failed release can be tried again');
  await writeFile(path.join(state, 'publishes', '2099-running.json'), JSON.stringify({ id: '2099-running', page: job.id && publisher.lastJob(publisher.jobs.get(job.id).page).page, url, status: 'running' }));
  const restarted = new Publisher(config, store, state, { drafts }); await restarted.init();
  const info = await restarted.info(url);
  assert.equal(info.job.status, 'interrupted'); assert.ok(info.blocked); assert.equal(info.ready, false);
  await assert.rejects(restarted.start({ url, files: page.files }), /interrupted release/);
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: textNode(page).id, text: 'Unsafe save' }] }), /interrupted release/);
  await assert.rejects(drafts.save(store, { url, files: page.files, changes: [{ id: textNode(page).id, text: 'Unsafe save' }] }), /interrupted release/);
  assert.equal(textNode(await store.page(url)).text, 'Saved text.');
  assert.equal(store.saving, 0);
  // The operator clears it in the receipt, by hand, after checking the old release has stopped.
  const receipt = path.join(state, 'publishes', '2099-running.json');
  await writeFile(receipt, JSON.stringify({ ...JSON.parse(await readFile(receipt, 'utf8')), cleared: true }));
  const fresh = new SourceStore(config, state), cleared = new Publisher(config, fresh, state); await cleared.init();
  assert.equal(fresh.writeBlock, null);
  assert.equal(await readFile(path.join(dir, 'page.tsx'), 'utf8'), '<p>{"Saved text."}</p>');
});

test('sandbox, missing settings, a relative executable and malformed settings disable publication', async t => {
  const { state, store, page, config } = await setup(t);
  const good = config.pages[0].publish;
  const cases = [{ sandbox: true }, { publish: undefined }, { publish: { command: ['node', 'release.cjs'] } }, { publish: { command: good.command[0] } },
    { publish: { command: [good.command[0], ''] } }, { publish: { command: [good.command[0], 'a\0b'] } }, { publish: { command: [] } },
    { publish: { ...good, checks: [['npm', 'test']] } }, { publish: { ...good, checks: 'npm test' } }, { publish: { ...good, artifact: 7 } }, { publish: { ...good, timeout: -1 } }];
  for (const change of cases) {
    const altered = { ...config, sandbox: change.sandbox, pages: [{ ...config.pages[0], ...('publish' in change ? { publish: change.publish } : {}) }] };
    assert.equal(publishConfig(altered, altered.pages[0]), null, JSON.stringify(change));
    const publisher = new Publisher(altered, new SourceStore(altered, state), state);
    assert.deepEqual(await publisher.info(url), { enabled: false });
    await assert.rejects(publisher.start({ url, files: page.files }), /not configured/);
    await assert.rejects(publisher.preview({ url }), /not configured/);
  }
  // A release command named for the whole configuration, as the earlier line had it, publishes nothing.
  const whole = { root: config.root, publish: good, pages: [{ ...config.pages[0], publish: undefined }] };
  assert.equal(new Publisher(whole, store, state).enabled(whole.pages[0]), false);
});

test('checks run first, in order; a failing check stops before the release command', async t => {
  const { dir, store, publisher, page, released } = await setup(t, { files: { 'check.cjs': 'require("node:fs").appendFileSync("checks.log", process.argv[2] + "\\n"); process.exit(Number(process.argv[3] || 0))' } });
  const check = (...args) => [process.execPath, path.join(dir, 'check.cjs'), ...args];
  publisher.config.pages[0].publish.checks = [check('one'), check('two', '3'), check('three')];
  const failed = await finish(publisher, store, (await publisher.start({ url, files: page.files })).id);
  assert.equal(failed.status, 'failed'); assert.match(failed.message, /Check 2 of 3 failed \(exit 3\).*nothing was published/);
  assert.equal(await readFile(path.join(dir, 'checks.log'), 'utf8'), 'one\ntwo\n');
  assert.equal(await released(), null);
  publisher.config.pages[0].publish.checks = [check('one'), check('two')];
  assert.equal((await publisher.preview({ url })).checks, 2);
  const passed = await finish(publisher, store, (await publisher.start({ url, files: page.files })).id);
  assert.equal(passed.status, 'succeeded'); assert.ok(await released());
});

test('a release that runs past its time limit is stopped and reported as failed', async t => {
  const { store, publisher, page } = await setup(t, { script: 'setTimeout(() => {}, 20000)', publish: { timeout: 0.2 } });
  const done = await finish(publisher, store, (await publisher.start({ url, files: page.files })).id);
  assert.equal(done.status, 'failed'); assert.match(done.message, /SIGTERM/);
});

// ---- the guards for what this line added: the shared draft, artifact status, section status, the build
const MD = '# Title\n\nOne paragraph here.\n';
const live = { sources: [{ file: 'page.tsx', jsx: true }, { file: 'content.md', markdown: true, sourceView: true, live: true, scope: 'article' }], conflicts: 'file' };

test('refuses while the shared draft has unsaved changes, in memory or kept from before a restart', async t => {
  const { dir, state, config, store, drafts, publisher, released } = await setup(t, { page: live, files: { 'content.md': MD } });
  const files = () => store.page(url).then(p => p.files);
  assert.equal((await publisher.info(url)).ready, true);
  const opened = await drafts.open(url, { file: 'content.md', session: 'a' });
  assert.equal((await publisher.info(url)).ready, true, 'an open draft with no changes is not in the way');
  await drafts.change(url, { file: 'content.md', session: 'a', rev: opened.rev, splices: [{ at: MD.indexOf('One'), remove: 3, insert: 'Another' }] });
  const info = await publisher.info(url);
  assert.equal(info.ready, false); assert.match(info.reasons.join('\n'), /shared draft of .* has unsaved changes/);
  await assert.rejects(publisher.start({ url, files: await files() }), /shared draft/);
  // A new server process reads the draft from its state folder.
  const again = new SourceStore(config, state), cold = new Publisher(config, again, state, { drafts: new SharedDrafts(config, state) }); await cold.init();
  await assert.rejects(cold.start({ url, files: await files() }), /shared draft/);
  // A draft on a file that changed underneath is unsaved too, whatever its words.
  await writeFile(path.join(dir, 'content.md'), MD + '\nA line added outside.\n');
  await assert.rejects(publisher.start({ url, files: await files() }), /shared draft/);
  await store.queue; await again.queue;
  assert.equal(await released(), null);
  // Saving the draft clears the way.
  await writeFile(path.join(dir, 'content.md'), MD);
  const now = await drafts.open(url, { file: 'content.md', session: 'a' });
  await drafts.save(store, { url, files: await files(), sources: { 'content.md': now.text }, shared: { file: 'content.md', rev: now.rev } });
  const job = await publisher.start({ url, files: await files() });
  assert.equal((await finish(publisher, store, job.id)).status, 'succeeded');
  assert.ok((await readFile(path.join(dir, 'content.md'), 'utf8')).includes('Another paragraph'));
});

test('an artifact marked draft is not published unless the page allows drafts', async t => {
  const toml = status => `[deploy]\nstatus = "live"\n\n[artifact]\nslug = "x"\n${status === null ? '' : `status = "${status}"\n`}`;
  const { dir, store, publisher, page, released } = await setup(t, { files: { 'artifact.toml': toml('draft') } });
  assert.deepEqual(await artifactStatus(dir), { found: true, status: 'draft' });
  assert.deepEqual(await artifactStatus(dir, 'missing.toml'), { found: false });
  await assert.rejects(publisher.start({ url, files: page.files }), /marked draft in artifact\.toml/);
  assert.deepEqual((await publisher.preview({ url })).artifact, { status: 'draft', allowDraft: false });
  await writeFile(path.join(dir, 'artifact.toml'), toml(null));
  await assert.rejects(publisher.start({ url, files: page.files }), /status in artifact\.toml could not be read/);
  await store.queue; assert.equal(await released(), null);
  // Only the server's own settings can allow a draft.
  await writeFile(path.join(dir, 'artifact.toml'), toml('draft'));
  await assert.rejects(publisher.start({ url, files: page.files, allowDraft: true }), /Unexpected/);
  publisher.config.pages[0].publish.allowDraft = true;
  assert.equal((await finish(publisher, store, (await publisher.start({ url, files: page.files })).id)).status, 'succeeded');
});

test('a live artifact publishes; a named artifact file that is missing does not', async t => {
  const { dir, store, publisher, page } = await setup(t, { files: { 'artifact.toml': '[artifact]\nstatus = "live"\n' }, publish: { artifact: 'site/artifact.toml' } });
  await assert.rejects(publisher.start({ url, files: page.files }), /site\/artifact\.toml could not be read/);
  delete publisher.config.pages[0].publish.artifact;
  assert.deepEqual((await publisher.preview({ url })).artifact, { status: 'live', allowDraft: false });
  assert.equal((await finish(publisher, store, (await publisher.start({ url, files: page.files })).id)).status, 'succeeded');
  assert.ok(await readdir(dir));
});

test('refuses while a section is in review, or changed after its lock; a locked or draft section does not block', async t => {
  const page = { ...live, sources: [live.sources[0], { ...live.sources[1], status: true }], status: { file: 'status.json' } };
  const { dir, store, publisher, review, released } = await setup(t, { page, files: { 'content.md': MD } });
  const current = () => store.page(url);
  const set = async status => { const p = await current(); return review.status(url, { file: 'content.md', status, revision: p.files['content.md'] }); };
  assert.equal((await publisher.info(url)).ready, true, 'a draft section is the owner’s to publish');
  await set('in review');
  await assert.rejects(publisher.start({ url, files: (await current()).files }), /in review and not yet locked/);
  await set('locked');
  assert.equal((await publisher.info(url)).ready, true);
  // The file changes after the lock (outside Copycat): the lock no longer holds and is pending again.
  await writeFile(path.join(dir, 'content.md'), MD + '\nAdded after the lock.\n');
  const info = await publisher.info(url);
  assert.equal(info.ready, false); assert.match(info.reasons.join('\n'), /changed after it was locked/);
  await assert.rejects(publisher.start({ url, files: (await current()).files }), /changed after it was locked/);
  await store.queue; assert.equal(await released(), null);
  await set('locked');
  assert.equal((await finish(publisher, store, (await publisher.start({ url, files: (await current()).files })).id)).status, 'succeeded');
});

test('refuses after a failed build, also across a restart, and when the built page is older than the source', async t => {
  const build = { command: [process.execPath, '-e', 'process.exit(require("node:fs").existsSync("break-build") ? 1 : 0)'] };
  const { dir, state, config, store, publisher, page, released } = await setup(t, { page: { build } });
  assert.deepEqual((await publisher.preview({ url })).build.ok, true);
  await writeFile(path.join(dir, 'break-build'), '');
  const saved = await store.save({ url, files: page.files, changes: [{ id: textNode(page).id, text: 'Saved, but the build breaks.' }] });
  assert.equal(saved.build.ok, false);
  await assert.rejects(publisher.start({ url, files: saved.page.files }), /last page build failed/);
  const again = new SourceStore(config, state), cold = new Publisher(config, again, state); await cold.init();
  await assert.rejects(cold.start({ url, files: saved.page.files }), /last page build failed/);
  await store.queue; await again.queue; assert.equal(await released(), null);
  await rm(path.join(dir, 'break-build'));
  assert.equal((await store.build(url)).ok, true);
  assert.equal((await publisher.info(url)).ready, true, 'a rebuild that passes clears it');
  // With an Artoo source map, the map says which revision of each file the page was built from.
  await writeFile(path.join(dir, 'content.md'), MD);
  await writeFile(path.join(dir, 'map.json'), JSON.stringify({ contract: 'artoo-sourcemap/1', files: { 'content.md': hash('an older text') },
    pages: { 'index.html': { blocks: [{ id: 'b1', file: 'content.md', kind: 'paragraph', lines: [3, 3] }, { id: 'b0', file: 'page.tsx', kind: 'paragraph', lines: [1, 1] }] } } }));
  Object.assign(config.pages[0], { sourcemap: 'map.json', sources: [...config.pages[0].sources, { file: 'content.md', markdown: true, sourceView: true, scope: 'article' }] });
  const stale = await publisher.info(url);
  assert.equal(stale.ready, false); assert.match(stale.reasons.join('\n'), /built page shows an older version/);
  await assert.rejects(publisher.start({ url, files: (await store.page(url)).files }), /older version/);
  await store.queue; assert.equal(await released(), null);
});
