// A PDF of a served page as it was last built. A page opts in with "pdf": true, or
// "pdf": { "name": "file-name", "browser": "/path/to/chromium" }. The saved build is printed by a
// headless Chromium straight from the file, so nothing of the editor is in it; page size, margins,
// numbering, running heads and where pages may break are the page's own print styles.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, realpath, stat, access } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Problem, inspectPage, pageRoot, mapPageName } from './source.js';

const NAMES = ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable', 'chrome'];
async function browser(page) {
  const asked = [page.pdf?.browser, process.env.CHROMIUM_PATH].filter(p => typeof p === 'string' && path.isAbsolute(p));
  const found = [...asked, ...(process.env.PATH || '').split(path.delimiter).filter(Boolean).flatMap(dir => NAMES.map(name => path.join(dir, name)))];
  for (const file of found) if (await access(file).then(() => true, () => false)) return file;
  throw new Problem('A PDF needs Chromium or Google Chrome on this machine.', 501);
}

export async function printPdf(config, url, options) {
  const { page } = await inspectPage(config, url, options);
  if (!page.pdf || !page.serve) throw new Problem('PDF export is not set up for this page.', 404);
  const dir = await realpath(path.resolve(pageRoot(config, page), page.serve.dir));
  const file = await realpath(path.resolve(dir, mapPageName(page, url) || 'index.html')).catch(() => { throw new Problem('The page has not been built yet.', 409); });
  if (file !== dir && !file.startsWith(dir + path.sep)) throw new Problem('Not found.', 404);
  if (!(await stat(file)).isFile()) throw new Problem('The page has not been built yet.', 409);
  const work = await mkdtemp(path.join(os.tmpdir(), 'copycat-pdf-'));
  try {
    const out = path.join(work, 'page.pdf'), bin = await browser(page);
    await new Promise((resolve, reject) => execFile(bin, ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--user-data-dir=${path.join(work, 'profile')}`,
      `--print-to-pdf=${out}`, pathToFileURL(file).href], { timeout: 90_000 }, error => error ? reject(new Problem('The page could not be printed to a PDF.', 500)) : resolve()));
    const bytes = await readFile(out).catch(() => { throw new Problem('The page could not be printed to a PDF.', 500); });
    if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Problem('The page could not be printed to a PDF.', 500);
    const pages = (bytes.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
    const stem = (typeof page.pdf.name === 'string' ? page.pdf.name : page.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'page';
    return { name: `${stem}.pdf`, data: bytes.toString('base64'), bytes: bytes.length, ...(pages ? { pages } : {}) };
  } finally { await rm(work, { recursive: true, force: true }); }
}
