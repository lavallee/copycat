// A page's versions, for the History panel (Leyline's ./history-panel over its
// ./server/history). A version is every source file of the page as the person saw it: the
// file on disk, or the shared draft of a live page where there is one. One is kept after
// each save, one when an agent request begins (a checkpoint, labelled with the request),
// and one whenever the owner names the present moment.
//
// Nothing here writes a source file. Restoring is the editor's: it reads a version and puts
// its text into the draft, where it is reviewed and saved like any other edit.
//
// The store lives in `<state>/versions/`, beside (and separate from) the save receipts in
// `<state>/history/`.
import path from 'node:path';
import { createHistory } from '@lyra-forge/leyline/server/history';
import { inspectPage, Problem } from './source.js';
import { pageKey } from './draft.js';

export class PageVersions {
  constructor(config, stateDir, drafts = null) {
    this.config = config;
    this.drafts = drafts;
    this.history = createHistory({ dir: path.join(stateDir, 'versions'), onError: error => console.error(error) });
  }

  /** The page's files as they are now: disk, with a live page's shared draft over it. */
  async state(url, options) {
    const state = await inspectPage(this.config, url, options);
    const key = pageKey(state.page);
    const files = {};
    for (const file of Object.keys(state.files)) {
      const shared = this.drafts?.store?.get(key, file);
      const text = typeof shared?.text === 'string' ? shared.text : state.texts[file];
      if (typeof text === 'string') files[file] = text;
    }
    const restorable = state.info.filter(s => s.sourceView).map(s => s.file);
    return { key, data: { files }, parts: files, restorable };
  }

  async list(url, options) {
    const now = await this.state(url, options);
    const versions = this.history.list(now.key);
    return { versions, current: !versions.length || this.history.isCurrent(now.key, now), restorable: now.restorable };
  }

  async read(url, n, options) {
    const now = await this.state(url, options);
    const version = Number.isInteger(n) && n > 0 ? this.history.read(now.key, n) : null;
    if (!version) throw new Problem('That version is no longer kept.', 404);
    // Only the files this page still has, and that the editor can put back whole.
    const files = Object.fromEntries(Object.entries(version.data?.files || {}).filter(([file]) => now.restorable.includes(file)));
    return { n: version.n, data: { files }, restorable: now.restorable };
  }

  /** After a save: a version of what was saved. Returns it, or null when nothing changed. */
  async saved(url, options) {
    const now = await this.state(url, options);
    return this.history.save(now.key, { ...now, source: 'save', label: 'Saved' });
  }

  /** The owner names the present moment. */
  async name(url, label, options) {
    if (typeof label !== 'string' || !label.trim() || label.length > 200) throw new Problem('Name the version in up to 200 characters.');
    const now = await this.state(url, options);
    const version = this.history.save(now.key, { ...now, source: 'named', label: label.trim(), named: true });
    return { version };
  }

  /** As an agent request begins: the state it started from, kept with the request's id. */
  async checkpoint(url, request, label, options) {
    if (typeof request !== 'string' || !request || request.length > 200) return null;
    const now = await this.state(url, options);
    const words = typeof label === 'string' ? label.replace(/\s+/g, ' ').trim() : '';
    return this.history.checkpoint(now.key, request, now, { label: words ? `Before “${words.length > 60 ? `${words.slice(0, 60)}…` : words}”` : 'Before an agent request' });
  }
}
