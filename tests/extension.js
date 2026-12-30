import { chromium, expect } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { chromePath } from './chrome.js';

const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-extension-'));
const project = process.cwd();
await cp('fixtures/site', path.join(dir, 'source'), { recursive: true });
const config = JSON.parse(await readFile('copycat.example.json', 'utf8'));
config.root = path.join(dir, 'source'); config.sandbox = true;
// Its own state (pairing key, work, evidence), not the project's .copycat.
config.state = path.join(dir, 'state');
config.pages[0].url = 'http://127.0.0.1:8942/article/';
// An owned site with nothing mapped (docs/feedback.md): its pages open for feedback.
config.sites = [{ name: 'Admin', origin: 'http://127.0.0.1:8784', paths: ['/admin/'] }];
await writeFile(path.join(dir, 'config.json'), JSON.stringify(config));
const server = spawn(process.execPath, ['src/server.js'], { cwd: project,
  env: { ...process.env, COPYCAT_CONFIG: path.join(dir, 'config.json'), PORT: '8942' }, stdio: 'ignore' });
let context;
try {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch('http://127.0.0.1:8942/')).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const extension = path.join(project, 'extension');
  context = await chromium.launchPersistentContext(path.join(dir, 'profile'), {
    headless: true,
    executablePath: chromePath({ extension: true }),
    // Chrome for Testing 137 and later loads an unpacked extension from the command line only with this switch off.
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--disable-features=DisableLoadExtensionCommandLineSwitch'],
  });
  context.setDefaultTimeout(10000);
  // A loaded machine can take longer than the default wait to start the extension's worker.
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 30000 });
  const token = (await readFile(path.join(dir, 'state/token'), 'utf8')).trim();
  await worker.evaluate(async ({ token }) => chrome.storage.local.set({ endpoint: 'http://127.0.0.1:8942', token }), { token });
  const html = await readFile('fixtures/article.html', 'utf8');
  await context.route('**/*', route => {
    const u = route.request().url();
    if (u === config.pages[0].url) return route.fulfill({ contentType: 'text/html', body: html });
    if (u.startsWith('http://127.0.0.1:8784/admin/')) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Admin</title><main><h1 style="font-size:32px">Users</h1><table><tr><td>Ada</td><td>today</td></tr></table></main>' });
    if (u.startsWith('chrome-extension:') || u.startsWith('http://127.0.0.1:8942') || u.startsWith('http://127.0.0.1:8946')) return route.continue();
    return route.fulfill({ status: 200, body: '' });
  });
  const page = await context.newPage();
  await page.goto(config.pages[0].url); await page.waitForLoadState('networkidle');
  await worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({ url: 'http://127.0.0.1:8942/article/' });
    await chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, files: ['editor.js'] });
    await chrome.tabs.sendMessage(tabs[0].id, { type: 'copycat:open' });
  });
  await expect(page.locator('h1 .copycat-text')).toBeVisible();
  await page.locator('h1 .copycat-text').fill('Edited through the actual extension');
  await page.getByRole('button', { name: 'Review · 1' }).click();
  await page.getByRole('button', { name: 'Save to sandbox source' }).click();
  await expect(page.getByRole('status')).toContainText('1 change saved');
  assert.ok((await readFile(path.join(dir, 'source/lib/notes.ts'), 'utf8')).includes('Edited through the actual extension'));
  assert.equal(await worker.evaluate(async () => (await chrome.storage.local.get('draft:http://127.0.0.1:8942/article/'))['draft:http://127.0.0.1:8942/article/']), undefined);
  console.log('Actual MV3 extension: source mapping, background bridge and save passed.');

  // With the files the toolbar button injects (background.js), the shared bundle gives the
  // extension the strip across the top, and History through the background bridge: the save
  // above is a version there.
  const injected = (await readFile(path.join(extension, 'background.js'), 'utf8')).match(/files: (\[[^\]]*'editor\.js'\])/)[1];
  const stripped = await context.newPage();
  await stripped.goto(config.pages[0].url); await stripped.waitForLoadState('networkidle');
  await worker.evaluate(async files => {
    const tabs = await chrome.tabs.query({ url: 'http://127.0.0.1:8942/article/' });
    const tab = tabs.at(-1);
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files });
    await chrome.tabs.sendMessage(tab.id, { type: 'copycat:open' });
  }, JSON.parse(injected.replace(/'/g, '"')));
  const strip = stripped.locator('copycat-strip header[data-slot=app-bar]');
  await expect(strip).toBeVisible();
  assert.equal(await stripped.locator('copycat-editor .bar').count(), 0, 'the strip replaces the bar at the bottom');
  assert.equal(await strip.locator('button[data-action=chat]').count(), 0, 'the extension carries no chat');
  await strip.locator('button[data-action=history]').click();
  const versions = stripped.getByRole('region', { name: 'Version history' });
  await expect(versions).toContainText('Saved');
  console.log('Actual MV3 extension: the strip and History through the background bridge passed.');

  // Feedback on a page Copycat cannot edit: capture the heading with a screenshot, file it in
  // the inbox, take a receipt as a repository agent would, and check it against the picture.
  const admin = await context.newPage();
  await admin.setViewportSize({ width: 1200, height: 800 });
  await admin.goto('http://127.0.0.1:8784/admin/users?token=secret'); await admin.waitForLoadState('load');
  await worker.evaluate(async files => {
    const [tab] = await chrome.tabs.query({ url: 'http://127.0.0.1:8784/admin/*' });
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files });
    await chrome.tabs.sendMessage(tab.id, { type: 'copycat:open' });
  }, JSON.parse(injected.replace(/'/g, '"')));
  const adminStrip = admin.locator('copycat-strip header[data-slot=app-bar]');
  await expect(adminStrip).toBeVisible();
  assert.match(await adminStrip.innerText(), /Admin · \/admin\/users/);
  await adminStrip.locator('button[data-action=capture]').click();
  // Capture lays a layer over the page; a click on it picks what is under the pointer.
  const heading = await admin.locator('main h1').boundingBox();
  await admin.mouse.click(heading.x + 20, heading.y + heading.height / 2);
  const workPanel = admin.locator('copycat-strip [aria-label="Work sent from this document"]');
  // Chrome takes a screenshot only for a tab the person opened Copycat on with the toolbar
  // button (activeTab); a test cannot press it, so here the capture goes without one.
  await expect(workPanel.locator('[data-evidence]')).toHaveText('Captured: heading “Users” · /admin/users?token=redacted · 1200×800');
  await workPanel.getByLabel('What should happen').fill('Say what this list is for.');
  await workPanel.getByRole('button', { name: 'Add', exact: true }).click();
  const filed = workPanel.locator('[data-work]').first();
  await expect(filed).toHaveAttribute('data-work', 'filed');
  // A repository agent reads the inbox and records what it did.
  const requests = (...args) => execFileSync(process.execPath, ['bin/copycat-requests.mjs', ...args], { cwd: project, encoding: 'utf8', env: { ...process.env, COPYCAT_CONFIG: path.join(dir, 'config.json'), COPYCAT_REQUESTS_BY: 'repo agent' } });
  const id = /^(w[a-f0-9]+)  filed .*Say what this list is for\./m.exec(requests('list'))?.[1];
  assert.ok(id, 'the request is in the inbox');
  const brief = requests('show', id);
  assert.match(brief, /- Element: heading “Users” \(body > main > h1\)/); assert.match(brief, /token=redacted/); assert.ok(!brief.includes('secret'), 'a credential in the address never leaves the page');
  assert.match(brief, /Styles: .*font-size: 32px/);
  requests('done', id, 'The heading now says People with access.');
  await workPanel.getByRole('button', { name: 'Ask for news' }).click();
  await expect(filed).toHaveAttribute('data-work', 'done');
  await expect(filed).toContainText('Picked up by repo agent');
  await filed.getByRole('button', { name: 'Check' }).click();
  const check = admin.getByRole('dialog', { name: 'Check against what was captured' });
  await expect(check).toContainText('No screenshot was taken');
  await check.getByRole('button', { name: 'Close' }).click();
  await filed.getByRole('button', { name: 'Looks right' }).click();
  await expect(filed).toContainText('You checked it: looks right.');
  console.log('Actual MV3 extension: feedback on an owned page (capture, the inbox, a receipt, Check and Looks right) passed.');

  // The options page pairs with a companion on this machine and refuses a plain http address elsewhere.
  const options = await context.newPage();
  await options.goto(`chrome-extension://${new URL(worker.url()).host}/options.html`);
  await options.getByLabel('Companion URL').fill('http://companion.example');
  await options.getByLabel('Pairing key').fill(token);
  await options.getByRole('button', { name: 'Connect companion' }).click();
  await expect(options.getByRole('status')).toContainText('Use HTTPS');
  await options.getByLabel('Companion URL').fill('http://127.0.0.1:8942');
  await options.getByRole('button', { name: 'Connect companion' }).click();
  await expect(options.getByRole('status')).toContainText('Connected · 1 page(s)');
  await options.close();
  console.log('Actual MV3 extension: pairing from the options page passed.');

  // The same extension on a built Markdown page, through a companion that has the page
  // registered (no host injection): inline edit, save with rebuild, comments.
  const copy = path.join(dir, 'markdown');
  await cp(path.join(project, 'tests/fixtures/live'), copy, { recursive: true });
  const build = [process.execPath, 'build.mjs'], env = { ...process.env, COPYCAT_PROJECT: project };
  execFileSync(build[0], build.slice(1), { cwd: copy, env, stdio: 'pipe' });
  const pageUrl = 'http://127.0.0.1:8945/doc/index.html';
  await writeFile(path.join(dir, 'markdown-config.json'), JSON.stringify({ root: copy, state: path.join(dir, 'markdown-state'), pages: [{ name: 'Markdown page', url: pageUrl, selector: 'main',
    conflicts: 'file', comments: 'comments.json', sources: [{ file: 'content.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true }], build: { command: build, timeout: 60 } }] }));
  const second = spawn(process.execPath, ['src/server.js'], { cwd: project, env: { ...env, COPYCAT_CONFIG: path.join(dir, 'markdown-config.json'), PORT: '8946' }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 80; i++) { try { await fetch('http://127.0.0.1:8946/'); break; } catch {} await new Promise(r => setTimeout(r, 100)); }
    const secondToken = (await readFile(path.join(dir, 'markdown-state/token'), 'utf8')).trim();
    await worker.evaluate(async ({ token }) => chrome.storage.local.set({ endpoint: 'http://127.0.0.1:8946', token }), { token: secondToken });
    await context.route('http://127.0.0.1:8945/doc/**', async route => {
      const name = new URL(route.request().url()).pathname.replace('/doc/', '') || 'index.html';
      return route.fulfill({ contentType: name.endsWith('.svg') ? 'image/svg+xml' : 'text/html', body: await readFile(path.join(copy, 'site', name), 'utf8') });
    });
    const tab = await context.newPage();
    await tab.goto(pageUrl); await tab.waitForLoadState('load');
    await worker.evaluate(async url => {
      const [tab] = await chrome.tabs.query({ url });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['markdown.js', 'formatting.js', 'editor.js'] });
      await chrome.tabs.sendMessage(tab.id, { type: 'copycat:open' });
    }, pageUrl);
    const heading = tab.locator('article h2 .copycat-text').first();
    await expect(heading).toBeVisible();
    await heading.fill('Edited through the extension');
    await tab.getByRole('button', { name: 'Review · 1' }).click();
    await tab.getByRole('button', { name: 'Save to source' }).click();
    await expect(tab.locator('copycat-editor').getByRole('status')).toContainText('The page was rebuilt', { timeout: 60000 });
    assert.ok((await readFile(path.join(copy, 'content.md'), 'utf8')).includes('## Edited through the extension'));
    assert.ok((await readFile(path.join(copy, 'site/index.html'), 'utf8')).includes('Edited through the extension'));
    await tab.getByRole('button', { name: 'Comments' }).click();
    await expect(tab.getByRole('complementary', { name: 'Comments' })).toContainText('No comments yet');
    console.log('Extension on a Markdown page: inline edit, save, rebuild and comments bridge passed.');
  } finally { second.kill(); }
} finally { await context?.close(); await new Promise(r => { if (server.exitCode !== null || server.signalCode !== null) return r(); server.once('exit', r); server.kill(); }); await rm(dir, { recursive: true, force: true }); }
