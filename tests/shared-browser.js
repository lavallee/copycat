// End-to-end check of the shared draft: two browsers (separate profiles, as a phone and a
// desktop would be) on the same live page work on one draft held by the server.
// A draft kept in one browser from before drafts were shared is carried over; typing in
// different paragraphs converges with each caret left where it was; edits made while the
// server is out of reach are reconciled, and the one that overlaps is refused and shown;
// a live agent's edit and a one-shot agent's proposal each land once; a save from either
// browser saves the one draft and the other moves to the new base without a reload; and
// the draft is still there after the server restarts.
// Uses a temporary copy of tests/fixtures/live and stand-in agents; no network.
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, cp, readFile, writeFile, copyFile, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { chromePath } from './chrome.js';

const project = process.cwd();
const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-shared-'));
await cp(path.join(project, 'tests/fixtures/live'), dir, { recursive: true });
await copyFile(path.join(dir, 'content.md'), path.join(dir, 'pre.md'));
await mkdir(path.join(dir, 'home'));
// The server's home is the temporary folder too: the live agent's session file goes there.
const env = { ...process.env, COPYCAT_PROJECT: project, HOME: path.join(dir, 'home') };
const build = [process.execPath, 'build.mjs'];
execFileSync(build[0], build.slice(1), { cwd: dir, env, stdio: 'pipe' });
execFileSync(build[0], [...build.slice(1), 'pre.md', 'pre'], { cwd: dir, env, stdio: 'pipe' });
const original = await readFile(path.join(dir, 'content.md'), 'utf8');
const source = (file, extra) => ({ file, markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true, ...extra });
await writeFile(path.join(dir, 'copycat.json'), JSON.stringify({ root: '.', state: 'state', pages: [
  // A page with a live agent (a stand-in app-server that edits through bin/copycat-doc.mjs).
  { name: 'Shared fixture', selector: 'main', serve: { dir: 'site', path: '/doc/' }, conflicts: 'file', sources: [source('content.md')],
    build: { command: build, timeout: 60 },
    agent: { preset: 'command', command: [process.execPath, path.join(project, 'tests/fixtures/fake-agent.js')], timeout: 30 },
    chat: { appServer: [process.execPath, path.join(project, 'tests/fixtures/fake-app-server.js')], workspace: 'work' } },
  // A page with the one-shot agent, whose proposals the browser applies; it does not reload after a save.
  { name: 'Preset fixture', selector: 'main', serve: { dir: 'pre', path: '/pre/' }, conflicts: 'file', sources: [source('pre.md')],
    build: { command: [...build, 'pre.md', 'pre'], timeout: 60 }, reloadAfterSave: false,
    agent: { preset: 'command', command: [process.execPath, path.join(project, 'tests/fixtures/fake-agent.js')], timeout: 30 } }] }));
// COPYCAT_TEST_PORT moves the test server when another program holds the usual port.
const port = Number(process.env.COPYCAT_TEST_PORT) || 8953, url = `http://127.0.0.1:${port}/doc/index.html`, pre = `http://127.0.0.1:${port}/pre/index.html`;
let log = '';
const start = async () => {
  const server = spawn(process.execPath, ['src/server.js'], { cwd: project, stdio: 'pipe', env: { ...env, COPYCAT_CONFIG: path.join(dir, 'copycat.json'), PORT: String(port) } });
  const from = log.length;
  server.stdout.on('data', d => { log += d; }); server.stderr.on('data', d => { log += d; });
  for (let i = 0; i < 80 && !log.slice(from).includes('Editing'); i++) await new Promise(r => setTimeout(r, 100));
  return server;
};
let server = await start(), browser;
const step = name => console.log('·', name);
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  browser = await chromium.launch({ executablePath: chromePath() });
  const errors = [];
  const profile = async seed => {
    const context = await browser.newContext({ viewport: { width: 1300, height: 1200 } });
    if (seed) await context.addInitScript(([key, value]) => { if (!localStorage.getItem('test:seeded')) { localStorage.setItem(key, value); localStorage.setItem('test:seeded', '1'); } }, seed);
    return context;
  };
  const open = async (context, address = url) => {
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(address); await page.locator('copycat-strip header[data-slot=app-bar]').waitFor(); await page.locator('.copycat-live').first().waitFor();
    await page.waitForFunction(() => document.querySelector('copycat-editor').dataset.shared === 'on');
    return page;
  };
  const text = page => page.locator('article').innerText();
  const times = async (page, words) => (await text(page)).split(words).length - 1;
  const caret = (page, words, where) => page.evaluate(([words, where]) => {
    const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(words));
    const at = where === 'end' ? span.textContent.length : span.textContent.indexOf(words) + (where === 'after' ? words.length : 0);
    span.focus(); const r = document.createRange(); r.setStart(span.firstChild, at); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [words, where]);
  const select = (page, words) => page.evaluate(words => {
    const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(words));
    const at = span.textContent.indexOf(words); span.focus(); const r = document.createRange(); r.setStart(span.firstChild, at); r.setEnd(span.firstChild, at + words.length);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, words);
  // The server's own draft, asked for the way the editor does.
  const draft = (page, file = 'content.md') => page.evaluate(async file => {
    const key = document.querySelector('meta[name="copycat-host"]').content;
    const response = await fetch('/api/draft-open', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ url: location.origin + location.pathname, file }) });
    return response.json();
  }, file);
  // Both pages show the same text, it has all of `has`, and the server's draft agrees.
  const converge = async (a, b, has = [], lacks = [], file = 'content.md') => {
    let ta, tb;
    for (let i = 0; i < 100; i++) {
      [ta, tb] = [await text(a), await text(b)];
      if (ta === tb && has.every(w => ta.includes(w)) && lacks.every(w => !ta.includes(w))) break;
      await sleep(120);
    }
    assert.equal(ta, tb, 'both browsers show the same text');
    for (const words of has) assert.ok(ta.includes(words), `“${words}” is in the text: ${ta.slice(0, 400)}`);
    for (const words of lacks) assert.ok(!ta.includes(words), `“${words}” is not in the text`);
    const held = (await draft(a, file)).text;
    for (const words of has) assert.ok(held.replace(/[*_]/g, '').includes(words), `“${words}” is in the server’s draft`);
    return ta;
  };
  const review = page => page.locator('copycat-strip header[data-slot=app-bar]').getByRole('button', { name: /^Review/ }).innerText();
  const toast = (page, words) => page.waitForFunction(words => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes(words), words, { timeout: 20000 });
  const dialogs = page => page.locator('copycat-editor .fatal').count();

  step('a draft kept in one browser from before drafts were shared becomes the shared draft');
  const earlier = { url, files: { 'content.md': createHash('sha256').update(original).digest('hex') }, changes: [],
    sources: { 'content.md': original.replace('private garden club', 'private planting club') }, updatedAt: new Date().toISOString() };
  const desk = await profile(['copycat:draft:/doc/', JSON.stringify(earlier)]), phone = await profile();
  const a = await open(desk);
  assert.ok((await text(a)).includes('private planting club'), 'the earlier draft is on the page');
  await a.waitForFunction(() => Number(document.querySelector('copycat-editor').dataset.sharedRev) >= 1);
  assert.match((await draft(a)).text, /private planting club/, 'and on the server');
  assert.equal(await dialogs(a), 0);

  step('a draft made in one browser is there when another opens later');
  const b = await open(phone);
  assert.ok((await text(b)).includes('private planting club'));
  assert.match(await review(b), /^Review\s+1$/, 'it is a draft to review there too');
  await a.waitForFunction(() => document.querySelector('copycat-strip')?.shadowRoot?.querySelector('[aria-live]')?.textContent.includes('1 other here'), null, { timeout: 8000 });

  step('typing in different paragraphs at once converges, and each caret stays where its person is typing');
  await caret(a, 'after the prototype.', 'end'); await caret(b, 'works from Delft.', 'after');
  await Promise.all([a.keyboard.type(' Then we ship.', { delay: 35 }), b.keyboard.type(' It is fast.', { delay: 35 })]);
  await converge(a, b, ['after the prototype. Then we ship.', 'works from Delft. It is fast. A gardener']);
  // No caret is placed again: what each types next continues its own sentence.
  await Promise.all([a.keyboard.type(' Done.', { delay: 35 }), b.keyboard.type(' Really.', { delay: 35 })]);
  await converge(a, b, ['Then we ship. Done.', 'It is fast. Really. A gardener']);
  // A new paragraph in one browser while the other types above it.
  await a.keyboard.press('Enter');
  await b.keyboard.type(' Truly.', { delay: 35 });
  await sleep(1300);
  await a.keyboard.type('A last line.', { delay: 35 });
  await converge(a, b, ['Really. Truly. A gardener', 'A last line.']);
  assert.equal(await a.locator('article p').count(), 3); assert.equal(await b.locator('article p').count(), 3);
  // Undo in one browser takes back its own typing, not the other's.
  await caret(b, 'What it checks', 'end'); await b.keyboard.type(' first', { delay: 20 });
  await converge(a, b, ['What it checks first']);
  await sleep(1700);   // typing after a pause is its own Undo step
  await caret(a, 'A last line.', 'end'); await a.keyboard.type(' Oops.', { delay: 20 });
  await converge(a, b, ['A last line. Oops.']);
  await caret(b, 'Clear rules.', 'end'); await b.keyboard.type('!', { delay: 20 });
  await converge(a, b, ['Clear rules.!']);
  await a.keyboard.press('Control+z');
  await converge(a, b, ['Clear rules.!', 'What it checks first', 'A last line.'], ['Oops.']);

  step('edits made while the server is out of reach are kept, then reconciled; the overlapping one is refused and shown');
  await phone.setOffline(true);
  await select(b, 'Delft'); await b.keyboard.type('Truro');
  await caret(b, 'A last line.', 'end'); await b.keyboard.type(' Typed offline.');
  await b.waitForFunction(() => document.querySelector('copycat-editor').dataset.shared === 'offline', null, { timeout: 8000 });
  assert.ok((await text(b)).includes('works from Truro.'), 'the offline browser keeps working');
  await select(a, 'Delft'); await a.keyboard.type('Maple');
  await sleep(800);
  assert.match((await draft(a)).text, /works from Maple\./);
  await phone.setOffline(false);
  await converge(a, b, ['works from Maple.', 'A last line. Typed offline.'], ['Truro']);
  assert.equal(await b.evaluate(() => document.querySelector('copycat-editor').dataset.sharedBounced), '1');
  await toast(b, '“Truro”');
  assert.equal(await a.evaluate(() => document.querySelector('copycat-editor').dataset.sharedBounced), undefined, 'the browser whose change stood hears nothing');

  step('a live agent’s edit is made once in the shared draft and reaches both browsers; Undo takes it out of both');
  await a.locator('copycat-strip header[data-slot=app-bar]').getByRole('button', { name: 'Chat' }).click();
  const chat = a.locator('copycat-chat');
  await chat.locator('textarea').first().fill(JSON.stringify({ edits: [
    { file: 'content.md', find: 'hands-on time', replace: 'hands-on time and review', reason: 'Name the review.' },
    { file: 'content.md', find: 'a working prototype', replace: 'a tested prototype', reason: 'Tested.' }] }));
  await chat.locator('textarea').first().press('Enter');
  await converge(a, b, ['hands-on time and review, then a tested prototype']);
  await chat.getByRole('button', { name: 'Undo' }).first().waitFor({ timeout: 20000 });
  await sleep(2500);   // several polls later it is still there once
  for (const page of [a, b]) assert.equal(await times(page, 'and review'), 1);
  assert.equal((await draft(a)).text.split('and review').length - 1, 1);
  assert.ok(await a.locator('article .copycat-by-agent').count() >= 1, 'the block the agent wrote carries the agent’s rail');
  // The owner types inside the sentence the agent is about to change: the agent's edit still lands, on the text as it then is.
  await caret(a, 'What it checks first', 'end');
  await chat.locator('textarea').first().fill(JSON.stringify({ edits: [{ file: 'content.md', find: 'Each member', replace: 'Every member', reason: 'Every.' }] }) + ' wait 900');
  await chat.locator('textarea').first().press('Enter');
  await caret(b, 'weight its own rules', 'after'); await b.keyboard.type(' and exceptions', { delay: 25 });
  await converge(a, b, ['Every member can weight its own rules and exceptions.']);
  // Undo of one edit, from the chat, in the browser that asked.
  await chat.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await converge(a, b, ['hands-on time, then a tested prototype', 'Every member'], ['and review']);
  assert.deepEqual(errors, []);

  step('a one-shot agent’s proposal is applied by the browser that asked, once, and the other receives it');
  const a2 = await open(desk, pre), b2 = await open(phone, pre);
  await a2.locator('article [data-block]', { hasText: 'Judgment calls.' }).first().hover();
  await a2.locator('copycat-editor .marker:not(.adder)').click();
  await a2.locator('copycat-editor .note textarea').fill('Lead with the point here.'); await a2.locator('copycat-editor .note textarea').press('Enter');
  const chat2 = a2.locator('copycat-chat');
  await chat2.getByRole('button', { name: 'Undo' }).first().waitFor({ timeout: 20000 });
  await converge(a2, b2, ['In short: We propose'], [], 'pre.md');
  // The other browser reads the same conversation: it must not make the edit again.
  await b2.locator('copycat-strip header[data-slot=app-bar]').getByRole('button', { name: 'Chat' }).click();
  await b2.locator('copycat-chat').getByRole('button', { name: 'Undo' }).first().waitFor({ timeout: 20000 });
  await sleep(1500);
  for (const page of [a2, b2]) assert.equal(await times(page, 'In short:'), 1);
  await chat2.getByRole('button', { name: 'Undo' }).first().click();
  await converge(a2, b2, [], ['In short:'], 'pre.md');

  step('a save from one browser saves the shared draft; it stays live with no reload, and the other is on the new base');
  await caret(b2, 'works from Delft.', 'after'); await b2.keyboard.type(' Typed on the phone.', { delay: 20 });
  await converge(a2, b2, ['Typed on the phone.'], [], 'pre.md');
  await b2.evaluate(() => { window.stayed = true; });
  await a2.evaluate(() => { window.stayed = true; getSelection().removeAllRanges(); });
  await a2.locator('copycat-strip header[data-slot=app-bar]').getByRole('button', { name: /Review/ }).click();
  await a2.locator('copycat-editor .panel').getByRole('button', { name: /Save/ }).click();
  await toast(a2, 'saved to');
  assert.match(await readFile(path.join(dir, 'pre.md'), 'utf8'), /works from Delft\. Typed on the phone\. A gardener/, 'what the other browser typed is in the saved file');
  await b2.waitForFunction(() => /^Review$/.test(document.querySelector('copycat-strip').shadowRoot.querySelector('button[data-action=review]')?.textContent.trim()), null, { timeout: 8000 });
  await toast(b2, 'saved elsewhere');
  assert.equal(await review(a2), 'Review'); assert.equal(await review(b2), 'Review');
  assert.ok(await a2.evaluate(() => window.stayed) && await b2.evaluate(() => window.stayed), 'neither page reloaded');
  assert.equal(await dialogs(a2) + await dialogs(b2), 0, 'and neither is asked about an older draft');
  assert.equal(await b2.locator('article .copycat-edited').count(), 0);
  // Both carry on, on the saved text.
  await caret(b2, 'Typed on the phone.', 'after'); await b2.keyboard.type(' And again.', { delay: 20 });
  await converge(a2, b2, ['Typed on the phone. And again.'], [], 'pre.md');
  assert.match(await review(a2), /^Review\s+1$/);
  await a2.close(); await b2.close();

  step('where a save rebuilds and reloads the page, the other browser moves to the new base without a reload');
  await b.evaluate(() => { window.stayed = true; getSelection().removeAllRanges(); });
  await a.evaluate(() => getSelection().removeAllRanges());
  await a.locator('copycat-strip header[data-slot=app-bar]').getByRole('button', { name: /Review/ }).click();
  await a.locator('copycat-editor .panel').getByRole('button', { name: /Save/ }).click();
  await toast(a, 'saved to');
  const saved = await readFile(path.join(dir, 'content.md'), 'utf8');
  assert.match(saved, /private planting club that works from Maple\. It is fast\. Really\. Truly\. A gardener/);
  assert.match(saved, /Then we ship\. Done\.\n\nA last line\. Typed offline\.\n$/); assert.match(saved, /## What it checks first\n/);
  await a.locator('.copycat-live').first().waitFor();
  await a.waitForFunction(() => document.querySelector('copycat-editor').dataset.shared === 'on');
  await b.waitForFunction(() => /^Review$/.test(document.querySelector('copycat-strip').shadowRoot.querySelector('button[data-action=review]')?.textContent.trim()), null, { timeout: 8000 });
  assert.ok(await b.evaluate(() => window.stayed), 'the other browser did not reload');
  assert.equal(await review(a), 'Review'); assert.equal(await dialogs(a) + await dialogs(b), 0);
  const then = await draft(a);
  await caret(b, 'It is fast.', 'after'); await b.keyboard.type(' Still here.', { delay: 20 });
  await converge(a, b, ['It is fast. Still here. Really.']);
  // The browser that was closed during all this kept a copy of the draft: it is not offered as an "older draft".
  const late = await profile(['copycat:draft:/doc/', JSON.stringify({ ...earlier, shared: { file: 'content.md', rev: 1, epoch: (await draft(a)).epoch, shadow: null } })]);
  const c = await open(late);
  assert.equal(await dialogs(c), 0);
  assert.ok((await text(c)).includes('It is fast. Still here. Really.') && (await text(c)).includes('works from Maple.'));
  await c.close();
  // A browser that closed with edits the server never had (made offline, at an earlier revision)
  // sends them when it next opens, on top of what happened since.
  const away = await profile(['copycat:draft:/doc/', JSON.stringify({ url, files: { 'content.md': then.base }, changes: [],
    sources: { 'content.md': then.text.replace('A last line.', 'A last line, kept offline.') }, updatedAt: new Date().toISOString(),
    shared: { file: 'content.md', rev: then.rev, epoch: then.epoch, shadow: then.text } })]);
  const e = await open(away);
  await converge(e, b, ['It is fast. Still here. Really.', 'A last line, kept offline. Typed offline.']);
  assert.equal(await dialogs(e), 0);
  await e.close();

  step('the draft is still there after the server restarts');
  server.kill(); await new Promise(r => server.once('exit', r));
  server = await start();
  const d = await open(await profile());
  assert.ok((await text(d)).includes('It is fast. Still here. Really.') && (await text(d)).includes('kept offline'));
  assert.match(await review(d), /^Review\s+2$/);
  // A browser that was open across the restart is told, and keeps its text.
  await b.waitForFunction(() => document.querySelector('copycat-editor').dataset.shared === 'offline', null, { timeout: 8000 });
  assert.ok((await text(b)).includes('It is fast. Still here. Really.'));
  assert.deepEqual(errors, []);
  console.log('Shared draft: migration, two browsers, offline, agents, save and restart passed.');
} catch (error) { console.error(log.slice(-1500)); throw error; }
finally { await browser?.close(); await new Promise(r => { if (server.exitCode !== null || server.signalCode !== null) return r(); server.once('exit', r); server.kill(); }); await rm(dir, { recursive: true, force: true }); }
