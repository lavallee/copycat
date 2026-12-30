// Agent profiles, optional: any toucan-profiles-NAME executable on PATH (Toucan's plugin
// convention; docs/agents.md) can list named agents. A page may then use one: Copycat loads its
// instructions and read-only context files into the live agent's brief. A profile never widens
// the agent's writable sandbox.
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { mkdir, readFile, realpath, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const PLUGIN_PREFIX = 'toucan-profiles-';
const CACHE_MS = 60_000;
const MAX_BUDGET = 60_000;
const DEFAULT_BUDGET = 24_000;

let cachedList = { at: 0, profiles: [] };
const cachedPlugins = new Map();

function discoverPlugins() {
  const found = new Map();
  for (const dir of (process.env.PATH || '').split(path.delimiter).filter(Boolean)) {
    let entries;
    try { entries = readdirSync(dir); } catch { continue; }
    for (const name of entries) {
      if (!name.startsWith(PLUGIN_PREFIX)) continue;
      const source = name.slice(PLUGIN_PREFIX.length);
      if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(source) || found.has(source)) continue;
      const full = path.join(dir, name);
      try {
        const st = statSync(full);
        if (!st.isFile() || !(st.mode & 0o111) || (st.mode & 0o002)) continue;
        found.set(source, full);
      } catch { /* skip unreadable */ }
    }
  }
  return found;
}

function runPlugin(bin, args, timeout = 8000) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout, maxBuffer: 4_000_000, env: process.env }, (error, stdout, stderr) => {
      if (error) return reject(new Error((stderr || error.message || 'profile plugin failed').trim()));
      try { resolve(JSON.parse(stdout || '{}')); }
      catch { reject(new Error('profile plugin returned invalid JSON')); }
    });
  });
}

/** List all available agent profiles across toucan-profiles-* plugins on PATH. */
export async function listProfiles({ fresh = false } = {}) {
  if (!fresh && Date.now() - cachedList.at < CACHE_MS && cachedList.profiles.length) return cachedList.profiles;
  const plugins = discoverPlugins();
  cachedPlugins.clear();
  for (const [k, v] of plugins) cachedPlugins.set(k, v);
  const out = [];
  for (const [source, bin] of plugins) {
    try {
      const data = await runPlugin(bin, ['list']);
      for (const p of Array.isArray(data.profiles) ? data.profiles : []) {
        if (!p || typeof p.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,60}$/i.test(p.id)) continue;
        out.push({
          ref: `${source}/${p.id}`,
          source,
          id: p.id,
          name: String(p.name || p.id),
          description: String(p.description || ''),
          ...(p.color ? { color: String(p.color) } : {}),
        });
      }
    } catch { /* skip unavailable plugin */ }
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  cachedList = { at: Date.now(), profiles: out };
  return out;
}

async function readContextFiles(profile) {
  const workdir = typeof profile.workdir === 'string' && profile.workdir && existsSync(profile.workdir)
    ? await realpath(profile.workdir).catch(() => null) : null;
  if (!workdir || !Array.isArray(profile.context) || !profile.context.length) return '';
  const budget = Math.min(MAX_BUDGET, Math.max(1000, Number(profile.budget) || DEFAULT_BUDGET));
  let used = 0;
  const parts = [];
  for (const item of profile.context) {
    if (used >= budget) break;
    const rawPath = typeof item === 'string' ? item : item?.path;
    if (typeof rawPath !== 'string' || !rawPath) continue;
    const resolved = await realpath(path.isAbsolute(rawPath) ? rawPath : path.resolve(workdir, rawPath)).catch(() => null);
    if (!resolved || (resolved !== workdir && !resolved.startsWith(workdir + path.sep))) continue;
    let body;
    try { body = await readFile(resolved, 'utf8'); } catch { continue; }
    const remaining = budget - used;
    const slice = body.length > remaining ? `${body.slice(0, remaining)}\n…(truncated)` : body;
    used += slice.length;
    const label = (typeof item === 'object' && item?.label) || path.relative(workdir, resolved);
    parts.push(`--- ${label} ---\n${slice}`);
  }
  return parts.join('\n\n');
}

/** Resolve one profile ref ("local/editor") into instructions and bounded read-only context. */
export async function getProfile(ref) {
  if (typeof ref !== 'string') return null;
  const m = /^([a-z0-9][a-z0-9-]{0,40})\/([a-z0-9][a-z0-9._-]{0,60})$/i.exec(ref.trim());
  if (!m) return null;
  const [, source, id] = m;
  let bin = cachedPlugins.get(source);
  if (!bin) {
    const plugins = discoverPlugins();
    bin = plugins.get(source);
    if (bin) cachedPlugins.set(source, bin);
  }
  if (!bin) return null;
  const data = await runPlugin(bin, ['get', id]);
  const contextText = await readContextFiles(data);
  return {
    ref: `${source}/${id}`,
    source,
    id,
    name: String(data.name || id),
    description: String(data.description || ''),
    ...(data.color ? { color: String(data.color) } : {}),
    workdir: typeof data.workdir === 'string' ? data.workdir : '',
    instructions: String(data.instructions || ''),
    contextText,
  };
}

/** Persist each page's selected profile ref under stateDir/profiles/<key>.json. */
export class ProfileStore {
  constructor(stateDir) { this.dir = path.join(stateDir, 'profiles'); }
  file(key) { return path.join(this.dir, `${key}.json`); }
  async get(key) {
    try {
      const data = JSON.parse(await readFile(this.file(key), 'utf8'));
      return typeof data?.ref === 'string' ? data.ref : null;
    } catch { return null; }
  }
  async set(key, ref) {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    if (!ref) { await unlink(this.file(key)).catch(() => {}); return null; }
    await writeFile(this.file(key), JSON.stringify({ ref, updatedAt: new Date().toISOString() }) + '\n', { mode: 0o600 });
    return ref;
  }
}
