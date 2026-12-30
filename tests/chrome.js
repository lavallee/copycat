// The browser for the tests: CHROMIUM_PATH, else an installed Chrome or Chromium, else
// Playwright's own download. `extension` asks for one that loads unpacked extensions
// from the command line (Chromium or Chrome for Testing; branded Chrome refuses).
import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function chromePath({ extension = false } = {}) {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = path.join(os.homedir(), process.platform === 'darwin' ? 'Library/Caches/ms-playwright' : '.cache/ms-playwright');
  const bundled = existsSync(cache) ? readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort().reverse()
    .map(d => process.platform === 'darwin'
      ? path.join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')
      : path.join(cache, d, 'chrome-linux64/chrome')) : [];
  const installed = process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome-stable'];
  const candidates = extension ? [...bundled, ...installed.filter(p => /chromium/.test(p))] : [...installed, ...bundled];
  return candidates.find(p => existsSync(p));
}
