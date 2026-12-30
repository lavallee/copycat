// Owned sites that follow a feed (docs/feedback.md): a `sites` entry with "from" names a list
// of host patterns, at a URL or in a file: { "v": 1, "patterns": ["example.com", "*.example.com"] }. The patterns become the site's `hosts`. The feed is read when the server starts and
// every ten minutes after; the last good copy is kept in the state folder, so a feed that
// cannot be reached leaves the site as it last was, and a server that starts offline still
// knows its sites.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const EVERY = 10 * 60 * 1000;

/** The host patterns in a feed's answer, or an error saying what is wrong with it. */
export function patternsOf(answer) {
  if (!answer || answer.v !== 1 || !Array.isArray(answer.patterns)) throw new Error('not a version 1 list of host patterns');
  const patterns = answer.patterns.filter(p => typeof p === 'string' && /^(\*\.)?[a-z0-9.-]{1,253}$/i.test(p));
  if (!patterns.length) throw new Error('it names no hosts');
  return patterns;
}

async function fetchFeed(from) {
  if (/^https?:\/\//.test(from)) {
    const response = await fetch(from, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json', 'User-Agent': 'copycat-sites' } });
    if (!response.ok) throw new Error(`it answered ${response.status}`);
    return response.json();
  }
  return JSON.parse(await readFile(from, 'utf8'));
}

/**
 * Fills in `hosts` for every site that has "from", now and every ten minutes. Returns a
 * function that stops the refresh. `log` hears what could not be read.
 */
export async function followSites(config, stateDir, { log = console.error, every = EVERY } = {}) {
  const feeds = (config.sites || []).filter(site => typeof site.from === 'string');
  if (!feeds.length) return () => {};
  const dir = path.join(stateDir, 'sites');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const cacheOf = site => path.join(dir, `${createHash('sha256').update(site.from).digest('hex').slice(0, 16)}.json`);
  const refresh = async () => {
    for (const site of feeds) {
      site.name ||= 'Owned sites';
      try {
        site.hosts = patternsOf(await fetchFeed(site.from));
        await writeFile(cacheOf(site), JSON.stringify({ v: 1, patterns: site.hosts, from: site.from, at: new Date().toISOString() }), { mode: 0o600 });
      } catch (error) {
        if (!site.hosts) { try { site.hosts = patternsOf(JSON.parse(await readFile(cacheOf(site), 'utf8'))); } catch { site.hosts = []; } }
        log(`The owned sites at ${site.from} could not be read (${error.message}); ${site.hosts.length ? 'keeping the last copy' : 'no pages are owned through it until it can be'}.`);
      }
    }
  };
  await refresh();
  const timer = setInterval(refresh, every);
  timer.unref?.();
  return () => clearInterval(timer);
}
