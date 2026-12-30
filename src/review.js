// Comments and section status, stored as plain JSON files in the source repository
// beside the content they describe, so a person or an agent can read and act on them.
import { randomUUID } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import markdown from './markdown.js';
import html from './html.js';
import { Problem, normalize, hash, inspectPage, findPage, pageRoot, targetPath, readOptional, atomicWrite,
  readStatusFile, effectiveStatus, STATUSES, markdownOptions } from './source.js';
import { getPath } from './figure-text.js';

const ABOUT = 'Comments made in Copycat on this page. Each one is anchored to a source file: `start`/`end` are character offsets into the file at `revision` (its SHA-256), `line` is 1-based, and `sourceQuote` is the exact source text. `quote` is the text as it read on the page. Resolve a comment by setting `status` to "resolved"; Copycat keeps the history.';
const lineOf = (text, offset) => text.slice(0, offset).split('\n').length;

export function readComments(raw) {
  if (!raw) return [];
  let data;
  try { data = JSON.parse(raw); } catch { throw new Problem('The comments file is not valid JSON. Fix it before adding comments.', 409); }
  return Array.isArray(data.comments) ? data.comments : [];
}
export const writeComments = list => JSON.stringify({ about: ABOUT, comments: list }, null, 2) + '\n';

// Where a comment's anchor sits in the current source.
export function placeComment(comment, state) {
  const source = comment.file ? state.texts[comment.file] : null;
  if (!comment.file) return { state: 'page' };
  // On a mapped site a comment can belong to a file another page shows.
  const other = state.map?.offPage?.[comment.file];
  if (other) return { state: 'elsewhere', page: other.page };
  if (typeof source !== 'string') return { state: 'detached', reason: 'The file is no longer part of this page.' };
  const spec = state.sources.find(s => s.file === comment.file);
  if (comment.path) {
    const nodes = state.nodes.filter(n => n.file === comment.file && JSON.stringify(n.path) === JSON.stringify(comment.path));
    let current;
    try { current = getPath(JSON.parse(source), comment.path); } catch { current = undefined; }
    const node = nodes[0];
    const text = node?.text ?? current;
    if (typeof text !== 'string') return { state: 'detached' };
    return { state: normalize(text).includes(normalize(comment.quote || '')) ? 'exact' : 'changed', text };
  }
  if (!Number.isInteger(comment.start) || typeof comment.sourceQuote !== 'string')
    return { state: 'unplaced' };
  if (state.files[comment.file] === comment.revision)
    return { state: 'exact', start: comment.start, end: comment.end, line: lineOf(source, comment.start) };
  const hits = [];
  for (let at = source.indexOf(comment.sourceQuote); at >= 0 && hits.length < 50; at = source.indexOf(comment.sourceQuote, at + 1)) hits.push(at);
  if (hits.length) {
    const at = hits.sort((a, b) => Math.abs(a - comment.start) - Math.abs(b - comment.start))[0];
    return { state: at === comment.start ? 'exact' : 'moved', start: at, end: at + comment.sourceQuote.length, line: lineOf(source, at) };
  }
  if (spec?.kind === 'markdown' && comment.quote) {
    const found = markdown.locate(source, comment.quote, markdownOptions(spec, state.page), { near: comment.start });
    if (found?.start != null) return { state: 'moved', start: found.start, end: found.end, line: lineOf(source, found.start) };
  }
  if (spec?.kind === 'html' && comment.quote) {
    const found = html.locate(source, comment.quote, { near: comment.start });
    if (found) return { state: 'moved', start: found.start, end: found.end, line: lineOf(source, found.start) };
  }
  return { state: 'detached', reason: 'The commented text is no longer in the source.' };
}

export class ReviewStore {
  constructor(store) { this.store = store; this.config = store.config; }
  async commentsFile(state) {
    const file = state.page.comments;
    if (path.isAbsolute(file)) {
      const stateBase = path.resolve(this.store.stateDir);
      const resolved = path.resolve(file);
      if (!resolved.startsWith(stateBase + path.sep)) throw new Problem('Comments file is outside Copycat state.', 403);
      await mkdir(path.dirname(resolved), { recursive: true, mode: 0o700 });
      return resolved;
    }
    return targetPath(state.root, file);
  }
  async readCommentsFile(state) {
    const file = state.page.comments;
    if (path.isAbsolute(file)) {
      const resolved = await this.commentsFile(state);
      try { return await readFile(resolved, 'utf8'); } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    }
    return readOptional(state.root, file);
  }
  async load(url, options) {
    const state = await inspectPage(this.config, url, options);
    if (!state.page.comments) throw new Problem('Comments are not enabled for this page.', 404);
    const raw = await this.readCommentsFile(state);
    return { state, raw, list: readComments(raw) };
  }
  async comments(url, options = {}) {
    const { state, list } = await this.load(url, options);
    return { file: state.page.comments, comments: list.map(c => ({ ...c, anchor: placeComment(c, state) })) };
  }
  // All comment changes go through the store's write queue and re-read the file first.
  comment(url, request, options = {}) {
    return this.store.serial(async () => {
      const { state, raw, list } = await this.load(url, options);
      const now = new Date().toISOString();
      const op = request.op;
      if (op === 'add') list.push(this.anchor(state, request, now));
      else {
        const comment = list.find(c => c.id === request.id);
        if (!comment) throw new Problem('That comment no longer exists. Reload the comments.', 404);
        if (op === 'resolve' || op === 'reopen') {
          comment.status = op === 'resolve' ? 'resolved' : 'open';
          comment.updatedAt = now;
          if (op === 'resolve') comment.resolvedAt = now; else delete comment.resolvedAt;
          (comment.history ||= []).push({ at: now, action: op === 'resolve' ? 'resolved' : 'reopened' });
        } else if (op === 'edit') {
          const text = typeof request.text === 'string' ? request.text.trim() : '';
          if (!text || text.length > 10000) throw new Problem('A comment needs between 1 and 10,000 characters.');
          comment.text = text; comment.updatedAt = now;
          (comment.history ||= []).push({ at: now, action: 'edited' });
        } else if (op === 'reply') {
          // A reply from the page's agent or its owner, kept on the comment in order.
          const text = typeof request.text === 'string' ? request.text.trim() : '';
          if (!text || text.length > 4000) throw new Problem('A reply needs between 1 and 4,000 characters.');
          (comment.replies ||= []).push({ at: now, author: request.author === 'agent' ? 'agent' : 'you', text });
          comment.replies = comment.replies.slice(-50);
          comment.updatedAt = now;
        } else if (op === 'delete') list.splice(list.indexOf(comment), 1);
        else throw new Problem('Unknown comment operation.');
      }
      const filename = await this.commentsFile(state);
      if ((await this.readCommentsFile(state)) !== raw) throw new Problem('Comments changed while saving. Reload and retry.', 409);
      await atomicWrite(filename, writeComments(list));
      const page = await inspectPage(this.config, url, { ...options, page: state.page });
      return { file: state.page.comments, comments: list.map(c => ({ ...c, anchor: placeComment(c, page) })) };
    });
  }
  anchor(state, request, now) {
    const text = typeof request.text === 'string' ? request.text.trim() : '';
    if (!text || text.length > 10000) throw new Problem('A comment needs between 1 and 10,000 characters.');
    const quote = typeof request.quote === 'string' ? normalize(request.quote).slice(0, 2000) : '';
    const comment = { id: `c-${now.slice(0, 10)}-${randomUUID().slice(0, 8)}`, status: 'open', text, quote,
      createdAt: now, updatedAt: now, origin: request.origin === 'source' ? 'source' : 'page' };
    const file = typeof request.file === 'string' ? request.file : null;
    if (!file) return comment;
    const spec = state.sources.find(s => s.file === file);
    if (!spec) throw new Problem('That file is not part of this page.', 403);
    const source = state.texts[file];
    Object.assign(comment, { file, revision: state.files[file] });
    if (spec.kind === 'json') {
      const node = state.nodes.find(n => n.file === file && normalize(n.text).includes(quote));
      if (node) comment.path = node.path;
      return comment;
    }
    let span = null;
    if (Number.isInteger(request.start) && Number.isInteger(request.end)) {
      if (request.revision !== state.files[file]) throw new Problem('The source changed since you selected this text. Reload it and select again.', 409);
      if (request.start < 0 || request.end <= request.start || request.end > source.length) throw new Problem('That selection is outside the file.');
      span = { start: request.start, end: request.end };
      if (!comment.quote) comment.quote = normalize(source.slice(span.start, span.end)).slice(0, 2000);
    } else if (spec.kind === 'markdown' && quote) {
      const found = markdown.locate(source, quote, markdownOptions(spec, state.page), { before: request.before, after: request.after });
      if (found?.start != null) span = found;
    } else if (spec.kind === 'html') {
      // Rendered words are found in the file across its markup. On a deck the comment says
      // which slide it was made on: the words are looked for there first, and a comment whose
      // words cannot be found is anchored to that slide (its opening tag).
      let slide = null;
      try { slide = state.page.deck && Number.isInteger(request.slide) ? html.slides(source, html.parse(source), spec.scope)?.slides[request.slide] || null : null; } catch { slide = null; }
      const found = quote ? (slide && html.locate(source, quote, { within: slide.node })) || html.locate(source, quote, { near: slide?.start ?? 0 }) : null;
      if (found) span = found;
      else if (slide) span = { start: slide.node.start, end: slide.node.openEnd };
    } else if (quote) {
      const at = source.indexOf(quote);
      if (at >= 0 && source.indexOf(quote, at + 1) < 0) span = { start: at, end: at + quote.length };
    }
    if (span) Object.assign(comment, { start: span.start, end: span.end, line: lineOf(source, span.start), sourceQuote: source.slice(span.start, span.end) });
    return comment;
  }
  // Section status: draft, in review, locked to one source revision, or reopened.
  status(url, request, options = {}) {
    return this.store.serial(async () => {
      const state = await inspectPage(this.config, url, options);
      const { page, root } = state;
      if (!page.status) throw new Problem('Section status is not enabled for this page.', 404);
      const info = state.info.find(s => s.file === request.file && s.statusEnabled);
      if (!info) throw new Problem('That section has no status.', 404);
      if (!STATUSES.includes(request.status)) throw new Problem('Choose draft, in review or locked.');
      if (request.revision !== state.files[info.file]) throw new Problem('This section changed since you opened the page. Reload it first.', 409);
      // A section whose render carries its source revision can be locked only once the
      // rendered page shows that exact revision.
      const spec = state.sources.find(s => s.file === info.file);
      if (request.status === 'locked' && spec.renderedRevision && info.builtRevision !== undefined) {
        // A source map records the revision each file was built from.
        if (info.builtRevision !== state.files[info.file])
          throw new Problem('The page shows an older version of this section. Rebuild and review it before locking.', 409);
      } else if (request.status === 'locked' && spec.renderedRevision && page.status.rendered) {
        const rendered = await readOptional(root, page.status.rendered);
        const attribute = page.status.attribute || 'data-revision';
        if (!rendered?.includes(`${attribute}="${state.files[info.file]}"`))
          throw new Problem('The page shows an older version of this section. Rebuild and review it before locking.', 409);
      }
      const data = readStatusFile(state.statusRaw);
      const now = new Date().toISOString();
      const previous = effectiveStatus(data.sections[info.file], state.files[info.file]).status;
      const entry = data.sections[info.file] || { history: [] };
      entry.status = request.status;
      entry.revision = state.files[info.file];
      entry.updatedAt = now;
      (entry.history ||= []).push({ at: now, status: request.status, revision: entry.revision,
        ...(previous === 'locked' && request.status !== 'locked' ? { action: 'reopened' } : {}) });
      entry.history = entry.history.slice(-50);
      data.sections[info.file] = entry;
      if ((await readOptional(root, page.status.file)) !== state.statusRaw) throw new Problem('Status changed while saving. Reload and retry.', 409);
      await atomicWrite(await targetPath(root, page.status.file), JSON.stringify({
        about: 'Section status set in Copycat. A lock holds for one source revision (SHA-256); any later change returns the section to draft.',
        sections: data.sections }, null, 2) + '\n');
      return { file: info.file, ...effectiveStatus(entry, state.files[info.file]) };
    });
  }
}
export { hash, findPage, pageRoot };
