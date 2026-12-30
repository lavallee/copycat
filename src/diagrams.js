// Diagrams from Toucan, placed in a page as images. A page opts in with
// "diagrams": { "toucan": "/abs/path/to/toucan" } beside "assets": Copycat lists the
// canvases, and for the one chosen asks Toucan to export a PNG into the page's images
// folder under a stable name, so exporting it again refreshes the same picture. The
// executable comes from the server's config only; the browser supplies a canvas name,
// which must be one Toucan itself listed.
import { execFile } from 'node:child_process';
import { mkdir, readFile, rename, rm, realpath } from 'node:fs/promises';
import path from 'node:path';
import { Problem, inspectPage, pageRoot } from './source.js';

const run = (file, args, timeout) => new Promise((resolve, reject) => execFile(file, args, { timeout, maxBuffer: 8_000_000, shell: false, windowsHide: true },
  (error, stdout, stderr) => error ? reject(new Problem(String(stderr || stdout || error.message).trim().split('\n').slice(-2).join(' ').slice(0, 400) || 'Toucan did not answer.', 502)) : resolve(stdout)));
async function setup(config, url, options) {
  const { page } = await inspectPage(config, url, options);
  const toucan = page.diagrams?.toucan;
  if (typeof toucan !== 'string' || !path.isAbsolute(toucan) || !page.assets?.dir) throw new Problem('Diagrams are not set up for this page.', 404);
  return { page, toucan };
}
async function canvases(toucan) {
  let list;
  try { list = JSON.parse(await run(toucan, ['canvases'], 20000)); } catch (error) { if (error instanceof Problem) throw error; throw new Problem('Toucan’s list of canvases could not be read.', 502); }
  return (Array.isArray(list) ? list : []).filter(c => c && typeof c.name === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/.test(c.name))
    .map(c => ({ name: c.name, title: String(c.title || c.name).slice(0, 200), description: String(c.description || '').slice(0, 400), updated: c.updated || null }));
}
export async function listDiagrams(config, url, options) {
  const { toucan } = await setup(config, url, options);
  return { diagrams: (await canvases(toucan)).sort((a, b) => (b.updated || 0) > (a.updated || 0) ? 1 : -1) };
}
export async function addDiagram(config, url, request, options) {
  const { page, toucan } = await setup(config, url, options);
  const canvas = (await canvases(toucan)).find(c => c.name === request.name);
  if (!canvas) throw new Problem('That canvas is not in Toucan.', 404);
  const root = await realpath(pageRoot(config, page));
  const dir = path.resolve(root, page.assets.dir);
  if (dir !== root && !dir.startsWith(root + path.sep)) throw new Problem('The images folder must be inside the page’s source.', 500);
  await mkdir(dir, { recursive: true });
  const name = `diagram-${canvas.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}.png`;
  const temporary = path.join(dir, `.${name}.${process.pid}.png`);
  try {
    // Toucan needs the canvas open in a tab, or its own headless mode; its message says which.
    await run(toucan, ['--canvas', canvas.name, 'export', temporary], 90000);
    const bytes = await readFile(temporary);
    if (bytes.length < 8 || bytes.subarray(1, 4).toString('latin1') !== 'PNG') throw new Problem('Toucan did not write a picture.', 502);
    await rename(temporary, path.join(dir, name));
  } finally { await rm(temporary, { force: true }); }
  const alt = [canvas.title, canvas.description].filter(Boolean).join('. ').replace(/[\[\]\n]/g, ' ').slice(0, 300);
  return { src: page.assets.url.replace(/\/?$/, page.assets.url ? '/' : '') + name, alt, name };
}
