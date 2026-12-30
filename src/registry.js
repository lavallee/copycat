// One Copycat for several projects (docs/registrations.md): pages registered by the projects
// that own them, instead of a server per project. The service's config names a folder ("pagesFrom");
// each file in it registers one project's pages under its own name:
//
//   { "config": "/abs/path/to/that/project's/copycat.json" }       a config the project keeps
//   { "config": "…", "mount": "/handbook/overview/" }               and where its pages are served
//   { "root": "…", "pages": [ … ] }                                   or the pages themselves
//
// A registered page keeps its own root (its paths resolve from the config that named them)
// and the key it had on its own server, so its conversation, drafts and history carry over.
// A served page is mounted under the registration's path (/NAME/ by default), so two projects
// that both serve at /doc/ do not collide. The folder is read again every few seconds: a
// project registers, changes or leaves without a restart.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pageKey } from './draft.js';

const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** The pages one registration file brings, resolved and mounted; or throws, saying why. */
export function registeredPages(file) {
  const name = path.basename(file, '.json');
  if (!NAME.test(name)) throw new Error(`${path.basename(file)}: a registration is named in lower case, digits and dashes`);
  const entry = JSON.parse(readFileSync(file, 'utf8'));
  const target = typeof entry.config === 'string' ? path.resolve(path.dirname(file), entry.config) : file;
  const config = target === file ? entry : JSON.parse(readFileSync(target, 'utf8'));
  if (!Array.isArray(config.pages)) throw new Error(`${path.basename(file)}: ${target === file ? 'no pages' : `${target} has no pages`}`);
  const base = path.dirname(target);
  const mount = typeof entry.mount === 'string' && /^\/[A-Za-z0-9/_-]*\/$/.test(entry.mount) ? entry.mount : `/${name}/`;
  return config.pages.map(original => {
    const page = structuredClone(original);
    page.key ||= pageKey(original);
    page.root = path.resolve(base, original.root || config.root || '.');
    page.registration = name;
    if (page.serve) page.serve = { ...page.serve, path: mount + String(page.serve.path || '/').replace(/^\/+/, '').replace(/\/?$/, '/').replace(/^\/$/, '') };
    return page;
  });
}

/**
 * Keeps `config.pages` as the service's own pages plus every registered one. `prepare`
 * finishes a page as the server does its own (the agent from the environment). Returns
 * { refresh, stop }; refresh() runs once at once. A registration that cannot be read is
 * left out and reported once, until it changes.
 */
export function followRegistrations(config, dir, { prepare = page => page, log = console.error, every = 3000 } = {}) {
  const own = config.pages.filter(p => !p.registration);
  const known = new Map();   // file -> { mtime, pages, error }
  const refresh = () => {
    let files = [];
    try { files = readdirSync(dir).filter(n => n.endsWith('.json')).map(n => path.join(dir, n)); } catch (error) { if (error.code !== 'ENOENT') log(`Registrations: ${error.message}`); }
    const seen = new Set();
    for (const file of files) {
      seen.add(file);
      let stamp = '';
      try {
        const entry = JSON.parse(readFileSync(file, 'utf8'));
        const target = typeof entry.config === 'string' ? path.resolve(dir, entry.config) : null;
        stamp = `${statSync(file).mtimeMs}:${target ? statSync(target).mtimeMs : ''}`;
      } catch { stamp = 'unreadable'; }
      if (known.get(file)?.stamp === stamp) continue;
      try { known.set(file, { stamp, pages: registeredPages(file).map(prepare) }); }
      catch (error) { known.set(file, { stamp, pages: [] }); log(`Registration ${path.basename(file)} is left out: ${error.message}`); }
    }
    for (const file of known.keys()) if (!seen.has(file)) known.delete(file);
    // Two pages served at one path: the first registered (by file name) keeps it.
    const taken = new Set(own.filter(p => p.serve).map(p => p.serve.path)), pages = [...own];
    for (const [file, { pages: listed }] of [...known].sort(([a], [b]) => a.localeCompare(b))) for (const page of listed) {
      if (page.serve && taken.has(page.serve.path)) { log(`Registration ${path.basename(file)}: ${page.serve.path} is already served; that page is left out.`); continue; }
      if (page.serve) taken.add(page.serve.path);
      pages.push(page);
    }
    config.pages.splice(0, config.pages.length, ...pages);
  };
  refresh();
  const timer = setInterval(refresh, every);
  timer.unref?.();
  return { refresh, stop: () => clearInterval(timer) };
}
