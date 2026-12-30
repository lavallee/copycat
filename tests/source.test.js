import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { extract, loadPage, SourceStore } from '../src/source.js';

const url = 'https://owned.test/article/';
async function setup(t, source = 'export const Page = () => <article><p>Hello &amp; welcome.</p><p>Read <a href="/docs">the docs</a> today.</p><Demo caption="A caption." /></article>;') {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const config = { root: dir, pages: [{ url, selector: 'article', sources: [{ file: 'page.tsx', jsx: true }] }] };
  await writeFile(path.join(dir, 'page.tsx'), source);
  return { dir, config, store: new SourceStore(config, path.join(dir, '.state')), page: await loadPage(config, url) };
}
test('matches JSX rendered text and preserves link boundaries', async t => {
  const { page } = await setup(t);
  assert.deepEqual(page.nodes.map(n => n.text), ['Hello & welcome.', 'Read ', 'the docs', ' today.', 'A caption.']);
});
test('safe JSX encoding, multiple files, receipts and a second save', async t => {
  const { dir, page, store } = await setup(t);
  const text = 'A "quote", {braces}, <script> & \\ paths';
  const saved = await store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, text }, { id: page.nodes[4].id, text: 'New caption.' }] });
  const source = await readFile(path.join(dir, 'page.tsx'), 'utf8');
  assert.ok(source.includes('href="/docs"'));
  assert.ok(!source.includes('<script>'));
  assert.equal(saved.page.nodes.find(n => n.text === text).kind, 'jsx');
  const caption = saved.page.nodes.find(n => n.text === 'New caption.');
  assert.ok(caption);
  await store.save({ url, files: saved.page.files, changes: [{ id: caption.id, text: 'Another caption.' }] });
  const receipt = JSON.parse(await readFile(path.join(dir, '.state/history', saved.id, 'receipt.json'), 'utf8'));
  assert.equal(receipt.changes.length, 2);
  assert.ok((await readFile(path.join(dir, '.state/history', saved.id, '0.before'), 'utf8')).includes('Hello &amp; welcome.'));
});
test('stale whole-file revision prevents overwrite', async t => {
  const { dir, page, store } = await setup(t);
  await writeFile(path.join(dir, 'page.tsx'), 'export const Page = () => <p>Another editor.</p>;');
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, text: 'Overwrite' }] }), /source changed/);
  assert.ok((await readFile(path.join(dir, 'page.tsx'), 'utf8')).includes('Another editor.'));
});
test('invalid changes do not partially apply', async t => {
  const { dir, page, store } = await setup(t);
  const before = await readFile(path.join(dir, 'page.tsx'), 'utf8');
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, text: 'Valid' }, { id: 'invented', text: 'Invalid' }] }));
  assert.equal(await readFile(path.join(dir, 'page.tsx'), 'utf8'), before);
});
test('repeated source text is excluded, and unregistered pages refused', async t => {
  const { page, config } = await setup(t, 'const Page = () => <article><p>Duplicate.</p><p>Duplicate.</p></article>');
  assert.equal(page.nodes.length, 0);
  await assert.rejects(loadPage(config, 'https://other.test/article/'), /not connected/);
});
test('concurrent saves serialize; stale second save cannot clobber first', async t => {
  const { page, store } = await setup(t);
  const request = text => ({ url, files: page.files, changes: [{ id: page.nodes[0].id, text }] });
  const result = await Promise.allSettled([store.save(request('First')), store.save(request('Second'))]);
  assert.equal(result[0].status, 'fulfilled');
  assert.equal(result[1].status, 'rejected');
});
test('record scoping excludes slugs, dates and other articles', () => {
  const source = 'const notes = [{slug:"ours",title:"Our title",date:"Today",deck:"Our deck"},{slug:"other",title:"Other title"}]';
  assert.deepEqual(extract(source, { file: 'notes.ts', record: 'ours', fields: ['title', 'deck'] }).map(n => n.text), ['Our title', 'Our deck']);
});
test('saved text stays editable on the still-published version through alias chains', async t => {
  const { page, store } = await setup(t);
  const first = await store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, text: 'First revision.' }] });
  const node = first.page.nodes.find(n => n.text === 'First revision.');
  const second = await store.save({ url, files: first.page.files, changes: [{ id: node.id, text: 'Second revision.' }] });
  const alias = second.page.aliases.find(a => a.text === 'Hello & welcome.');
  assert.equal(second.page.nodes.find(n => n.id === alias.id).text, 'Second revision.');
});
test('symlink escape is refused', async t => {
  const { dir, config } = await setup(t);
  const outside = await mkdtemp(path.join(os.tmpdir(), 'copycat-outside-'));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await writeFile(path.join(outside, 'private.tsx'), '<p>Private</p>');
  await mkdir(path.join(dir, 'linkdir'));
  await symlink(path.join(outside, 'private.tsx'), path.join(dir, 'linkdir/page.tsx'));
  config.pages[0].sources[0].file = 'linkdir/page.tsx';
  await assert.rejects(loadPage(config, url), /outside/);
});

// ---- paragraph insertion and bold/italic for editable JSX text (from the earlier line's 0.5 and 0.6)
test('a paragraph is inserted at the parsed boundary of its anchor, and found again beside it', async t => {
  const source = 'const Page=()=> <article>\n  <p>Introduction.</p>\n  <h2 id="higher">The agent</h2>\n  <p>Details.</p>\n</article>';
  const { store, page, dir } = await setup(t, source);
  const heading = page.nodes.find(n => n.text === 'The agent');
  assert.equal(heading.insertion.tag, 'h2');
  const paragraph = 'You can let the agent take on a larger change while you work through the details yourself.';
  const saved = await store.save({ url, files: page.files, changes: [{ type: 'insertBefore', id: heading.id, text: paragraph, draftId: 'draft:abc-1' }] });
  const after = await readFile(path.join(dir, 'page.tsx'), 'utf8');
  assert.ok(after.includes('<p>{' + JSON.stringify(paragraph) + '}</p>\n  <h2 id="higher">The agent</h2>'));
  assert.ok(saved.page.nodes.some(n => n.text === 'The agent'));
  assert.ok(!saved.page.aliases.some(a => a.text === 'The agent'));
  assert.equal(saved.page.insertions.length, 1);
  const inserted = saved.page.nodes.find(n => n.id === saved.page.insertions[0].id);
  assert.equal(inserted.text, paragraph);
  assert.equal(saved.page.insertions[0].anchorId, saved.page.nodes.find(n => n.text === 'The agent').id);
  const edited = await store.save({ url, files: saved.page.files, changes: [{ id: inserted.id, text: 'A more precise paragraph.' }] });
  assert.equal(edited.page.nodes.find(n => n.id === edited.page.insertions[0].id).text, 'A more precise paragraph.');
});
test('insertions preserve links, escape JSX and are saved together with replacements', async t => {
  const { store, page, dir } = await setup(t);
  const text = 'A new paragraph with <script>, {braces} and "quotes".';
  const saved = await store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, text: 'A revised intro.' }, { id: page.nodes[1].id, type: 'insertAfter', text }] });
  const after = await readFile(path.join(dir, 'page.tsx'), 'utf8');
  assert.ok(after.includes('<a href="/docs">the docs</a> today.</p>\n<p>{'));
  assert.ok(!after.includes('<script>')); assert.ok(saved.page.nodes.some(n => n.text === text));
  const receipt = JSON.parse(await readFile(path.join(dir, '.state/history', saved.id, 'receipt.json'), 'utf8'));
  assert.equal(receipt.edits.length, 1); assert.equal(receipt.insertions.length, 1);
  assert.equal(saved.count, 2);
});
test('unsafe parents, one place used twice, text that would not map, and client offsets cannot write', async t => {
  const { store, page, dir } = await setup(t);
  const before = await readFile(path.join(dir, 'page.tsx'), 'utf8');
  for (const changes of [
    [{ id: page.nodes[4].id, type: 'insertBefore', text: 'No.' }],                       // a caption attribute has no paragraph
    [{ id: page.nodes[0].id, type: 'insertBefore', text: 'Hello & welcome.' }],          // the same words as an existing paragraph
    [{ id: page.nodes[1].id, type: 'insertBefore', text: 'First.' }, { id: page.nodes[2].id, type: 'insertBefore', text: 'Second.' }], // two at one boundary
    [{ id: page.nodes[0].id, type: 'insertBefore', text: 'No.', start: 0 }],             // a source offset from the client
    [{ id: page.nodes[0].id, type: 'insertBefore', text: 'No.', draftId: '../x' }],
    [{ id: page.nodes[0].id, type: 'insertInside', text: 'No.' }],
  ]) { await assert.rejects(store.save({ url, files: page.files, changes })); assert.equal(await readFile(path.join(dir, 'page.tsx'), 'utf8'), before); }
  assert.equal(extract('const P=()=> <h2>Root heading.</h2>', { file: 'root.tsx', jsx: true })[0].insertion, undefined);
  assert.equal(extract('const P=()=> <ul><li><h2>List heading.</h2></li></ul>', { file: 'list.tsx', jsx: true })[0].insertion, undefined);
});
test('an added paragraph is followed through edits, even when its former wording is used again', async t => {
  const { store, page } = await setup(t, 'const P=()=> <article><h2>Anchor heading.</h2></article>');
  const first = await store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, type: 'insertBefore', text: 'Original added paragraph.' }] });
  const added = first.page.nodes.find(n => n.text === 'Original added paragraph.'), heading = first.page.nodes.find(n => n.text === 'Anchor heading.');
  const second = await store.save({ url, files: first.page.files, changes: [{ id: added.id, text: 'Renamed added paragraph.' }, { id: heading.id, type: 'insertAfter', text: 'Original added paragraph.' }] });
  assert.deepEqual(second.page.insertions.map(i => second.page.nodes.find(n => n.id === i.id).text), ['Renamed added paragraph.', 'Original added paragraph.']);
});
test('bold and italic are saved as strong and em and stay one mapped, editable run', async t => {
  const { applyStyle } = await import('../src/formatting.js');
  const { store, page, dir } = await setup(t);
  const node = page.nodes[0];
  assert.equal(node.canFormat, true); assert.equal(page.nodes.find(n => n.kind === 'attribute').canFormat, undefined);
  let runs = applyStyle(node.text, undefined, 'Hello', 'bold'); runs = applyStyle(node.text, runs, 'welcome', 'italic');
  const saved = await store.save({ url, files: page.files, changes: [{ id: node.id, text: node.text, runs }] });
  const source = await readFile(path.join(dir, 'page.tsx'), 'utf8');
  assert.ok(source.includes('<span data-copycat-rich="1"><strong>{"Hello"}</strong>{" & "}<em>{"welcome"}</em>{"."}</span>'));
  assert.ok(source.includes('href="/docs"'));
  const rich = saved.page.nodes.find(n => n.text === node.text);
  assert.deepEqual(rich.runs, runs); assert.equal(saved.page.nodes.length, page.nodes.length);
  assert.ok(!saved.page.aliases.some(a => a.text === node.text));
  // A plain edit from a client that knows nothing of runs keeps the formatting of phrases still there.
  const reworded = await store.save({ url, files: saved.page.files, changes: [{ id: rich.id, text: 'Hello and welcome, all.' }] });
  const kept = reworded.page.nodes.find(n => n.text === 'Hello and welcome, all.');
  assert.deepEqual(kept.runs.filter(r => r.bold || r.italic), [{ text: 'Hello', bold: true, italic: false }, { text: 'welcome', bold: false, italic: true }]);
  const cleared = await store.save({ url, files: reworded.page.files, changes: [{ id: kept.id, text: kept.text, runs: [{ text: kept.text, bold: false, italic: false }] }] });
  assert.equal(cleared.page.nodes.find(n => n.text === kept.text).runs, undefined);
  assert.ok((await readFile(path.join(dir, 'page.tsx'), 'utf8')).includes('<p>{"Hello and welcome, all."}</p>'));
});
test('formatted text keeps source escaping and repeated words; unsafe formatting payloads are refused', async t => {
  const { store, page, dir } = await setup(t);
  const text = 'agent and agent <script> {x}';
  const runs = [{ text: 'agent', bold: true, italic: false }, { text: ' and agent <script> {x}', bold: false, italic: false }];
  const saved = await store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, text, runs }] });
  assert.deepEqual(saved.page.nodes.find(n => n.text === text).runs, runs);
  const before = await readFile(path.join(dir, 'page.tsx'), 'utf8');
  assert.ok(!before.includes('<script>'));
  const id = saved.page.nodes[0].id;
  for (const bad of [[{ text, bold: true, italic: false, offset: 0 }], [{ text, bold: true, italic: false, html: '<b>' }], [{ text: 'other words', bold: true, italic: false }], 'bold'])
    await assert.rejects(store.save({ url, files: saved.page.files, changes: [{ id, text, runs: bad }] }));
  await assert.rejects(store.save({ url, files: saved.page.files, changes: [{ id: saved.page.nodes.find(n => n.kind === 'attribute').id, text: 'Caption', runs: [{ text: 'Caption', bold: true, italic: false }] }] }), /source field/);
  assert.equal(await readFile(path.join(dir, 'page.tsx'), 'utf8'), before);
  // A span that carries anything but strings, strong and em is ordinary JSX: its text stays separately editable.
  const mixed = extract('const P=()=> <p><span data-copycat-rich="1">{"One "}<a href="/x">two</a></span></p>', { file: 'm.tsx', jsx: true });
  assert.deepEqual(mixed.map(n => [n.text, n.runs]), [['One ', undefined], ['two', undefined]]);
  // Text inside existing emphasis keeps the markup it has.
  assert.equal(extract('const P=()=> <p><em>Already styled.</em></p>', { file: 'e.tsx', jsx: true })[0].canFormat, undefined);
});
test('a new paragraph may carry formatting, and Markdown text refuses runs', async t => {
  const { store, page, dir } = await setup(t);
  const text = 'A bold start to a new paragraph.';
  await store.save({ url, files: page.files, changes: [{ id: page.nodes[0].id, type: 'insertAfter', text, runs: [{ text: 'A bold start', bold: true, italic: false }, { text: ' to a new paragraph.', bold: false, italic: false }] }] });
  assert.ok((await readFile(path.join(dir, 'page.tsx'), 'utf8')).includes('<p><span data-copycat-rich="1"><strong>{"A bold start"}</strong>{" to a new paragraph."}</span></p>'));
  await writeFile(path.join(dir, 'note.md'), '# Title\n\nPlain words here.\n');
  store.config.pages[0].sources.push({ file: 'note.md', markdown: true, scope: 'article' });
  const again = await store.page(url), md = again.nodes.find(n => n.text === 'Plain words here.');
  await assert.rejects(store.save({ url, files: again.files, changes: [{ id: md.id, text: md.text, runs: [{ text: md.text, bold: true, italic: false }] }] }), /Formatting is not supported/);
  await assert.rejects(store.save({ url, files: again.files, changes: [{ id: md.id, type: 'insertAfter', text: 'New.' }] }), /does not support inserting/);
});
