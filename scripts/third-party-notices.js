// Writes THIRD-PARTY-NOTICES.txt: the licence of every package whose code is inside the
// committed bundle (web/chat.js, extension/chat.js), taken from the packages themselves.
// build-chat.js calls it with esbuild's list of inputs. A package whose
// licence cannot be stated, or is under terms not on the list below, stops the build.
import { existsSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs';
import path from 'node:path';

const ALLOWED = ['MIT', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0'];

const mit = author => `(The package declares the MIT licence and carries no licence file. The standard text:)

Copyright (c) ${author}

${readFileSync('LICENSE', 'utf8').split('\n').slice(4).join('\n').trim()}`;

// The folder of the package a bundled file belongs to.
function packageOf(input) {
  const at = input.lastIndexOf('node_modules/');
  if (at < 0) return null;
  const parts = input.slice(at + 'node_modules/'.length).split('/');
  return input.slice(0, at) + 'node_modules/' + parts.slice(0, parts[0].startsWith('@') ? 2 : 1).join('/');
}

export function writeNotices(inputs, also = []) {
  const folders = [...new Set([...inputs.map(packageOf).filter(Boolean), ...also])];
  const entries = folders.map(folder => {
    const about = JSON.parse(readFileSync(path.join(folder, 'package.json'), 'utf8'));
    const file = readdirSync(folder).find(name => /^(licen[cs]e|copying)(\.|$)/i.test(name));
    if (!ALLOWED.includes(about.license)) throw new Error(`${about.name} is under "${about.license}": check that it may be redistributed.`);
    // A few packages declare MIT and carry no licence file: the standard text, with their author.
    const author = typeof about.author === 'string' ? about.author.replace(/\s*<[^>]*>/, '') : about.author?.name;
    if (!file && !(about.license === 'MIT' && author)) throw new Error(`${about.name} has no licence file to reproduce.`);
    if (!file) return { name: about.name, version: about.version, license: about.license, text: mit(author) };
    return { name: about.name, version: about.version, license: about.license, text: readFileSync(path.join(folder, file), 'utf8').trim() };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const rule = '-'.repeat(78);
  writeFileSync('THIRD-PARTY-NOTICES.txt', `Copycat's own code is under the MIT licence (LICENSE). The chat panel it ships,
web/chat.js and its copy extension/chat.js, contains code from the packages below,
each under its own licence, reproduced here. Written by scripts/third-party-notices.js.

${entries.map(e => `  ${e.name} ${e.version} (${e.license})`).join('\n')}

${entries.map(e => `${rule}\n${e.name} ${e.version} (${e.license})\n${rule}\n\n${e.text}\n`).join('\n')}`);
  if (existsSync('extension')) copyFileSync('THIRD-PARTY-NOTICES.txt', 'extension/THIRD-PARTY-NOTICES.txt');
  return entries;
}
