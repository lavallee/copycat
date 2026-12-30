import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtemp, cp, readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { chromePath } from './chrome.js';

const project = process.cwd();
const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-browser-'));
const evidence = path.join(project, 'test-results/editor');
await mkdir(evidence, { recursive: true });
await cp('fixtures/site', path.join(dir, 'source'), { recursive: true });
const config = JSON.parse(await readFile('copycat.example.json', 'utf8'));
config.root = path.join(dir, 'source'); config.sandbox = true;
await writeFile(path.join(dir, 'config.json'), JSON.stringify(config));
const server = spawn(process.execPath, ['src/server.js'], { cwd: project,
  env: { ...process.env, COPYCAT_CONFIG: path.join(dir, 'config.json'), PORT: '8941' }, stdio: 'pipe' });
const base = 'http://127.0.0.1:8941';
let browser;
try {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(base)).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const token = (await readFile('.copycat/token', 'utf8')).trim();
  assert.equal((await fetch(base + '/api/pages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401);
  browser = await chromium.launch({ headless: true, executablePath: chromePath() });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  context.setDefaultTimeout(10000);
  context.setDefaultNavigationTimeout(10000);
  await context.route('**/*', route => {
    if (route.request().url().startsWith(base)) return route.continue();
    return route.fulfill({ status: 200, body: '', contentType: 'text/plain' });
  });
  const page = await context.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const capture = await readFile('fixtures/article.html', 'utf8');
  await context.route(`${base}/baseline`, route => route.fulfill({ contentType: 'text/html', body: capture }));
  const baseline = await context.newPage();
  await baseline.goto(`${base}/baseline`); await baseline.waitForLoadState('networkidle');
  for (const width of [1440, 768, 390]) {
    await baseline.setViewportSize({ width, height: 1000 });
    await baseline.waitForTimeout(250);
    await baseline.screenshot({ path: path.join(evidence, `baseline-${width}.png`) });
  }
  await baseline.close();
  await page.goto(base); await page.waitForLoadState('networkidle');
  await page.screenshot({ path: path.join(evidence, 'desk-1440.png') });
  await page.getByLabel('Pair this browser').fill(token);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await page.getByRole('link', { name: 'Try the editor' }).click();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('copycat-editor').getByRole('region', { name: 'Copycat editor' })).toBeVisible();
  const editable = page.locator('h1 .copycat-text');
  await expect(editable).toBeVisible();
  const original = await editable.textContent();
  const originalLink = await page.locator('a[href="#two-beds"]').getAttribute('href');
  await page.screenshot({ path: path.join(evidence, 'editing-1440.png') });
  await editable.fill('A kitchen garden, two beds wide');
  await page.getByRole('button', { name: 'Review · 1' }).click();
  await expect(page.getByRole('complementary', { name: 'Review changes' })).toContainText(original);
  await page.screenshot({ path: path.join(evidence, 'review-1440.png') });
  await page.getByRole('button', { name: 'Close review' }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  assert.equal(await editable.getAttribute('contenteditable'), 'false');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.waitForTimeout(300);
  page.on('dialog', dialog => dialog.accept());
  await page.reload(); await page.waitForLoadState('networkidle');
  await expect(page.locator('h1 .copycat-text')).toHaveText('A kitchen garden, two beds wide');
  await expect(page.getByRole('status')).toContainText('Recovered');
  await page.getByRole('button', { name: 'Review · 1' }).click();
  await page.getByRole('button', { name: 'Save to sandbox source' }).click();
  await expect(page.getByRole('status')).toContainText('1 change saved');
  assert.ok((await readFile(path.join(dir, 'source/lib/notes.ts'), 'utf8')).includes('A kitchen garden, two beds wide'));
  const body = page.locator('.essay-body > p').first().locator('.copycat-text');
  await body.fill('A "quote", {braces}, and <angle brackets> survive a source save.');
  await page.getByRole('button', { name: 'Review · 1' }).click();
  await page.getByRole('button', { name: 'Save to sandbox source' }).click();
  await expect(page.getByRole('status')).toContainText('1 change saved');
  assert.ok((await readFile(path.join(dir, 'source/app/notes/kitchen-garden.tsx'), 'utf8')).includes('\\u003cangle brackets\\u003e'));
  assert.equal(await page.locator('a[href="#two-beds"]').getAttribute('href'), originalLink);
  // Bold, italic and a new paragraph on the React/TSX article, through the same draft, review and save.
  const tsx = () => readFile(path.join(dir, 'source/app/notes/kitchen-garden.tsx'), 'utf8');
  const second = page.locator('.essay-body > p').nth(1).locator('.copycat-text').first();
  const selectWord = (locator, word) => locator.evaluate((span, word) => {
    const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT); let node, at = -1;
    while ((node = walker.nextNode()) && (at = node.textContent.indexOf(word)) < 0);
    span.focus(); const r = document.createRange(); r.setStart(node, at); r.setEnd(node, at + word.length);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, word);
  const caretAt = (locator, end) => locator.evaluate((span, end) => { span.focus(); const r = document.createRange(); r.selectNodeContents(span); r.collapse(!end); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, end);
  await selectWord(second, 'Mulch');
  await page.keyboard.press('Control+b');
  await expect(second.locator('strong')).toHaveText('Mulch');
  await selectWord(second, 'steady season');
  await page.locator('copycat-editor').getByRole('toolbar', { name: 'Format the selected text' }).getByRole('button', { name: 'Italic' }).click();
  await expect(second.locator('em')).toHaveText('steady season');
  await expect(page.getByRole('button', { name: 'Review · 1' })).toBeVisible();
  // Enter in the middle of a paragraph still does nothing; at the end of a heading it starts a paragraph after it.
  const heading = page.locator('#two-beds .copycat-text');
  await selectWord(second, 'plants'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter');
  assert.equal(await page.locator('[data-copycat-paragraph]').count(), 0);
  await caretAt(heading, true); await page.keyboard.press('Enter');
  await expect(page.locator('#two-beds + p[data-copycat-paragraph] .copycat-text')).toBeFocused();
  // Left empty, it is not an edit.
  await caretAt(heading, true);
  await expect(page.locator('[data-copycat-paragraph]')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await page.keyboard.type('A paragraph added from the page, with one strong word.');
  const added = page.locator('#two-beds + p[data-copycat-paragraph] .copycat-text');
  await selectWord(added, 'strong'); await page.keyboard.press('Control+b');
  await expect(page.getByRole('button', { name: 'Review · 2' })).toBeVisible();
  // A second paragraph at the same place waits for the first to be saved.
  await caretAt(heading, true); await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('already waiting there');
  await expect(page.locator('[data-copycat-paragraph]')).toHaveCount(1);
  await page.waitForTimeout(300);
  await page.reload(); await page.waitForLoadState('networkidle');
  await expect(page.getByRole('status')).toContainText('Recovered');
  await expect(second.locator('strong')).toHaveText('Mulch');
  await expect(added.locator('strong')).toHaveText('strong');
  await page.getByRole('button', { name: 'Review · 2' }).click();
  const reviewPanel = page.getByRole('complementary', { name: 'Review changes' });
  await expect(reviewPanel).toContainText('AFTER · formatting only');
  await expect(reviewPanel).toContainText('NEW PARAGRAPH · after “Two beds, one plan”');
  assert.equal(await reviewPanel.locator('.after strong').count(), 2);
  await page.getByRole('button', { name: 'Save to sandbox source' }).click();
  await expect(page.getByRole('status')).toContainText('2 changes saved');
  let saved = await tsx();
  assert.ok(saved.includes('<span data-copycat-rich="1"><strong>{"Mulch"}</strong>{" gives you and your plants one "}<em>{"steady season"}</em>'));
  assert.ok(saved.includes('<h2 id="two-beds">Two beds, one plan</h2>\n      <p><span data-copycat-rich="1">{"A paragraph added from the page, with one "}<strong>{"strong"}</strong>{" word."}</span></p>'));
  // The captured page was built before that save: formatting and the new paragraph are put back on it, as saved text, not as edits.
  await page.reload(); await page.waitForLoadState('networkidle');
  await expect(second.locator('strong')).toHaveText('Mulch');
  await expect(added.locator('strong')).toHaveText('strong');
  await expect(page.getByRole('button', { name: 'Review', exact: true })).toBeVisible();
  // Formatting is cleared with Plain, and the added paragraph is edited like any other text.
  await selectWord(second, 'Mulch');
  await page.locator('copycat-editor').getByRole('button', { name: 'Clear formatting' }).click();
  await expect(second.locator('strong')).toHaveCount(0);
  await expect(second.locator('em')).toHaveText('steady season');
  await added.evaluate(span => { span.focus(); getSelection().selectAllChildren(span); }); await page.keyboard.type('A paragraph added from the page, with fewer words.');
  await page.getByRole('button', { name: 'Review · 2' }).click();
  await page.getByRole('button', { name: 'Save to sandbox source' }).click();
  await expect(page.getByRole('status')).toContainText('2 changes saved');
  saved = await tsx();
  assert.ok(saved.includes('<p><span data-copycat-rich="1">{"Mulch gives you and your plants one "}<em>{"steady season"}</em>'));
  assert.ok(saved.includes('<p>{"A paragraph added from the page, with fewer words."}</p>'));
  assert.equal(await page.locator('a[href="#two-beds"]').getAttribute('href'), originalLink);
  // A concurrent source edit must keep the local draft and refuse overwriting.
  await body.fill('A draft that must not overwrite another editor.');
  await writeFile(path.join(dir, 'source/lib/notes.ts'), (await readFile(path.join(dir, 'source/lib/notes.ts'), 'utf8')) + '\n// Concurrent source edit\n');
  await page.getByRole('button', { name: 'Review · 1' }).click();
  await page.getByRole('button', { name: 'Save to sandbox source' }).click();
  await expect(page.getByRole('alert')).toContainText('source changed');
  assert.ok((await readFile(path.join(dir, 'source/lib/notes.ts'), 'utf8')).includes('Concurrent source edit'));
  for (const width of [768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(250);
    assert.equal(await page.locator('copycat-editor .panel').count(), 1);
    await page.screenshot({ path: path.join(evidence, `conflict-review-${width}.png`) });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  console.log('Draft, saves, conflicts, responsive checks passed. Checking stale draft recovery.');
  await page.reload(); await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { name: 'Your source has changed' })).toBeVisible();
  await page.getByRole('button', { name: 'Discard old draft' }).click();
  await expect(page.locator('#two-beds .copycat-text')).toHaveAttribute('contenteditable', 'plaintext-only');
  // Still at 390px. This page has no chat, so no shared shell and no strip: the editor draws its own bar,
  // one layout at every width, with Close on it (the phone's More menu went with the phone's bar).
  await page.getByRole('button', { name: 'Close review changes' }).click();
  assert.equal(await page.locator('copycat-strip').count(), 0);
  await page.getByRole('button', { name: 'Close editor' }).click();
  await expect(page.locator('copycat-editor')).toHaveCount(0);
  assert.deepEqual(errors, []);
  await writeFile(path.join(evidence, 'browser-results.json'), JSON.stringify({ passed: true, widths: [1440, 768, 390], pageErrors: errors,
    coverage: ['authentication', 'inline edit', 'review', 'preview', 'draft recovery', 'two consecutive saves', 'JSX escaping', 'preserved links', 'bold and italic on JSX text', 'paragraph insertion', 'formatting and insertion recovery', 'source conflict', 'stale draft recovery', 'close editor', 'responsive overflow'] }, null, 2));
  console.log('Browser workflow passed; screenshots and results saved.');
} finally { await browser?.close(); await new Promise(r => { if (server.exitCode !== null || server.signalCode !== null) return r(); server.once('exit', r); server.kill(); }); await rm(dir, { recursive: true, force: true }); }
