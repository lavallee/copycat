import ts from 'typescript';
import { decodeHTML } from 'entities';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, rename, mkdir, realpath, rm, readdir, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import markdown from './markdown.js';
import html from './html.js';
import { validateRuns, retainRuns, styled } from './formatting.js';
import { effectiveStrings, readOverrides, writeOverrides } from './figure-text.js';
import { INCLUDE_KEY, includedNames, includedFile } from './includes.js';
import { pageAssets } from './assets.js';

export const hash = value => createHash('sha256').update(value).digest('hex');
export const normalize = value => value.replace(/\s+/g, ' ').trim();
export class Problem extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const ABSENT = 'absent';

// JSX removes indentation at line boundaries but preserves spaces within a line.
function jsxText(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  let last = 0;
  lines.forEach((line, i) => { if (/[^ \t]/.test(line)) last = i; });
  return decodeHTML(lines.map((line, i) => {
    let value = line.replace(/\t/g, ' ');
    if (i) value = value.replace(/^ +/, '');
    if (i < lines.length - 1) value = value.replace(/ +$/, '');
    return value && i < last ? value + ' ' : value;
  }).join(''));
}

// Bold and italic in editable JSX text. Copycat writes formatted text as one element it can
// read back whole, <span data-copycat-rich="1">, holding only string expressions, <strong>
// and <em>; anything else inside it and the span is ordinary JSX again.
function richText(node, ast) {
  if (!ts.isJsxElement(node) || node.openingElement.tagName.getText(ast) !== 'span') return null;
  const attrs = node.openingElement.attributes.properties;
  if (attrs.length !== 1 || attrs[0].name?.getText(ast) !== 'data-copycat-rich' || !attrs[0].initializer
    || !ts.isStringLiteral(attrs[0].initializer) || attrs[0].initializer.text !== '1') return null;
  let text = '';
  const runs = [];
  const read = (children, styles = []) => {
    for (const child of children) {
      if (ts.isJsxText(child) && !child.getText(ast).trim()) continue;
      if (ts.isJsxExpression(child) && child.expression && ts.isStringLiteral(child.expression)) {
        const value = child.expression.text;
        text += value; runs.push({ text: value, bold: styles.includes('bold'), italic: styles.includes('italic') });
      } else if (ts.isJsxElement(child) && child.openingElement.attributes.properties.length === 0 && ['strong', 'em'].includes(child.openingElement.tagName.getText(ast))) {
        if (!read(child.children, [...styles, child.openingElement.tagName.getText(ast) === 'strong' ? 'bold' : 'italic'])) return false;
      } else return false;
    }
    return true;
  };
  if (!read(node.children)) return null;
  try { return { text, runs: validateRuns(text, runs) }; } catch { return null; }
}
const jsxLiteral = text => JSON.stringify(text).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
function formattedJSX(text, runs) {
  if (!styled(runs)) return `{${jsxLiteral(text)}}`;
  const content = validateRuns(text, runs).map(run => {
    let part = `{${jsxLiteral(run.text)}}`;
    if (run.italic) part = `<em>${part}</em>`;
    if (run.bold) part = `<strong>${part}</strong>`;
    return part;
  }).join('');
  return `<span data-copycat-rich="1">${content}</span>`;
}

export function extract(source, spec) {
  const ast = ts.createSourceFile(spec.file, source, ts.ScriptTarget.Latest, true,
    spec.jsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  if (ast.parseDiagnostics.length) throw new Problem(`Cannot parse ${spec.file}. Fix its syntax first.`, 409);
  const result = [];
  const tag = element => element.openingElement.tagName.getText(ast);
  const add = (node, text, kind, start = node.getStart(ast), runs) => {
    if (!normalize(text)) return;
    const extra = {};
    if (kind === 'jsx') {
      // A paragraph may be added before or after the <p> or heading this text is in, when
      // that element sits directly in a plain container: the boundary is the parser's.
      let element = node.parent;
      while (element && !(ts.isJsxElement(element) && /^(p|h[1-6])$/.test(tag(element)))) element = element.parent;
      const container = element?.parent;
      if (element && (ts.isJsxFragment(container) || (ts.isJsxElement(container) && /^(article|section|div|main|aside|blockquote)$/.test(tag(container)))))
        extra.insertion = { start: element.getStart(ast), end: element.end, tag: tag(element) };
      // Text already inside an emphasis element keeps the markup it has.
      let inside = false;
      for (let up = node.parent; up; up = up.parent) if (ts.isJsxElement(up) && ['strong', 'em', 'b', 'i'].includes(tag(up))) inside = true;
      if (!inside) extra.canFormat = true;
      if (runs && styled(runs)) extra.runs = runs;
    }
    result.push({ id: hash(`${spec.file}:${start}:${text}`).slice(0, 24), file: spec.file,
      start, end: node.end, text, kind, ...extra });
  };
  const visit = node => {
    if (spec.jsx) {
      const rich = richText(node, ast);
      if (rich) { add(node, rich.text, 'jsx', node.getStart(ast), rich.runs); return; }
      if (ts.isJsxText(node)) add(node, jsxText(source.slice(node.pos, node.end)), 'jsx', node.pos);
      if (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent) && node.expression && ts.isStringLiteral(node.expression))
        add(node, node.expression.text, 'jsx');
      if (ts.isJsxAttribute(node) && ['caption', 'title', 'alt', 'description'].includes(node.name.text)
        && node.initializer && ts.isStringLiteral(node.initializer))
        add(node.initializer, decodeHTML(node.initializer.text), 'attribute');
      if (ts.isJsxAttribute(node) && ['caption', 'title', 'alt', 'description'].includes(node.name.text)
        && node.initializer && ts.isJsxExpression(node.initializer)
        && node.initializer.expression && ts.isStringLiteral(node.initializer.expression))
        add(node.initializer, node.initializer.expression.text, 'attribute');
    } else if (ts.isObjectLiteralExpression(node)) {
      const record = node.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(ast) === 'slug');
      if (record && ts.isStringLiteral(record.initializer) && record.initializer.text === spec.record) {
        for (const p of node.properties) {
          if (!ts.isPropertyAssignment(p) || !spec.fields.includes(p.name.getText(ast))) continue;
          const collect = n => {
            if (ts.isStringLiteral(n)) add(n, n.text, 'string');
            else if (ts.isArrayLiteralExpression(n)) n.elements.forEach(collect);
          };
          collect(p.initializer);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return result;
}

// ---------------------------------------------------------------- field formats
// A field whose page shows its value differently from how the file stores it. The page's
// text is what binds and what a person or the agent edits; the file keeps its own form. A
// value that does not read in the shown form is refused in words naming that form.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const FIELD_FORMATS = {
  // 2026-11-23 is shown "November 23, 2026".
  'date-long': {
    show(stored) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(stored);
      if (!m) return null;
      const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const date = new Date(Date.UTC(year, month - 1, day));
      return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? `${MONTHS[month - 1]} ${day}, ${year}` : null;
    },
    store(shown) {
      const m = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/.exec(normalize(shown));
      const month = m ? MONTHS.findIndex(name => name.toLowerCase() === m[1].toLowerCase()) : -1;
      const stored = month >= 0 ? `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}` : '';
      if (!stored || FIELD_FORMATS['date-long'].show(stored) === null) throw new Problem(`Write the date as a month, day and year, like “November 23, 2026”.`);
      return stored;
    },
  },
};
// A TOML source's keys: "table.key", or { key, format } for a value shown in another form.
const tomlKeys = spec => (spec.toml || []).map(k => {
  const field = typeof k === 'string' ? { key: k } : k;
  if (!field || typeof field.key !== 'string') throw new Problem(`${spec.file}: each "toml" entry is "table.key" or { "key", "format" }.`, 500);
  if (field.format && !Object.hasOwn(FIELD_FORMATS, field.format)) throw new Problem(`${spec.file}: "${field.key}" has the format "${field.format}", which Copycat does not know (it knows ${Object.keys(FIELD_FORMATS).join(', ')}).`, 500);
  return field;
});

// ---------------------------------------------------------------- TOML string fields
// Only single-line basic strings (key = "value") under a [table] header are mapped.
export function tomlNodes(source, spec) {
  const keys = tomlKeys(spec);
  const out = [];
  let table = '';
  let offset = 0;
  for (const line of source.split('\n')) {
    const header = /^\s*\[([A-Za-z0-9_.-]+)\]\s*(#.*)?$/.exec(line);
    if (header) table = header[1];
    const pair = /^(\s*)([A-Za-z0-9_-]+)(\s*=\s*)"((?:[^"\\]|\\.)*)"\s*(#.*)?$/.exec(line);
    if (pair) {
      const key = table ? `${table}.${pair[2]}` : pair[2];
      const field = keys.find(k => k.key === key);
      if (field) {
        let text = null;
        try { text = JSON.parse(`"${pair[4]}"`); } catch { /* an escape JSON cannot read stays read-only */ }
        // A value that cannot be shown in its format stays read-only, like one JSON cannot read.
        if (text && field.format) text = FIELD_FORMATS[field.format].show(text);
        const start = offset + pair[1].length + pair[2].length + pair[3].length + 1;
        if (text && normalize(text)) out.push({ id: hash(`${spec.file}:${start}:${text}`).slice(0, 24), file: spec.file,
          start, end: start + pair[4].length, text, kind: 'toml', key, ...(field.format ? { format: field.format } : {}) });
      }
    }
    offset += line.length + 1;
  }
  return out;
}

export async function safePath(root, file) {
  // An included document (docs/includes.md) lives where the catalogue says, not under the root.
  if (typeof file === 'string' && file.startsWith(INCLUDE_KEY)) {
    const entry = await includedFile(file.slice(INCLUDE_KEY.length));
    if (!entry) throw new Problem(`The include "${file.slice(INCLUDE_KEY.length)}" is not a document in the include catalogue.`, 404);
    return realpath(entry.path);
  }
  const base = await realpath(root);
  const target = await realpath(path.resolve(base, file));
  if (!target.startsWith(base + path.sep)) throw new Problem('Source file is outside the configured repository.', 403);
  return target;
}
// A writable path that may not exist yet: its directory must already be inside the root.
async function targetPath(root, file) {
  try { return await safePath(root, file); }
  catch (error) {
    if (error.code !== 'ENOENT' || file.startsWith(INCLUDE_KEY)) throw error;
    const base = await realpath(root);
    const dir = await realpath(path.resolve(base, path.dirname(file)));
    if (dir !== base && !dir.startsWith(base + path.sep)) throw new Problem('Source file is outside the configured repository.', 403);
    return path.join(dir, path.basename(file));
  }
}
async function readOptional(root, file) {
  try { return await readFile(await safePath(root, file), 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

// ---------------------------------------------------------------- page registry
const canonicalPath = pathname => /\/[^/]*\.[^/]+$/.test(pathname) ? pathname : pathname.replace(/\/?$/, '/');
const pageUrls = page => [page.url, ...(page.urls || [])].filter(Boolean);
export function findPage(config, url, { host = false } = {}) {
  let u;
  try { u = new URL(url); } catch { throw new Problem('Invalid page URL.'); }
  const pathname = canonicalPath(u.pathname);
  const wanted = u.origin + pathname;
  let page = config.pages.find(p => pageUrls(p).some(candidate => {
    const c = new URL(candidate);
    return c.origin + canonicalPath(c.pathname) === wanted;
  }));
  if (!page && host) {
    page = config.pages.filter(p => p.serve && pathname.startsWith(p.serve.path))
      .sort((a, b) => b.serve.path.length - a.serve.path.length)[0];
  }
  if (page) return page;
  // Any other page of an owned site (docs/feedback.md): it opens for feedback (capture, file,
  // hand off, check) with nothing mapped to edit. A site is named in the server's config by
  // its origin and, optionally, the paths under it that are owned.
  const site = !host && (config.sites || []).find(s => {
    try {
      const owned = Array.isArray(s.hosts) ? hostMatches(u.hostname, s.hosts) : new URL(s.origin).origin === u.origin;
      return owned && ['http:', 'https:'].includes(u.protocol) && (!Array.isArray(s.paths) || s.paths.some(prefix => typeof prefix === 'string' && canonicalPath(u.pathname).startsWith(prefix)));
    } catch { return false; }
  });
  if (!site) throw new Problem('This page is not connected. Add it, or its site, to copycat.local.json first.', 404);
  return sitePage(site, wanted);
}
/**
 * Whether a page's host is one a site owns: an exact name (or address), or a name under a
 * "*.domain" pattern (not the domain itself, which has its own pattern). Any port.
 */
export function hostMatches(hostname, patterns) {
  const name = String(hostname || '').toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  return patterns.some(p => typeof p === 'string' && (name === p.toLowerCase() || (p.startsWith('*.') && name.endsWith(p.slice(1).toLowerCase()))));
}
// One page object per page of a site, so that whatever keys on a page (its key, its builds)
// sees the same one each time.
const sitePages = new Map();
function sitePage(site, url) {
  const key = `${site.name || site.origin}\0${url}`;
  if (!sitePages.has(key)) sitePages.set(key, { name: `${site.name || (site.origin ? new URL(site.origin).host : new URL(url).host)} · ${new URL(url).pathname}`, url, selector: site.selector || 'body', sources: [],
    conflicts: 'file', site: site.name || site.origin || new URL(url).host, feedback: true, ...(site.root ? { root: site.root } : {}), ...(site.dispatch ? { dispatch: site.dispatch } : {}),
    ...(site.repo ? { repo: site.repo } : {}) });
  return sitePages.get(key);
}
export const pageRoot = (config, page) => page.root || config.root;
const kindOf = spec => spec.markdown ? 'markdown' : spec.html ? 'html' : spec.toml ? 'toml' : spec.jsonText ? 'json' : 'code';
// A file whose draft is whole text held by the server and shared (src/draft.js): a live
// Markdown source, or a live HTML source (a deck, whose source is the page itself).
export const sharedSource = s => !!s.live && !!s.sourceView && (s.kind === 'markdown' || s.kind === 'html');
// ---------------------------------------------------------------- HTML sources
// "html": true registers a hand-authored HTML file. Its text runs are read by the model in
// extension/html.js, each with its exact span; `attributes` lists the attributes offered
// (of data-short, data-act, alt, title), `svgText` the elements whose SVG <text> is.
const HTML_ATTRIBUTES = ['data-short', 'data-act', 'alt', 'title'];
const htmlOptions = spec => ({ scope: spec.scope, exclude: spec.exclude, svgText: spec.svgText,
  attributes: (Array.isArray(spec.attributes) ? spec.attributes : []).filter(name => HTML_ATTRIBUTES.includes(name)) });
export function htmlNodes(source, spec) {
  let found;
  try { found = html.runs(source, htmlOptions(spec)); } catch (error) { throw new Problem(`${spec.file}: ${error.message}. An HTML source takes simple selectors (tag, .class, #id, [attr]).`, 500); }
  return found.nodes.map(n => ({ id: hash(`${spec.file}:${n.start}:${n.kind}:${n.text}`).slice(0, 24), file: spec.file, ...n }));
}
// In-place edits written at their spans, escaped for text or attribute. Typed text never
// becomes markup, so the file's elements and attributes must come out exactly as they were.
function prepareHtml(before, edits, spec) {
  const list = edits.map(edit => {
    const text = edit.node.kind === 'htmlattr' ? normalize(edit.text) : edit.text.replace(/\r\n?/g, '\n');
    if (!normalize(text)) throw new Problem('Text must not be empty.');
    edit.after = text;
    return { start: edit.node.start, end: edit.node.end, kind: edit.node.kind, quote: edit.node.quote, text };
  });
  const after = html.applyEdits(before, list);
  if (html.shape(after) !== html.shape(before)) throw new Problem(`The edit would change the markup of ${spec.file}. Nothing was saved.`, 409);
  const check = html.runs(after, htmlOptions(spec)).nodes;
  for (const edit of edits) if (!check.some(n => n.kind === edit.node.kind && html.loose(n.text) === html.loose(edit.after)))
    throw new Problem(`The edit would break ${spec.file}. Nothing was saved.`, 409);
  return after;
}
const markdownOptions = (spec, page) => ({ title: !!spec.title, frontmatter: spec.frontmatter || [], figureMarker: page.figureMarker, ...(spec.footnotes === true ? { footnotes: true } : {}) });

async function expandSources(root, page) {
  const out = [];
  const concrete = (spec, file) => {
    const stem = path.posix.basename(file).replace(/\.[^.]+$/, '');
    const fill = value => typeof value === 'string' ? value.replaceAll('{stem}', stem) : value;
    const { files, ...rest } = spec;
    // A live HTML source is drafted whole, like a Markdown file with a source view.
    return { ...rest, file, stem, kind: kindOf(spec), scope: fill(spec.scope), liveScope: fill(spec.liveScope), exclude: fill(spec.exclude), label: fill(spec.label), ...(spec.html && spec.live ? { sourceView: true } : {}) };
  };
  for (const spec of page.sources) {
    // { "include": NAME }: a document from the include catalogue that the build draws on this
    // page in its own place (docs/includes.md), named in the config instead of in the text.
    if (typeof spec.include === 'string') {
      const entry = await includedFile(spec.include);
      if (entry) out.push({ file: `${INCLUDE_KEY}${spec.include}`, kind: 'markdown', markdown: true, included: spec.include, scope: spec.scope || `[data-include="${spec.include}"]`,
        sourceView: spec.sourceView !== false, label: spec.label || entry.title || spec.include, ...(spec.footnotes ? { footnotes: spec.footnotes } : {}) });
      continue;
    }
    if (!spec.files) { out.push(concrete(spec, spec.file)); continue; }
    const dir = path.posix.dirname(spec.files);
    const [prefix, suffix, extra] = path.posix.basename(spec.files).split('*');
    if (suffix === undefined || extra !== undefined || dir.includes('*')) throw new Problem(`Unsupported source pattern ${spec.files}.`, 500);
    const names = (await readdir(await safePath(root, dir))).filter(name => name.startsWith(prefix) && name.endsWith(suffix)
      && name.length > prefix.length + suffix.length).sort();
    for (const name of names) out.push(concrete(spec, path.posix.join(dir, name)));
  }
  return out;
}

// ---------------------------------------------------------------- section status
export const STATUSES = ['draft', 'in review', 'locked'];
export function effectiveStatus(entry, revision) {
  if (!entry || entry.revision !== revision) return { status: 'draft', changedSinceLock: entry?.status === 'locked' };
  return { status: STATUSES.includes(entry.status) ? entry.status : 'draft', lockedAt: entry.status === 'locked' ? entry.updatedAt : undefined };
}
export function readStatusFile(raw) {
  if (!raw) return { sections: {} };
  try { const data = JSON.parse(raw); return { sections: data.sections && typeof data.sections === 'object' ? data.sections : {} }; }
  catch { throw new Problem('The status file is not valid JSON.', 409); }
}

// ---------------------------------------------------------------- Artoo source maps
// An Artoo build with `sourcemap = true` marks every block it renders with an opaque
// data-artoo-src id and writes artoo-sourcemap/1: for each page and id, the file and
// line range the block came from, and every file's SHA-256 at build time. With it,
// text is mapped block by block instead of by matching it across a whole scope.
const mapCache = new Map();
export async function readSourcemap(root, page) {
  if (!page.sourcemap) return null;
  let filename;
  try { filename = await safePath(root, page.sourcemap); } catch { return null; }
  let info;
  try { info = await stat(filename); } catch { return null; }
  const cached = mapCache.get(filename);
  if (cached && cached.mtime === info.mtimeMs && cached.size === info.size) return cached.data;
  let data = null;
  try { data = JSON.parse(await readFile(filename, 'utf8')); } catch { data = null; }
  if (data?.contract !== 'artoo-sourcemap/1' || !data.pages) data = null;
  mapCache.set(filename, { mtime: info.mtimeMs, size: info.size, data });
  return data;
}
// The site-relative page a URL shows: "03-timing.html", or "index.html" for a directory.
export function mapPageName(page, url) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(url).pathname); } catch { return 'index.html'; }
  const bases = [
    ...(page.serve?.path ? [page.serve.path] : []),
    ...pageUrls(page).map(candidate => {
      try { return new URL(candidate).pathname.replace(/[^/]*$/, ''); } catch { return ''; }
    }),
  ].filter(Boolean).sort((a, b) => b.length - a.length);
  const base = bases.find(b => pathname.startsWith(b));
  let rel = base ? pathname.slice(base.length) : path.posix.basename(pathname);
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  return rel;
}
const lineStarts = text => { const out = [0]; for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) out.push(i + 1); return out; };
const lineAt = (starts, offset) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1; } return lo + 1; };
const selectorFor = id => `[data-artoo-src="${id}"]`;
// Where each mapped page shows a file, for files that are not on the page in view.
function elsewhere(map, current) {
  const out = {};
  for (const [name, entry] of Object.entries(map.pages)) {
    if (name === current) continue;
    for (const block of entry.blocks || []) if (!out[block.file]) out[block.file] = name;
  }
  return out;
}

// Everything the server knows about a page now: file contents, hashes and mapped nodes.
export async function inspectPage(config, url, options = {}) {
  const page = options.page || findPage(config, url, options);
  const root = pageRoot(config, page);
  const sources = await expandSources(root, page);
  const map = await readSourcemap(root, page);
  const mapName = map ? mapPageName(page, url) : null;
  const mapPage = map?.pages[mapName] || null;
  const onPage = new Map();
  for (const block of mapPage?.blocks || []) { if (!onPage.has(block.file)) onPage.set(block.file, []); onPage.get(block.file).push(block); }
  const otherPages = map ? elsewhere(map, mapName) : {};
  const offPage = {};
  const files = {};
  const texts = {};
  const all = [];
  const stale = [];
  const info = [];
  const statusFile = page.status?.file;
  const statusRaw = statusFile ? await readOptional(root, statusFile) : null;
  const statusData = readStatusFile(statusRaw);
  const overrideCache = new Map();
  for (const spec of sources) {
    const source = await readFile(await safePath(root, spec.file), 'utf8');
    const revision = hash(source);
    // A Markdown source that includes other documents (<!-- include: NAME -->, "includes":
    // true in its config) brings each one in as a source of this page, scoped to where the
    // build draws it, so its text is edited there and saved into its own file.
    if (spec.kind === 'markdown' && spec.includes && !spec.included) {
      for (const name of includedNames(source)) {
        const entry = await includedFile(name);
        if (!entry || sources.some(s => s.file === `${INCLUDE_KEY}${name}`)) continue;
        sources.push({ file: `${INCLUDE_KEY}${name}`, kind: 'markdown', markdown: true, included: name, scope: `[data-include="${name}"]`,
          sourceView: true, label: entry.title || name, ...(spec.footnotes ? { footnotes: spec.footnotes } : {}) });
      }
      spec.exclude = [spec.exclude, '[data-include]'].filter(Boolean).join(', ');
    }
    // A mapped page shows only some files; the others are kept out of this page's
    // registry and named with the page that shows them, so drafts can carry their edits.
    const blocks = mapPage ? onPage.get(spec.file) || [] : null;
    if (blocks && !blocks.length) {
      texts[spec.file] = source;
      if (otherPages[spec.file]) offPage[spec.file] = { revision, page: otherPages[spec.file] };
      continue;
    }
    files[spec.file] = revision;
    texts[spec.file] = source;
    // The map is true for a file only at the revision it was built from.
    const mapped = blocks && map.files?.[spec.file] === revision ? blocks : null;
    const scope = spec.scope || page.selector;
    const where = { scope, ...(spec.exclude ? { exclude: spec.exclude } : {}) };
    const status = spec.status ? effectiveStatus(statusData.sections[spec.file], files[spec.file]) : null;
    const locked = status?.status === 'locked';
    let label = spec.label;
    let nodes = [];
    if (spec.kind === 'code') nodes = extract(source, spec);
    else if (spec.kind === 'html') {
      // An HTML source is one page of a served site: the page it is. On any other page of
      // that site (a deck's walkthrough, say) it is not shown, and nothing of it is offered.
      if (page.serve && path.resolve(root, page.serve.dir, mapPageName(page, url)) !== path.resolve(root, spec.file)) continue;
      nodes = htmlNodes(source, spec); label ||= page.deck ? 'Slides' : spec.file;
    }
    else if (spec.kind === 'toml') {
      nodes = tomlNodes(source, spec);
      const keyed = mapped?.filter(b => b.key && b.id) || [];
      if (keyed.length) nodes = nodes.flatMap(n => {
        const shown = keyed.filter(b => b.key === n.key);
        return shown.length ? [{ ...n, scope: shown.map(b => selectorFor(b.id)).join(', ') }] : [];
      });
    }
    else if (spec.kind === 'markdown') {
      nodes = markdown.nodes(source, markdownOptions(spec, page)).map(n => ({
        id: hash(`${spec.file}:${n.start}:${n.text}`).slice(0, 24), file: spec.file, ...n }));
      if (mapped) {
        // Each run belongs to the block whose lines hold it. A run in a block that carries
        // no id (raw HTML from a ::: block) keeps the source's scope; one on no block of
        // this page is not on this page.
        const starts = lineStarts(source);
        const title = mapped.find(b => b.kind === 'title' && b.id);
        const dek = mapped.find(b => b.kind === 'dek' && b.id);
        nodes = nodes.flatMap(n => {
          const line = lineAt(starts, n.start);
          if (n.kind === 'title' && title && title.lines?.[0] === line) return [{ ...n, scope: selectorFor(title.id) }];
          if (n.kind === 'front') return dek && dek.lines?.[0] === line ? [{ ...n, scope: selectorFor(dek.id) }] : [];
          const block = mapped.find(b => b.lines && b.kind !== 'title' && b.kind !== 'dek' && b.lines[0] <= line && line <= b.lines[1]);
          if (!block && title && title.lines?.[0] === line) return [{ ...n, scope: selectorFor(title.id) }];
          if (!block) return [];
          return [block.id ? { ...n, scope: selectorFor(block.id) } : n];
        });
      }
      if (spec.labels && !label) {
        const raw = await readOptional(root, spec.labels);
        try { const data = JSON.parse(raw || '{}'); label = (Array.isArray(data) ? Object.fromEntries(data) : data)[spec.stem]; } catch { /* fall back to the heading */ }
      }
      if (!label || label === spec.file) {
        const heading = markdown.parse(source, markdownOptions(spec, page)).blocks.find(b => b.type === 'heading' || b.type === 'title');
        label = heading ? normalize(heading.runs.map(r => r.text).join('')) : spec.file;
      }
    } else if (spec.kind === 'json') {
      const overridesFile = spec.jsonText.overrides;
      if (!overrideCache.has(overridesFile)) {
        const raw = await readOptional(root, overridesFile);
        files[overridesFile] = raw === null ? ABSENT : hash(raw);
        texts[overridesFile] = raw;
        let list;
        try { list = readOverrides(raw); } catch (error) { throw new Problem(error.message, 409); }
        overrideCache.set(overridesFile, list);
      }
      let data = null;
      try { data = JSON.parse(source); } catch { /* an unreadable spec stays read-only */ }
      if (data) {
        const result = effectiveStrings(spec.stem, data, overrideCache.get(overridesFile), spec.jsonText);
        stale.push(...result.stale.map(o => ({ ...o, file: spec.file })));
        nodes = result.strings.map(s => ({ id: hash(`${spec.file}:${JSON.stringify(s.path)}:${s.text}`).slice(0, 24),
          file: spec.file, path: s.path, text: s.text, original: s.original, overridden: s.overridden, kind: 'figure', ...(s.hidden ? { hidden: true } : {}),
          stem: spec.stem, overrides: overridesFile, ...(spec.within ? { within: spec.within } : {}) }));
      }
    }
    if (locked) nodes = [];
    all.push(...nodes.map(n => ({ ...where, ...n, ...(n.scope && n.scope !== where.scope ? { exclude: undefined } : {}) })));
    if (spec.kind === 'markdown' || spec.status || spec.sourceView)
      info.push({ file: spec.file, kind: spec.kind, label, scope, ...(spec.liveScope ? { liveScope: spec.liveScope } : {}), ...(spec.exclude ? { exclude: spec.exclude } : {}), sourceView: !!spec.sourceView, ...(spec.live ? { live: true } : {}), ...(spec.containers && typeof spec.containers === 'object' ? { containers: spec.containers } : {}),
        ...(spec.kind === 'markdown' ? { options: markdownOptions(spec, page) } : {}),
        ...(spec.kind === 'html' && spec.svgText ? { svgText: spec.svgText } : {}),
        statusEnabled: !!spec.status, ...(status || {}), locked, previewClass: spec.previewClass,
        requireStart: spec.requireStart, revision: files[spec.file], ...(spec.included ? { included: spec.included } : {}),
        ...(map ? { mapped: !!mapped, builtRevision: map.files?.[spec.file] } : {}) });
  }
  // Repeated text within one scope has no safe automatic mapping.
  const key = n => `${n.scope}\0${n.exclude || ''}\0${normalize(n.text)}`;
  const counts = new Map();
  for (const node of all) if (!node.hidden) counts.set(key(node), (counts.get(key(node)) || 0) + 1);
  const nodes = all.filter(n => n.hidden || counts.get(key(n)) === 1);
  const evidence = mapPage ? { page: mapPage.evidence || [], blocks: (mapPage.blocks || []).filter(b => b.evidence)
    .map(({ id, kind, file, lines, evidence: found }) => ({ id, kind, file, lines, ...found })) } : null;
  return { page, root, sources, files, texts, nodes, stale, info, statusData, statusRaw,
    map: map ? { name: mapName, found: !!mapPage, offPage, projection: map.evidence?.projection } : null, evidence };
}

export function publicPage(state, extra = {}) {
  const { page } = state;
  return {
    url: page.url || extra.url, name: page.name, selector: page.selector, files: state.files,
    // Where a node may appear is shared by many nodes, so it is sent once per group.
    ...(() => {
      const groups = [];
      const index = new Map();
      const nodes = state.nodes.map(({ block, run, blockType, scope, exclude, within, original, overrides, overridden, stem, ...node }) => {
        const key = `${scope}\0${exclude || ''}\0${within || ''}`;
        if (!index.has(key)) { index.set(key, groups.length); groups.push({ scope, ...(exclude ? { exclude } : {}), ...(within ? { within } : {}) }); }
        return { ...node, g: index.get(key) };
      });
      return { groups, nodes };
    })(),
    sources: state.info, stale: state.stale, conflicts: page.conflicts || 'page',
    // Files shown on other pages of a mapped site, with their revisions, so a draft
    // made on one page keeps its edits to another instead of dropping them.
    ...(state.map ? { mapped: { page: state.map.name, found: state.map.found, elsewhere: state.map.offPage } } : {}),
    draftScope: page.serve?.path || undefined,
    previewClass: page.preview?.class, figureMarker: page.figureMarker,
    features: { comments: !!page.comments, status: !!page.status, build: !!page.build, agent: !!page.agent, assets: !!pageAssets(page), pdf: !!page.pdf && !!page.serve, diagrams: !!pageAssets(page) && !!page.diagrams?.toucan,
      sourceView: state.info.some(s => s.sourceView), shared: state.info.some(sharedSource) },
    ...(page.deck === true ? { deck: true } : {}),
    // A page of an owned site that Copycat opens for feedback only (docs/feedback.md).
    ...(page.feedback ? { feedback: true, site: page.site } : {}),
    // A build marked "check": true renders nothing (a deck is its own source): it is run after
    // a save for what it reports, and the page is not reloaded for it.
    reloadAfterSave: !!page.build && !page.build.check && (page.reloadAfterSave ?? !!page.serve),
    ...(page.build?.check ? { checkAfterSave: true } : {}),
    ...(page.paper && typeof page.paper === 'object' ? { paper: { size: page.paper.size === 'a4' ? 'a4' : 'letter', margin: Number(page.paper.margin) > 0 && Number(page.paper.margin) < 3 ? Number(page.paper.margin) : 0.75, target: Number.isInteger(page.paper.target) ? page.paper.target : null } } : {}),
    ...extra,
  };
}

export async function loadPage(config, url, options) {
  return publicPage(await inspectPage(config, url, options), { url });
}

// ---------------------------------------------------------------- edits
function prepareMarkdown(before, edits, spec, page) {
  const options = markdownOptions(spec, page);
  const expected = markdown.shape(before, options);
  let after = before;
  for (const edit of [...edits].sort((a, b) => b.node.start - a.node.start)) {
    const { node } = edit;
    let text = edit.text;
    if (node.kind === 'title' || node.kind === 'front') text = normalize(text);
    else if (node.kind === 'html') text = markdown.escapeHtml(text.trim());
    else text = text.replace(/\s+/g, ' ');
    if (!normalize(text)) throw new Problem('Text must not be empty.');
    expected[node.block].runs[node.run].text = node.kind === 'html' ? edit.text.trim() : text;
    after = after.slice(0, node.start) + text + after.slice(node.end);
    edit.after = node.kind === 'html' ? edit.text.trim() : text;
  }
  const actual = markdown.shape(after, options);
  const same = actual && actual.length === expected.length && actual.every((block, i) => {
    const want = expected[i];
    return block.type === want.type && block.level === want.level && block.list === want.list && block.name === want.name
      && block.unsafe === want.unsafe && block.runs.length === want.runs.length && block.runs.every((run, j) =>
        run.marks === want.runs[j].marks && run.kind === want.runs[j].kind && run.href === want.runs[j].href
        && run.image === want.runs[j].image && normalize(run.text) === normalize(want.runs[j].text));
  });
  if (!same) throw new Problem('An edit would change the page’s formatting: characters such as * _ ` [ ] or a line break start Markdown markup. Make that edit in the Markdown view.', 422);
  return after;
}

function prepareToml(before, edits, spec) {
  let after = before;
  for (const edit of [...edits].sort((a, b) => b.node.start - a.node.start)) {
    const text = normalize(edit.text);
    if (!text) throw new Problem('Text must not be empty.');
    const stored = edit.node.format ? FIELD_FORMATS[edit.node.format].store(text) : text;
    after = after.slice(0, edit.node.start) + JSON.stringify(stored).slice(1, -1) + after.slice(edit.node.end);
    edit.after = edit.node.format ? FIELD_FORMATS[edit.node.format].show(stored) : text;
  }
  const check = tomlNodes(after, spec);
  for (const edit of edits) if (!check.some(n => n.key === edit.node.key && n.text === edit.after))
    throw new Problem(`The edit would break ${spec.file}. Nothing was saved.`, 409);
  return after;
}

// Where an edit lands in its file: a replacement over its node, a new paragraph at the
// parsed start or end of the element its anchor is in.
const insertAt = edit => edit.node.insertion[edit.type === 'insertBefore' ? 'start' : 'end'];
const editAt = edit => edit.type === 'replace' ? edit.node.start : insertAt(edit);
function prepareCode(before, edits, file) {
  let after = before;
  for (const edit of [...edits].sort((a, b) => editAt(b) - editAt(a))) {
    const literal = jsxLiteral(edit.text);
    if (edit.type !== 'replace') {
      const at = insertAt(edit);
      const indent = /^\s*/.exec(before.slice(before.lastIndexOf('\n', at - 1) + 1, at))[0];
      const paragraph = `<p>${formattedJSX(edit.text, edit.runs)}</p>`;
      after = after.slice(0, at) + (edit.type === 'insertBefore' ? `${paragraph}\n${indent}` : `\n${indent}${paragraph}`) + after.slice(at);
    } else {
      const replacement = edit.node.kind === 'jsx' ? formattedJSX(edit.text, edit.runs) : edit.node.kind === 'attribute' ? `{${literal}}` : literal;
      after = after.slice(0, edit.node.start) + replacement + after.slice(edit.node.end);
    }
    edit.after = edit.text;
  }
  const ast = ts.createSourceFile(file, after, ts.ScriptTarget.Latest, true,
    file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  if (ast.parseDiagnostics.length) throw new Problem(`The edit would break ${file}. Nothing was saved.`, 409);
  return after;
}

function prepareOverrides(raw, edits, state) {
  const list = readOverrides(raw);
  const savedAt = new Date().toISOString();
  for (const edit of edits) {
    const { node } = edit;
    const text = normalize(edit.text);
    if (!text) throw new Problem('Text must not be empty.');
    if (text.length > 4000) throw new Problem('Figure text must be under 4,000 characters.');
    const same = o => o.spec === node.stem && JSON.stringify(o.path) === JSON.stringify(node.path);
    const index = list.findIndex(same);
    if (index >= 0) list.splice(index, 1);
    if (text !== node.original) list.push({ spec: node.stem, path: node.path, original: node.original, text, savedAt });
    edit.after = text;
  }
  for (const edit of edits) {
    const spec = state.sources.find(s => s.file === edit.node.file);
    const check = effectiveStrings(spec.stem, JSON.parse(state.texts[spec.file]), list, spec.jsonText);
    if (!check.strings.some(s => JSON.stringify(s.path) === JSON.stringify(edit.node.path) && s.text === edit.after))
      throw new Problem('A figure text edit could not be applied to its spec. Nothing was saved.', 409);
  }
  return writeOverrides(list);
}

function prepareWholeFile(before, text, spec, page) {
  if (typeof text !== 'string' || text.length > 1_000_000) throw new Problem('A source file must be text under 1 MB.');
  // An HTML source is the page itself: its draft is the file with splices in it, so its
  // line endings and every other byte are written as they stand.
  if (spec.kind === 'html') {
    // (A file that already holds a NUL character keeps it: some scaffolded decks do.)
    if (text.split('\0').length > (before ?? '').split('\0').length) throw new Problem(`${spec.label || spec.file} must be text.`, 422);
    if (page?.deck) {
      let deck = null;
      try { deck = html.slides(text, html.parse(text), spec.scope); } catch { deck = null; }
      if (!deck || !deck.slides.length) throw new Problem(`${spec.label || spec.file} would no longer hold the deck’s slides (${spec.scope || '[data-deck]'} with section.deck-slide inside). Nothing was saved.`, 422);
    }
    return text;
  }
  let after = text.replace(/\r\n?/g, '\n');
  if (before.endsWith('\n') && !after.endsWith('\n')) after += '\n';
  if (spec.requireStart && !after.startsWith(spec.requireStart))
    throw new Problem(`${spec.label || spec.file} must start with “${spec.requireStart}”.`, 422);
  if (spec.require && !new RegExp(spec.require, 'm').test(after))
    throw new Problem(`${spec.label || spec.file} must keep a line matching ${spec.require}.`, 422);
  return after;
}

export function runBuild(build, root) {
  return new Promise(resolve => {
    const started = Date.now();
    execFile(build.command[0], build.command.slice(1), { cwd: path.resolve(root, build.cwd || '.'),
      timeout: (build.timeout || 300) * 1000, maxBuffer: 20_000_000, env: process.env }, (error, stdout, stderr) => {
      resolve({ ok: !error, code: error ? (error.code ?? error.signal ?? 1) : 0,
        output: `${stdout || ''}${stderr || ''}`.slice(-6000), ms: Date.now() - started });
    });
  });
}

async function atomicWrite(filename, text) {
  const temp = `${filename}.copycat-${randomUUID().slice(0, 8)}`;
  try { await writeFile(temp, text); await rename(temp, filename); }
  finally { await rm(temp, { force: true }); }
}

export class SourceStore {
  constructor(config, stateDir) {
    this.config = config; this.stateDir = stateDir; this.queue = Promise.resolve();
    // For publishing (src/publish.js): saves waiting or running, the last build of each page,
    // and the reason no source may be written (an interrupted release awaiting its operator).
    this.saving = 0; this.builds = new Map(); this.writeBlock = null;
  }
  serial(task) {
    const operation = this.queue.then(task);
    this.queue = operation.catch(() => {});
    return operation;
  }
  async page(url, options = {}) {
    const state = await inspectPage(this.config, url, options);
    const page = publicPage(state, { url });
    const links = new Map();
    let history = [], insertions = [];
    try { history = await readdir(path.join(this.stateDir, 'history')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    for (const id of history.sort()) {
      let receipt;
      try { receipt = JSON.parse(await readFile(path.join(this.stateDir, 'history', id, 'receipt.json'), 'utf8')); }
      catch { continue; }
      if (receipt.url !== page.url || receipt.status !== 'saved') continue;
      // Paragraphs added by earlier saves, each followed through later edits of its own
      // text and its anchor's. Each relation advances through a save once, so a later
      // paragraph may reuse an earlier one's former wording without inheriting its history.
      const updated = (file, text) => (receipt.edits || []).find(e => e.file === file && normalize(e.before) === normalize(text))?.after ?? text;
      insertions = insertions.map(i => ({ ...i, text: updated(i.file, i.text), anchor: updated(i.file, i.anchor) }));
      insertions.push(...(receipt.insertions || []).map(i => ({ ...i, anchor: updated(i.file, i.anchor) })));
      for (const edit of receipt.edits || []) if (edit.before && edit.after && normalize(edit.before) !== normalize(edit.after)) links.set(`${edit.file}\0${normalize(edit.before)}`, normalize(edit.after));
    }
    page.aliases = [];
    for (const [key] of links) {
      const [file, text] = key.split('\0');
      let value = text;
      const visited = new Set();
      while (links.has(`${file}\0${value}`) && !visited.has(value)) {
        visited.add(value); value = links.get(`${file}\0${value}`);
      }
      const target = page.nodes.find(n => n.file === file && normalize(n.text) === value);
      if (target && value !== text) page.aliases.push({ text, id: target.id });
    }
    // A page built before those saves does not show the added paragraphs yet: the editor
    // puts each one back beside its anchor, so it stays in view and editable until the rebuild.
    const resolve = (file, text) => page.nodes.find(n => n.file === file && normalize(n.text) === normalize(text));
    const added = insertions.map(i => ({ id: resolve(i.file, i.text)?.id, anchorId: resolve(i.file, i.anchor)?.id, type: i.type })).filter(i => i.id && i.anchorId);
    if (added.length) page.insertions = added;
    return page;
  }
  async source(url, file, options = {}) {
    const state = await inspectPage(this.config, url, options);
    const info = state.info.find(s => s.file === file && s.sourceView);
    if (!info) throw new Problem('That file has no source view on this page.', 404);
    return { file, text: state.texts[file], revision: state.files[file], locked: info.locked, label: info.label };
  }
  save(request, options = {}) {
    if (this.writeBlock) return Promise.reject(new Problem(this.writeBlock, 409));
    this.saving++;
    return this.serial(() => {
      if (this.writeBlock) throw new Problem(this.writeBlock, 409);
      return this.write(request, options);
    }).finally(() => { this.saving--; });
  }
  build(url, options = {}) {
    return this.serial(async () => {
      const page = findPage(this.config, url, options);
      if (!page.build) throw new Problem('This page has no build command.', 404);
      const result = await runBuild(page.build, pageRoot(this.config, page));
      this.builds.set(page, { ok: result.ok, at: new Date().toISOString() });
      return result;
    });
  }
  async write({ url, files, changes = [], sources = {} }, options = {}) {
    if (!Array.isArray(changes) || changes.length > 500 || !sources || typeof sources !== 'object' || Array.isArray(sources))
      throw new Problem('Choose at least one change to save.');
    const wholeFiles = Object.entries(sources);
    if (!changes.length && !wholeFiles.length) throw new Problem('Choose at least one change to save.');
    if (wholeFiles.length > 50) throw new Problem('Save at most 50 source files at once.');
    const state = await inspectPage(this.config, url, options);
    const { page, root } = state;
    const conflict = () => new Problem('The source changed since you opened this page. Export your draft, reopen Copycat, and reapply it to the current source.', 409);
    if (page.conflicts !== 'file' && Object.keys(state.files).some(file => files?.[file] !== state.files[file])) throw conflict();
    const spans = new Map();
    const seen = new Set();
    const touched = new Set();
    for (const change of changes) {
      // An edit names a registered node and gives text, never a source position.
      if (change && typeof change === 'object' && Object.keys(change).some(k => !['id', 'file', 'text', 'type', 'draftId', 'runs'].includes(k))) throw new Problem('Unexpected edit fields.');
      const node = state.nodes.find(n => n.id === change?.id);
      if (!node && change?.file && files?.[change.file] !== state.files[change.file]) throw conflict();
      const type = change?.type || 'replace';
      if (!node || !['replace', 'insertBefore', 'insertAfter'].includes(type)) throw new Problem('An edit no longer maps uniquely to its source.', 409);
      if (type !== 'replace' && !node.insertion) throw new Problem('This source does not support inserting a paragraph at that location.', 409);
      // One edit per node, and one new paragraph per place.
      const key = type === 'replace' ? node.id : `${node.file}:${node.insertion[type === 'insertBefore' ? 'start' : 'end']}`;
      if (seen.has(key)) throw new Problem('An edit no longer maps uniquely to its source.', 409);
      seen.add(key);
      if (typeof change.text !== 'string' || change.text.length > 50000 || !normalize(change.text))
        throw new Problem('Text must contain between 1 and 50,000 characters.');
      if (change.draftId !== undefined && (typeof change.draftId !== 'string' || !/^draft:[a-zA-Z0-9-]{1,80}$/.test(change.draftId))) throw new Problem('Invalid draft paragraph identity.');
      // Bold and italic: for editable JSX text only. A plain edit of formatted text keeps the
      // formatting of every phrase that is still there.
      let runs;
      if (node.kind === 'jsx') {
        try { runs = change.runs === undefined ? (type === 'replace' ? retainRuns(node.text, change.text, node.runs) : validateRuns(change.text)) : validateRuns(change.text, change.runs); }
        catch (error) { throw new Problem(error.message); }
        if (styled(runs) && type === 'replace' && !node.canFormat) throw new Problem('Formatting is not supported in this source field.', 409);
      } else if (change.runs !== undefined) {
        let wanted;
        try { wanted = validateRuns(change.text, change.runs); } catch (error) { throw new Problem(error.message); }
        if (styled(wanted)) throw new Problem('Formatting is not supported in this source field.', 409);
      }
      const target = node.kind === 'figure' ? node.overrides : node.file;
      touched.add(node.file); touched.add(target);
      if (!spans.has(target)) spans.set(target, []);
      spans.get(target).push({ node, text: change.text, type, runs });
    }
    for (const [file] of wholeFiles) {
      const info = state.info.find(s => s.file === file && s.sourceView);
      if (!info) throw new Problem('That file has no source view on this page.', 403);
      if (info.locked) throw new Problem(`${info.label} is locked. Reopen it before editing.`, 409);
      if (spans.has(file)) throw new Problem(`${info.label} has both inline and source edits. Review them as one source edit.`, 409);
      touched.add(file);
    }
    for (const file of touched) {
      const spec = state.info.find(s => s.file === file);
      if (spec?.locked) throw new Problem(`${spec.label} is locked. Reopen it before editing.`, 409);
    }
    for (const file of touched) if (files?.[file] !== state.files[file]) throw conflict();
    const plans = [];
    for (const [file, edits] of spans) {
      const before = state.texts[file] ?? '';
      const spec = state.sources.find(s => s.file === file);
      let after;
      if (edits[0].node.kind === 'figure') after = prepareOverrides(state.texts[file], edits, state);
      else if (spec.kind === 'markdown') after = prepareMarkdown(before, edits, spec, page);
      else if (spec.kind === 'html') after = prepareHtml(before, edits, spec);
      else if (spec.kind === 'toml') after = prepareToml(before, edits, spec);
      else after = prepareCode(before, edits, file);
      plans.push({ file, before: state.texts[file], after, edits });
    }
    for (const [file, text] of wholeFiles) {
      const spec = state.sources.find(s => s.file === file);
      const after = prepareWholeFile(state.texts[file], text, spec, page);
      if (after !== state.texts[file]) plans.push({ file, before: state.texts[file], after, whole: true });
    }
    if (!plans.length) throw new Problem('These edits match the saved source already.');
    // A new paragraph must be text the page can map to one place afterwards.
    const inserted = plans.flatMap(plan => (plan.edits || []).filter(e => e.type !== 'replace'));
    if (inserted.length) {
      const texts = state.nodes.filter(n => !['jsx', 'attribute', 'string'].includes(n.kind)).map(n => n.text);
      for (const spec of state.sources.filter(s => s.kind === 'code'))
        texts.push(...extract(plans.find(plan => plan.file === spec.file)?.after ?? state.texts[spec.file], spec).map(n => n.text));
      for (const edit of inserted) if (texts.filter(text => normalize(text) === normalize(edit.after)).length !== 1)
        throw new Problem('The inserted paragraph would not map uniquely to source. Use distinct text.', 409);
    }
    const id = new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID().slice(0, 8);
    const receiptDir = path.join(this.stateDir, 'history', id);
    await mkdir(receiptDir, { recursive: true, mode: 0o700 });
    const staged = [];
    try {
      for (const plan of plans) {
        const filename = await targetPath(root, plan.file);
        const now = await readOptional(root, plan.file);
        if ((now === null ? ABSENT : hash(now)) !== state.files[plan.file] && !(now === null && plan.before === null))
          throw new Problem('Source changed while preparing the save. Please reopen Copycat.', 409);
        const index = staged.length;
        await writeFile(path.join(receiptDir, `${index}.before`), plan.before ?? '', { mode: 0o600 });
        const temp = `${filename}.copycat-${id}`;
        await writeFile(temp, plan.after);
        staged.push({ ...plan, filename, temp, beforeHash: plan.before === null ? ABSENT : hash(plan.before), afterHash: hash(plan.after) });
      }
      const receipt = { id, url: page.url || url, status: 'prepared', savedAt: new Date().toISOString(),
        files: staged.map(({ file, beforeHash, afterHash, whole }, index) => ({ file, index, beforeHash, afterHash, ...(whole ? { whole: true } : {}) })),
        changes, sources: wholeFiles.map(([file]) => file) };
      receipt.edits = plans.flatMap(plan => (plan.edits || []).filter(e => e.type === 'replace').map(e => ({ file: e.node.file, ...(e.node.path ? { path: e.node.path } : {}), before: e.node.text, after: e.after })));
      if (inserted.length) receipt.insertions = inserted.map(e => ({ file: e.node.file, anchor: e.node.text, type: e.type, text: e.after }));
      await writeFile(path.join(receiptDir, 'receipt.json'), JSON.stringify(receipt, null, 2), { mode: 0o600 });
      const written = [];
      try {
        for (const item of staged) {
          const now = await readOptional(root, item.file);
          if ((now === null ? ABSENT : hash(now)) !== item.beforeHash) throw new Problem('Source changed during the save. Nothing was overwritten.', 409);
          await rename(item.temp, item.filename);
          written.push(item);
        }
      } catch (error) {
        for (const item of written.reverse()) {
          if (hash(await readFile(item.filename, 'utf8')) !== item.afterHash) continue;
          if (item.before === null) await rm(item.filename, { force: true });
          else await atomicWrite(item.filename, item.before);
        }
        throw error;
      }
      receipt.status = 'saved';
      let build = null;
      if (page.build) {
        build = await runBuild(page.build, root);
        receipt.build = { ok: build.ok, code: build.code, ms: build.ms };
        this.builds.set(page, { ok: build.ok, at: receipt.savedAt });
      }
      await writeFile(path.join(receiptDir, 'receipt.json'), JSON.stringify(receipt, null, 2), { mode: 0o600 });
      return { id, savedAt: receipt.savedAt, count: changes.length + wholeFiles.length, files: staged.map(s => s.file),
        build, page: await this.page(url, options) };
    } finally {
      await Promise.all(staged.map(item => rm(item.temp, { force: true })));
    }
  }
}
export { atomicWrite, readOptional, targetPath, markdownOptions };
