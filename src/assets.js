// Images added on the page (pasted or dropped). A page may configure
// "assets": { "dir": "assets", "url": "assets/" } (or "assets": false to turn it off);
// otherwise editable pages default to an "assets" folder beside their primary source.
// Only raster images are taken, typed by their bytes, never by the name or type the browser gives.
import { mkdir, writeFile, realpath, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { Problem, inspectPage, pageRoot } from './source.js';

const KINDS = [
  ['png', 'image/png', b => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['jpg', 'image/jpeg', b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['gif', 'image/gif', b => b.length > 6 && ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('latin1'))],
  ['webp', 'image/webp', b => b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP'],
];
export const MAX_IMAGE = 8_000_000;

export function detectImage(bytes) {
  if (!bytes?.length) return null;
  const kind = KINDS.find(([, , test]) => test(bytes));
  return kind ? { ext: kind[0], type: kind[1] } : null;
}

export function pageAssets(page) {
  if (!page || page.assets === false || page.feedback) return null;
  if (page.assets?.dir) return { dir: page.assets.dir, url: page.assets.url };
  const first = (page.sources || []).find(s => s.live && s.file) || (page.sources || []).find(s => s.file);
  if (!first && !page.serve?.dir) return null;
  const base = first ? path.dirname(first.file) : page.serve.dir;
  return { dir: !base || base === '.' ? 'assets' : path.join(base, 'assets'), url: 'assets/' };
}

async function assetsDir(config, page) {
  const cfg = pageAssets(page);
  if (!cfg?.dir || typeof cfg.url !== 'string' || !/^[\w./-]*$/.test(cfg.url) || cfg.url.includes('..')) throw new Problem('Adding images is not set up for this page.', 404);
  const root = await realpath(pageRoot(config, page));
  const dir = path.resolve(root, cfg.dir);
  if (dir !== root && !dir.startsWith(root + path.sep)) throw new Problem('The images folder must be inside the page’s source.', 500);
  return { dir, url: cfg.url };
}
export async function addAsset(config, url, request, options) {
  const { page } = await inspectPage(config, url, options);
  const { dir, url: baseUrl } = await assetsDir(config, page);
  if (typeof request.data !== 'string' || request.data.length > MAX_IMAGE * 1.4) throw new Problem('That image is too large (8 MB at most).', 413);
  const bytes = Buffer.from(request.data, 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE) throw new Problem('That image is too large (8 MB at most).', 413);
  const kind = detectImage(bytes);
  if (!kind) throw new Problem('Only PNG, JPEG, GIF and WebP images can be added.');
  const stem = (typeof request.name === 'string' ? request.name : '').replace(/\.[^.]*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image';
  // The same bytes get the same name, so pasting an image twice makes one file.
  const name = `${stem}-${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.${kind.ext}`;
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes, { flag: 'w' });
  return { src: baseUrl.replace(/\/?$/, baseUrl ? '/' : '') + name, name, bytes: bytes.length };
}
// Until the page is rebuilt, an image just added is served straight from the images folder.
export async function serveAsset(config, page, relative) {
  const cfg = pageAssets(page);
  if (!cfg?.dir || typeof cfg.url !== 'string') return null;
  const prefix = cfg.url.replace(/\/?$/, '/');
  if (!relative.startsWith(prefix)) return null;
  const found = await assetsDir(config, page).catch(() => null);
  if (!found) return null;
  const file = path.resolve(found.dir, relative.slice(prefix.length));
  let real;
  try { real = await realpath(file); if (!(await stat(real)).isFile()) return null; } catch { return null; }
  if (!real.startsWith((await realpath(found.dir)) + path.sep)) return null;
  const bytes = await readFile(real);
  const kind = detectImage(bytes);
  return kind ? { bytes, type: kind.type } : null;
}
