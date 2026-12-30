// Pages built by Artoo with a source map (artoo-sourcemap/1): text is mapped block by block.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, rm, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { loadPage, SourceStore, mapPageName } from '../src/source.js';
import { ReviewStore } from '../src/review.js';

const sha = text => createHash('sha256').update(text).digest('hex');
const base = 'http://127.0.0.1:9/report/';
const chapter = '## A finding\n\nSame words.\n\nOther words.\n\nSame words.\n\n<!-- figure: one -->\n';
const intro = '---\ndescription: The dek.\n---\n\n# The title\n\nIntro text.\n';
const spec = JSON.stringify({ form: 'bars', title: 'Figure title', rows: [] });

async function setup(t, { stale = false } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-map-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'book/modules'), { recursive: true });
  await mkdir(path.join(dir, 'book/specs'), { recursive: true });
  await mkdir(path.join(dir, 'work'), { recursive: true });
  await writeFile(path.join(dir, 'content.md'), intro);
  await writeFile(path.join(dir, 'book/modules/01-one.md'), chapter);
  await writeFile(path.join(dir, 'book/specs/one.json'), spec);
  const map = {
    contract: 'artoo-sourcemap/1',
    files: { 'content.md': sha(intro), 'book/modules/01-one.md': stale ? 'old' : sha(chapter), 'book/specs/one.json': sha(spec) },
    evidence: { projection: 'work/provenance.json' },
    pages: {
      'index.html': { blocks: [
        { id: 'a1', kind: 'title', file: 'content.md', lines: [5, 5] },
        { id: 'a2', kind: 'dek', file: 'content.md', lines: [2, 2] },
        { id: 'a3', kind: 'paragraph', file: 'content.md', lines: [7, 7] }] },
      '01-one.html': { evidence: ['Q1'], blocks: [
        { id: 'a1', kind: 'title', file: 'book/modules/01-one.md', lines: [1, 1] },
        { id: 'a2', kind: 'paragraph', file: 'book/modules/01-one.md', lines: [3, 3], evidence: { claims: ['C1'], sources: ['F1'] } },
        { id: 'a3', kind: 'paragraph', file: 'book/modules/01-one.md', lines: [5, 5] },
        { id: 'a4', kind: 'paragraph', file: 'book/modules/01-one.md', lines: [7, 7] },
        { id: null, kind: 'block:html', file: 'book/specs/one.json', lines: null }] },
    },
  };
  await writeFile(path.join(dir, 'work/artoo-sourcemap.json'), JSON.stringify(map));
  const config = { root: dir, pages: [{ name: 'Report', url: `${base}index.html`, selector: 'main.article', serve: { dir: 'site', path: '/report/' },
    conflicts: 'file', sourcemap: 'work/artoo-sourcemap.json', comments: 'book/comments.json',
    status: { file: 'book/status.json', rendered: 'site/index.html' },
    sources: [
      { file: 'content.md', markdown: true, title: true, frontmatter: ['description'], scope: 'main.article', sourceView: true, status: true },
      { files: 'book/modules/*.md', markdown: true, scope: '#chapter-{stem}', sourceView: true, status: true, renderedRevision: true },
      { files: 'book/specs/*.json', jsonText: { overrides: 'book/figure-text.json' }, scope: 'figure[data-spec="{stem}"]', within: '.fig-title' },
    ] }] };
  return { dir, config, store: new SourceStore(config, path.join(dir, '.state')) };
}
const scopeOf = (page, node) => page.groups[node.g].scope;

test('page names come from the served path', () => {
  const page = { serve: { path: '/report/' } };
  assert.equal(mapPageName(page, `${base}`), 'index.html');
  assert.equal(mapPageName(page, `${base}01-one.html`), '01-one.html');
});

test('each page carries only the files it shows, each run scoped to its block', async t => {
  const { config } = await setup(t);
  const front = await loadPage(config, `${base}index.html`, { host: true });
  assert.deepEqual(Object.keys(front.files).sort(), ['content.md']);
  assert.equal(scopeOf(front, front.nodes.find(n => n.text === 'The title')), '[data-artoo-src="a1"]');
  assert.equal(scopeOf(front, front.nodes.find(n => n.text === 'The dek.')), '[data-artoo-src="a2"]');
  assert.equal(front.mapped.elsewhere['book/modules/01-one.md'].page, '01-one.html');

  const one = await loadPage(config, `${base}01-one.html`, { host: true });
  assert.ok(!('content.md' in one.files) && 'book/specs/one.json' in one.files);
  // Text repeated in two blocks is still editable: each copy has its own block.
  const same = one.nodes.filter(n => n.text === 'Same words.');
  assert.deepEqual(same.map(n => scopeOf(one, n)), ['[data-artoo-src="a2"]', '[data-artoo-src="a4"]']);
  assert.equal(scopeOf(one, one.nodes.find(n => n.text === 'A finding')), '[data-artoo-src="a1"]');
  assert.equal(scopeOf(one, one.nodes.find(n => n.text === 'Figure title')), 'figure[data-spec="one"]');
  assert.equal(one.sources.find(s => s.file === 'book/modules/01-one.md').mapped, true);
});

test('a file changed since the build falls back to scope matching', async t => {
  const { config } = await setup(t, { stale: true });
  const one = await loadPage(config, `${base}01-one.html`, { host: true });
  assert.equal(one.sources.find(s => s.file === 'book/modules/01-one.md').mapped, false);
  assert.ok(!one.nodes.some(n => n.text === 'Same words.'));  // duplicates refused again
  assert.equal(scopeOf(one, one.nodes.find(n => n.text === 'Other words.')), '#chapter-01-one');
});

test('saving a mapped block writes the right occurrence', async t => {
  const { dir, config, store } = await setup(t);
  const one = await loadPage(config, `${base}01-one.html`, { host: true });
  const second = one.nodes.filter(n => n.text === 'Same words.')[1];
  await store.save({ url: `${base}01-one.html`, files: one.files, changes: [{ id: second.id, text: 'Changed words.' }] }, { host: true });
  assert.equal(await readFile(path.join(dir, 'book/modules/01-one.md'), 'utf8'), chapter.replace(/Same words\.\n\n<!--/, 'Changed words.\n\n<!--'));
});

test('a lock checks the built revision in the map; comments on other pages say where', async t => {
  const { config, store } = await setup(t);
  const review = new ReviewStore(store);
  const one = await loadPage(config, `${base}01-one.html`, { host: true });
  const revision = one.files['book/modules/01-one.md'];
  const locked = await review.status(`${base}01-one.html`, { file: 'book/modules/01-one.md', status: 'locked', revision }, { host: true });
  assert.equal(locked.status, 'locked');
  await review.comment(`${base}01-one.html`, { op: 'add', text: 'Check this', quote: 'Other words.', file: 'book/modules/01-one.md' }, { host: true });
  const elsewhere = await review.comments(`${base}index.html`, { host: true });
  assert.deepEqual(elsewhere.comments[0].anchor, { state: 'elsewhere', page: '01-one.html' });
  const here = await review.comments(`${base}01-one.html`, { host: true });
  assert.equal(here.comments[0].anchor.state, 'exact');

  const stale = await setup(t, { stale: true });
  const page = await loadPage(stale.config, `${base}01-one.html`, { host: true });
  await assert.rejects(new ReviewStore(stale.store).status(`${base}01-one.html`,
    { file: 'book/modules/01-one.md', status: 'locked', revision: page.files['book/modules/01-one.md'] }, { host: true }), /older version/);
});
