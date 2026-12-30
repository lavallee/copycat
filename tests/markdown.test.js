import { test } from 'node:test';
import assert from 'node:assert/strict';
import markdown from '../src/markdown.js';

const source = `---
description: A dek: with a colon.
kicker: report
---

# The page title

## A **bold** heading and *italic*

Read [the docs](https://example.test/docs) today, with \`code\`
and a second line.

- first item
2. ordered item

> quoted one
> quoted two

<!-- figure: 01-chart -->

::: html
<details class="method"><summary>How &amp; why</summary>
<p><b>Windows.</b> The text&rsquo;s window.</p>
<style>.x { color: red }</style>
</details>
:::

| Measure | Value |
|---|---:|
| Stories **told** | 12 |
| a \\| b | 3 |
`;
const options = { title: true, frontmatter: ['description'] };

test('maps every rendered text run to its exact source span', () => {
  const nodes = markdown.nodes(source, options);
  const seen = nodes.map(n => [n.kind, n.blockType, n.text, source.slice(n.start, n.end)]);
  assert.deepEqual(seen, [
    ['front', 'front', 'A dek: with a colon.', 'A dek: with a colon.'],
    ['title', 'title', 'The page title', 'The page title'],
    ['markdown', 'heading', 'A ', 'A '],
    ['markdown', 'heading', 'bold', 'bold'],
    ['markdown', 'heading', ' heading and ', ' heading and '],
    ['markdown', 'heading', 'italic', 'italic'],
    ['markdown', 'paragraph', 'Read ', 'Read '],
    ['markdown', 'paragraph', 'the docs', 'the docs'],
    ['markdown', 'paragraph', ' today, with ', ' today, with '],
    ['code', 'paragraph', 'code', 'code'],
    ['markdown', 'paragraph', ' and a second line.', '\nand a second line.'],
    ['markdown', 'li', 'first item', 'first item'],
    ['markdown', 'li', 'ordered item', 'ordered item'],
    ['markdown', 'quote', 'quoted one quoted two', 'quoted one\n> quoted two'],
    ['html', 'directive', 'How & why', 'How &amp; why'],
    ['html', 'directive', 'Windows.', 'Windows.'],
    ['html', 'directive', ' The text’s window.'.trim(), 'The text&rsquo;s window.'],
    ['markdown', 'table', 'Measure', 'Measure'],
    ['markdown', 'table', 'Value', 'Value'],
    ['markdown', 'table', 'Stories ', 'Stories '],
    ['markdown', 'table', 'told', 'told'],
    ['markdown', 'table', '12', '12'],
    ['markdown', 'table', '3', '3'],
  ]);
});

test('figure markers, style and code are not text; unknown front matter keys are ignored', () => {
  const { blocks } = markdown.parse(source, options);
  assert.ok(blocks.some(b => b.type === 'figure' && b.name === '01-chart'));
  assert.ok(!markdown.nodes(source, options).some(n => n.text.includes('color') || n.text === 'report'));
});

test('a link whose URL holds emphasis characters leaves its block read-only', () => {
  const text = 'See [the_page](https://example.test/a_b) and _this_.\n';
  assert.equal(markdown.nodes(text).length, 0);
});

test('without the title option the first heading is an ordinary heading', () => {
  const nodes = markdown.nodes('# Title\n\nBody.\n');
  assert.deepEqual(nodes.map(n => n.blockType), ['heading', 'paragraph']);
});

test('locates a quote selected across markup and line breaks', () => {
  const found = markdown.locate(source, 'the docs today, with code and a second', options);
  assert.equal(source.slice(found.start, found.end), 'the docs](https://example.test/docs) today, with `code`\nand a second');
  const twice = 'Same words.\n\nSame words.\n';
  assert.deepEqual(markdown.locate(twice, 'Same words', {}), { ambiguous: 2 });
  const chosen = markdown.locate(twice, 'Same words', {}, { before: 'Same words.' });
  assert.equal(chosen.start, 13);
});

test('line diff hunks can be reverted one at a time', () => {
  const before = 'a\nb\nc\nd\ne';
  const after = 'a\nB\nc\nd\nE\nf';
  const segments = markdown.diffLines(before, after);
  assert.equal(segments.filter(s => !s.same).length, 2);
  assert.equal(markdown.joinDiff(segments), after);
  assert.equal(markdown.joinDiff(segments, new Set([0])), 'a\nb\nc\nd\nE\nf');
  assert.equal(markdown.joinDiff(segments, new Set([0, 1])), before);
});

test('footnotes are read only when asked for: references as runs, definitions as blocks, numbered by first reference', () => {
  const text = 'Lead[^b] text and **bold[^a]** with `[^a]` and [^zz].\n\n| A | B |\n|---|---|\n| x[^b] | y |\n\n[^a]: First *note*\ncarries on.\n[^b]: Second.\nNot a note.\n\n```\n[^zz]: in code\n```\n';
  const off = markdown.parse(text).blocks;
  assert.deepEqual(off.map(b => b.type), ['paragraph', 'table', 'paragraph', 'code'], 'without the option the definitions are one ordinary paragraph');
  assert.ok(off[0].runs.every(r => !r.footnote) && off[0].runs[0].text.startsWith('Lead[^b] text'));
  const { blocks } = markdown.parse(text, { footnotes: true });
  assert.deepEqual(blocks.map(b => [b.type, b.label, text.slice(b.start, b.end)]), [
    ['paragraph', undefined, 'Lead[^b] text and **bold[^a]** with `[^a]` and [^zz].'], ['table', undefined, '| A | B |\n|---|---|\n| x[^b] | y |'],
    ['footnote', 'a', '[^a]: First *note*\ncarries on.'], ['footnote', 'b', '[^b]: Second.\nNot a note.'], ['code', undefined, '```\n[^zz]: in code\n```']]);
  const refs = blocks[0].runs.filter(r => r.footnote);
  assert.deepEqual(refs.map(r => [r.label, text.slice(r.start, r.end), r.marks.join()]), [['b', '[^b]', ''], ['a', '[^a]', 'strong']], 'a label with no definition, and one inside code, stay text');
  assert.equal(blocks[0].runs.at(-1).text, ' and [^zz].');
  assert.deepEqual(markdown.noteOrder(blocks), ['b', 'a']); assert.deepEqual(markdown.noteLabels(text), ['a', 'b']);
  const nodes = markdown.nodes(text, { footnotes: true }).filter(n => n.blockType === 'footnote');
  assert.deepEqual(nodes.map(n => [n.text, text.slice(n.start, n.end)]), [['First ', 'First '], ['note', 'note'], [' carries on.', '\ncarries on.'], ['Second. Not a note.', 'Second.\nNot a note.']]);
  // Labels defined outside the text being parsed (a container's contents) are given by name.
  assert.equal(markdown.parse('Inside[^b].', { footnotes: ['b'] }).blocks[0].runs.filter(r => r.footnote).length, 1);
  assert.equal(markdown.parse('Inside[^b].', { footnotes: true }).blocks[0].runs.filter(r => r.footnote).length, 0);
  assert.deepEqual(markdown.parse('[^e]:\n\nUsed[^e].', { footnotes: true }).blocks.map(b => [b.type, b.runs.length]), [['footnote', 0], ['paragraph', 3]]);
});


test('a very long line parses: an image pasted as a data: URI does not overflow the stack', () => {
  const uri = 'data:image/png;base64,' + 'iVBORw0KGgo'.repeat(40000);   // 440,000 characters on one line
  const long = `Before.\n\n![A diagram](${uri})\nwith a second line.\n\nAfter.\n\n- item ${'x'.repeat(200000)}\n`;
  const { blocks } = markdown.parse(long);
  assert.equal(blocks.length, 4);
  assert.equal(long.slice(blocks[2].start, blocks[2].end), 'After.');
});
