import http from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFile, writeFile, mkdir, realpath, stat } from 'node:fs/promises';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SourceStore, Problem, pageRoot, findPage } from './source.js';
import { ReviewStore } from './review.js';
import { AgentRunner } from './agent.js';
import { Chat } from './chat.js';
import { SharedDrafts } from './draft.js';
import { Publisher } from './publish.js';
import { addAsset, serveAsset } from './assets.js';
import { listDiagrams, addDiagram } from './diagrams.js';
import { printPdf } from './pdf.js';
import { streamConversation } from '@lyra-forge/leyline/server/stream';
import { PageVersions } from './versions.js';
import { PageWork } from './work.js';
import { followSites } from './sites.js';
import { followRegistrations } from './registry.js';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configFile = path.resolve(process.env.COPYCAT_CONFIG || path.join(project, 'copycat.local.json'));
let config;
try { config = JSON.parse(await readFile(configFile, 'utf8')); }
catch (error) {
  if (process.env.COPYCAT_CONFIG || error.code !== 'ENOENT') throw error;
  config = JSON.parse(await readFile(path.join(project, 'copycat.example.json'), 'utf8'));
  config.sandbox = true;
}
const configDir = path.dirname(configFile);
config.root = path.resolve(configDir, config.root || '.');
// A page as the server keeps it: its root resolved, its served path ending in a slash, and
// the agent from the server's own environment, never the browser's.
function preparePage(page, base = configDir) {
  if (page.root) page.root = path.resolve(base, page.root);
  if (page.serve) page.serve.path = page.serve.path.replace(/\/?$/, '/');
  // The agent's executable comes from the server's own environment, never the browser.
  if (page.agent && process.env.COPYCAT_AGENT_BIN) page.agent.bin = process.env.COPYCAT_AGENT_BIN;
  if (page.agent && process.env.COPYCAT_AGENT_PRESET) page.agent.preset = process.env.COPYCAT_AGENT_PRESET;
  if (page.agent && process.env.COPYCAT_AGENT_COMMAND) Object.assign(page.agent, { preset: 'command', command: JSON.parse(process.env.COPYCAT_AGENT_COMMAND) });
  if (page.agent?.preset === 'none') delete page.agent;
  return page;
}
config.pages ||= [];
for (const page of config.pages) preparePage(page);
// Owned sites (docs/feedback.md): every page on them opens for feedback.
for (const site of config.sites || []) if (site.root) site.root = path.resolve(configDir, site.root);
const stateDir = config.state ? path.resolve(configDir, config.state) : path.join(project, '.copycat');
await mkdir(stateDir, { recursive: true, mode: 0o700 });
let token;
try { token = (await readFile(path.join(stateDir, 'token'), 'utf8')).trim(); }
catch { token = randomBytes(32).toString('hex'); await writeFile(path.join(stateDir, 'token'), token, { mode: 0o600 }); }
// Sites that follow a feed (src/sites.js) know their hosts before the first page is asked for.
await followSites(config, stateDir);
// Pages registered by the projects that own them (src/registry.js; docs/registrations.md).
if (config.pagesFrom) followRegistrations(config, path.resolve(configDir, config.pagesFrom), { prepare: page => preparePage(page, page.root) });
const store = new SourceStore(config, stateDir);
const review = new ReviewStore(store);
const agents = new AgentRunner(store, stateDir);
const port = Number(process.env.PORT || 8940);
const drafts = new SharedDrafts(config, stateDir);
const versions = new PageVersions(config, stateDir, drafts);
// Work a page sends elsewhere, to the runners its config names (src/work.js).
const work = new PageWork(config, stateDir);
const chat = new Chat(agents, stateDir, review, port, drafts);
chat.work = work;   // the live agent may send work too (its dispatch command)
// Publishing is set per page ("publish" on the page) in this file only; see docs/publishing.md.
if (config.publish) console.warn('Ignoring the top-level "publish" setting: name the release command on the page it publishes.');
const publisher = new Publisher(config, store, stateDir, { drafts });
await publisher.init();
const withPublish = async (page, url, o) => ({ ...page, publish: await publisher.info(url, o) });
// Files written beside the source (images, diagrams) wait while a release reads the tree.
const quiet = task => { if (publisher.active) throw new Problem('A publication is running. Add this once it has finished.', 409); if (store.writeBlock) throw new Problem(store.writeBlock, 409); return task(); };
// Served pages are looked up on each request: a page registered later is served at once.
const served = () => config.pages.filter(p => p.serve);
// Host mode serves registered pages with the editor injected. The page carries a
// per-process key; API calls with it must come from an allowed origin and host.
const hostToken = randomBytes(24).toString('hex');
const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
const origins = new Set([...hosts].map(h => `http://${h}`));
for (const origin of [...(process.env.COPYCAT_HOST_ORIGINS || '').split(','), ...(config.host?.origins || [])].map(o => o.trim()).filter(Boolean)) {
  const u = new URL(origin);
  if (u.protocol !== 'https:' || u.origin !== origin || u.username) throw new Error(`Use an exact https:// origin for remote access, not ${origin}.`);
  hosts.add(u.host); origins.add(origin);
}
const escapeHtml = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// The front page of a server with several pages: every page it serves, by registration.
const pageList = pages => `<!doctype html><meta charset="utf-8"><title>Copycat</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:16px/1.5 ui-sans-serif,system-ui,sans-serif;max-width:44rem;margin:48px auto;padding:0 20px;color:#171717}h1{font-size:20px}li{margin:6px 0}a{color:inherit}small{color:#737373}</style>
<h1>Copycat</h1><p><small>Pages this server edits. Any other page of an owned site opens from the browser extension.</small></p><ul>${pages.map(p => `<li><a href="${escapeHtml(p.serve.path)}index.html">${escapeHtml(p.name)}</a> <small>${escapeHtml(p.registration || '')}</small></li>`).join('')}</ul>`;
const same = (value, secret) => typeof value === 'string' && value.length === secret.length && timingSafeEqual(Buffer.from(value), Buffer.from(secret));
// Who is asking. A served page sends its per-process key and must come from an allowed
// origin (the Host header was checked before this); a paired companion sends the pairing
// key. Returns true for a served page. A browser names the origin of every POST, but not
// of a GET to its own origin: there (`reading`, the chat stream only) a request with no
// Origin header must say `Sec-Fetch-Site: same-origin`, which the browser sets and a
// page's script cannot, so it comes from a page on the allowed Host it was sent to.
function caller(req, reading = false) {
  const bearer = req.headers.authorization?.replace(/^Bearer /, '');
  const viaHost = served().length > 0 && same(bearer, hostToken);
  if (!viaHost && !same(bearer, token)) throw new Problem('Pair Copycat with your companion first.', 401);
  const origin = req.headers.origin;
  if (viaHost && !(origin !== undefined ? origins.has(origin) : reading && req.headers['sec-fetch-site'] === 'same-origin')) throw new Problem('Use the editing page itself.', 403);
  return viaHost;
}
const headers = type => ({ 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
const PAGE_POLICY = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'";
const send = (res, status, body, type = 'application/json', extra = {}) => {
  let data = type === 'application/json' ? JSON.stringify(body) : body;
  const compress = typeof data === 'string' && data.length > 16_000 && /\bgzip\b/.test(res.req?.headers['accept-encoding'] || '');
  if (compress) data = gzipSync(data);
  res.writeHead(status, { ...headers(type), ...(compress ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}), ...extra });
  res.end(data);
};
async function body(req, limit = 4_000_000) {
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > limit) throw new Problem('Request is too large.', 413);
  }
  try { const value = JSON.parse(data || '{}'); if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(); return value; }
  catch { throw new Problem('Expected a JSON request.'); }
}
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.txt': 'text/plain', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.csv': 'text/csv' };

async function servePage(res, page, pathname) {
  const dir = await realpath(path.resolve(pageRoot(config, page), page.serve.dir));
  let relative;
  try { relative = decodeURIComponent(pathname.slice(page.serve.path.length)); } catch { throw new Problem('Not found.', 404); }
  let file = path.resolve(dir, relative || 'index.html');
  try { if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html'); }
  catch {
    const asset = await serveAsset(config, page, relative);
    if (!asset) throw new Problem('Not found.', 404);
    res.writeHead(200, { 'Content-Type': asset.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    return res.end(asset.bytes);
  }
  let real;
  try { real = await realpath(file); } catch { throw new Problem('Not found.', 404); }
  if (real !== dir && !real.startsWith(dir + path.sep)) throw new Problem('Not found.', 404);
  const ext = path.extname(real).toLowerCase();
  const type = TYPES[ext] || 'application/octet-stream';
  const data = await readFile(real);
  if (ext !== '.html') {
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    return res.end(data);
  }
  let html = data.toString('utf8');
  const meta = `<meta name="copycat-host" content="${hostToken}"><link rel="preload" href="/copycat/editor.js" as="script">`;
  html = html.includes('</head>') ? html.replace('</head>', `${meta}</head>`) : meta + html;
  const scripts = `<script src="/copycat/markdown.js"></script><script src="/copycat/formatting.js"></script><script src="/copycat/html.js"></script><script src="/copycat/editor.js"></script><script src="/copycat/chat.js"></script><script src="/copycat/host.js"></script>`;
  html = html.includes('</body>') ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, `${scripts}</body>`) : html + scripts;
  send(res, 200, html, 'text/html', { 'Content-Security-Policy': PAGE_POLICY });
}

// Fields a publication request must not carry are passed on so the publisher refuses them by name.
const extraFields = (data, allowed) => Object.fromEntries(Object.entries(data).filter(([key]) => !allowed.includes(key)));
const OPERATIONS = {
  page: (data, o) => store.page(data.url, o).then(page => withPublish({ ...page, sandbox: !!config.sandbox, work: work.choices(findPage(config, data.url, o)) }, data.url, o)),
  // Work sent to a runner (src/work.js): what the page sent, sending a new item, and what each runner says.
  work: (data, o) => work.list(data.url, o),
  'work-create': (data, o) => work.create(data.url, data, o),
  'work-send': (data, o) => work.send(data.url, data, o),
  'work-cancel': (data, o) => work.cancel(data.url, data, o),
  'work-refresh': (data, o) => work.refresh(data.url, o),
  'work-verify': (data, o) => work.verify(data.url, data, o),
  'work-evidence': (data, o) => work.screenshot(data.url, data, o),
  save: async (data, o) => {
    const saved = await drafts.save(store, data, o);
    // A version of what was saved, for History. A failure here never fails the save.
    await versions.saved(data.url, o).catch(error => console.error(error));
    return { ...saved, page: await withPublish(saved.page, data.url, o) };
  },
  // History (src/versions.js): versions to look back at. Restoring one is the editor's: it puts the text into the draft.
  versions: (data, o) => versions.list(data.url, o),
  version: (data, o) => versions.read(data.url, data.n, o),
  'version-name': (data, o) => versions.name(data.url, data.label, o),
  // Guarded publishing (src/publish.js). Only the page and the reviewed revisions are read from the request.
  'publish-preview': (data, o) => publisher.preview({ url: data.url }, o),
  publish: (data, o) => publisher.start({ url: data.url, files: data.files, ...extraFields(data, ['url', 'files']) }, o),
  'publish-status': (data, o) => publisher.status({ url: data.url, id: data.id, ...extraFields(data, ['url', 'id']) }, o),
  build: (data, o) => store.build(data.url, o),
  source: (data, o) => store.source(data.url, data.file, o),
  comments: (data, o) => review.comments(data.url, o),
  comment: (data, o) => review.comment(data.url, data, o),
  status: (data, o) => review.status(data.url, data, o),
  agent: (data, o) => agents.start(data.url, data, o),
  'agent-result': data => agents.result(data.id),
  chat: (data, o) => chat.history(data.url, o),
  // The page as the request found it, so History can go back to before it.
  'chat-send': async (data, o) => {
    if (!data.steer) await versions.checkpoint(data.url, data.requestId, data.message, o).catch(error => console.error(error));
    return chat.send(data.url, data, o);
  },
  'chat-status': (data, o) => chat.status(data.url, data, o),
  'chat-stop': (data, o) => chat.stop(data.url, data, o),
  'chat-answer': (data, o) => chat.answer(data.url, data, o),
  'chat-reset': (data, o) => chat.reset(data.url, o),
  'chat-sync': (data, o) => chat.sync(data.url, data, o),
  'chat-attachment': (data, o) => chat.attachment(data.url, data, o),
  // The one draft of a live page's Markdown, shared by every browser and agent (src/draft.js).
  'draft-open': (data, o) => drafts.open(data.url, data, o),
  'draft-change': (data, o) => drafts.change(data.url, data, o),
  'draft-poll': (data, o) => drafts.poll(data.url, data, o),
  'draft-discard': (data, o) => drafts.discard(data.url, data, o),
  asset: (data, o) => quiet(() => addAsset(config, data.url, data, o)),
  // The saved build of the page as a PDF (src/pdf.js).
  pdf: (data, o) => printPdf(config, data.url, o),
  diagrams: (data, o) => listDiagrams(config, data.url, o),
  diagram: (data, o) => quiet(() => addDiagram(config, data.url, data, o)),
  'chat-routine-save': (data, o) => chat.saveRoutine(data.url, data, o),
  'chat-routine-remove': (data, o) => chat.removeRoutine(data.url, data, o),
  'chat-profile': (data, o) => chat.setProfile(data.url, data, o),
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://copycat.local');
    if (served().length && !hosts.has(req.headers.host)) throw new Problem('Use the configured editor address.', 403);
    // The live agent's own command (bin/copycat-doc.mjs), from this machine only.
    if (url.pathname.startsWith('/agent/')) {
      if (!await chat.command(req, res)) throw new Problem('Not found.', 404);
      return;
    }
    // A page's conversation as a stream of events (Server-Sent Events) that a browser follows
    // and resumes, instead of asking for the whole conversation again and again. The same
    // key, origin and Host checks as the `chat` operation; the stream helper does none.
    if (url.pathname === '/chat-stream') {
      const viaHost = caller(req, true);
      if (req.method !== 'GET') throw new Problem('Use a GET request.', 405);
      const conversation = await chat.conversation(url.searchParams.get('url') || '', { host: viaHost });
      streamConversation(chat.store, conversation.key, req, res, { headers: { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } });
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      const viaHost = caller(req);
      if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) throw new Problem('Use a JSON POST request.', 405);
      const operation = url.pathname.slice(5);
      const data = await body(req, ['asset', 'work-create', 'chat-send'].includes(operation) ? 24_000_000 : 4_000_000);
      if (operation === 'pages') return send(res, 200, { sandbox: !!config.sandbox,
        pages: config.pages.map(({ url, name, serve }) => ({ url: url || (serve ? serve.path : null), name })) });
      if (!Object.hasOwn(OPERATIONS, operation)) throw new Problem('Unknown operation.', 404);
      return send(res, 200, await OPERATIONS[operation](data, { host: viaHost }));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Problem('Not found.', 404);
    const scripts = { '/copycat/editor.js': 'extension/editor.js', '/copycat/markdown.js': 'extension/markdown.js', '/copycat/formatting.js': 'extension/formatting.js', '/copycat/html.js': 'extension/html.js', '/copycat/host.js': 'web/host.js', '/copycat/chat.js': 'web/chat.js' };
    if (scripts[url.pathname]) return send(res, 200, await readFile(path.join(project, scripts[url.pathname]), 'utf8'), 'text/javascript');
    const pages = served();
    if (pages.length) {
      // One served page: / opens it. Several: / lists them.
      if ((url.pathname === '/' || url.pathname === '/manage') && pages.length === 1) { res.writeHead(302, { Location: pages[0].serve.path + 'index.html' }); return res.end(); }
      if (url.pathname === '/' || url.pathname === '/manage') return send(res, 200, pageList(pages), 'text/html');
      const page = pages.filter(p => url.pathname.startsWith(p.serve.path)).sort((a, b) => b.serve.path.length - a.serve.path.length)[0];
      if (page) return await servePage(res, page, url.pathname);
      // Bare mount path without trailing slash -> redirect to trailing slash.
      const bare = pages.find(p => p.serve.path === url.pathname + '/');
      if (bare) { res.writeHead(302, { Location: bare.serve.path }); return res.end(); }
      if (url.pathname !== '/extension.zip') throw new Problem('Not found.', 404);
    }
    if (url.pathname === '/extension.zip') {
      res.setHeader('Content-Disposition', 'attachment; filename="copycat-extension.zip"');
      return send(res, 200, await readFile(path.join(stateDir, 'copycat-extension.zip')), 'application/zip');
    }
    const assets = { '/': ['web/index.html', 'text/html'], '/app.js': ['web/app.js', 'text/javascript'],
      '/app.css': ['web/app.css', 'text/css'], '/editor.js': ['extension/editor.js', 'text/javascript'],
      '/markdown.js': ['extension/markdown.js', 'text/javascript'], '/formatting.js': ['extension/formatting.js', 'text/javascript'], '/html.js': ['extension/html.js', 'text/javascript'], '/fixture.css': ['fixtures/article.css', 'text/css'] };
    if (url.pathname === '/preview') {
      const page = config.pages.find(p => p.url === url.searchParams.get('url')) || config.pages[0];
      const filename = path.resolve(project, page.preview || 'fixtures/article.html');
      if (!filename.startsWith(project + path.sep)) throw new Problem('Invalid preview path.');
      let html = await readFile(filename, 'utf8');
      html = html.replace('</body>', '<script src="/app.js"></script></body>');
      return send(res, 200, html, 'text/html');
    }
    if (assets[url.pathname]) {
      const [file, type] = assets[url.pathname];
      return send(res, 200, await readFile(path.join(project, file), 'utf8'), type);
    }
    throw new Problem('Not found.', 404);
  } catch (error) {
    if (!(error instanceof Problem)) console.error(error);
    if (res.headersSent) return res.end();
    send(res, error.status || 500, { error: error.status ? error.message : 'The companion could not complete the operation. Check its terminal and retry.' });
  }
});
server.listen(port, process.env.HOST || '127.0.0.1', () => {
  console.log(`Copycat ${config.sandbox ? 'SANDBOX' : 'SOURCE'} · http://127.0.0.1:${port}`);
  for (const page of served()) console.log(`Editing ${page.name} at http://127.0.0.1:${port}${page.serve.path}index.html`);
  if (origins.size > 2) console.log(`Remote origins: ${[...origins].filter(o => o.startsWith('https:')).join(', ')}`);
  console.log(`Source: ${config.root}`);
  console.log(`Pairing key: ${path.relative(process.cwd(), path.join(stateDir, 'token')) || 'token'} (keep private).`);
});
// On the way out the chat store is closed first, so every conversation is whole on disk
// (its snapshot can be behind its log while the server runs). A second signal does not wait.
let leaving = false;
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, async () => {
  if (leaving) process.exit(0);
  leaving = true;
  server.close(); server.closeAllConnections?.();
  const giveUp = setTimeout(() => process.exit(0), 5000); giveUp.unref();
  await chat.close().catch(error => console.error(error));
  process.exit(0);
});
