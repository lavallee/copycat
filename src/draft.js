// One authoritative draft per page and file, held by the server (docs/architecture.md).
// Browsers and agents all
// change the same text: a change is a splice { at, remove, insert } made against a stated
// revision, and the server moves it over whatever was accepted since.
//
// The overlap rule, the only one: two changes overlap when their removed ranges share a
// character, or one inserts strictly inside what the other removes. The change accepted
// first stands; the later one is refused whole, nothing of it is applied, and its sender is
// told so (the browser then shows the newer text and hands the person their words back).
// Changes that only touch are not an overlap, and two insertions at the same place are both
// kept, the earlier-accepted one first.
//
// Nothing here writes a source file: saving stays with SourceStore and the owner's Review.
// A CRDT backend (Yjs) would replace DraftDoc behind the same open/change/since surface.
import { mkdir, readFile, writeFile, rename, rm, stat } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { Problem, findPage, inspectPage, safePath, hash, sharedSource } from './source.js';

const LIMIT = 1_000_000;
// A page registered with a shared server keeps the key it had on its own server (page.key),
// so its conversation, drafts and history carry over (src/registry.js).
export const pageKey = page => page.key || createHash('sha256').update(`${page.name}\0${page.serve?.path || page.url || ''}`).digest('hex').slice(0, 24);
export const applySplice = (text, s) => text.slice(0, s.at) + s.insert + text.slice(s.at + s.remove);
// The one splice that turns `before` into `after` (common start and end trimmed), or null.
export function diffSplice(before, after) {
  if (before === after) return null;
  const max = Math.min(before.length, after.length);
  let lead = 0;
  while (lead < max && before[lead] === after[lead]) lead++;
  let tail = 0;
  while (tail < max - lead && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  return { at: lead, remove: before.length - lead - tail, insert: after.slice(lead, after.length - tail) };
}
// `s` and `over` were both made against the same text. Returns `s` as it must be written
// once `over` has been applied, or null when the two overlap. `after` settles the one tie,
// two insertions at the same place: true puts `s` after `over`'s text.
export function transform(s, over, after = true) {
  const tie = s.remove === 0 && over.remove === 0 && s.at === over.at;
  if (tie ? after : s.at >= over.at + over.remove) return { ...s, at: s.at + over.insert.length - over.remove };
  if (tie || s.at + s.remove <= over.at) return { ...s };
  return null;
}
const validSplice = s => s && Number.isInteger(s.at) && s.at >= 0 && Number.isInteger(s.remove) && s.remove >= 0
  && typeof s.insert === 'string' && s.insert.length <= LIMIT && !s.insert.includes('\0') && (s.remove > 0 || s.insert.length > 0);

// The draft of one file: the text, its revision, the saved file it was made on, and the
// last changes in order. `baseText` is known in memory whenever the file on disk is that base.
export class DraftDoc {
  constructor(base, stored = null, keep = 500) {
    this.keep = keep;
    if (stored) Object.assign(this, { epoch: stored.epoch, base: stored.base, baseRev: stored.baseRev, text: stored.text, rev: stored.rev, log: stored.log, dirty: !!stored.dirty, conflict: null, baseText: null });
    else Object.assign(this, { epoch: randomUUID(), base: base.hash, baseRev: 0, text: base.text, rev: 0, log: [], dirty: false, conflict: null, baseText: base.text });
  }
  toJSON() { return { v: 1, epoch: this.epoch, base: this.base, baseRev: this.baseRev, dirty: this.dirty, rev: this.rev, text: this.text, log: this.log }; }
  // Changes after `rev`, or null when the log no longer reaches back that far.
  since(rev) {
    if (!Number.isInteger(rev) || rev > this.rev || rev < 0) return null;
    const list = this.log.filter(e => e.rev > rev);
    return list.length === this.rev - rev ? list : null;
  }
  put(splice, by, id) {
    this.text = applySplice(this.text, splice);
    const entry = { rev: ++this.rev, at: splice.at, remove: splice.remove, insert: splice.insert, by, ...(id ? { id } : {}), t: Date.now() };
    this.log.push(entry);
    if (this.log.length > this.keep) this.log.splice(0, this.log.length - this.keep);
    this.dirty = this.baseText === null ? true : this.text !== this.baseText;
    return entry;
  }
  // Splices written against the text at `rev` (all in that text's positions, in order, not
  // touching each other). Each is moved over what was accepted since and applied, or refused
  // by the overlap rule. A change already taken (same id, sent again after a lost answer) is
  // not taken twice.
  change(rev, splices, by, id) {
    if (!Array.isArray(splices) || !splices.length || splices.length > 500 || !splices.every(validSplice)) throw new Problem('Give the change as splices { at, remove, insert }.');
    for (let i = 1; i < splices.length; i++) if (splices[i].at < splices[i - 1].at + splices[i - 1].remove) throw new Problem('Give splices in order, not overlapping.');
    // (When it had several splices, which of them were made is no longer known: `repeat` says so.)
    if (id && this.log.some(e => e.id === id && e.by === by)) return { results: splices.map(() => 'made'), repeat: true };
    const seen = this.since(rev);
    if (!seen) return { results: splices.map(() => 'refused: that revision is too old to build on'), old: true };
    const results = new Array(splices.length);
    // Last first: a change further down the text does not move the ones above it.
    for (let i = splices.length - 1; i >= 0; i--) {
      let s = splices[i];
      for (const entry of seen) { s = transform(s, entry); if (!s) break; }
      if (!s) { results[i] = 'refused: someone else changed the same text first'; continue; }
      if (s.at + s.remove > this.text.length) { results[i] = 'refused: outside the text'; continue; }
      if (this.text.length - s.remove + s.insert.length > LIMIT) { results[i] = 'refused: the file would pass 1 MB'; continue; }
      this.put(s, by, id);
      results[i] = 'made';
    }
    return { results };
  }
  // The whole text replaced as one splice (the file changed on disk with no draft to keep).
  replace(text, by) { const s = diffSplice(this.text, text); return s ? this.put(s, by) : null; }
  // The saved file is now `base` { hash, text }; the draft's text stays as it is.
  moved(base) {
    this.base = base.hash; this.baseText = base.text; this.baseRev = this.rev; this.conflict = null;
    this.dirty = this.text !== base.text;
  }
  // A save wrote `savedFrom` out of this draft and the file is now `base`. The draft is done:
  // any tidying the save did (a final newline) is taken as a change. A change that arrived
  // while the save ran stays, as a draft on the new file.
  saved(base, savedFrom) {
    if (this.text === savedFrom) this.replace(base.text, 'save');
    this.moved(base);
  }
  // Compare with the file as it is on disk now.
  check(disk) {
    if (disk.hash === this.base) { this.baseText = disk.text; this.dirty = this.text !== disk.text; this.conflict = null; return; }
    if (this.text === disk.text) return this.moved(disk);
    // The file changed underneath. With no draft the new file is simply taken; a draft is
    // kept as it is and the conflict reported, never dropped.
    if (!this.dirty) { this.replace(disk.text, 'disk'); this.moved(disk); }
    else this.conflict = { disk: disk.hash };
  }
}

// Drafts by page and file, each kept in a file under the state directory.
export class DraftStore {
  constructor(dir, { keep = 500 } = {}) { this.dir = dir; this.keep = keep; this.docs = new Map(); this.writing = new Map(); }
  name(key, file) { return path.join(this.dir, key, `${hash(file).slice(0, 24)}.json`); }
  get(key, file) { return this.docs.get(`${key}\0${file}`) || null; }
  // The draft for a file whose saved state is `base` { hash, text }: the stored one, or new.
  async open(key, file, base) {
    let doc = this.get(key, file);
    if (!doc) {
      let stored = null;
      try {
        const read = JSON.parse(await readFile(this.name(key, file), 'utf8'));
        if (read.v === 1 && typeof read.text === 'string' && Number.isInteger(read.rev) && Array.isArray(read.log) && typeof read.base === 'string') stored = read;
        // A file that cannot be read as a draft is set aside, not written over.
        else await rename(this.name(key, file), `${this.name(key, file)}.damaged-${Date.now()}`);
      } catch (error) {
        if (error instanceof SyntaxError) await rename(this.name(key, file), `${this.name(key, file)}.damaged-${Date.now()}`).catch(() => {});
        else if (error.code !== 'ENOENT') throw error;
      }
      doc = this.get(key, file) || new DraftDoc(base, stored, this.keep);
      this.docs.set(`${key}\0${file}`, doc);
    }
    const before = doc.rev, was = doc.base;
    doc.check(base);
    if (doc.rev !== before || doc.base !== was) await this.persist(key, file);
    return doc;
  }
  // Atomic, in order, and coalesced: resolves once a write holding the current state is done.
  persist(key, file) {
    const id = `${key}\0${file}`, doc = this.docs.get(id), name = this.name(key, file);
    const state = this.writing.get(id) || { chain: Promise.resolve(), queued: null };
    this.writing.set(id, state);
    if (state.queued) return state.queued;
    const run = state.chain.then(async () => {
      state.queued = null;
      const bytes = JSON.stringify(doc);
      await mkdir(path.dirname(name), { recursive: true, mode: 0o700 });
      const temp = `${name}.${randomUUID().slice(0, 8)}.tmp`;
      try { await writeFile(temp, bytes, { mode: 0o600 }); await rename(temp, name); }
      finally { await rm(temp, { force: true }); }
    });
    state.queued = run; state.chain = run.catch(() => {});
    return run;
  }
}

// The store joined to the registered pages: which files have a shared draft (a page's
// `live` Markdown sources), what the file on disk is now, who is on the page, and saving.
export class SharedDrafts {
  constructor(config, stateDir, options = {}) {
    this.config = config; this.store = new DraftStore(path.join(stateDir, 'drafts'), options);
    this.known = new Map();     // key\0file -> { root, file, disk } for files checked against the registration
    this.sessions = new Map();  // key -> Map(session -> last seen)
  }
  async locate(url, file, options = {}) {
    if (typeof file !== 'string' || !file || file.length > 500) throw new Problem('Name the file.');
    const page = findPage(this.config, url, options), key = pageKey(page), id = `${key}\0${file}`;
    if (!this.known.has(id)) {
      const state = await inspectPage(this.config, url, { ...options, page });
      const info = state.info.find(s => s.file === file && sharedSource(s));
      if (!info) throw new Problem('That file has no shared draft on this page.', 404);
      if (info.locked) throw new Problem(`${info.label} is locked. Reopen it before editing.`, 409);
      this.known.set(id, { root: state.root, file, disk: null });
    }
    return { key, file, entry: this.known.get(id) };
  }
  // The file as saved now. Read again only when it has changed on disk.
  async disk(entry) {
    const filename = await safePath(entry.root, entry.file), s = await stat(filename);
    const mark = `${s.mtimeMs}:${s.size}:${s.ino}`;
    if (entry.disk?.mark !== mark) { const text = await readFile(filename, 'utf8'); entry.disk = { mark, text, hash: hash(text) }; }
    return entry.disk;
  }
  async doc(url, data, options) {
    const { key, file, entry } = await this.locate(url, data.file, options);
    const doc = await this.store.open(key, file, await this.disk(entry));
    return { key, file, doc, others: this.seen(key, data.session) };
  }
  seen(key, session) {
    const now = Date.now(), list = this.sessions.get(key) || new Map();
    this.sessions.set(key, list);
    if (typeof session === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(session)) list.set(session, now);
    for (const [name, at] of list) if (now - at > 6000) list.delete(name);
    return [...list.keys()].filter(name => name !== session).length;
  }
  answer(doc, others, rev) {
    const splices = rev === undefined ? undefined : doc.since(rev);
    return { rev: doc.rev, epoch: doc.epoch, base: doc.base, baseRev: doc.baseRev, dirty: doc.dirty, conflict: !!doc.conflict, others,
      ...(rev === undefined || splices === null ? { text: doc.text } : { splices }) };
  }
  async open(url, data, options) { const { doc, others } = await this.doc(url, data, options); return this.answer(doc, others); }
  async poll(url, data, options) { const { doc, others } = await this.doc(url, data, options); return this.answer(doc, others, data.rev); }
  async change(url, data, options) {
    if (typeof data.session !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(data.session)) throw new Problem('Name the session.');
    const { key, file, doc, others } = await this.doc(url, data, options);
    if (data.epoch !== undefined && data.epoch !== doc.epoch) return { ...this.answer(doc, others), results: (data.splices || []).map(() => 'refused: this is a different draft'), text: doc.text };
    const id = typeof data.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(data.id) ? data.id : undefined;
    const before = doc.rev, { results, repeat } = doc.change(data.rev, data.splices, data.session, id);
    if (doc.rev !== before) await this.store.persist(key, file);
    return { ...this.answer(doc, others, data.rev), results, ...(repeat ? { repeat: true } : {}) };
  }
  // The owner gives up a draft whose file changed underneath: the page takes the file as it is.
  async discard(url, data, options) {
    const { key, file, entry } = await this.locate(url, data.file, options);
    const doc = await this.store.open(key, file, await this.disk(entry));
    if (doc.conflict) { doc.replace(entry.disk.text, typeof data.session === 'string' ? data.session.slice(0, 64) : 'owner'); doc.moved(entry.disk); await this.store.persist(key, file); }
    return this.answer(doc, this.seen(key, data.session), data.rev);
  }
  // For publishing (src/publish.js): the live files of a page whose one draft differs from
  // the saved file, or sits on a file that changed underneath. Drafts kept from before a
  // restart count: they are read from the state folder, not only from memory. `state` is
  // inspectPage's, so every file of the registration is checked, on whichever page it shows.
  async unsaved(state) {
    const key = pageKey(state.page), out = [];
    for (const spec of state.sources) {
      if (!sharedSource(spec) || typeof state.texts[spec.file] !== 'string') continue;
      const doc = await this.store.open(key, spec.file, { hash: hash(state.texts[spec.file]), text: state.texts[spec.file] });
      if (doc.dirty || doc.conflict) out.push(spec.file);
    }
    return out;
  }
  // For the agent's command (src/chat.js): the open draft of a file, and one splice into it.
  peek(key, file) { return this.store.get(key, file); }
  async splice(key, file, splice, by) {
    const doc = this.store.get(key, file), entry = doc.put(splice, by);
    await this.store.persist(key, file);
    return entry;
  }
  // Saving goes through SourceStore as ever. A browser on a shared draft states the revision
  // it reviewed; the save is refused unless that is still the server's draft, word for word,
  // so what is written is the one draft and what the owner saw. Afterwards the saved file is
  // the draft's new base, and every browser follows it there.
  async save(store, request, options = {}) {
    const stamp = request.shared && typeof request.shared === 'object' ? request.shared : null;
    const { shared, ...rest } = request;
    let key = null;
    try { key = pageKey(findPage(this.config, request.url, options)); } catch { /* SourceStore reports it */ }
    const doc = stamp && key && typeof stamp.file === 'string' ? this.store.get(key, stamp.file) : null;
    if (doc && (doc.rev !== stamp.rev || (typeof rest.sources?.[stamp.file] === 'string' && rest.sources[stamp.file] !== doc.text)))
      throw new Problem('The shared draft changed while you were reviewing it. This page is being brought up to date: review it and save again.', 409);
    const result = await store.save(rest, options);
    for (const [id, entry] of this.known) {
      const [k, file] = id.split('\0'), open = k === key ? this.store.get(k, file) : null;
      if (!open || !result.files.includes(file)) continue;
      const disk = await this.disk(entry);
      // A save from this draft finishes it. Any other save of the file moves the base under a
      // draft that is then checked like an outside change: kept, and reported if it differs.
      if (open === doc && typeof rest.sources?.[file] === 'string') open.saved(disk, rest.sources[file]); else open.check(disk);
      await this.store.persist(k, file);
    }
    return result;
  }
}
