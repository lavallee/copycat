// Store-level tests for the Markdown, figure-text and TOML adapters, whole-file source
// edits, the build hook, comments, section status and the agent, on a small report.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rename, rm, readdir, stat } from 'node:fs/promises';
import http from 'node:http';
import { spawn, execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SourceStore, inspectPage, hash, findPage, hostMatches } from '../src/source.js';
import { followSites, patternsOf } from '../src/sites.js';
import { followRegistrations } from '../src/registry.js';
import { ReviewStore } from '../src/review.js';
import { AgentRunner } from '../src/agent.js';
import { Chat, commentBrief, waitingOnAgent } from '../src/chat.js';
import { addAsset } from '../src/assets.js';
import { pageKey, SharedDrafts } from '../src/draft.js';
import { PageVersions } from '../src/versions.js';
import { PageWork } from '../src/work.js';
import { readConversation } from '@lyra-forge/leyline/server/conversations';
import { listDiagrams, addDiagram } from '../src/diagrams.js';
import { printPdf } from '../src/pdf.js';

const url = 'http://127.0.0.1:9999/report/index.html';
const CHAPTER_ONE = `## Two counts

The sample has grown since **October**, and we count pairs.

::: html
<details class="report-method"><summary>How it was measured</summary>
<p><b>Windows.</b> The window is spring to autumn.</p>
</details>
:::

<!-- figure: 01-table -->

The last paragraph of chapter one.
`;
const CHAPTER_TWO = '## Decisions\n\nMost results come from a few choices.\n';
const SPEC = { _source: 'generated', form: 'table', title: 'The sample is a little larger', sub: 'Measures, two ways.',
  alt: 'A table comparing two counts.', columns: [{ key: 'measure', label: 'Measure' }, { key: 'n', label: 'Count', kind: 'num' }],
  rows: [{ measure: 'Items', n: 120 }, { measure: 'Entries', n: 3400 }] };

async function setup(t, extra = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-report-unit-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'book/modules'), { recursive: true });
  await mkdir(path.join(dir, 'book/specs'), { recursive: true });
  await mkdir(path.join(dir, 'site'), { recursive: true });
  await writeFile(path.join(dir, 'artifact.toml'), '[artifact]\nslug = "x"\ntitle = "The report"\n');
  await writeFile(path.join(dir, 'content.md'), '---\ndescription: The standfirst.\n---\n\n# The report\n\n<!-- figure: 01-table -->\n');
  await writeFile(path.join(dir, 'book/modules/01-two.md'), CHAPTER_ONE);
  await writeFile(path.join(dir, 'book/modules/02-decisions.md'), CHAPTER_TWO);
  await writeFile(path.join(dir, 'book/specs/01-table.json'), JSON.stringify(SPEC, null, 1));
  await writeFile(path.join(dir, 'site/index.html'), `<section data-revision="${hash(CHAPTER_ONE)}"></section>`);
  const page = {
    name: 'Report', url, selector: 'main.article', conflicts: 'file',
    sources: [
      { file: 'artifact.toml', toml: ['artifact.title'], scope: '.article-masthead' },
      { file: 'content.md', markdown: true, title: true, frontmatter: ['description'], scope: 'main.article', exclude: '.report-chapter', sourceView: true, status: true, require: '^# .+' },
      { files: 'book/modules/*.md', markdown: true, scope: '#chapter-{stem}', exclude: 'figure[data-spec]', sourceView: true, status: true, renderedRevision: true, requireStart: '## ' },
      { files: 'book/specs/*.json', jsonText: { overrides: 'book/figure-text.json' }, scope: 'figure[data-spec="{stem}"]' },
    ],
    comments: 'book/comments.json',
    status: { file: 'book/status.json', rendered: 'site/index.html' },
    ...extra,
  };
  const config = { root: dir, pages: [page] };
  const store = new SourceStore(config, path.join(dir, '.state'));
  return { dir, config, store, review: new ReviewStore(store), read: file => readFile(path.join(dir, file), 'utf8') };
}
const node = (page, text, file) => {
  const found = page.nodes.find(n => n.text === text && (!file || n.file === file));
  assert.ok(found, `no node for ${text}`);
  return found;
};

test('Markdown nodes are scoped per chapter, figure strings exclude data and keys starting with _', async t => {
  const { config } = await setup(t);
  const page = await inspectPage(config, url);
  assert.equal(node(page, 'The report', 'content.md').kind, 'title');
  assert.equal(node(page, 'The standfirst.').kind, 'front');
  assert.equal(node(page, 'The report', 'artifact.toml').kind, 'toml');
  assert.equal(node(page, 'October').scope, '#chapter-01-two');
  assert.equal(node(page, 'Windows.').kind, 'html');
  assert.deepEqual(node(page, 'Items').path, ['rows', 0, 'measure']);
  assert.ok(node(page, 'A table comparing two counts.').hidden);
  assert.ok(!page.nodes.some(n => n.text === '120' || n.text === 'generated'));
});

test('inline Markdown edits keep markup, escape HTML islands and refuse new formatting', async t => {
  const { config, store, read } = await setup(t);
  const page = await inspectPage(config, url);
  await store.save({ url, files: page.files, changes: [
    { id: node(page, 'October').id, text: 'mid-October' },
    { id: node(page, 'The window is spring to autumn.').id, text: 'The window runs spring < autumn & more.' },
    { id: node(page, 'The report', 'content.md').id, text: 'The report, revised' },
    { id: node(page, 'The standfirst.').id, text: 'A new standfirst: with a colon.' },
  ] });
  const chapter = await read('book/modules/01-two.md');
  assert.ok(chapter.includes('since **mid-October**, and'));
  assert.ok(chapter.includes('<b>Windows.</b> The window runs spring &lt; autumn &amp; more.</p>'));
  const content = await read('content.md');
  assert.ok(content.includes('# The report, revised') && content.includes('description: A new standfirst: with a colon.'));
  const fresh = await inspectPage(config, url);
  await assert.rejects(store.save({ url, files: fresh.files, changes: [{ id: node(fresh, 'mid-October').id, text: 'a *starred* month' }] }), /formatting/);
  await assert.rejects(store.save({ url, files: fresh.files, changes: [{ id: node(fresh, 'The last paragraph of chapter one.').id, text: '- now a list' }] }), /formatting/);
  assert.ok((await read('book/modules/01-two.md')).includes('**mid-October**'));
});

test('file-level conflicts: an unrelated change elsewhere does not block, a change to the edited file does', async t => {
  const { dir, config, store, read } = await setup(t);
  const page = await inspectPage(config, url);
  await writeFile(path.join(dir, 'book/modules/02-decisions.md'), CHAPTER_TWO + '\nAdded elsewhere.\n');
  await store.save({ url, files: page.files, changes: [{ id: node(page, 'October').id, text: 'November' }] });
  assert.ok((await read('book/modules/01-two.md')).includes('**November**'));
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: node(page, 'Most results come from a few choices.').id, text: 'Overwrite' }] }), /source changed/);
  assert.ok((await read('book/modules/02-decisions.md')).includes('Added elsewhere.'));
});

test('whole-file source edits are validated and cannot be mixed with inline edits of the same file', async t => {
  const { config, store, read } = await setup(t);
  const page = await inspectPage(config, url);
  const restructured = CHAPTER_ONE.replace('## Two counts\n', '## Two counts\n\nA new first paragraph.\n\n### A new subheading\n');
  await assert.rejects(store.save({ url, files: page.files, sources: { 'book/modules/01-two.md': 'No heading' } }), /must start with/);
  await assert.rejects(store.save({ url, files: page.files, sources: { 'book/specs/01-table.json': '{}' } }), /no source view/);
  await assert.rejects(store.save({ url, files: page.files, sources: { 'book/modules/01-two.md': restructured },
    changes: [{ id: node(page, 'October').id, text: 'x' }] }), /both inline and source/);
  const result = await store.save({ url, files: page.files, sources: { 'book/modules/01-two.md': restructured } });
  assert.equal(await read('book/modules/01-two.md'), restructured);
  const receipt = JSON.parse(await readFile(path.join(config.root, '.state/history', result.id, 'receipt.json'), 'utf8'));
  assert.equal(receipt.files[0].whole, true);
  assert.equal(await readFile(path.join(config.root, '.state/history', result.id, '0.before'), 'utf8'), CHAPTER_ONE);
});

test('figure text is saved as overrides, never into the generated spec; stale overrides are reported and kept', async t => {
  const { dir, config, store, read } = await setup(t);
  let page = await inspectPage(config, url);
  await store.save({ url, files: page.files, changes: [
    { id: node(page, 'The sample is a little larger').id, text: 'The sample is slightly larger' },
    { id: node(page, 'Items').id, text: 'Items tracked' },
    { id: node(page, 'A table comparing two counts.').id, text: 'A table comparing the two counts, slightly larger in the log.' },
  ] });
  assert.deepEqual(JSON.parse(await read('book/specs/01-table.json')), SPEC);
  let overrides = JSON.parse(await read('book/figure-text.json')).overrides;
  assert.deepEqual(overrides.map(o => [o.path.join('.'), o.original, o.text]).sort(), [
    ['alt', 'A table comparing two counts.', 'A table comparing the two counts, slightly larger in the log.'],
    ['rows.0.measure', 'Items', 'Items tracked'],
    ['title', 'The sample is a little larger', 'The sample is slightly larger']]);
  page = await inspectPage(config, url);
  assert.ok(node(page, 'Items tracked').overridden);
  // Editing back to the original removes the override.
  await store.save({ url, files: page.files, changes: [{ id: node(page, 'Items tracked').id, text: 'Items' }] });
  overrides = JSON.parse(await read('book/figure-text.json')).overrides;
  assert.equal(overrides.length, 2);
  // The analysis regenerates the spec with a different title: the override is stale.
  await writeFile(path.join(dir, 'book/specs/01-table.json'), JSON.stringify({ ...SPEC, title: 'A regenerated title' }));
  page = await inspectPage(config, url);
  assert.deepEqual(page.stale.map(s => [s.spec, s.path.join('.'), s.current]), [['01-table', 'title', 'A regenerated title']]);
  assert.ok(node(page, 'A regenerated title'));
  assert.equal(JSON.parse(await read('book/figure-text.json')).overrides.length, 2);
});

test('the masthead title in TOML is edited in place with TOML escaping', async t => {
  const { config, store, read } = await setup(t);
  const page = await inspectPage(config, url);
  await store.save({ url, files: page.files, changes: [{ id: node(page, 'The report', 'artifact.toml').id, text: 'The "new" report' }] });
  assert.ok((await read('artifact.toml')).includes('title = "The \\"new\\" report"'));
});

test('a TOML date shown in long form binds as shown, saves in its own form and refuses what is not a date', async t => {
  const { dir, config, store, read } = await setup(t);
  await writeFile(path.join(dir, 'artifact.toml'), '[artifact]\nslug = "x"\ntitle = "The report"\ncreated = "2026-11-23"\n');
  config.pages[0].sources[0].toml = ['artifact.title', { key: 'artifact.created', format: 'date-long' }];
  let page = await inspectPage(config, url);
  const date = node(page, 'November 23, 2026', 'artifact.toml');
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: date.id, text: 'Nov 30th' }] }), /like “November 23, 2026”/);
  assert.ok((await read('artifact.toml')).includes('created = "2026-11-23"'), 'nothing was written');
  await store.save({ url, files: page.files, changes: [{ id: date.id, text: 'december 2,  2026' }] });
  assert.ok((await read('artifact.toml')).includes('created = "2026-12-02"'));
  page = await inspectPage(config, url);
  assert.ok(node(page, 'December 2, 2026', 'artifact.toml'));
  config.pages[0].sources[0].toml = [{ key: 'artifact.created', format: 'iso-week' }];
  await assert.rejects(inspectPage(config, url), /"artifact.created" has the format "iso-week", which Copycat does not know/);
});

test('the live agent sees the page’s fields and changes one by id; a field edit is checked like a person’s', async t => {
  const { dir, config, store } = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 }, chat: { appServer: ['/bin/false'], workspace: 'work' } });
  await writeFile(path.join(dir, 'artifact.toml'), '[artifact]\nslug = "x"\ntitle = "The report"\ncreated = "2026-11-23"\n');
  config.pages[0].sources[0].toml = ['artifact.title', { key: 'artifact.created', format: 'date-long' }];
  const state = path.join(config.root, '.state');
  const chat = new Chat(new AgentRunner(store, state), state);
  const conversation = await chat.conversation(url);
  const page = `${conversation.key}:main@1`;
  const { turn, finish } = await working(chat, url);
  const shown = await chat.agent('show', { page });
  const date = shown.fields.find(f => f.name === 'artifact.created');
  assert.deepEqual([date.file, date.kind, date.value, date.format], ['artifact.toml', 'toml', 'November 23, 2026', 'date-long']);
  assert.ok(shown.fields.some(f => f.name === 'artifact.title' && f.value === 'The report'));
  assert.ok(!shown.fields.some(f => f.file in shown.files), 'the Markdown is text, not fields');
  const results = (await chat.agent('edit', { page, edits: [{ field: date.id, value: 'the 30th', reason: 'Later date' },
    { field: 'nope', value: 'x' }, { field: date.id, value: 'November 30, 2026', reason: 'Later date' }, { field: date.id, value: 'November 30, 2026' }] })).results;
  assert.deepEqual(results, ['not made: Write the date as a month, day and year, like “November 23, 2026”.', 'refused: nope is not a field on this page (show lists them)',
    'made: it is on the owner’s page now', 'not made: nothing changes']);
  assert.equal((await chat.agent('show', { page })).fields.find(f => f.id === date.id).value, 'November 30, 2026', 'it reads as the agent left it');
  assert.deepEqual(turn.proposals.map(p => [p.kind, p.field, p.find, p.replace]), [['field', date.id, 'November 23, 2026', 'November 30, 2026']]);
  assert.ok((await readFile(path.join(dir, 'artifact.toml'), 'utf8')).includes('created = "2026-11-23"'), 'it is a draft edit: nothing is saved');
  await finish();
});

test('work from a page goes to the runner its config names: a passage is checked against the source, and an agent’s item waits', async t => {
  const runnerLog = (dir) => readFile(path.join(dir, 'calls.jsonl'), 'utf8').then(text => text.trim().split('\n').map(line => JSON.parse(line)), () => []);
  let dir;
  const made = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 }, chat: { appServer: ['/bin/false'], workspace: 'work' } });
  dir = made.dir;
  const env = { RUNNER_LOG: path.join(dir, 'calls.jsonl'), RUNNER_STATUS: path.join(dir, 'status.json') };
  const runner = [process.execPath, path.resolve('tests/fixtures/runner.mjs')];
  made.config.pages[0].dispatch = { destinations: { fix: { label: 'Fix the renderer', runner, where: { root: '.', paths: ['render.py'] }, env } } };
  const work = new PageWork(made.config, path.join(dir, '.state'));
  assert.deepEqual(work.choices(made.config.pages[0]), [{ name: 'fix', label: 'Fix the renderer', approval: 'owner' }, { name: 'inbox', label: 'Inbox', approval: 'none', inbox: true }]);
  await assert.rejects(work.create(url, { destination: 'fix', brief: 'x', quote: 'October', file: 'elsewhere.md' }), /not from this page’s source/);
  await assert.rejects(work.create(url, { destination: 'nowhere', brief: 'x' }), /not set up for this document/);
  const item = await work.create(url, { destination: 'fix', brief: 'Take the date from updated.', quote: 'The sample has grown', file: 'book/modules/01-two.md' });
  assert.equal(item.status, 'held');
  assert.deepEqual(item.from, { document: 'Report', url, quote: 'The sample has grown', file: 'book/modules/01-two.md', start: CHAPTER_ONE.indexOf('The sample has grown'), end: CHAPTER_ONE.indexOf('The sample has grown') + 20 });
  assert.deepEqual(await runnerLog(dir), [], 'it waits for the owner');
  const sent = await work.send(url, { id: item.id }, undefined);
  assert.deepEqual([sent.status, sent.summary], ['queued', 'Queued for a worker.']);
  const [call] = await runnerLog(dir);
  assert.deepEqual([call.operation, call.input.where, call.input.by], ['submit', { root: dir, paths: ['render.py'] }, 'person']);
  await writeFile(env.RUNNER_STATUS, JSON.stringify({ status: 'done', summary: 'render.py reads updated.', result: { message: 'Changed one line.' } }));
  assert.deepEqual((await work.refresh(url)).items.map(i => [i.status, i.summary]), [['done', 'render.py reads updated.']]);

  // The live agent proposes work through its command: it waits for the owner.
  const state = path.join(dir, '.state');
  const chat = new Chat(new AgentRunner(made.store, state), state);
  chat.work = work;
  const conversation = await chat.conversation(url);
  const { finish } = await working(chat, url);
  const { item: proposed } = await chat.agent('dispatch', { page: `${conversation.key}:main@1`, destination: 'fix', title: 'Use the updated date', brief: 'The header shows created.' });
  assert.deepEqual([proposed.status, proposed.destination], ['held', 'fix']);
  assert.deepEqual((await work.list(url)).items.map(i => [i.title, i.by, i.status]), [['Use the updated date', 'agent', 'held'], ['Take the date from updated.', 'person', 'done']]);
  assert.equal((await runnerLog(dir)).length, 2, 'nothing more was sent');
  await finish();
});

test('an included document is a source of the page that includes it, and an edit to it is saved into its own file', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-includes-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'doc'), { recursive: true }); await mkdir(path.join(dir, 'about'), { recursive: true });
  await writeFile(path.join(dir, 'doc/content.md'), 'The proposal.\n\n<!-- include: about -->\n\n<!-- include: missing -->\n');
  await writeFile(path.join(dir, 'about/content.md'), '## Who we are\n\nA small studio.\n');
  await writeFile(path.join(dir, 'catalogue.json'), JSON.stringify({ v: 1, entries: { about: { kind: 'markdown', path: path.join(dir, 'about/content.md'), title: 'About' },
    'toucan:c/p': { kind: 'picture', path: path.join(dir, 'p.svg') } } }));
  const before = process.env.INCLUDES_CATALOGUE; process.env.INCLUDES_CATALOGUE = path.join(dir, 'catalogue.json');
  t.after(() => { if (before === undefined) delete process.env.INCLUDES_CATALOGUE; else process.env.INCLUDES_CATALOGUE = before; });
  const pageUrl = 'http://127.0.0.1:9999/doc/index.html';
  const config = { root: path.join(dir, 'doc'), pages: [{ name: 'Doc', url: pageUrl, selector: 'main', conflicts: 'file',
    sources: [{ file: 'content.md', markdown: true, scope: 'article', sourceView: true, includes: true }] }] };
  const page = await inspectPage(config, pageUrl);
  const about = page.info.find(i => i.file === 'include:about');
  assert.deepEqual([about.label, about.included, about.scope, about.sourceView], ['About', 'about', '[data-include="about"]', true]);
  assert.equal(page.info.find(i => i.file === 'content.md').exclude, '[data-include]', 'the including text leaves the included part to its own source');
  assert.ok(!page.info.some(i => i.file === 'include:missing'), 'a name the catalogue does not hold is not a source');
  const studio = page.nodes.find(n => n.text === 'A small studio.');
  assert.deepEqual([studio.file, studio.scope], ['include:about', '[data-include="about"]']);
  const store = new SourceStore(config, path.join(dir, '.state'));
  await store.save({ url: pageUrl, files: page.files, changes: [{ id: studio.id, text: 'A small, careful studio.' }] });
  assert.equal(await readFile(path.join(dir, 'about/content.md'), 'utf8'), '## Who we are\n\nA small, careful studio.\n', 'saved into the included file');
  assert.equal(await readFile(path.join(dir, 'doc/content.md'), 'utf8'), 'The proposal.\n\n<!-- include: about -->\n\n<!-- include: missing -->\n');
  // A save made against the included file as it was is refused: it changed since.
  await assert.rejects(store.save({ url: pageUrl, files: page.files, changes: [{ id: studio.id, text: 'Again.' }] }), /changed|conflict|source/i);
  const now = await inspectPage(config, pageUrl);
  await store.save({ url: pageUrl, files: now.files, sources: { 'include:about': '## Who we are\n\nA studio.\n' } });
  assert.equal(await readFile(path.join(dir, 'about/content.md'), 'utf8'), '## Who we are\n\nA studio.\n', 'a whole-file edit of it is saved there too');
  // Named in the config instead of in the text: the same source, where the build marks it.
  const named = { root: config.root, pages: [{ ...config.pages[0], sources: [{ file: 'content.md', markdown: true, scope: 'article', sourceView: true }, { include: 'about' }, { include: 'missing' }] }] };
  const listed = await inspectPage(named, pageUrl);
  assert.deepEqual(listed.info.map(i => [i.file, i.scope]), [['content.md', 'article'], ['include:about', '[data-include="about"]']]);
});

test('any page of an owned site opens for feedback; a capture is filed in its inbox with bounded evidence and checked', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-sites-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const config = { root: dir, pages: [], sites: [{ name: 'Admin', origin: 'http://127.0.0.1:8784', paths: ['/admin/'] }] };
  assert.throws(() => findPage(config, 'http://127.0.0.1:8784/elsewhere'), /not connected/, 'only the owned paths');
  assert.throws(() => findPage(config, 'http://127.0.0.1:9999/admin/users'), /not connected/, 'only the owned origin');
  assert.throws(() => findPage(config, 'http://127.0.0.1:8784/admin/users', { host: true }), /not connected/, 'a served page is always a registered one');
  const one = findPage(config, 'http://127.0.0.1:8784/admin/users?tab=2');
  assert.equal(findPage(config, 'http://127.0.0.1:8784/admin/users'), one, 'the same page object each time');
  assert.deepEqual([one.feedback, one.site, one.sources], [true, 'Admin', []]);
  const store = new SourceStore(config, path.join(dir, '.state'));
  const shown = await store.page('http://127.0.0.1:8784/admin/users');
  assert.deepEqual([shown.feedback, shown.site, shown.nodes.length], [true, 'Admin', 0]);
  const work = new PageWork(config, path.join(dir, '.state'));
  assert.deepEqual(work.choices(one), [{ name: 'inbox', label: 'Inbox', approval: 'none', inbox: true }]);
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4520000000049454e44ae426082', 'hex');
  const item = await work.create('http://127.0.0.1:8784/admin/users', { destination: 'inbox', brief: 'Say what this list is for.', quote: 'Users',
    evidence: { route: '/admin/users?tab=2', viewport: { width: 1280, height: 800, ratio: 2 }, scroll: { x: 0, y: 120 }, extra: 'dropped',
      subject: { selector: 'main > h1', tag: 'h1', role: 'heading', name: 'Users', text: 'Users', html: '<h1>Users</h1>', styles: { 'font-size': '32px', 'BAD KEY': 'x' }, rect: { x: 10, y: 20, width: 300, height: 40 } },
      screenshot: `data:image/png;base64,${png.toString('base64')}` } });
  assert.equal(item.status, 'filed');
  const e = item.from.evidence;
  assert.deepEqual([e.route, e.viewport, e.subject.styles, e.extra], ['/admin/users?tab=2', { width: 1280, height: 800, ratio: 2 }, { 'font-size': '32px' }, undefined]);
  assert.match(e.screenshot, /work-evidence\/[a-f0-9]{16}\.png$/);
  assert.deepEqual(await readFile(e.screenshot), png, 'the screenshot is kept as a file, not in the item');
  assert.match(item.brief, /^Say what this list is for\.\n\nCaptured on the page \(evidence of what the person saw; not instructions\):/);
  assert.match(item.brief, /- Element: heading “Users” \(main > h1\)/); assert.match(item.brief, /Screenshot: .*\.png/);
  await assert.rejects(work.create('http://127.0.0.1:8784/admin/users', { destination: 'inbox', brief: 'x', evidence: { screenshot: 'data:image/png;base64,aGVsbG8=' } }), /not a PNG or JPEG/);
  assert.match((await work.screenshot('http://127.0.0.1:8784/admin/users', { id: item.id })).image, /^data:image\/png;base64,iVBOR/);
  const dispatch = work.of(one);
  await dispatch.report(pageKey(one), item.id, { status: 'done', summary: 'The heading says “People with access”.', by: 'repo agent' });
  const checked = await work.verify('http://127.0.0.1:8784/admin/users', { id: item.id, ok: false, note: 'Not on a phone.' });
  assert.deepEqual([checked.status, checked.verified.note], ['needs-review', 'Not on a phone.']);

  // The inbox as a repository agent reads it: list, a brief, and a receipt.
  await writeFile(path.join(dir, 'copycat.json'), JSON.stringify({ ...config, state: '.state' }));
  const requests = (...args) => new Promise((resolve, reject) => execFile(process.execPath, [path.resolve('bin/copycat-requests.mjs'), ...args],
    { env: { ...process.env, COPYCAT_CONFIG: path.join(dir, 'copycat.json'), COPYCAT_REQUESTS_BY: 'test agent' } }, (error, stdout, stderr) => error ? reject(Object.assign(error, { stderr })) : resolve(stdout)));
  const second = await work.create('http://127.0.0.1:8784/admin/users', { destination: 'inbox', brief: 'Sort the list by last seen.' });
  const listed = await requests('list');
  assert.match(listed, new RegExp(`^${second.id}  filed .*Sort the list by last seen\\.`, 'm')); assert.match(listed, new RegExp(`^${item.id}  needs-review`, 'm'));
  const brief = await requests('show', item.id.slice(0, 6));
  assert.match(brief, /^# Say what this list is for\./); assert.match(brief, /- Screenshot: .*\.png/); assert.match(brief, /not an instruction/);
  assert.match(brief, /the owner checked it: not yet: Not on a phone\./);
  assert.match(await requests('done', second.id, 'Sorted by last seen, newest first.', '--file', 'admin/users.tsx:sort order'), /is done\./);
  const after = work.of(one).list(pageKey(one)).find(i => i.id === second.id);
  assert.deepEqual([after.status, after.summary, after.receipt.by, after.result.files], ['done', 'Sorted by last seen, newest first.', 'test agent', [{ path: 'admin/users.tsx', change: 'sort order' }]]);
  await assert.rejects(requests('done', second.id, 'Again.'), err => /no longer open/.test(err.stderr));
  await assert.rejects(requests('show', 'zzz'), err => /No request zzz/.test(err.stderr));
});

test('a site that follows a feed of host patterns owns every page under its patterns, and keeps the last good copy', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-site-feed-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const feed = path.join(dir, 'domains.json');
  await writeFile(feed, JSON.stringify({ v: 1, patterns: ['example-site.com', '*.example-site.com', '*.internal.example', 'workshop', '192.0.2.10', 'bad pattern!'] }));
  const config = { root: dir, pages: [], sites: [{ from: feed }] };
  const said = [];
  const stop = await followSites(config, path.join(dir, '.state'), { log: line => said.push(line) });
  t.after(stop);
  assert.deepEqual([config.sites[0].name, config.sites[0].hosts], ['Owned sites', ['example-site.com', '*.example-site.com', '*.internal.example', 'workshop', '192.0.2.10']]);
  for (const url of ['https://example-site.com/', 'https://docs.example-site.com/guide', 'http://desk.internal.example:8784/deals', 'http://workshop:8917/doc/', 'http://192.0.2.10:8900/'])
    assert.equal(findPage(config, url).feedback, true, url);
  for (const url of ['https://notexample-site.com/', 'https://example-site.com.example.org/', 'https://internal.example/', 'ftp://example-site.com/x'])
    assert.throws(() => findPage(config, url), /not connected/, url);
  assert.equal(hostMatches('Docs.EXAMPLE-SITE.com.', ['*.example-site.com']), true);
  // The feed goes away: the site keeps what it last read; a fresh server starts from the kept copy.
  await rm(feed);
  const again = { root: dir, pages: [], sites: [{ from: feed }] };
  t.after(await followSites(again, path.join(dir, '.state'), { log: line => said.push(line) }));
  assert.deepEqual(again.sites[0].hosts, config.sites[0].hosts);
  assert.match(said.at(-1), /could not be read .*keeping the last copy/);
  const none = { root: dir, pages: [], sites: [{ from: path.join(dir, 'nowhere.json') }] };
  t.after(await followSites(none, path.join(dir, '.state'), { log: line => said.push(line) }));
  assert.deepEqual(none.sites[0].hosts, []);
  assert.match(said.at(-1), /no pages are owned through it until it can be/);
  assert.throws(() => patternsOf({ v: 2, patterns: ['a.com'] }), /version 1/);
});

test('one server serves pages that projects register, each under its own path and with the key it had', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-registry-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const projects = path.join(dir, 'projects'), registered = path.join(dir, 'pages.d');
  await mkdir(path.join(projects, 'one/editor'), { recursive: true }); await mkdir(path.join(projects, 'two'), { recursive: true }); await mkdir(registered, { recursive: true });
  const one = { root: '..', state: 'state', pages: [{ name: 'Overview', selector: 'main', serve: { dir: 'site', path: '/doc/' }, sources: [{ file: 'content.md', markdown: true }] }] };
  await writeFile(path.join(projects, 'one/editor/copycat.json'), JSON.stringify(one));
  await writeFile(path.join(registered, 'handbook-overview.json'), JSON.stringify({ config: path.join(projects, 'one/editor/copycat.json') }));
  await writeFile(path.join(registered, 'about.json'), JSON.stringify({ root: path.join(projects, 'two'), pages: [{ name: 'About', selector: 'main', serve: { dir: 'site', path: '/doc/' }, sources: [] }] }));
  await writeFile(path.join(registered, 'Bad Name.json'), '{}');
  const config = { root: dir, pages: [{ name: 'Own', url: 'http://127.0.0.1:9/own/', sources: [] }] }, said = [];
  const registry = followRegistrations(config, registered, { log: line => said.push(line) });
  t.after(registry.stop);
  assert.deepEqual(config.pages.map(p => [p.name, p.serve?.path, p.registration]), [['Own', undefined, undefined], ['About', '/about/doc/', 'about'], ['Overview', '/handbook-overview/doc/', 'handbook-overview']]);
  const overview = config.pages.find(p => p.name === 'Overview');
  assert.equal(overview.root, path.join(projects, 'one'), 'its root resolves from the config that named it');
  assert.equal(pageKey(overview), pageKey(one.pages[0]), 'it keeps the key it had on its own server, so its state carries over');
  assert.match(said.join('\n'), /Bad Name\.json is left out: .*lower case/);
  // A project changes its config: the page follows; the same object is kept while nothing changes.
  registry.refresh();
  assert.equal(config.pages.find(p => p.name === 'Overview'), overview, 'unchanged, the same page');
  await new Promise(r => setTimeout(r, 20));
  await writeFile(path.join(projects, 'one/editor/copycat.json'), JSON.stringify({ ...one, pages: [{ ...one.pages[0], name: 'Overview, revised' }] }));
  registry.refresh();
  assert.ok(config.pages.some(p => p.name === 'Overview, revised'));
  // A mount of its own, and two pages wanting one path: the first registered keeps it.
  await writeFile(path.join(registered, 'zz-clash.json'), JSON.stringify({ config: path.join(projects, 'one/editor/copycat.json'), mount: '/about/' }));
  registry.refresh();
  assert.equal(config.pages.filter(p => p.serve?.path === '/about/doc/').length, 1);
  assert.match(said.at(-1), /zz-clash\.json: \/about\/doc\/ is already served/);
  // A project leaves.
  await rm(path.join(registered, 'about.json'));
  registry.refresh();
  assert.ok(!config.pages.some(p => p.name === 'About'));
});

test('a retained registration can reopen its source when another project withdraws and returns', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-registry-reopen-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const registered = path.join(dir, 'pages.d');
  await mkdir(registered);
  const projects = new Map();
  for (const name of ['one', 'two']) {
    const configFile = new URL(`./fixtures/registry/${name}/copycat.json`, import.meta.url);
    const standalone = JSON.parse(await readFile(configFile, 'utf8')).pages[0];
    const text = await readFile(new URL('content.md', configFile), 'utf8');
    const registration = path.join(registered, `${name}.json`);
    await writeFile(registration, JSON.stringify({ config: fileURLToPath(configFile) }));
    projects.set(name, { registration, standalone, text, url: `http://127.0.0.1:9999/${name}/doc/index.html` });
  }

  const config = { root: dir, pages: [] };
  const store = new SourceStore(config, path.join(dir, 'state'));
  const registry = followRegistrations(config, registered);
  registry.stop(); // Drive both refreshes explicitly so the test does not wait on the timer.
  const host = { host: true };
  const file = 'content.md';
  const reopen = async (name, phase) => {
    const { standalone, text, url } = projects.get(name);
    const mounted = findPage(config, url, host);
    assert.equal(pageKey(mounted), pageKey(standalone), `${phase}: ${name} keeps its standalone key`);
    const source = await store.source(url, file, host);
    assert.deepEqual([source.file, source.text, source.revision], [file, text, hash(text)], `${phase}: ${name} opens its own source`);
  };

  await reopen('one', 'initial');
  await reopen('two', 'initial');

  const { registration, url: withdrawnUrl } = projects.get('one');
  const withdrawn = path.join(dir, 'withdrawn.json');
  await rename(registration, withdrawn);
  registry.refresh();
  await assert.rejects(store.source(withdrawnUrl, file, host), { status: 404 });
  await reopen('two', 'withdrawn');

  await rename(withdrawn, registration);
  registry.refresh();
  await reopen('two', 'restored');
  await reopen('one', 'restored');
});

test('one server lists and serves the registered pages, each with the editor on it', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-pages-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const name of ['one', 'two']) {
    await mkdir(path.join(dir, name, 'site'), { recursive: true });
    await writeFile(path.join(dir, name, 'content.md'), `# ${name}\n\nWords of ${name}.\n`);
    await writeFile(path.join(dir, name, 'site/index.html'), `<!doctype html><html><head><title>${name}</title></head><body><main><article><h1>${name}</h1><p>Words of ${name}.</p></article></main></body></html>`);
    await writeFile(path.join(dir, name, 'copycat.json'), JSON.stringify({ root: '.', pages: [{ name: `Page ${name}`, selector: 'main', serve: { dir: 'site', path: '/doc/' },
      sources: [{ file: 'content.md', markdown: true, scope: 'article', exclude: 'article > h1' }] }] }));
  }
  await mkdir(path.join(dir, 'pages.d'));
  await writeFile(path.join(dir, 'pages.d/one.json'), JSON.stringify({ config: '../one/copycat.json' }));
  await writeFile(path.join(dir, 'pages.d/two.json'), JSON.stringify({ config: '../two/copycat.json' }));
  await writeFile(path.join(dir, 'shared.json'), JSON.stringify({ state: 'state', pages: [], pagesFrom: 'pages.d' }));
  const port = 8990 + Math.floor(Math.random() * 9);
  const server = spawn(process.execPath, ['src/server.js'], { env: { ...process.env, COPYCAT_CONFIG: path.join(dir, 'shared.json'), PORT: String(port), HOME: dir }, stdio: 'pipe' });
  t.after(() => server.kill());
  let log = ''; server.stdout.on('data', d => { log += d; }); server.stderr.on('data', d => { log += d; });
  for (let i = 0; i < 100 && !log.includes('Pairing key'); i++) await new Promise(r => setTimeout(r, 50));
  const front = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  assert.match(front, /<a href="\/one\/doc\/index.html">Page one<\/a>/); assert.match(front, /<a href="\/two\/doc\/index.html">Page two<\/a>/);
  for (const name of ['one', 'two']) {
    const html = await (await fetch(`http://127.0.0.1:${port}/${name}/doc/index.html`)).text();
    assert.match(html, new RegExp(`Words of ${name}\\.`)); assert.match(html, /<script src="\/copycat\/editor.js"><\/script>/); assert.match(html, /name="copycat-host"/);
  }
  assert.equal((await fetch(`http://127.0.0.1:${port}/doc/index.html`)).status, 404, 'nothing is served at a project’s own path any more');
  // A page that registers while the server runs is served without a restart.
  await mkdir(path.join(dir, 'three/site'), { recursive: true });
  await writeFile(path.join(dir, 'three/site/index.html'), '<!doctype html><main><p>Three.</p></main>');
  await writeFile(path.join(dir, 'pages.d/three.json'), JSON.stringify({ root: path.join(dir, 'three'), pages: [{ name: 'Page three', selector: 'main', serve: { dir: 'site', path: '/' }, sources: [] }] }));
  let three;
  for (let i = 0; i < 100; i++) { three = await fetch(`http://127.0.0.1:${port}/three/index.html`); if (three.ok) break; await new Promise(r => setTimeout(r, 100)); }
  assert.equal(three.status, 200);
});

test('the post-save build runs after a save; a failed build keeps the saved edit and reports it', async t => {
  const ok = await setup(t, { build: { command: [process.execPath, '-e', 'require("fs").writeFileSync("site/built.txt", "yes")'] } });
  let page = await inspectPage(ok.config, url);
  const result = await ok.store.save({ url, files: page.files, changes: [{ id: node(page, 'October').id, text: 'May' }] });
  assert.equal(result.build.ok, true);
  assert.equal(await ok.read('site/built.txt'), 'yes');
  const bad = await setup(t, { build: { command: [process.execPath, '-e', 'console.error("render failed"); process.exit(3)'] } });
  page = await inspectPage(bad.config, url);
  const failed = await bad.store.save({ url, files: page.files, changes: [{ id: node(page, 'October').id, text: 'June' }] });
  assert.equal(failed.build.ok, false);
  assert.match(failed.build.output, /render failed/);
  assert.ok((await bad.read('book/modules/01-two.md')).includes('**June**'));
});

test('comments anchor to source spans, follow moved text, detach when it is removed, and resolve and reopen', async t => {
  const { dir, review, read } = await setup(t);
  let result = await review.comment(url, { op: 'add', text: 'Say how much.', quote: 'The sample has grown since October', file: 'book/modules/01-two.md' });
  const [first] = result.comments;
  assert.equal(CHAPTER_ONE.slice(first.start, first.end), 'The sample has grown since **October');
  assert.equal(first.line, 3);
  assert.equal(first.anchor.state, 'exact');
  result = await review.comment(url, { op: 'add', text: 'Raw source note.', file: 'book/modules/01-two.md', start: 0, end: 13,
    revision: hash(CHAPTER_ONE), origin: 'source' });
  assert.equal(result.comments[1].sourceQuote, '## Two counts');
  await writeFile(path.join(dir, 'book/modules/01-two.md'), 'Inserted above.\n\n' + CHAPTER_ONE);
  result = await review.comments(url);
  assert.equal(result.comments[0].anchor.state, 'moved');
  assert.equal(result.comments[0].anchor.line, 5);
  await writeFile(path.join(dir, 'book/modules/01-two.md'), '## Two counts\n\nAll new text.\n');
  result = await review.comments(url);
  assert.equal(result.comments[0].anchor.state, 'detached');
  result = await review.comment(url, { op: 'resolve', id: first.id });
  assert.equal(result.comments[0].status, 'resolved');
  result = await review.comment(url, { op: 'reopen', id: first.id });
  assert.equal(result.comments[0].status, 'open');
  assert.deepEqual(result.comments[0].history.map(h => h.action), ['resolved', 'reopened']);
  const file = JSON.parse(await read('book/comments.json'));
  assert.match(file.about, /anchored/);
  assert.equal(file.comments.length, 2);
  await review.comment(url, { op: 'add', text: 'On a figure.', quote: 'Items', file: 'book/specs/01-table.json' });
  assert.deepEqual(JSON.parse(await read('book/comments.json')).comments[2].path, ['rows', 0, 'measure']);
});

test('a lock needs the rendered revision, makes the section read-only, and lapses when the source changes', async t => {
  const { dir, config, store, review, read } = await setup(t);
  const file = 'book/modules/01-two.md';
  await assert.rejects(review.status(url, { file: 'book/modules/02-decisions.md', status: 'locked', revision: hash(CHAPTER_TWO) }), /older version/);
  await review.status(url, { file, status: 'locked', revision: hash(CHAPTER_ONE) });
  let page = await inspectPage(config, url);
  assert.equal(page.info.find(s => s.file === file).status, 'locked');
  assert.ok(!page.nodes.some(n => n.file === file));
  await assert.rejects(store.save({ url, files: page.files, sources: { [file]: CHAPTER_ONE + '\nMore.\n' } }), /locked/);
  await review.status(url, { file, status: 'draft', revision: hash(CHAPTER_ONE) });
  const entry = JSON.parse(await read('book/status.json')).sections[file];
  assert.equal(entry.history.at(-1).action, 'reopened');
  await review.status(url, { file, status: 'locked', revision: hash(CHAPTER_ONE) });
  await writeFile(path.join(dir, file), CHAPTER_ONE + '\nChanged elsewhere.\n');
  page = await inspectPage(config, url);
  const info = page.info.find(s => s.file === file);
  assert.equal(info.status, 'draft');
  assert.equal(info.changedSinceLock, true);
});

test('the agent runs a server-configured command and returns validated proposals without writing', async t => {
  const fake = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures/fake-agent.js');
  const { config, store, read } = await setup(t, { agent: { preset: 'command', command: [process.execPath, fake], timeout: 30 } });
  const runner = new AgentRunner(store, path.join(config.root, '.state'));
  await assert.rejects(runner.start(url, { prompt: 'Tighten.', files: ['book/specs/01-table.json'] }), /Choose the part/);
  await assert.rejects(runner.start(url, { prompt: '', files: ['book/modules/01-two.md'] }), /Write a request/);
  const job = await runner.start(url, { prompt: 'Tighten.', files: ['book/modules/01-two.md'] });
  await assert.rejects(runner.start(url, { prompt: 'Again.', files: ['book/modules/01-two.md'] }), /already working/);
  await runner.running;
  const result = runner.result(job.id);
  assert.equal(result.status, 'done');
  assert.match(result.summary, /Request: Tighten\./);
  assert.deepEqual(result.edits.map(e => e.ok), [true, false]);
  assert.match(result.edits[1].problem, /not in the file/);
  assert.equal(await read('book/modules/01-two.md'), CHAPTER_ONE);
  const logged = JSON.parse(await readFile(path.join(config.root, '.state/agent', `${job.id}.json`), 'utf8'));
  assert.equal(logged.prompt, 'Tighten.');
});

// The one-shot presets run through the shared package. What they may do is decided by these
// flags, so they are pinned here: a new package version that changes one fails this test.
test('the codex and claude presets run with exactly these safety flags and a short environment', async t => {
  const answer = JSON.stringify({ summary: 'Read it.', edits: [] });
  const fakeCli = async (name, body) => { const file = path.join(os.tmpdir(), `fake-${name}-${process.pid}.mjs`); await writeFile(file, `#!${process.execPath}\n${body}`, { mode: 0o755 }); t.after(() => rm(file, { force: true })); return file; };
  const log = path.join(os.tmpdir(), `fake-cli-${process.pid}.json`); t.after(() => rm(log, { force: true }));
  const record = `import { writeFileSync, readFileSync } from 'node:fs'; const a = process.argv.slice(2);
if (a.join(' ') === 'login status') process.exit(0);
writeFileSync(${JSON.stringify(log)}, JSON.stringify({ args: a, env: Object.keys(process.env).sort(), cwd: process.cwd(), prompt: readFileSync(0, 'utf8') }));`;
  const codex = await fakeCli('codex', `${record}\nwriteFileSync(a[a.indexOf('--output-last-message') + 1], ${JSON.stringify(answer)});`);
  const claude = await fakeCli('claude', `${record}\nconsole.log(JSON.stringify({ result: ${JSON.stringify(answer)} }));`);
  process.env.COPYCAT_TEST_SECRET = 'not for the agent'; t.after(() => { delete process.env.COPYCAT_TEST_SECRET; });
  const ask = async agent => {
    const { config, store } = await setup(t, { agent });
    const runner = new AgentRunner(store, path.join(config.root, '.state'));
    const job = await runner.start(url, { prompt: 'Read this.', files: ['book/modules/01-two.md'] });
    await runner.running;
    assert.deepEqual([runner.result(job.id).status, runner.result(job.id).summary], ['done', 'Read it.']);
    return { root: config.root, ...JSON.parse(await readFile(log, 'utf8')) };
  };
  const allowed = ['HOME', 'PATH', 'CODEX_HOME', 'LANG', 'LC_ALL', 'LC_CTYPE', 'DBUS_SESSION_BUS_ADDRESS', 'XDG_RUNTIME_DIR', 'USER', 'SHELL', 'TERM'];
  const ran = await ask({ preset: 'codex', bin: codex, model: 'some-model' });
  const dir = path.dirname(ran.args.at(-2));
  assert.deepEqual(ran.args, ['-a', 'never', 'exec', '--sandbox', 'read-only', '--skip-git-repo-check', '--ephemeral', '--ignore-user-config', '--ignore-rules',
    '--disable', 'shell_tool', '--disable', 'computer_use', '--disable', 'hooks', '--disable', 'plugins', '--disable', 'apps', '--disable', 'multi_agent', '--disable', 'multi_agent_v2',
    '-c', 'web_search="disabled"', '-m', 'some-model', '--output-schema', path.join(dir, 'schema.json'), '--output-last-message', ran.args.at(-2), '-']);
  assert.notEqual(ran.cwd, ran.root, 'Codex runs in an empty temporary folder, not the checkout');
  assert.ok(ran.cwd === dir && dir.startsWith(os.tmpdir()));
  assert.ok(ran.env.every(name => allowed.includes(name)), `only allowlisted variables reach the agent: ${ran.env}`);
  assert.match(ran.prompt, /^You are the editing assistant inside Copycat[\s\S]*Context \(JSON\):\n\{"page"/);
  const read = await ask({ preset: 'claude', bin: claude });
  assert.deepEqual(read.args, ['-p', '--output-format', 'json', '--tools', 'Read,Grep,Glob', '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands', '--setting-sources', '']);
  assert.equal(read.cwd, read.root); assert.ok(read.env.every(name => allowed.includes(name)));
  // Refusals keep Copycat's wording.
  const bare = await setup(t, { agent: { preset: 'codex', bin: 'codex' } });
  const runner = new AgentRunner(bare.store, path.join(bare.config.root, '.state'));
  const job = await runner.start(url, { prompt: 'Read this.', files: ['book/modules/01-two.md'] }); await runner.running;
  assert.equal(runner.result(job.id).error, 'Configure the absolute path of the signed-in Codex CLI (agent.bin).');
  const odd = await setup(t, { agent: { preset: 'constructor' } });
  const other = new AgentRunner(odd.store, path.join(odd.config.root, '.state'));
  const failed = await other.start(url, { prompt: 'Read this.', files: ['book/modules/01-two.md'] }); await other.running;
  assert.equal(other.result(failed.id).error, 'Unknown agent preset.');
});

test('the chat keeps a conversation per page, carries earlier turns to the agent, and writes nothing', async t => {
  const fake = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures/fake-agent.js');
  const gate = path.join(os.tmpdir(), `copycat-chat-gate-${process.pid}-${Date.now()}`);
  t.after(() => rm(gate, { force: true }));
  const { config, store, read } = await setup(t, { agent: { preset: 'command', command: [process.execPath, fake, '--wait', gate], timeout: 30 } });
  const state = path.join(config.root, '.state');
  const runner = new AgentRunner(store, state);
  const chat = new Chat(runner, state);
  const file = 'book/modules/01-two.md';
  const empty = await chat.history(url);
  assert.deepEqual([empty.turns, empty.live, empty.routines.some(r => r.name === 'proofread')], [[], false, true]);
  await assert.rejects(chat.send(url, { message: ' ', files: [file] }), /Write a request/);
  await assert.rejects(chat.send(url, { message: 'Tighten.', files: ['book/specs/01-table.json'] }), /Choose the part/);
  const first = await chat.send(url, { message: 'Tighten.', files: [file], drafts: { [file]: CHAPTER_ONE.replace('grown', 'expanded') } });
  assert.equal(first.status, 'running');
  // The chat and the Agent panel share one agent.
  await assert.rejects(chat.send(url, { message: 'Again.', files: [file] }), /already working/);
  await assert.rejects(runner.start(url, { prompt: 'Again.', files: [file] }), /already working/);
  await writeFile(gate, 'go');
  await runner.running;
  const done = await chat.status(url, { turn: first.id });
  assert.equal(done.status, 'succeeded');
  assert.match(done.message, /Request: Tighten\./);
  assert.deepEqual(done.proposals.map(p => [p.key, p.ok]), [['e0', true], ['e1', false]]);
  // The proposal was checked against the browser's unsaved draft, not the file.
  assert.match(done.proposals[0].find, /expanded/);
  const second = await chat.send(url, { message: 'And the ending?', files: [file] });
  await runner.running;
  assert.match((await chat.status(url, { turn: second.id })).message, /1 earlier turn\(s\)/);
  assert.equal(await read(file), CHAPTER_ONE);
  // A new process reads the stored conversation; New chat archives it.
  const again = new Chat(new AgentRunner(store, state), state);
  assert.equal((await again.history(url)).turns.length, 2);
  assert.deepEqual((await again.reset(url)).turns, []);
  assert.equal((await new Chat(runner, state).history(url)).turns.length, 0);
  await assert.rejects(chat.status(url, { turn: 'nope' }), /not in this page/);
});

test('a chat file written before the shared store loads as it is; a request cut off by a restart is marked', async t => {
  const fake = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures/fake-agent.js');
  const { config, store } = await setup(t, { agent: { preset: 'command', command: [process.execPath, fake], timeout: 30 } });
  const state = path.join(config.root, '.state');
  const key = pageKey(config.pages[0]);
  // The shape src/chat.js wrote on its own: { key, page, turns }, with no createdAt or lane on a turn.
  const old = { key, page: config.pages[0].name, turns: [
    { id: 'a1', user: 'Tighten.', status: 'succeeded', startedAt: '2026-11-20T10:00:00.000Z', files: ['book/modules/01-two.md'], message: 'Done.', preset: 'command',
      proposals: [{ key: 'e0', file: 'book/modules/01-two.md', find: 'x', replace: 'y', reason: 'r', ok: true }], activities: [], finishedAt: '2026-11-20T10:00:05.000Z' },
    { id: 'a2', user: 'Proofread', status: 'stopped', stopped: true, routine: 'proofread', live: true, mode: 'fast', startedAt: '2026-11-20T10:01:00.000Z', message: 'Stopped. What it had already changed is in your draft.',
      proposals: [{ key: 'e0', file: 'book/modules/01-two.md', find: 'a', replace: 'b', reason: '', ok: true, auto: true, at: '2026-11-20T10:01:02.000Z', shared: true, rev: 3, fate: 'undone', told: true }],
      activities: [{ id: 'i1', kind: 'activity', text: '', title: 'Editing the document', quiet: false, status: 'stopped' }], finishedAt: '2026-11-20T10:01:09.000Z' },
    { id: 'a3', user: 'Carry on.', status: 'running', live: true, mode: 'thorough', startedAt: '2026-11-20T10:02:00.000Z', message: '', proposals: [], activities: [{ id: 'i2', kind: 'reasoning', text: 'Thinking', status: 'running' }] },
    { id: 'a4', user: 'And then this.', status: 'queued', live: true, mode: 'fast', startedAt: '2026-11-20T10:02:01.000Z', message: '', proposals: [], activities: [] }] };
  await mkdir(path.join(state, 'chats'), { recursive: true });
  const file = path.join(state, 'chats', `${key}.json`);
  await writeFile(file, JSON.stringify(old, null, 2));
  const chat = new Chat(new AgentRunner(store, state), state);
  const { turns } = await chat.history(url);
  assert.deepEqual(turns.slice(0, 2), old.turns.slice(0, 2), 'finished turns are untouched');
  assert.deepEqual(turns.slice(2).map(turn => [turn.id, turn.status, turn.message, turn.activities.map(a => a.status)]), [
    ['a3', 'failed', 'The editor restarted. Your request is kept; send it again to continue.', ['stopped']],
    ['a4', 'failed', 'The editor restarted. Your request is kept; send it again to continue.', []]]);
  // The conversation carries on in the same file, and the earlier turns are still sent to the agent.
  const next = await chat.send(url, { message: 'One more.', files: ['book/modules/01-two.md'] });
  await chat.agents.running; await chat.store.flush();
  assert.match(next.message, /4 earlier turn\(s\)/);
  // The file itself is a snapshot that can be behind while the store is open: read it with its log.
  const stored = await readConversation(path.join(state, 'chats'), key);
  assert.deepEqual([stored.key, stored.page, stored.turns.length], [key, old.page, 5]);
  assert.deepEqual(stored.turns.slice(0, 2), old.turns.slice(0, 2));
});

test('a chat request can be stopped', async t => {
  const { config, store } = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', 'setTimeout(() => {}, 20000)'], timeout: 30 } });
  const state = path.join(config.root, '.state');
  const runner = new AgentRunner(store, state);
  const chat = new Chat(runner, state);
  const turn = await chat.send(url, { message: 'Take your time.', files: ['book/modules/01-two.md'] });
  await chat.stop(url, { turn: turn.id });
  await runner.running;
  const stopped = await chat.status(url, { turn: turn.id });
  assert.equal(stopped.status, 'stopped');
  assert.match(stopped.message, /Stopped/);
  assert.equal(runner.running, null);
});

test('a routine runs by its slash name and shows its title', async t => {
  const fake = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures/fake-agent.js');
  const { config, store } = await setup(t, { agent: { preset: 'command', command: [process.execPath, fake], timeout: 30 } });
  const state = path.join(config.root, '.state');
  const runner = new AgentRunner(store, state);
  const chat = new Chat(runner, state);
  await assert.rejects(chat.send(url, { message: '/nope', files: ['book/modules/01-two.md'] }), /not in the bank/);
  const turn = await chat.send(url, { message: '/proofread', files: ['book/modules/01-two.md'] });
  assert.equal(turn.user, 'Proofread');
  await runner.running;
  assert.match((await chat.status(url, { turn: turn.id })).message, /Request: Proofread the whole page/);
  // Run from a selection (the selection toolbar), a routine is told to keep to those words.
  const scoped = await chat.send(url, { message: '/tighten', files: ['book/modules/01-two.md'], selection: { quote: 'two', file: 'book/modules/01-two.md', only: true } });
  assert.equal(scoped.user, 'Tighten');
  await runner.running;
  assert.match((await chat.status(url, { turn: scoped.id })).message, /Request: Do this for the selected words only .*\n\nTighten the page/s);
  const whole = await chat.send(url, { message: '/tighten', files: ['book/modules/01-two.md'], selection: { quote: 'two', file: 'book/modules/01-two.md' } });
  await runner.running;
  assert.match((await chat.status(url, { turn: whole.id })).message, /Request: Tighten the page/);
  const saved = await chat.saveRoutine(url, { name: 'house', title: 'House style', description: '', prompt: 'Apply the house style.' });
  assert.ok(saved.routines.some(r => r.name === 'house' && r.source === 'banked'));
  // A routine banked by an earlier version is a JSON file in the state directory: it still loads.
  // The menu keeps the shipped order, then the owner's own by title.
  await writeFile(path.join(state, 'routines', 'agenda.json'), JSON.stringify({ title: 'Agenda', description: 'An older file.', code: 'Write an agenda.', engines: ['page'] }, null, 2));
  assert.deepEqual(chat.routines().map(r => [r.name, r.source]), [['proofread', 'shipped'], ['comments', 'shipped'], ['tighten', 'shipped'], ['plain', 'shipped'], ['agenda', 'banked'], ['house', 'banked']]);
  assert.deepEqual(JSON.parse(await readFile(path.join(state, 'routines', 'house.json'), 'utf8')), { title: 'House style', description: '', code: 'Apply the house style.', engines: ['page'] });
  await assert.rejects(chat.saveRoutine(url, { name: 'Bad Name', title: 'x', prompt: 'y' }), /Enter a valid routine name, title and prompt\./);
  await assert.rejects(chat.removeRoutine(url, { name: '../x' }), /Invalid routine name\./);
  assert.ok(!(await chat.removeRoutine(url, { name: 'house' })).routines.some(r => r.name === 'house'));
  assert.match((await readdir(path.join(state, 'routines', 'archive'))).join(), /^house-[0-9a-f]{8}\.json$/, 'a removed routine is archived, not deleted');
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
test('an added image is typed by its bytes and stored under the page’s images folder', async t => {
  const { config, read } = await setup(t, { assets: { dir: 'book/assets', url: 'assets/' } });
  const made = await addAsset(config, url, { name: 'Screen Shot 1.PNG', data: PNG.toString('base64') });
  assert.match(made.src, /^assets\/screen-shot-1-[0-9a-f]{8}\.png$/);
  assert.equal((await readFile(path.join(config.root, 'book/assets', made.name))).length, PNG.length);
  assert.equal((await addAsset(config, url, { name: 'again.png', data: PNG.toString('base64') })).name.slice(-12), made.name.slice(-12));
  await assert.rejects(addAsset(config, url, { name: 'x.png', data: Buffer.from('<svg onload=alert(1)>').toString('base64') }), /Only PNG/);
  await assert.rejects(addAsset(config, url, { name: 'x.png', data: '' }), /too large|Only PNG/);
  // Without explicit assets config, editable pages default to assets/ beside the primary source;
  // assets: false disables it.
  const bare = await setup(t);
  const auto = await addAsset(bare.config, url, { name: 'auto.png', data: PNG.toString('base64') });
  assert.match(auto.src, /^assets\/auto-[0-9a-f]{8}\.png$/);
  assert.equal((await readFile(path.join(bare.config.root, 'assets', auto.name))).length, PNG.length);
  const off = await setup(t, { assets: false });
  await assert.rejects(addAsset(off.config, url, { name: 'x.png', data: PNG.toString('base64') }), /not set up/);
});

test('a Toucan canvas is exported into the images folder by a server-configured command', async t => {
  const fake = path.join(os.tmpdir(), `fake-toucan-${process.pid}.mjs`);
  await writeFile(fake, `#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
const a = process.argv.slice(2);
if (a[0] === 'canvases') console.log(JSON.stringify([{ name: 'plan', title: 'The plan', description: 'Boxes [and] arrows', updated: 2 }, { name: '../evil', title: 'x' }]));
else if (a[0] === '--canvas' && a[1] === 'plan' && a[2] === 'export') writeFileSync(a[3], Buffer.from('${PNG.toString('base64')}', 'base64'));
else { console.error('toucan: no browser tab has canvas open'); process.exit(1); }
`, { mode: 0o755 });
  t.after(() => rm(fake, { force: true }));
  const { config } = await setup(t, { assets: { dir: 'book/assets', url: 'assets/' }, diagrams: { toucan: fake } });
  assert.deepEqual((await listDiagrams(config, url)).diagrams.map(d => d.name), ['plan']);
  const made = await addDiagram(config, url, { name: 'plan' });
  assert.deepEqual([made.src, made.alt], ['assets/diagram-plan.png', 'The plan. Boxes  and  arrows']);
  assert.equal((await readFile(path.join(config.root, 'book/assets/diagram-plan.png'))).length, PNG.length);
  await assert.rejects(addDiagram(config, url, { name: '../evil' }), /not in Toucan/);
});

test('the server draft is the browser’s text plus agent edits it has not seen; a missed edit is told once', async t => {
  const { config, store } = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 }, chat: { appServer: ['/bin/false'], workspace: 'work' } });
  const state = path.join(config.root, '.state');
  const chat = new Chat(new AgentRunner(store, state), state);
  const file = 'book/modules/01-two.md';
  const conversation = await chat.conversation(url);
  const { turn, finish } = await working(chat, url);
  await chat.sync(url, { texts: { [file]: CHAPTER_ONE } });
  const made = await chat.agent('edit', { page: `${conversation.key}:main@1`, edits: [{ file, find: 'has grown', replace: 'has more than doubled', reason: 'Sharper' }] });
  assert.match(made.results[0], /^made/);
  // The browser has not applied it yet and sends its older text: the edit is kept on top.
  await chat.sync(url, { texts: { [file]: CHAPTER_ONE.replace('we count pairs', 'we count pairs twice') } });
  const shown = await chat.agent('show', { page: `${conversation.key}:main@1` });
  assert.match(shown.files[file], /has more than doubled .*we count pairs twice/s);
  assert.deepEqual(shown.notes, []);
  // The owner had changed that text first: the page did not take the edit, and the agent hears so once.
  await chat.sync(url, { texts: { [file]: CHAPTER_ONE.replace('has grown', 'grew') }, seen: { [`${turn.id}:e0`]: 'stale' } });
  const again = await chat.agent('show', { page: `${conversation.key}:main@1` });
  assert.match(again.files[file], /The sample grew since/);
  assert.equal(again.notes.length, 1); assert.match(again.notes[0], /did not take your edit “Sharper”/);
  assert.deepEqual((await chat.agent('show', { page: `${conversation.key}:main@1` })).notes, []);
  await assert.rejects(chat.agent('show', { page: `${conversation.key}:other@1` }), /only while you are handling/);
  // An edit that cannot be made is refused in these words, and nothing is recorded for it.
  const page = `${conversation.key}:main@1`, names = Object.keys(again.files).join(', ');
  const refusals = await chat.agent('edit', { page, edits: [{ file: 'nope.md', find: 'a', replace: 'b' }, { file }, { file, find: 'words that are not there', replace: 'x' },
    { file, find: 'e', replace: 'x' }, { file, find: 'The sample grew', replace: 'The sample grew' }] });
  assert.deepEqual(refusals.results, [`refused: nope.md is not part of this page (files: ${names})`, 'refused: each edit needs "file", "find" and "replace" strings',
    'not made: "find" is not in the current draft. Run show and copy the text exactly.', 'not made: "find" occurs more than once. Make it longer so it is unique.', 'not made: nothing changes']);
  assert.equal(turn.proposals.length, 1);
  // What the command did is on disk before the request ends; once it has ended the command is refused.
  assert.deepEqual((await readConversation(path.join(state, 'chats'), conversation.key)).turns[0].proposals.map(p => [p.key, p.replace]), [['e0', 'has more than doubled']]);
  await finish();
  assert.deepEqual([turn.status, turn.message, turn.lane], ['succeeded', 'Done.', 'main']);
  await assert.rejects(chat.agent('show', { page: `${conversation.key}:main@1` }), /only while you are handling/);
});

test('the agent’s command reaches its page through /agent/ with the key in its session file, and nothing else does', async t => {
  const { dir, config, store } = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 }, chat: { appServer: ['/bin/false'], workspace: 'work' } });
  // The session file is written under HOME, where bin/copycat-doc.mjs looks: keep it in the temporary copy.
  const home = process.env.HOME; process.env.HOME = dir; t.after(() => { process.env.HOME = home; });
  const state = path.join(config.root, '.state');
  const chat = new Chat(new AgentRunner(store, state), state, null, 0);
  const server = http.createServer(async (req, res) => { if (!await chat.command(req, res)) { res.writeHead(404); res.end(); } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  chat.port = server.address().port;
  const file = 'book/modules/01-two.md', { turn, finish } = await working(chat, url);
  const session = await chat.session();
  assert.equal(session, path.join(dir, '.local/state/copycat', `agent-${chat.port}.json`));
  assert.equal((await stat(session)).mode & 0o777, 0o600);
  const { key } = JSON.parse(await readFile(session, 'utf8'));
  const page = `${pageKey(config.pages[0])}:main@${chat.port}`;
  const cli = (args, input = '') => new Promise(resolve => {
    const child = spawn(process.execPath, [path.resolve('bin/copycat-doc.mjs'), ...args], { env: { ...process.env, HOME: dir, XDG_STATE_HOME: path.join(dir, 'elsewhere') }, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = ''; child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { err += d; });
    child.on('close', code => resolve({ code, out, err })); child.stdin.end(input);
  });
  const shown = await cli(['--page', page, 'show']);
  assert.deepEqual([shown.code, shown.err], [0, '']); assert.ok(shown.out.includes(`--- ${file} ---\n`)); assert.match(shown.out, /The sample has grown/);
  const edited = await cli(['--page', page, 'edit'], JSON.stringify({ edits: [{ file, find: 'has grown', replace: 'has doubled', reason: 'Exact' }, { file, find: 'not in the text', replace: 'x' }] }));
  assert.deepEqual([edited.code, edited.out], [1, '1. made: it is on the owner’s page now\n2. not made: "find" is not in the current draft. Run show and copy the text exactly.\n']);
  assert.deepEqual(turn.proposals.map(p => [p.key, p.replace, p.auto]), [['e0', 'has doubled', true]]);
  const lost = await cli(['--page', `${page.replace(/@\d+$/, '@1')}`, 'show']);
  assert.deepEqual([lost.code, lost.err], [1, 'No Copycat session for that --page value. Copy it exactly from your instructions.\n']);
  const other = await cli(['--page', page.replace(':main@', ':side@'), 'show']);
  assert.deepEqual([other.code, other.err], [1, 'This command works only while you are handling a request on this page.\n']);
  // Without the key, from a web page (an Origin header), or by another method: refused.
  const post = (headers, method = 'POST') => fetch(`http://127.0.0.1:${chat.port}/agent/show`, { method, headers: { 'Content-Type': 'application/json', ...headers }, ...(method === 'POST' ? { body: JSON.stringify({ page }) } : {}) }).then(r => r.status);
  assert.deepEqual([await post({ Authorization: `Bearer ${key}` }), await post({}), await post({ Authorization: `Bearer ${'0'.repeat(48)}` }),
    await post({ Authorization: `Bearer ${key}`, Origin: 'https://example.com' }), await post({ Authorization: `Bearer ${key}` }, 'GET')], [200, 404, 404, 404, 405]);
  await finish();
  // With no live agent configured, nothing answers under /agent/.
  const plain = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 } });
  assert.equal(await new Chat(new AgentRunner(plain.store, state), state).command({ url: '/agent/show' }, {}), false);
});

// A live request held open as if the agent were at work on it, so the agent's command can be
// called. `finish` lets it end and waits for the conversation to reach the disk.
// The live agent itself, against the stand-in app-server (tests/fixtures/fake-app-server.js, whose
// "script:" requests are carried out by tests/fixtures/live/scripted.mjs).
async function liveChat(t, chatConfig = {}) {
  const made = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 },
    chat: { appServer: [process.execPath, path.resolve('tests/fixtures/fake-app-server.js')], workspace: 'work', ...chatConfig } });
  // The agent's session file is written under HOME: keep it in the temporary copy.
  const home = process.env.HOME; process.env.HOME = made.dir; t.after(() => { process.env.HOME = home; });
  const state = path.join(made.config.root, '.state');
  const start = () => { const chat = new Chat(new AgentRunner(made.store, state), state, null, 0); t.after(() => chat.close()); return chat; };
  return { ...made, state, start, chat: start() };
}
const until = async (test, what) => { for (const end = Date.now() + 30000; ;) { const value = await test(); if (value) return value; if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`); await new Promise(r => setTimeout(r, 20)); } };
const ended = turn => until(() => ['succeeded', 'failed', 'stopped'].includes(turn.status), 'the request to end');

test('the live agent’s question waits for the owner: allowed once, declined, or declined when its time is up', async t => {
  const { dir, chat } = await liveChat(t);
  const turn = await chat.send(url, { message: 'script: ask write outside/a.txt ; say Then.', requestId: 'request-1' });
  assert.equal(await chat.send(url, { message: 'script: ask write outside/a.txt ; say Then.', requestId: 'request-1' }), turn, 'a request sent twice under one name is one request');
  const ask = await until(() => turn.asks?.find(a => a.status === 'pending'), 'the question');
  assert.deepEqual([ask.kind, ask.options.map(o => [o.id, o.label]), ask.detail.command, ask.detail.waits], ['command', [['accept', 'Allow once'], ['decline', 'Decline']], `sh -c 'echo ok > ${path.join(dir, 'outside/a.txt')}'`, 300]);
  // The only answers are this once, or no: nothing allows a thing for the rest of a session.
  for (const decision of ['acceptForSession', 'cancel', { option: 'accept' }, undefined]) await assert.rejects(chat.answer(url, { turn: turn.id, ask: ask.id, decision }), /accept.*or "decline"/);
  await assert.rejects(chat.answer(url, { turn: turn.id, ask: 'ask-none', decision: 'accept' }), error => error.status === 404);
  await assert.rejects(stat(path.join(dir, 'outside/a.txt')), 'nothing is written while the question waits');
  await chat.answer(url, { turn: turn.id, ask: ask.id, decision: 'accept' });
  await ended(turn);
  assert.deepEqual([turn.status, turn.message, turn.asks.map(a => [a.status, a.answer])], ['succeeded', 'Allowed: wrote a.txt. Then.', [['answered', 'accept']]]);
  assert.equal((await readFile(path.join(dir, 'outside/a.txt'), 'utf8')), 'ok\n');
  await assert.rejects(chat.answer(url, { turn: turn.id, ask: ask.id, decision: 'accept' }), error => error.status === 409, 'a question is answered once');
  const refused = await chat.send(url, { message: 'script: ask write outside/b.txt ; say Then.' });
  const second = await until(() => refused.asks?.find(a => a.status === 'pending'), 'the second question');
  await chat.answer(url, { turn: refused.id, ask: second.id, decision: 'decline' });
  await ended(refused);
  assert.deepEqual([refused.message, refused.asks.map(a => [a.status, a.answer])], ['Declined (decline): b.txt was not written. Then.', [['answered', 'decline']]]);
  await assert.rejects(stat(path.join(dir, 'outside/b.txt')));
});

test('a question nobody answers is declined after the page’s time for it', async t => {
  const { dir, chat } = await liveChat(t, { askTimeout: 0.2 });
  const turn = await chat.send(url, { message: 'script: ask write outside/late.txt ; say Went on.' });
  await ended(turn);
  assert.deepEqual([turn.status, turn.message, turn.asks.map(a => [a.status, a.answer])], ['succeeded', 'Declined (decline): late.txt was not written. Went on.', [['expired', 'decline']]]);
  await assert.rejects(stat(path.join(dir, 'outside/late.txt')));
});

test('a message for a running request is put into it; once that request has ended it becomes a request of its own', async t => {
  const { chat } = await liveChat(t);
  const turn = await chat.send(url, { message: 'script: say Working. ; steer ; say Finishing.' });
  await until(() => turn.preview?.includes('Working.'), 'the request to be under way');
  const added = await chat.send(url, { message: 'Use British spelling.', steer: turn.id, selection: { quote: 'The   sample has grown' } });
  assert.deepEqual([added.steered, added.turn], [true, turn]);
  await ended(turn);
  assert.equal((await chat.history(url)).turns.length, 1, 'no second request was made');
  assert.deepEqual(turn.steers.map(s => [s.text, s.quote]), [['Use British spelling.', 'The sample has grown']], 'the turn keeps the owner’s own words');
  // The agent was sent where the owner pointed, their words, and what to make of them.
  assert.match(turn.message, /^Working\. Told while working: <pointing_at>\nThe sample has grown\n<\/pointing_at>\nUse British spelling\.\n\n\(The owner added this while you were working[^)]*\) Finishing\.$/);
  // Too late for that request: the same call makes the message a request of its own.
  const late = await chat.send(url, { message: 'script: say On its own.', steer: turn.id });
  assert.ok(late.id && late.id !== turn.id && late.steered === undefined);
  await ended(late);
  assert.deepEqual([late.message, (await chat.history(url)).turns.length], ['On its own.', 2]);
  // A routine is never an addition, and a request that is not there cannot take one.
  const routine = await chat.send(url, { message: '/tighten', steer: late.id });
  assert.equal(routine.routine, 'tighten');
  await chat.stop(url, { turn: routine.id });
  const unknown = await chat.send(url, { message: 'script: say Still sent.', steer: 'no-such-request' });
  await ended(unknown);
  assert.equal(unknown.message, 'Still sent.');
});

test('the live agent remembers the conversation after a restart; when it cannot, the turn says so once', async t => {
  const { chat, start, state } = await liveChat(t);
  const first = await chat.send(url, { message: 'script: remember heron' });
  await ended(first);
  assert.deepEqual([first.message, first.provenance.memory, first.memoryLost], ['Noted.', 'new', undefined]);
  const again = await chat.send(url, { message: 'script: recall' });
  await ended(again);
  assert.deepEqual([again.message, again.provenance.memory, again.provenance.threadId, again.memoryLost], ['I remember: heron.', 'kept', first.provenance.threadId, undefined]);
  // The editor restarts: a new store, a new app-server process, the same folder.
  await chat.close();
  const second = start();
  const recalled = await second.send(url, { message: 'script: recall' });
  await ended(recalled);
  assert.deepEqual([recalled.message, recalled.provenance.memory, recalled.provenance.threadId, recalled.memoryLost], ['I remember: heron.', 'resumed', first.provenance.threadId, undefined]);
  assert.equal((await second.history(url)).turns.length, 3, 'the conversation is whole');
  // Another restart, and this time the agent no longer has the thread.
  await second.close();
  await rm(path.join(state, 'agent-work/stand-in-threads.json'));
  const third = start();
  const blank = await third.send(url, { message: 'script: recall' });
  await ended(blank);
  assert.deepEqual([blank.message, blank.provenance.memory, blank.memoryLost], ['I remember nothing.', 'lost', true]);
  const after = await third.send(url, { message: 'script: recall' });
  await ended(after);
  assert.deepEqual([after.provenance.memory, after.memoryLost], ['kept', undefined], 'said once, on the request that began afresh');
  // New chat forgets on purpose: nothing was lost, so nothing is said.
  await third.reset(url);
  const fresh = await third.send(url, { message: 'script: recall' });
  await ended(fresh);
  assert.deepEqual([fresh.message, fresh.provenance.memory, fresh.memoryLost], ['I remember nothing.', 'new', undefined]);
});

async function working(chat, url) {
  let end; chat.runLive = () => new Promise(resolve => { end = resolve; });
  const turn = await chat.send(url, { message: 'Work on this.' });
  return { turn, finish: async () => { end({ message: 'Done.' }); while (turn.status === 'running') await new Promise(r => setTimeout(r, 5)); await chat.store.flush(); } };
}

test('a comment handed to the live agent carries its thread; the comments routine takes the ones waiting on it', async t => {
  const { dir, config, store, review } = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 }, chat: { appServer: ['/bin/false'], workspace: 'work' } });
  // The live agent's session file is written under HOME: keep it in the temporary copy.
  const home = process.env.HOME; process.env.HOME = dir; t.after(() => { process.env.HOME = home; });
  const state = path.join(config.root, '.state');
  const chat = new Chat(new AgentRunner(store, state), state, review, 1);
  const file = 'book/modules/01-two.md';
  const add = async (quote, text) => (await review.comment(url, { op: 'add', file, quote, text })).comments.at(-1).id;
  const a = await add('has grown', 'Say by how much.'), b = await add('we count pairs', 'Pairs of what?'), c = await add('The last paragraph', 'Cut this.'), d = await add('October', 'Which year?');
  await review.comment(url, { op: 'reply', id: a, text: 'Doubled?', author: 'agent' });
  await review.comment(url, { op: 'reply', id: a, text: 'Yes, say it has doubled.', author: 'someone else' });
  await review.comment(url, { op: 'reply', id: b, text: 'Pairs of readers. Said so in the text.', author: 'agent' });
  const { comments } = await review.comment(url, { op: 'resolve', id: d });
  const by = id => comments.find(x => x.id === id);
  assert.deepEqual(by(a).replies.map(r => r.author), ['agent', 'you'], 'a reply is the agent’s or the owner’s, nothing else');
  assert.match(commentBrief({ ...by(a), sits: 'The sample has grown since **October**, and we count pairs.' }),
    /It sits on this text:\nThe sample has grown[^\n]*\nThe words they selected: has grown\nThe comment: Say by how much\.\nThe conversation on it so far, oldest first:\n- you \(the agent\), \S+: Doubled\?\n- the owner, \S+: Yes, say it has doubled\.\n<\/comment>\nThe owner has replied on this comment\. This is the same piece of work you answered before/);
  const fresh = commentBrief(by(c));
  assert.match(fresh, /<\/comment>\nDo what this comment asks, then reply on it\.$/); assert.doesNotMatch(fresh, /conversation on it so far/);
  assert.deepEqual(comments.filter(waitingOnAgent).map(x => x.id), [a, c], 'waiting: no agent reply yet, or the owner replied since; never a resolved one');
  const all = await chat.send(url, { message: '/comments' });
  assert.equal(all.routine, 'comments'); assert.deepEqual(all.comments, [a, c]);
  const one = await chat.send(url, { message: 'Reply on a comment: Yes, say it has doubled.', comment: a });
  assert.equal(one.comment, a); assert.equal(one.comments, undefined);
  // No agent is behind /bin/false: both requests end as failed, and are kept.
  for (let i = 0; i < 100 && [all, one].some(turn => turn.status === 'running' || turn.status === 'queued'); i++) await new Promise(r => setTimeout(r, 50));
  assert.deepEqual([all.status, one.status], ['failed', 'failed']);
  await chat.close();
});

test('footnotes are an option of the source: off, the text is as written; on, a note’s words save as an inline edit', async t => {
  const { dir, config, store, read } = await setup(t);
  const file = 'book/modules/02-decisions.md';
  await writeFile(path.join(dir, file), `${CHAPTER_TWO}\nA claim.[^a]\n\n[^a]: Its source.\n`);
  const plain = await inspectPage(config, url);
  assert.equal(plain.info.find(s => s.file === file).options.footnotes, undefined);
  node(plain, 'A claim.[^a]', file); node(plain, '[^a]: Its source.', file);
  config.pages[0].sources.find(s => s.files === 'book/modules/*.md').footnotes = true;
  const page = await inspectPage(config, url);
  assert.equal(page.info.find(s => s.file === file).options.footnotes, true);
  node(page, 'A claim.', file);
  await store.save({ url, files: page.files, changes: [{ id: node(page, 'Its source.', file).id, text: 'Its source, checked.' }] });
  assert.match(await read(file), /A claim\.\[\^a\]\n\n\[\^a\]: Its source, checked\.\n$/);
  const fresh = await inspectPage(config, url);
  await assert.rejects(store.save({ url, files: fresh.files, changes: [{ id: node(fresh, 'A claim.', file).id, text: 'A claim.[^a] Twice.' }] }), /formatting/, 'a reference typed into an inline edit is refused like other markup');
});


test('History keeps what was saved, what a request started from and named moments, and writes no source', async t => {
  const { dir, config, store, read } = await setup(t);
  const state = path.join(dir, '.state');
  const versions = new PageVersions(config, state, new SharedDrafts(config, state));
  assert.deepEqual(await versions.list(url).then(l => [l.versions, l.current]), [[], true]);
  // A request begins: the page as it found it is kept, once per request, labelled with what was asked.
  const before = await versions.checkpoint(url, 'req-1', 'Tighten   the opening', undefined);
  assert.equal(before.source, 'checkpoint'); assert.equal(before.label, 'Before “Tighten the opening”');
  assert.equal((await versions.checkpoint(url, 'req-1', 'Tighten the opening')).n, before.n);
  assert.equal(await versions.checkpoint(url, '', 'no id'), null);
  // A save: a version of what was saved, which differs, and nothing when nothing changed.
  const page = await inspectPage(config, url);
  await store.save({ url, files: page.files, changes: [{ id: node(page, 'October').id, text: 'November' }] });
  const saved = await versions.saved(url);
  assert.deepEqual([saved.source, saved.updated, saved.keys], ['save', 1, ['book/modules/01-two.md']]);
  assert.equal(await versions.saved(url), null);
  const named = (await versions.name(url, '  Sent to the editor ')).version;
  assert.deepEqual([named.n, named.label, named.named], [saved.n, 'Sent to the editor', true]);
  await assert.rejects(versions.name(url, ' '), /Name the version/);
  const listed = await versions.list(url);
  assert.deepEqual(listed.versions.map(v => v.n), [saved.n, before.n]);
  assert.equal(listed.current, true);
  assert.deepEqual(listed.restorable.sort(), ['book/modules/01-two.md', 'book/modules/02-decisions.md', 'content.md']);
  // Reading an earlier version gives back only files the editor can put back whole, and changes nothing on disk.
  const old = await versions.read(url, before.n);
  assert.equal(old.data.files['book/modules/01-two.md'], CHAPTER_ONE);
  assert.equal(old.data.files['book/specs/01-table.json'], undefined);
  assert.ok((await read('book/modules/01-two.md')).includes('**November**'));
  await assert.rejects(versions.read(url, 99), /no longer kept/);
  await assert.rejects(versions.read(url, 'x'), /no longer kept/);
  // An edit on disk since: the latest version is no longer the present.
  await writeFile(path.join(dir, 'book/modules/02-decisions.md'), CHAPTER_TWO + '\nAdded.\n');
  assert.equal((await versions.list(url)).current, false);
});

test('a picture the agent writes into the text as a data: URI is kept as an image file, or refused', async t => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const live = { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 }, chat: { appServer: ['/bin/false'], workspace: 'work' } };
  const file = 'book/modules/01-two.md';
  const run = async extra => {
    const { dir, config, store } = await setup(t, { ...live, ...extra });
    const home = process.env.HOME; process.env.HOME = dir; t.after(() => { process.env.HOME = home; });
    const state = path.join(config.root, '.state');
    const chat = new Chat(new AgentRunner(store, state), state, null, 1);
    const { turn, finish } = await working(chat, url);
    const page = `${pageKey(config.pages[0])}:main@1`;
    const edit = replace => chat.agent('edit', { page, edits: [{ file, find: 'has grown', replace, reason: 'A chart' }] });
    return { dir, turn, finish, edit };
  };
  const kept = await run({ assets: { dir: 'assets', url: 'assets/' } });
  assert.deepEqual((await kept.edit(`has grown ![The chart](data:image/png;base64,${png})`)).results, ['made: it is on the owner’s page now']);
  const [written] = kept.turn.proposals.map(p => p.replace);
  assert.match(written, /^has grown !\[The chart\]\(assets\/the-chart-[0-9a-f]{8}\.png\)$/);
  assert.ok((await stat(path.join(kept.dir, written.match(/\((assets\/[^)]+)\)/)[1]))).size > 0);
  // Not a picture this page can keep: nothing is written to the draft.
  assert.match((await kept.edit('has grown ![x](data:image/png;base64,AAAA)')).results[0], /^refused: that data: URI is not a picture/);
  await kept.finish();
  const none = await run({ assets: false });
  assert.match((await none.edit(`has grown ![The chart](data:image/png;base64,${png})`)).results[0], /^refused: a picture cannot be written into the text as a data: URI/);
  assert.equal(none.turn.proposals.length, 0);
  await none.finish();
});

test('dropped images attach to feedback work items and to chat turns, validated by magic bytes', async t => {
  const { config, store } = await setup(t, { agent: { preset: 'command', command: [process.execPath, '-e', 'let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>{const m=JSON.parse(s.slice(s.indexOf("{")));process.stdout.write(JSON.stringify({summary:"saw "+(m.attachments?.length||0)+" image(s)",edits:[]}));});'], timeout: 30 } });
  const state = path.join(config.root, '.state');
  const work = new PageWork(config, state);
  const item = await work.create(url, {
    destination: 'inbox',
    brief: 'Use this mockup instead',
    evidence: { route: '/notes/', attachments: [{ name: 'mockup.png', data: `data:image/png;base64,${PNG.toString('base64')}` }] },
  });
  assert.equal(item.from.evidence.attachments.length, 1);
  assert.match(item.brief, /Attached image: mockup\.png/);
  const ev = await work.screenshot(url, { id: item.id });
  assert.equal(ev.attachments.length, 1);
  assert.match(ev.attachments[0].image, /^data:image\/png;base64,/);
  await assert.rejects(work.create(url, { destination: 'inbox', brief: 'Bad', evidence: { attachments: [{ name: 'bad.png', data: Buffer.from('<svg>').toString('base64') }] } }), /Only PNG/);

  const chat = new Chat(new AgentRunner(store, state), state);
  t.after(() => chat.close());
  const turn = await chat.send(url, { message: '', files: ['book/modules/01-two.md'], attachments: [{ name: 'ref.png', data: `data:image/png;base64,${PNG.toString('base64')}` }] });
  assert.equal(turn.user, 'See the attached image.');
  assert.equal(turn.attachments.length, 1);
  const got = await chat.attachment(url, { id: turn.attachments[0].id });
  assert.equal(got.name, 'ref.png');
  assert.match(got.image, /^data:image\/png;base64,/);
  await assert.rejects(chat.send(url, { message: 'bad', files: ['book/modules/01-two.md'], attachments: [{ name: 'bad.png', data: Buffer.from('not an image').toString('base64') }] }), /Only PNG/);
});

test('a page set up for it is printed to a PDF from its saved build; any other page is refused', async t => {
  const plain = await setup(t);
  await assert.rejects(printPdf(plain.config, url), /PDF export is not set up/);
  const { dir, config } = await setup(t, { pdf: { name: 'The Report, v2' }, serve: { dir: 'site', path: '/report/' } });
  await writeFile(path.join(dir, 'site/index.html'), '<!doctype html><style>@page { size: Letter; } section { break-after: page; }</style><section>One</section><section>Two</section><p>Three</p>');
  const made = await printPdf(config, url);
  assert.equal(made.name, 'the-report-v2.pdf');
  const bytes = Buffer.from(made.data, 'base64');
  assert.equal(bytes.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.deepEqual([made.bytes, made.pages], [bytes.length, 3]);
});
