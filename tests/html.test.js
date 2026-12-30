// The HTML source adapter (extension/html.js, src/source.js): exact offsets, escaping by
// context, entity round trips, the refusals, attribute edits, malformed files left alone,
// the structural edits a deck uses, and the shared draft and agent on an HTML file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, readdir, rm, cp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import H from '../src/html.js';
import { loadPage, SourceStore, htmlNodes, hash } from '../src/source.js';
import { SharedDrafts } from '../src/draft.js';
import { deckSlide, deckBrief } from '../src/deck.js';

const url = 'https://owned.test/deck/';
const DECK = `<!doctype html>
<html><head><title>Deck &amp; title</title><style>p { color: red; } /* <p>not text</p> */</style></head>
<body class="deck-root">
<header class="deck-bar"><span class="deck-who">Outside the stage</span></header>
<main class="deck-stage" data-deck>
<section class="deck-slide" data-act="Opening" data-short="Title &amp; more">
  <div class="deck-inner">
    <h1>Fish &amp; chips&nbsp;cost&mdash;more</h1>
    <p class="deck-lede">A plain
      paragraph with <strong>bold words</strong> and <a href="https://example.com/?a=1&copy=2">a link</a>.</p>
    <img src="a.png" alt="A boat" title='Seen "from" the pier'>
  </div>
</section>
<section class="deck-slide" data-act="Opening" data-short="Second">
  <div class="deck-inner">
    <ul>
      <li>First point</li>
      <li>Second point</li>
    </ul>
    <figure class="deck-figure"><svg viewBox="0 0 10 10"><text x="1" y="2">Axis label</text><rect class="bar"/></svg></figure>
    <script>const notText = "<b>never</b>";</script>
    <aside class="deck-notes"><b>Speaker note</b><p>Say it slowly.</p></aside>
  </div>
</section>
</main>
<script src="lib/artoo-deck/deck.js"></script>
</body></html>
`;
const spec = { file: 'site/index.html', html: true, scope: 'main.deck-stage', attributes: ['data-short', 'data-act', 'alt', 'title', 'href'], svgText: '.deck-figure', live: true };
async function setup(t, source = DECK, extra = {}, page = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-html-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'index.html'), source);
  const config = { root: dir, pages: [{ url, name: 'Deck', selector: 'main.deck-stage', deck: true, conflicts: 'file', sources: [{ ...spec, file: 'index.html', ...extra }], ...page }] };
  return { dir, config, store: new SourceStore(config, path.join(dir, '.state')), page: await loadPage(config, url), read: () => readFile(path.join(dir, 'index.html'), 'utf8') };
}
const flat = text => text.replace(/[ \t\n]+/g, ' ').trim();
const node = (page, text) => page.nodes.find(n => flat(n.text) === text) || assert.fail(`no node reads ${text}`);

test('every text run is offered with its exact offsets, and nothing else', () => {
  const nodes = htmlNodes(DECK, spec);
  const texts = nodes.filter(n => n.kind === 'htmltext').map(n => flat(n.text));
  assert.deepEqual(texts, ['Fish & chips cost—more', 'A plain paragraph with', 'bold words', 'and', 'a link', '.', 'First point', 'Second point', 'Speaker note', 'Say it slowly.']);
  for (const n of nodes) assert.equal(H.decode(DECK.slice(n.start, n.end), n.kind === 'htmlattr').text, n.text, 'the span is the text');
  // Script, style, the title, text outside the scope and SVG that is not <text> are not offered.
  for (const never of ['never', 'not text', 'color', 'Deck & title', 'Outside the stage']) assert.ok(!nodes.some(n => n.text.includes(never)), never);
  // SVG <text> inside the figure the config names is, as text with no place on the page's own flow.
  assert.deepEqual(nodes.filter(n => n.kind === 'svgtext').map(n => [n.text, n.hidden]), [['Axis label', true]]);
  assert.equal(htmlNodes(DECK, { ...spec, svgText: undefined }).some(n => n.kind === 'svgtext'), false);
  // Only the four attributes that may be configured are, and only where they are.
  assert.deepEqual(nodes.filter(n => n.kind === 'htmlattr').map(n => `${n.element}.${n.attr}=${n.text}`),
    ['section.data-act=Opening', 'section.data-short=Title & more', 'img.alt=A boat', 'img.title=Seen "from" the pier', 'section.data-act=Opening', 'section.data-short=Second']);
  assert.equal(htmlNodes(DECK, { ...spec, attributes: undefined }).some(n => n.kind === 'htmlattr'), false);
  // Each run says where the browser will find it.
  assert.equal(nodes.find(n => n.text === 'bold words').scope, 'body > main:nth-of-type(1) > section:nth-of-type(1) > div:nth-of-type(1) > p:nth-of-type(1) > strong:nth-of-type(1)');
  assert.equal(htmlNodes(DECK, { ...spec, exclude: '.deck-notes, ul' }).some(n => /point|slowly|Speaker/.test(n.text)), false);
});

test('an edit is written escaped for text, and every other byte is kept', async t => {
  const { page, store, read, dir } = await setup(t);
  const target = node(page, 'A plain paragraph with');
  const saved = await store.save({ url, files: page.files, changes: [{ id: target.id, text: 'A plain\n      paragraph <script>alert(1)</script> & "more" with ' }] });
  const after = await read();
  const expected = DECK.replace('A plain\n      paragraph with ', 'A plain\n      paragraph &lt;script&gt;alert(1)&lt;/script&gt; &amp; "more" with ');
  assert.equal(after, expected, 'only the run changed; its line break and indentation are untouched');
  assert.ok(!/<script>alert/.test(after));
  assert.ok(saved.page.nodes.some(n => n.text.includes('<script>alert(1)</script> & "more"')), 'it reads back as the words typed');
  const receipt = JSON.parse(await readFile(path.join(dir, '.state/history', saved.id, 'receipt.json'), 'utf8'));
  assert.equal(receipt.files[0].beforeHash, hash(DECK));
  assert.equal(await readFile(path.join(dir, '.state/history', saved.id, '0.before'), 'utf8'), DECK);
});

test('entities outside the changed characters keep their spelling', async t => {
  const { page, store, read } = await setup(t);
  const title = node(page, 'Fish & chips cost—more');
  await store.save({ url, files: page.files, changes: [{ id: title.id, text: 'Fish & chips cost—less' }] });
  assert.ok((await read()).includes('<h1>Fish &amp; chips&nbsp;cost&mdash;less</h1>'));
  assert.equal(H.patchText('a &amp; b &lt; c', 'a & b < c'), 'a &amp; b &lt; c', 'no change, no rewrite');
  assert.equal(H.patchText('a &amp; b', 'a &amp; b'), 'a &amp;amp; b', 'a typed "&amp;" is five characters, not an ampersand');
  assert.equal(H.patchText('caf&eacute;s &amp; bars', 'cafés & pubs'), 'caf&eacute;s &amp; pubs');
  assert.equal(H.patchText('x &#128512; y', 'x 😀 z'), 'x &#128512; z', 'a character outside the BMP is one unit');
  assert.equal(H.patchText('one two', 'one two'), 'one two', 'a no-break space the browser typed is a space');
  assert.equal(H.decode('AT&T &notanentity; &amp').text, 'AT&T ¬anentity; &');
});

test('attribute edits are escaped for the attribute and its quotes', async t => {
  const { page, store, read } = await setup(t);
  const short = page.nodes.find(n => n.attr === 'data-short' && n.text === 'Title & more'), alt = page.nodes.find(n => n.attr === 'alt');
  const title = page.nodes.find(n => n.attr === 'title');
  await store.save({ url, files: page.files, changes: [{ id: short.id, text: 'Say "hi" <now> & go' }, { id: alt.id, text: 'A boat at the pier' }, { id: title.id, text: `It's "seen" from the pier` }] });
  const after = await read();
  assert.ok(after.includes('data-short="Say &quot;hi&quot; &lt;now&gt; &amp; go"'));
  assert.ok(after.includes('alt="A boat at the pier"'));
  assert.ok(after.includes(`title='It&#39;s "seen" from the pier'`), 'a single-quoted value keeps its quotes');
  assert.ok(after.includes('href="https://example.com/?a=1&copy=2"'), 'an attribute that was not edited is not touched');
  assert.equal(H.attrValue(after, H.find(after, H.parse(after), 'a')[0], 'href'), 'https://example.com/?a=1&copy=2', '&copy= in an address is not an entity');
  assert.equal(H.shape(after), H.shape(DECK));
});

test('refusals: stale file, unknown node, empty text, repeated text without a place, formatting', async t => {
  const { page, store, read, dir } = await setup(t);
  const target = node(page, 'First point');
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: target.id, text: '   ' }] }), /between 1 and 50,000/);
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: 'nope', text: 'x' }] }), /no longer maps uniquely/);
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: target.id, text: 'x', runs: [{ text: 'x', bold: true, italic: false }] }] }), /Formatting is not supported/);
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: target.id, text: 'x', start: 3 }] }), /Unexpected edit fields/);
  await writeFile(path.join(dir, 'index.html'), DECK.replace('Second point', 'Changed outside'));
  await assert.rejects(store.save({ url, files: page.files, changes: [{ id: target.id, text: 'Mine' }] }), /source changed/i);
  assert.ok((await read()).includes('Changed outside'));
  assert.ok(!(await readdir(path.join(dir, '.state')).catch(() => [])).includes('history'), 'nothing was written');
});

test('malformed HTML is left byte for byte, and maps by scope instead of by position', async t => {
  const bad = '<main class="deck-stage" data-deck><section class="deck-slide"><div><p>Twice</p></span></b>\n<p>Twice<p>Once only<br>and on <i>oops</div></section>\n<p>Tail &amp text <unclosed';
  const tree = H.parse(bad);
  assert.equal(tree.uncertain, true);
  const { page, store, read } = await setup(t, bad);
  assert.ok(page.groups.every(g => g.scope === 'main.deck-stage'), 'no positions are claimed in a file that cannot be followed');
  assert.ok(!page.nodes.some(n => n.text === 'Twice'), 'text that appears twice in the scope is not offered');
  const once = node(page, 'Once only');
  await store.save({ url, files: page.files, changes: [{ id: once.id, text: 'Once <only> here' }] });
  assert.equal(await read(), bad.replace('Once only', 'Once &lt;only&gt; here'));
  // An edit that would change the markup is refused whole.
  assert.throws(() => { if (H.shape('<p>a</p>') !== H.shape('<p>a<b>x</b></p>')) throw new Error('shape differs'); }, /shape differs/);
  for (const text of ['', '<', '<<<>>>', '<p', '<!-- never closed', '</p></p>', '<a href="x', '<svg><text>x', '\u0000<p>x']) assert.doesNotThrow(() => { H.parse(text); H.runs(text, {}); H.shape(text); });
});

test('offsets survive odd but legal markup', () => {
  const text = '<DIV Class=box data-x = "1"  hidden><P>One<P>Two<br/>three <img src=a.png alt=pic > four</DIV><!-- c --><svg viewBox="0 0 1 1"><foreignObject><p>In</p></foreignObject><path d="M0 0"/></svg><textarea><p>raw</p></textarea>';
  const tree = H.parse(text), div = tree.root.children[0];
  assert.equal(tree.uncertain, false);
  assert.deepEqual(div.attrs.map(a => [a.name, text.slice(a.valueStart, a.valueEnd), a.quote]), [['class', 'box', ''], ['data-x', '1', '"'], ['hidden', '', null]]);
  const [one, two] = H.elements(div);
  assert.equal(text.slice(one.start, one.end), '<P>One'); assert.equal(one.implied, true);
  assert.equal(text.slice(two.openEnd, two.closeStart), 'Two<br/>three <img src=a.png alt=pic > four');
  assert.deepEqual(H.runs(text, {}).nodes.map(n => n.text.trim()), ['One', 'Two', 'three', 'four', 'In'], 'textarea and plain SVG are not text; foreignObject is HTML again');
  // Rows written straight into a table sit in the <tbody> a browser supplies, which has no characters of its own.
  const table = '<table>\n<tr><th>A</th></tr>\n<tr><td>One</td><td>Two</td></tr>\n</table>', rows = H.parse(table).root.children[0];
  assert.deepEqual(H.elements(rows).map(el => [el.name, !!el.ghost, table.slice(el.start, el.openEnd)]), [['tbody', true, '']]);
  assert.deepEqual(H.elements(H.elements(rows)[0]).map(el => el.name), ['tr', 'tr']);
  assert.deepEqual(H.leaves(table, H.parse(table).root).map(l => `${l.kind}:${l.node.name}`), ['block:th', 'block:td', 'block:td'], 'cells are edited in place');
  assert.equal(H.moveChild(table, H.elements(H.parse(table).root.children[0])[0], 1, 0).text, '<table>\n<tr><td>One</td><td>Two</td></tr>\n<tr><th>A</th></tr>\n</table>');
  assert.equal(H.setAttr(text, div, 'class', 'a "b"').slice(0, 28), '<DIV Class="a &quot;b&quot;"');
  assert.ok(H.setAttr(text, div, 'data-new', 'v').startsWith('<DIV Class=box data-x = "1"  hidden data-new="v">'));
  assert.equal(H.setAttr(text, div, 'data-x', null).slice(0, 22), '<DIV Class=box  hidden');
});

test('selectors: the subset a source may use, and a clear refusal of the rest', () => {
  const text = '<main class="deck-stage" data-deck><section id="s1" class="deck-slide a"><div class="deck-inner"><p>x</p></div></section></main>';
  const tree = H.parse(text), hits = selector => H.find(text, tree, selector).map(el => el.name);
  assert.deepEqual(hits('main.deck-stage'), ['main']); assert.deepEqual(hits('[data-deck] > section.a.deck-slide'), ['section']);
  assert.deepEqual(hits('#s1 p, main'), ['main', 'p']); assert.deepEqual(hits('main > p'), []); assert.deepEqual(hits('section[id="s1"] .deck-inner'), ['div']);
  assert.throws(() => H.compile('p:first-child'), /Unsupported selector/);
  assert.throws(() => htmlNodes(text, { file: 'x.html', scope: 'main + p' }), /simple selectors/);
});

test('split, join, bold, italic, link: by offset, inside the block only', () => {
  const text = '<div class="deck-inner">\n    <p class="lede" id="one">Alpha <strong>beta gamma</strong> delta.</p>\n    <ul>\n      <li>First</li>\n      <li>Second</li>\n    </ul>\n    <h2>Title</h2>\n</div>';
  const at = (needle, plus = 0) => text.indexOf(needle) + plus;
  // Enter in plain text: two paragraphs, the id not repeated, the indentation kept.
  let r = H.split(text, at('delta'));
  assert.equal(r.text, text.replace('Alpha <strong>beta gamma</strong> delta.</p>', 'Alpha <strong>beta gamma</strong></p>\n    <p class="lede">delta.</p>'));
  assert.equal(r.text.slice(r.caret, r.caret + 6), 'delta.');
  // Enter inside bold words: the bold is closed and reopened.
  r = H.split(text, at('gamma'));
  assert.ok(r.text.includes('<p class="lede" id="one">Alpha <strong>beta</strong></p>\n    <p class="lede"><strong>gamma</strong> delta.</p>'));
  // Enter in a list item makes an item; at the end of a heading it makes a paragraph.
  r = H.split(text, at('First', 5));
  assert.ok(r.text.includes('<li>First</li>\n      <li></li>\n      <li>Second</li>'));
  assert.equal(r.text.slice(r.caret - 4, r.caret + 5), '<li></li>');
  r = H.split(text, at('Title', 5));
  assert.ok(r.text.includes('<h2>Title</h2>\n    <p></p>\n</div>'));
  assert.ok(H.split(text, at('<ul>', 4)).error, 'not inside a paragraph');
  // Backspace at the start of an item joins it to the one before; Delete at its end, to the next.
  r = H.join(text, at('Second'), -1);
  assert.ok(r.text.includes('<ul>\n      <li>FirstSecond</li>\n    </ul>')); assert.equal(r.text.slice(r.caret, r.caret + 6), 'Second');
  assert.equal(H.join(text, at('First', 5), 1).text, r.text);
  assert.equal(H.join(text, at('First'), -1).error, null, 'the first item has nothing before it');
  assert.equal(H.join(text, at('Alpha'), -1).text, undefined);
  // An emptied block with nothing to join is taken out with its line.
  const emptied = text.replace('<h2>Title</h2>', '<p></p>');
  r = H.join(emptied, emptied.indexOf('<p></p>') + 3, -1);
  assert.equal(r.text, text.replace('\n    <h2>Title</h2>', '')); assert.equal(r.removed, true);
  // Bold on plain words, off again on the same words; italic across a whole bold stretch.
  r = H.wrap(text, at('Alpha'), at('Alpha', 5), 'strong');
  assert.ok(r.text.includes('<strong>Alpha</strong> <strong>beta gamma</strong>')); assert.equal(r.text.slice(r.from, r.to), 'Alpha');
  assert.equal(H.wrap(r.text, r.from, r.to, 'strong').text, text);
  assert.equal(H.wrap(text, at('beta'), at('beta', 4), 'strong').text, text.replace('<strong>beta gamma</strong>', 'beta gamma'), 'inside bold: the bold comes off');
  r = H.wrap(text, at('beta'), at('gamma', 5), 'em');
  assert.ok(r.text.includes('<strong><em>beta gamma</em></strong>'));
  assert.match(H.wrap(text, at('Alpha'), at('beta', 2), 'em').error, /across the edge/);
  assert.match(H.wrap(text, at('Alpha'), at('First', 2), 'em').error, /inside one paragraph/);
  // A link is an <a href> with the address escaped; given again it changes the address, emptied it comes off.
  r = H.wrap(text, at('delta'), at('delta', 5), 'a', 'https://example.com/?a=1&b="2"');
  assert.ok(r.text.includes('<a href="https://example.com/?a=1&amp;b=&quot;2&quot;">delta</a>.'));
  const again = H.wrap(r.text, r.from, r.to, 'a', 'https://example.org/');
  assert.ok(again.text.includes('<a href="https://example.org/">delta</a>'));
  assert.equal(H.wrap(again.text, again.from, again.to, 'a', '').text, text);
});

test('blocks and slides move, go and arrive as whole pieces, with their whitespace', async () => {
  const text = await readFile('tests/fixtures/deck/site/index.html', 'utf8'), tree = H.parse(text);
  assert.equal(tree.uncertain, false);
  const deck = H.slides(text, tree, 'main.deck-stage');
  assert.deepEqual(deck.slides.map(s => `${s.act}/${s.short}`), ['Opening/Title', 'Evidence/What changed', 'Evidence/Limits', 'Evidence/Ridership', 'Decision/The ask']);
  assert.deepEqual(deck.slides.map(s => !!s.notes), [false, false, false, false, true]);
  const names = t => H.slides(t, H.parse(t), 'main.deck-stage').slides.map(s => s.short);
  const moved = H.moveChild(text, deck.stage, 4, 1).text;
  assert.deepEqual(names(moved), ['Title', 'The ask', 'What changed', 'Limits', 'Ridership']);
  assert.equal(H.moveChild(moved, H.slides(moved, H.parse(moved), 'main.deck-stage').stage, 1, 4).text, text, 'and back, byte for byte');
  assert.deepEqual(names(H.removeChild(text, deck.stage, 0).text), ['What changed', 'Limits', 'Ridership', 'The ask']);
  assert.equal(H.removeChild(text, deck.stage, 2).text.length, text.length - (deck.slides[2].end - deck.slides[1].end));
  const added = H.insertChild(text, deck.stage, 1, '<section class="deck-slide" data-act="Opening" data-short="New">\n  <div class="deck-inner">\n    <h2>New</h2>\n  </div>\n</section>');
  assert.deepEqual(names(added.text), ['Title', 'New', 'What changed', 'Limits', 'Ridership', 'The ask']);
  assert.ok(added.text.slice(added.caret).startsWith('<section class="deck-slide" data-act="Opening" data-short="New">'));
  const last = H.insertChild(text, deck.stage, 99, '<section class="deck-slide" data-short="End"></section>');
  assert.deepEqual(names(last.text).at(-1), 'End');
  // A list item moves within its list; the rest of the slide does not change.
  const list = H.find(text, tree, 'ul')[0], item = H.moveChild(text, list, 2, 0);
  assert.ok(item.text.includes('<ul>\n      <li>Complaints were about weather &amp; shelter, not the boat.</li>\n      <li>Ridership rose'));
  assert.equal(item.text.length, text.length);
  // What a slide offers: paragraphs and items to split, labels, the figure shown as built.
  const kinds = H.leaves(text, deck.slides[3].node).map(l => `${l.kind}:${l.node.name}`);
  assert.deepEqual(kinds, ['block:p', 'block:h2', 'opaque:svg', 'block:p']);
  assert.deepEqual(H.leaves(text, deck.slides[2].node).map(l => `${l.kind}:${l.node.name}`), ['block:p', 'block:h2', 'inline:b', 'block:p', 'inline:b', 'block:p']);
  assert.deepEqual(H.blocks(text, deck.slides[4]).map(b => b.node.name), ['p', 'h2', 'div', 'p', 'aside', 'b', 'p']);
  // Rendered words are found in the file across markup and entities.
  const found = H.locate(text, 'every month after the timetable change.');
  assert.equal(text.slice(found.start, found.end), 'every month after <strong>the timetable change</strong>.');
  assert.equal(H.locate(text, 'weather & shelter').end - H.locate(text, 'weather & shelter').start, 'weather &amp; shelter'.length);
  assert.equal(H.locate(text, 'not in the deck'), null);
});

test('a deck is drafted whole on the server, saved byte for byte, and guarded', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-deck-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await cp('tests/fixtures/deck', dir, { recursive: true });
  const file = 'site/index.html', original = (await readFile(path.join(dir, file), 'utf8')).replace(/\n/g, '\r\n');
  await writeFile(path.join(dir, file), original);   // CRLF throughout: a whole-file save must not rewrite line endings
  const config = { root: dir, pages: [{ url, name: 'Deck', selector: 'main.deck-stage', deck: true, conflicts: 'file', sources: [{ file, html: true, live: true, scope: 'main.deck-stage' }] }] };
  const store = new SourceStore(config, path.join(dir, '.state')), drafts = new SharedDrafts(config, path.join(dir, '.state'));
  const page = await loadPage(config, url);
  assert.equal(page.deck, true); assert.equal(page.features.shared, true);
  assert.deepEqual(page.sources.map(s => [s.file, s.kind, s.live, s.sourceView, s.label]), [[file, 'html', true, true, 'Slides']]);
  // Served, the file is one page of the site: another HTML page beside it is not the deck.
  const served = { root: dir, pages: [{ ...config.pages[0], url: undefined, serve: { dir: 'site', path: '/deck/' } }] };
  assert.equal((await loadPage(served, 'http://127.0.0.1:1/deck/index.html', { host: true })).nodes.length > 20, true);
  assert.equal((await loadPage(served, 'http://127.0.0.1:1/deck/', { host: true })).sources.length, 1);
  const beside = await loadPage(served, 'http://127.0.0.1:1/deck/walkthrough.html', { host: true });
  assert.deepEqual([beside.nodes.length, beside.sources.length, beside.features.shared], [0, 0, false]);
  const opened = await drafts.open(url, { file, session: 'a' });
  assert.equal(opened.text, original);
  const at = original.indexOf('lower cost');
  const changed = await drafts.change(url, { file, session: 'a', rev: opened.rev, splices: [{ at, remove: 5, insert: 'higher' }] });
  assert.deepEqual(changed.results, ['made']);
  const draft = original.replace('lower cost', 'higher cost');
  // The owner's save states the revision reviewed; the file gets the draft and nothing else.
  await assert.rejects(drafts.save(store, { url, files: page.files, sources: { [file]: draft }, shared: { file, rev: 0 } }), /changed while you were reviewing/);
  const saved = await drafts.save(store, { url, files: page.files, sources: { [file]: draft }, shared: { file, rev: changed.rev } });
  assert.equal(await readFile(path.join(dir, file), 'utf8'), draft);
  assert.equal(draft.split('\r\n').length, original.split('\r\n').length);
  assert.equal((await drafts.poll(url, { file, session: 'a', rev: changed.rev })).dirty, false);
  const receipt = JSON.parse(await readFile(path.join(dir, '.state/history', saved.id, 'receipt.json'), 'utf8'));
  assert.deepEqual([receipt.files[0].whole, receipt.files[0].beforeHash], [true, hash(original)]);
  // A draft that no longer holds the deck's slides is refused, and the file stays.
  await assert.rejects(store.save({ url, files: saved.page.files, sources: { [file]: '<p>Oops</p>' } }), /no longer hold the deck’s slides/);
  assert.equal(await readFile(path.join(dir, file), 'utf8'), draft);
  // What the agent is told about the slide in view.
  const slide = deckSlide(config.pages[0], { [file]: draft }, { slide: 4, quote: 'ignored' });
  assert.deepEqual([slide.number, slide.of, slide.act, slide.short, slide.hasNote], [5, 5, 'Decision', 'The ask', true]);
  assert.ok(slide.source.startsWith('<section class="deck-slide" data-act="Decision"') && slide.source.endsWith('</section>'));
  assert.match(deckBrief(slide), /^<current_slide file="site\/index.html" number="5" of="5" act="Decision" short="The ask">/);
  assert.equal(deckSlide(config.pages[0], { [file]: draft }, { slide: 9 }), null);
  assert.equal(deckSlide({ ...config.pages[0], deck: false }, { [file]: draft }, { slide: 1 }), null);
});
