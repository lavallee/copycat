// Pins a new version of the shared package (@lyra-forge/leyline) from a checkout of its
// own repository: packs it, vendors the tarball, records where it came from and installs it.
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir, copyFile, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const { values } = parseArgs({ options: { source: { type: 'string' } } });
if (!values.source || !path.isAbsolute(values.source)) throw new Error('Pass --source /absolute/path/to/leyline');
const root = process.cwd();
const source = values.source;
const git = (...args) => execFileSync('git', args, { cwd: source, encoding: 'utf8' }).trim();
if (path.resolve(git('rev-parse', '--show-toplevel')) !== path.resolve(source)) throw new Error('Pass the root of the Leyline repository: the package is the repository itself.');
if (git('status', '--porcelain', '--untracked-files=all')) throw new Error('Commit the shared package changes before pinning its source revision.');
const revision = git('rev-parse', 'HEAD');
// Where the repository lives. Until it has a remote, the pin says so instead of naming a URL.
let remote = ''; try { remote = git('remote', 'get-url', 'origin'); } catch { /* no remote yet */ }
const destination = path.join(root, '.copycat/chat-package'); await mkdir(destination, { recursive: true });
const [packed] = JSON.parse(execFileSync('npm', ['pack', '.', '--pack-destination', destination, '--json'], { cwd: source, encoding: 'utf8' }));
await mkdir('vendor', { recursive: true });
for (const old of await readdir('vendor')) if (/^lyra-forge-(agent-chat|leyline)-.*\.tgz$/.test(old) && old !== packed.filename) await rm(path.join('vendor', old));
await copyFile(path.join(destination, packed.filename), path.join('vendor', packed.filename));
const bytes = await readFile(path.join('vendor', packed.filename));
await writeFile('vendor/leyline.json', JSON.stringify({ name: packed.name, version: packed.version,
  source: remote || 'local repository "leyline" (no remote yet)', revision, directory: '.',
  artifact: packed.filename, integrity: 'sha512-' + createHash('sha512').update(bytes).digest('base64') }, null, 2) + '\n');
execFileSync('npm', ['install', `./vendor/${packed.filename}`], { stdio: 'inherit' });
console.log('Shared package and provenance updated. Run npm run build:chat.');
