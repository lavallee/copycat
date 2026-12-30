// Guarded publishing: a registered page may name a trusted release command in the server's
// own configuration ("publish": { "command": ["/absolute/executable", "arg", ...] }), and the
// page's owner may then put saved source live from the page. The browser sends the page and
// the file revisions it reviewed and nothing else: it cannot choose a command, an argument,
// a path, a destination or a commit message.
//
// A release runs inside the same queue as source saves, so nothing is written under it, and
// only after every check in `blockers` passes, both when it is asked for and again at the
// head of the queue. What is reported is what the command's exit said, never more.
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, readdir, writeFile, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Problem, findPage, inspectPage, readOptional, tomlNodes } from './source.js';
import { pageKey } from './draft.js';

const trusted = command => Array.isArray(command) && command.length > 0
  && command.every(s => typeof s === 'string' && s.length > 0 && !s.includes('\0')) && path.isAbsolute(command[0]);

// The publish settings of a page as the server will use them, or null when the page cannot
// publish. A malformed setting disables publishing; it is never repaired by guessing.
export function publishConfig(config, page) {
  const p = page?.publish;
  if (config.sandbox || !p || typeof p !== 'object' || !trusted(p.command)) return null;
  const checks = p.checks === undefined ? [] : p.checks;
  if (!Array.isArray(checks) || !checks.every(trusted)) return null;
  if (p.artifact !== undefined && (typeof p.artifact !== 'string' || !p.artifact)) return null;
  if (p.timeout !== undefined && !(Number(p.timeout) > 0)) return null;
  return { command: p.command, checks, allowDraft: p.allowDraft === true, artifact: p.artifact,
    // A release with no limit of its own is stopped after half an hour, so a hung command
    // cannot hold the save queue until the server restarts.
    timeout: (p.timeout ? Number(p.timeout) : 1800) * 1000, label: typeof p.label === 'string' ? p.label.slice(0, 200) : '' };
}

// The status an Artoo artifact declares for itself: [artifact] status = "…".
export async function artifactStatus(root, file = 'artifact.toml') {
  let raw;
  // A file that is there but cannot be read is not taken for "no artifact": the page stays unpublishable.
  try { raw = await readOptional(root, file); } catch { return { found: true, status: null }; }
  if (raw === null) return { found: false };
  const node = tomlNodes(raw, { file, toml: ['artifact.status'] })[0];
  return { found: true, status: node ? node.text.trim().toLowerCase() : null };
}

export class Publisher {
  constructor(config, store, stateDir, { drafts = null } = {}) {
    this.config = config; this.store = store; this.drafts = drafts;
    this.stateDir = path.resolve(stateDir);
    this.dir = path.join(this.stateDir, 'publishes'); this.jobs = new Map(); this.active = false;
  }
  enabled(page) { return !!publishConfig(this.config, page); }
  async init() {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    for (const name of (await readdir(this.dir)).sort()) {
      if (!name.endsWith('.json')) continue;
      let job;
      try { job = JSON.parse(await readFile(path.join(this.dir, name), 'utf8')); } catch { continue; }
      if (!job.id || !job.page) continue;
      if (job.status === 'running') {
        job.status = 'interrupted'; job.finishedAt = new Date().toISOString();
        job.message = 'The editor server restarted during publication. Publishing and source saves are paused until an operator confirms the previous release has stopped.';
        await this.persist(job);
      }
      this.jobs.set(job.id, job);
      if (job.status === 'interrupted' && !job.cleared)
        this.store.writeBlock = `An interrupted release needs operator review before saving or publishing. Check its private release log (${path.join(this.dir, `${job.id}.log`)}), confirm the old release has stopped, then set "cleared": true in its receipt beside the log and restart the editor server.`;
    }
  }
  publicJob(job, files) {
    if (!job) return null;
    const { id, url, status, startedAt, finishedAt, message } = job;
    return { id, url, status, startedAt, finishedAt, message,
      // Where the operator finds the private log, relative to the server's state folder.
      log: `publishes/${job.id}.log`,
      currentSource: !!files && Object.keys(files).length === Object.keys(job.files || {}).length &&
        Object.entries(files).every(([file, digest]) => job.files?.[file] === digest) };
  }
  lastJob(key) { return [...this.jobs.values()].reverse().find(j => j.page === key) || null; }
  validateRequest(request, allowed) {
    if (!request || typeof request !== 'object' || Array.isArray(request) || Object.keys(request).some(k => !allowed.includes(k)))
      throw new Problem('Unexpected publication request fields.');
  }
  async persist(job) {
    const receipt = path.join(this.dir, `${job.id}.json`);
    await writeFile(`${receipt}.tmp`, JSON.stringify(job, null, 2), { mode: 0o600 });
    await rename(`${receipt}.tmp`, receipt);
  }
  // Saves Copycat made to this page since its last successful publication, oldest first.
  async savesSince(page, key) {
    const last = [...this.jobs.values()].filter(j => j.page === key && j.status === 'succeeded').map(j => j.startedAt).sort().at(-1) || '';
    let history = [];
    try { history = await readdir(path.join(this.stateDir, 'history')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const saves = [];
    let build = null;
    for (const id of history.sort()) {
      let receipt;
      try { receipt = JSON.parse(await readFile(path.join(this.stateDir, 'history', id, 'receipt.json'), 'utf8')); } catch { continue; }
      if (receipt.status !== 'saved') continue;
      let owner = null;
      try { owner = findPage(this.config, receipt.url, { host: true }); } catch { /* a receipt of a page no longer registered */ }
      if (owner !== page) continue;
      if (receipt.build) build = { ok: !!receipt.build.ok, at: receipt.savedAt };
      if (receipt.savedAt > last) saves.push({ id: receipt.id, savedAt: receipt.savedAt, files: (receipt.files || []).map(f => f.file),
        count: (receipt.changes?.length || 0) + (receipt.sources?.length || 0) });
    }
    return { saves, build };
  }
  // Every reason this page may not be published now, in the owner's words, and what would
  // ship. An empty `reasons` is the only state in which a release may start.
  async blockers(state, { queued = false } = {}) {
    const { page, root } = state, key = pageKey(page), settings = publishConfig(this.config, page);
    const reasons = [];
    const ship = { name: page.name, label: settings?.label || '', checks: settings?.checks.length || 0,
      files: Object.entries(state.files).map(([file, revision]) => ({ file, revision: revision.slice(0, 12) })), saves: [], artifact: null, build: null };
    if (!settings) return { reasons: ['Publishing is not configured for this source.'], ship, status: 403 };
    if (this.store.writeBlock) reasons.push(this.store.writeBlock);
    if (this.active && !queued) reasons.push('A publication is already running. Check its status before starting another.');
    // (At the head of the queue no save is running; one waiting behind runs after the release.)
    if (this.store.saving > 0 && !queued) reasons.push('A save is in progress. Wait for it to finish, then review what will ship.');
    const { saves, build } = await this.savesSince(page, key);
    ship.saves = saves;
    // Publish is offered for any known change: the source differs from what the last
    // successful publication shipped, whether Copycat saved it or it was changed outside
    // (an agent, an editor, a pull). A page never published from here counts as changed.
    const shipped = [...this.jobs.values()].filter(j => j.page === key && j.status === 'succeeded').sort((a, b) => a.startedAt < b.startedAt ? -1 : 1).at(-1);
    const moved = !shipped?.files ? Object.keys(state.files) : Object.keys(state.files).filter(file => shipped.files[file] !== state.files[file]);
    const changed = moved.length > 0 || (shipped?.files && Object.keys(shipped.files).some(file => !(file in state.files)));
    ship.changed = moved.map(file => state.info.find(i => i.file === file)?.label || file);
    ship.outside = changed && !saves.length;   // changed, but not by a save made here
    ship.first = !shipped;
    if (!changed) reasons.push('Nothing in this page’s source has changed since its last publication.');
    // The one shared draft of each live file must be saved (or given up) first: what ships is
    // the saved source, and a release that leaves reviewed words behind is not what was meant.
    for (const file of this.drafts ? await this.drafts.unsaved(state) : [])
      reasons.push(`The shared draft of ${state.info.find(s => s.file === file)?.label || file} has unsaved changes. Save them, or undo them, before publishing.`);
    const artifact = await artifactStatus(root, settings.artifact);
    if (artifact.found) {
      ship.artifact = { status: artifact.status || 'unknown', allowDraft: settings.allowDraft };
      if (!settings.allowDraft && artifact.status === 'draft') reasons.push('This artifact is marked draft in artifact.toml. Change its status when it is ready, or allow drafts in this page’s publish settings.');
      else if (!settings.allowDraft && !artifact.status) reasons.push('The status in artifact.toml could not be read, so this cannot be told from a draft. Give it a status, or allow drafts in this page’s publish settings.');
    } else if (settings.artifact) reasons.push(`${settings.artifact} could not be read, so the artifact’s status is unknown.`);
    for (const s of state.info.filter(s => s.statusEnabled)) {
      if (s.changedSinceLock) reasons.push(`${s.label} changed after it was locked and has not been locked again. Review and lock it, or return it to draft, before publishing.`);
      else if (s.status === 'in review') reasons.push(`${s.label} is in review and not yet locked. Lock it, or return it to draft, before publishing.`);
    }
    const lastBuild = this.store.builds.get(page) || build;
    if (page.build && lastBuild) ship.build = lastBuild;
    if (page.build && lastBuild && !lastBuild.ok) reasons.push('The last page build failed, so the built page is not the saved source. Fix the build and rebuild before publishing.');
    for (const s of state.info.filter(s => s.builtRevision !== undefined && s.builtRevision !== s.revision))
      reasons.push(`The built page shows an older version of ${s.label}. Rebuild it before publishing.`);
    return { reasons, ship, key, settings, unpublished: !!changed, status: 409 };
  }
  // What the page shows about publishing: whether it is set up, whether it may run, and the last release.
  async info(url, options = {}) {
    // A page that cannot publish costs nothing more than finding its registration.
    let page;
    try { page = findPage(this.config, url, options); } catch { return { enabled: false }; }
    if (!this.enabled(page)) return { enabled: false };
    const state = await inspectPage(this.config, url, { ...options, page });
    const { reasons, ship, key, unpublished } = await this.blockers(state);
    return { enabled: true, blocked: this.store.writeBlock || null, ready: !reasons.length, reasons, unpublished, label: ship.label,
      job: this.publicJob(this.lastJob(key), state.files) };
  }
  // What a release started now would ship, for the owner to read before confirming.
  async preview(request, options = {}) {
    this.validateRequest(request, ['url']);
    const state = await inspectPage(this.config, request.url, options);
    const { reasons, ship, key, status } = await this.blockers(state);
    if (!key) throw new Problem(reasons[0], status);
    return { ready: !reasons.length, reasons, ...ship, job: this.publicJob(this.lastJob(key), state.files) };
  }
  async status(request, options = {}) {
    this.validateRequest(request, ['url', 'id']);
    const state = await inspectPage(this.config, request.url, options);
    const job = typeof request.id === 'string' ? this.jobs.get(request.id) : null;
    if (!job || job.page !== pageKey(state.page)) throw new Problem('Publication not found for this page.', 404);
    return this.publicJob(job, state.files);
  }
  start(request, options = {}) {
    let page;
    try {
      this.validateRequest(request, ['url', 'files']);
      page = findPage(this.config, request.url, options);
      if (!this.enabled(page)) throw new Problem('Publishing is not configured for this source.', 403);
      if (this.store.writeBlock) throw new Problem(this.store.writeBlock, 409);
      if (this.active) throw new Problem('A publication is already running. Check its status before starting another.', 409);
      if (this.store.saving > 0) throw new Problem('A save is in progress. Wait for it to finish, then review what will ship.', 409);
    } catch (error) { return Promise.reject(error); }
    this.active = true;
    let ready, reject;
    const response = new Promise((resolve, fail) => { ready = resolve; reject = fail; });
    // Hold the same queue as source saves for the entire release. A browser timeout
    // does not cancel the job, and a second source save cannot enter its build.
    this.store.serial(async () => {
      const state = await inspectPage(this.config, request.url, { ...options, page });
      if (!request.files || typeof request.files !== 'object' || Object.keys(request.files).length !== Object.keys(state.files).length ||
          Object.entries(state.files).some(([file, digest]) => request.files[file] !== digest))
        throw new Problem('The saved source changed. Reopen Copycat and review the current source before publishing.', 409);
      const { reasons, key, settings, status } = await this.blockers(state, { queued: true });
      if (reasons.length) throw new Problem(reasons[0], status);
      const job = { id: `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`, page: key,
        url: state.page.url || request.url, files: state.files, status: 'running', startedAt: new Date().toISOString(), message: 'Publishing saved source…' };
      await this.persist(job); this.jobs.set(job.id, job); ready(this.publicJob(job, state.files));
      try {
        let failedCheck = null;
        for (const [index, check] of settings.checks.entries()) {
          const code = await this.run(job, check, state.root, settings.timeout);
          if (code !== 0) { failedCheck = { index, code }; break; }
        }
        if (failedCheck) {
          job.status = 'failed';
          job.message = `Check ${failedCheck.index + 1} of ${settings.checks.length} failed (exit ${failedCheck.code}), so the release was not started and nothing was published. Your source is saved. See the editor server’s release log.`;
        } else {
          const code = await this.run(job, settings.command, state.root, settings.timeout);
          job.status = code === 0 ? 'succeeded' : 'failed';
          job.message = code === 0 ? 'Published. The release command finished and reported success.'
            : `Publication failed (exit ${code}). Your source is saved; the site may be partly released. Check the editor server’s release log before retrying.`;
        }
      } catch {
        job.status = 'failed'; job.message = 'The release command could not complete. Your source is saved. Check the editor server’s release log before retrying.';
      }
      job.finishedAt = new Date().toISOString(); await this.persist(job);
    }).catch(error => reject(error)).finally(() => { this.active = false; });
    return response;
  }
  run(job, [command, ...args], root, timeout = 0) {
    return new Promise((resolve, reject) => {
      const log = createWriteStream(path.join(this.dir, `${job.id}.log`), { flags: 'a', mode: 0o600 });
      const child = spawn(command, args, { cwd: root, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, COPYCAT_PUBLISH_URL: job.url, COPYCAT_PUBLISH_FILES: JSON.stringify(job.files), COPYCAT_STATE_DIR: this.stateDir } });
      child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false });
      let logError;
      const timer = timeout ? setTimeout(() => child.kill('SIGTERM'), timeout) : null;
      log.on('error', error => { logError = error; });
      child.on('error', error => { clearTimeout(timer); log.end(); reject(error); });
      child.on('close', (code, signal) => {
        clearTimeout(timer);
        log.end(() => logError ? reject(logError) : resolve(signal ? `signal ${signal}` : code));
      });
    });
  }
}
