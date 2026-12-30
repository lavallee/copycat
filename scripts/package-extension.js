import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
const root = process.cwd();
mkdirSync('.copycat', { recursive: true });
const target = path.join(root, '.copycat/copycat-extension.zip');
rmSync(target, { force: true });
execFileSync('zip', ['-q', '-r', target, 'manifest.json', 'background.js', 'markdown.js', 'formatting.js', 'html.js', 'chat.js', 'chat.js.LEGAL.txt', 'THIRD-PARTY-NOTICES.txt', 'editor.js', 'options.html', 'options.css', 'options.js'], { cwd: path.join(root, 'extension') });
console.log('Packaged .copycat/copycat-extension.zip (contains no pairing credentials).');
