// End-to-end check of guarded publishing on a live page. The release command is a stand-in
// (written below into the temporary folder) that writes a receipt file: nothing is pushed,
// deployed or fetched, and no real page is configured to publish.
// Run as: flock /tmp/copycat-browser-tests.lock node tests/publish-browser.js
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { chromePath } from './chrome.js';

const project = process.cwd();
const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-publish-'));
await cp(path.join(project, 'tests/fixtures/live'), dir, { recursive: true });
const env = { ...process.env, COPYCAT_PROJECT: project };
const build = [process.execPath, 'build.mjs'];
execFileSync(build[0], build.slice(1), { cwd: dir, env, stdio: 'pipe' });
const release = path.join(dir, 'release.cjs');
const releaseScript = code => `const fs = require('node:fs');
fs.writeFileSync('released.json', JSON.stringify({ files: JSON.parse(process.env.COPYCAT_PUBLISH_FILES), text: fs.readFileSync('content.md', 'utf8') }));
console.log('stand-in release: secret detail for the log only');
setTimeout(() => process.exit(${code}), 600);`;
await writeFile(release, releaseScript(0));
await writeFile(path.join(dir, 'artifact.toml'), '[artifact]\nslug = "live-fixture"\nstatus = "draft"\n');
await writeFile(path.join(dir, 'copycat.json'), JSON.stringify({ root: '.', state: 'state', pages: [{ name: 'Live fixture', selector: 'main',
  serve: { dir: 'site', path: '/doc/' }, conflicts: 'file',
  sources: [{ file: 'content.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true }],
  build: { command: build, timeout: 60 },
  publish: { command: [process.execPath, release], label: 'Stand-in release for the test' } }] }));
// COPYCAT_TEST_PORT moves the test server when another program holds the usual port.
const port = Number(process.env.COPYCAT_TEST_PORT) || 8955, url = `http://127.0.0.1:${port}/doc/index.html`;
const server = spawn(process.execPath, ['src/server.js'], { cwd: project, stdio: 'pipe', env: { ...env, HOME: dir, COPYCAT_CONFIG: path.join(dir, 'copycat.json'), PORT: String(port) } });
let log = ''; server.stdout.on('data', d => { log += d; }); server.stderr.on('data', d => { log += d; });
const released = () => readFile(path.join(dir, 'released.json'), 'utf8').then(JSON.parse, () => null);
const step = name => console.log('·', name);
let browser;
try {
  for (let i = 0; i < 80 && !log.includes('Editing'); i++) await new Promise(r => setTimeout(r, 100));
  browser = await chromium.launch({ executablePath: chromePath() });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  const bar = page.locator('copycat-strip header[data-slot=app-bar]');
  const publishButton = bar.getByRole('button', { name: /^Publish/ });
  const panel = page.locator('copycat-editor .panel');
  const open = async () => { await page.goto(url); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor(); await page.waitForTimeout(300); };
  const caret = (text, where) => page.evaluate(([text, where]) => {
    const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(text));
    const at = where === 'end' ? span.textContent.length : span.textContent.indexOf(text);
    span.focus(); const r = document.createRange(); r.setStart(span.firstChild, at); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [text, where]);
  // What a page script could send: the page's own key, any body it likes.
  const api = (operation, data = {}) => page.evaluate(async ([operation, data]) => {
    const response = await fetch(`/api/${operation}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${document.querySelector('meta[name="copycat-host"]').content}` },
      body: JSON.stringify({ ...data, url: location.origin + location.pathname }) });
    return { status: response.status, ...(await response.json()) };
  }, [operation, data]);
  const files = async () => (await api('page')).files;
  const save = async () => {
    await bar.getByRole('button', { name: /^Review/ }).click();
    await Promise.all([page.waitForEvent('load'), panel.getByRole('button', { name: 'Save to source' }).click()]);
    await bar.waitFor(); await page.locator('.copycat-live').first().waitFor(); await page.waitForTimeout(300);
  };

  step('a page never published from here offers Publish: its source is a known change');
  await open();
  await publishButton.waitFor();
  assert.match((await api('publish', { files: await files() })).error, /marked draft in artifact\.toml/);

  step('an unsaved edit holds it back, and the server refuses while the shared draft is unsaved');
  await caret('works from Delft.', 'end'); await page.keyboard.type(' Ready to ship.');
  await page.waitForFunction(() => /Review, 1/.test((document.querySelector('copycat-strip')?.shadowRoot?.querySelector('button[data-action=review]')?.getAttribute('aria-label') || '')));
  await page.waitForTimeout(700);
  assert.equal(await publishButton.isDisabled(), true);
  assert.match((await api('publish', { files: await files() })).error, /shared draft of .* has unsaved changes/);

  step('after a successful save Publish is offered, and says to save first when there is a new edit');
  await save();
  await publishButton.waitFor();
  assert.match(await page.locator('copycat-editor .toast').textContent(), /saved to source.*Choose Publish/);
  assert.equal(await publishButton.isEnabled(), true);
  await caret('works from Delft.', 'end'); await page.keyboard.type(' x');
  await page.waitForFunction(() => /Review, 1/.test((document.querySelector('copycat-strip')?.shadowRoot?.querySelector('button[data-action=review]')?.getAttribute('aria-label') || '')));
  assert.equal(await publishButton.isDisabled(), true);
  assert.match(await publishButton.getAttribute('title'), /Save your changes before publishing/);
  await page.waitForTimeout(700);
  assert.match((await api('publish', { files: await files() })).error, /shared draft of .* has unsaved changes/);
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => !/Review, /.test((document.querySelector('copycat-strip')?.shadowRoot?.querySelector('button[data-action=review]')?.getAttribute('aria-label') || '')));
  await page.waitForTimeout(700);

  step('the panel shows what will ship and why a draft artifact may not');
  await publishButton.click();
  await panel.locator('.ship-files').waitFor();
  const revision = (await files())['content.md'].slice(0, 12);
  assert.match(await panel.locator('.ship-saves').textContent(), /1 change/);
  assert.match(await panel.locator('.ship-files').textContent(), new RegExp(`content\\.md\\s*${revision}`));
  assert.match(await panel.locator('.ship-facts').textContent(), /Artifact status: draft/);
  assert.match(await panel.locator('.ship-facts').textContent(), /Stand-in release for the test/);
  assert.match(await panel.getByRole('alert').textContent(), /Not ready to publish.*marked draft in artifact\.toml/);
  assert.equal(await panel.getByRole('button', { name: 'Publish now' }).isDisabled(), true);
  assert.ok(!(await panel.textContent()).includes('release.cjs'), 'the command and its path stay on the server');
  assert.match((await api('publish', { files: await files() })).error, /marked draft/);

  step('the browser cannot supply a command, a path or a way round a guard');
  for (const extra of [{ command: ['/bin/sh', '-c', 'touch pwned'] }, { cwd: '/tmp' }, { allowDraft: true }, { checks: [] }, { artifact: 'other.toml' }]) {
    const answer = await api('publish', { files: await files(), ...extra });
    assert.equal(answer.status, 400); assert.match(answer.error, /Unexpected publication request fields/);
  }
  assert.match((await api('publish-status', { id: '../../token' })).error, /not found/);
  assert.equal(await released(), null, 'nothing has run');

  step('once the artifact is no longer a draft, Publish now runs the release and reports what it said');
  await writeFile(path.join(dir, 'artifact.toml'), '[artifact]\nslug = "live-fixture"\nstatus = "live"\n');
  await publishButton.click(); await publishButton.click();
  await panel.locator('.ship-facts').waitFor();
  assert.match(await panel.locator('.ship-facts').textContent(), /Artifact status: live/);
  assert.equal(await panel.getByRole('alert').count(), 0);
  const shipped = await files();
  await panel.getByRole('button', { name: 'Publish now' }).click();
  await panel.getByRole('button', { name: 'Publishing…' }).waitFor();
  assert.match((await api('publish', { files: shipped })).error, /already running/);
  assert.match((await api('asset', { name: 'a.png', data: '' })).error, /publication is running/, 'nothing is added beside the source while a release reads it');
  assert.equal(await panel.getByRole('button', { name: 'Save to source' }).count(), 0);
  await panel.getByRole('status').filter({ hasText: 'Published.' }).waitFor({ timeout: 8000 });
  const receipt = await released();
  assert.deepEqual(receipt.files, shipped);
  assert.ok(receipt.text.includes('Ready to ship.'));
  assert.ok(!(await panel.textContent()).includes('secret detail'), 'the log stays on the server');
  await panel.locator('.ship-last').filter({ hasText: 'succeeded' }).waitFor();
  assert.match(await panel.getByRole('alert').textContent(), /Nothing in this page’s source has changed since its last publication/);
  assert.equal(await panel.getByRole('button', { name: 'Publish now' }).isDisabled(), true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('copycat-editor').shadowRoot.querySelector('.panel'));
  assert.equal(await publishButton.count(), 0, 'nothing left to publish, so it is not offered');

  step('a failed release is reported as failed, never as published, and can be retried');
  await rm(path.join(dir, 'released.json'));
  await writeFile(release, releaseScript(3));
  await caret('works from Delft.', 'end'); await page.keyboard.type(' Second round.');
  await page.waitForFunction(() => /Review, 1/.test((document.querySelector('copycat-strip')?.shadowRoot?.querySelector('button[data-action=review]')?.getAttribute('aria-label') || '')));
  await save();
  await publishButton.click();
  await panel.getByRole('button', { name: 'Publish now' }).click();
  await panel.getByRole('alert').filter({ hasText: 'Publication failed (exit 3)' }).waitFor({ timeout: 8000 });
  assert.ok(!/Published\./.test(await panel.textContent()));
  await panel.locator('.ship-last').filter({ hasText: 'failed' }).waitFor();
  await page.waitForFunction(() => { const b = [...document.querySelector('copycat-editor').shadowRoot.querySelectorAll('.panel button')].find(b => b.textContent === 'Publish now'); return b && !b.disabled; });

  step('a reload finds the release still to be done; the phone layout keeps Publish under More');
  await open();
  await publishButton.waitFor();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(400);
  // A phone has the same strip; Publish is under its More.
  const phoneStrip = page.locator('copycat-strip');
  assert.equal(await page.locator('copycat-editor .bar').count(), 0);
  await phoneStrip.getByRole('button', { name: 'More', exact: true }).click();
  await phoneStrip.getByRole('button', { name: 'Publish', exact: true }).click();
  await panel.locator('.ship-files').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  assert.deepEqual(errors, []);
  console.log('Guarded publishing passed: offered for any known change, shows what will ship, refuses client commands, reports success and failure as they were.');
} catch (error) { console.error(log.slice(-2000)); throw error; }
finally { await browser?.close(); await new Promise(r => { if (server.exitCode !== null || server.signalCode !== null) return r(); server.once('exit', r); server.kill(); }); await rm(dir, { recursive: true, force: true }); }
