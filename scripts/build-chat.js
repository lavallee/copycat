// Bundles the chat components of the Leyline package and Copycat's adapter into the committed
// web/chat.js, so the server and served pages run without a build step.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { writeNotices } from './third-party-notices.js';
await mkdir('.copycat', { recursive: true, mode: 0o700 });
execFileSync('node_modules/.bin/tailwindcss', ['-i', 'chat/style.css', '-o', '.copycat/chat.css', '--minify'], { stdio: 'inherit' });
// Tailwind gives its utilities' variables their starting values with @property, which a
// browser ignores inside a shadow root, where the chat and the strip live: without this,
// border-b has no border style and shadow-lg no shadow. Its own fallback for browsers
// without @property sets the same values on every element; it is made to apply always.
const css = await readFile('.copycat/chat.css', 'utf8');
const fallback = css.match(/@layer properties\{@supports [^{]*\{(\*,:before,:after,::backdrop\{[^}]*\})\}\}/);
if (!fallback) throw new Error('Tailwind no longer writes the properties fallback this build relies on: check the shadow-root defaults in scripts/build-chat.js.');
await writeFile('.copycat/chat.css', `${css}@layer properties{:host,${fallback[1]}}`);
const { metafile } = await build({ metafile: true, entryPoints: ['chat/entry.tsx'], outfile: 'web/chat.js', bundle: true, format: 'iife',
  target: 'chrome120', jsx: 'automatic', minify: true, legalComments: 'linked', loader: { '.css': 'text' },
  define: { 'process.env.NODE_ENV': '"production"' } });
// The extension injects the same bundle for the strip and History (extension/background.js).
await copyFile('web/chat.js', 'extension/chat.js');
await copyFile('web/chat.js.LEGAL.txt', 'extension/chat.js.LEGAL.txt');
// Tailwind's own reset and utilities are in the stylesheet, which esbuild sees as one file.
const notices = writeNotices(Object.keys(metafile.inputs), ['node_modules/tailwindcss']);
console.log(`Wrote THIRD-PARTY-NOTICES.txt (${notices.length} packages).`);
console.log('Built the shared components into web/chat.js and extension/chat.js.');
