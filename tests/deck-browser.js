// End-to-end check of deck editing: a hand-authored artoo-deck page whose source is its
// own HTML file, registered with "deck": true and a live "html" source, is edited on the
// slide itself. Text edits save with every other byte of the file kept; Enter, Backspace,
// bold and links work in the HTML; slides are added, duplicated, deleted, moved and
// reordered in the overview; speaker notes are edited in place; the deck's own keys and
// swipes stay with the text while typing and with the deck otherwise; two browsers work
// on one draft; a stand-in agent's edit lands once; the change walk goes slide by slide;
// and the phone layout holds one slide per screen.
// Uses a temporary copy of tests/fixtures/deck (the real artoo-deck files, pinned in
// PINNED.json) and tests/fixtures/fake-app-server.js as the agent; no network.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, cp, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { chromePath } from './chrome.js';

const project = process.cwd();
const shots = process.env.COPYCAT_DECK_SHOTS || path.join(os.tmpdir(), 'copycat-deck-shots');
await mkdir(shots, { recursive: true });
const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-deck-'));
await cp(path.join(project, 'tests/fixtures/deck'), dir, { recursive: true });
// The same deck on the library as it was before 0.2.0, to prove an older deck still edits.
await cp(path.join(dir, 'site'), path.join(dir, 'old'), { recursive: true });
await copyFile(path.join(dir, 'artoo-deck-0.1.0/deck.js'), path.join(dir, 'old/lib/artoo-deck/deck.js'));
await mkdir(path.join(dir, 'home'));
const file = 'site/index.html', original = await readFile(path.join(dir, file), 'utf8');
const source = name => ({ file: name, html: true, live: true, scope: 'main.deck-stage', attributes: ['data-short', 'data-act', 'alt', 'title'], svgText: '.deck-figure' });
await writeFile(path.join(dir, 'copycat.json'), JSON.stringify({ root: '.', state: 'state', pages: [
  { name: 'Deck fixture', selector: 'main.deck-stage', deck: true, serve: { dir: 'site', path: '/deck/' }, conflicts: 'file', comments: 'comments.json', sources: [source(file)],
    agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 },
    chat: { appServer: [process.execPath, path.join(project, 'tests/fixtures/fake-app-server.js')], workspace: 'work' } },
  { name: 'Older deck', selector: 'main.deck-stage', deck: true, serve: { dir: 'old', path: '/old/' }, conflicts: 'file', sources: [source('old/index.html')] }] }));
// COPYCAT_TEST_PORT moves the test server when another program holds the usual port.
const port = Number(process.env.COPYCAT_TEST_PORT) || 8957, url = `http://127.0.0.1:${port}/deck/index.html`, old = `http://127.0.0.1:${port}/old/index.html`;
const server = spawn(process.execPath, ['src/server.js'], { cwd: project, stdio: 'pipe', env: { ...process.env, HOME: path.join(dir, 'home'), COPYCAT_CONFIG: path.join(dir, 'copycat.json'), PORT: String(port) } });
let log = ''; server.stdout.on('data', d => { log += d; }); server.stderr.on('data', d => { log += d; });
const disk = () => readFile(path.join(dir, file), 'utf8');
const step = name => console.log('·', name);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let browser;
try {
  for (let i = 0; i < 80 && !log.includes('Editing'); i++) await sleep(100);
  browser = await chromium.launch({ executablePath: chromePath() });
  const errors = [];
  const watch = page => { page.on('pageerror', e => errors.push(e.message)); return page; };
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = watch(await context.newPage());
  let answer = 'https://example.com/terms';
  page.on('dialog', d => d.accept(d.type() === 'prompt' ? answer : undefined));
  const ui = p => p.locator('copycat-editor');
  // The strip across the top on a wider screen (the bar at the bottom stays on a phone).
  const strip = p => p.locator('copycat-strip header[data-slot=app-bar]'), status = p => p.locator('copycat-strip [aria-live]');
  const open = async (p, address = url) => { await p.goto(address); await p.locator('copycat-strip header[data-slot=app-bar], copycat-editor .bar').first().waitFor(); await p.waitForFunction(() => document.querySelector('copycat-editor').dataset.shared === 'on'); await p.waitForTimeout(200); };
  // The shared draft as the server holds it.
  const draft = (p, name = file) => p.evaluate(async name => {
    const key = document.querySelector('meta[name="copycat-host"]').content;
    const reply = await fetch('/api/draft-open', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ url: location.origin + location.pathname, file: name }) });
    return (await reply.json()).text;
  }, name);
  // The page's own draft text is sent in bursts: wait until the server has what the page shows.
  const settled = async (p = page) => { await p.waitForTimeout(700); return draft(p); };
  const slide = (p = page) => p.evaluate(() => [...document.querySelectorAll('.deck-slide')].findIndex(s => s.hasAttribute('data-active')) + 1);
  const shorts = (p = page) => p.evaluate(() => [...document.querySelectorAll('.deck-slide')].map(s => s.dataset.short));
  const acts = (p = page) => p.evaluate(() => [...document.querySelectorAll('.deck-slide')].map(s => s.dataset.act));
  const go = async (n, p = page) => { await p.evaluate(n => window.artooDeck.go(n - 1), n); await p.waitForTimeout(80); };
  const caret = (text, where = 'end', p = page) => p.evaluate(([text, where]) => {
    const leaf = [...document.querySelectorAll('.deck-slide[data-active] [data-cc-leaf]')].find(el => el.textContent.includes(text));
    const walker = document.createTreeWalker(leaf, NodeFilter.SHOW_TEXT); let node = null, at = 0;
    while (walker.nextNode()) { const i = walker.currentNode.data.indexOf(text); if (i >= 0) { node = walker.currentNode; at = where === 'start' ? i : where === 'end' ? i + text.length : i + where; break; } }
    leaf.focus(); const r = document.createRange(); r.setStart(node, at); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [text, where]);
  const select = (text, p = page) => p.evaluate(text => {
    const leaf = [...document.querySelectorAll('.deck-slide[data-active] [data-cc-leaf]')].find(el => el.textContent.includes(text));
    const walker = document.createTreeWalker(leaf, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) { const i = walker.currentNode.data.indexOf(text); if (i < 0) continue; leaf.focus(); const r = document.createRange(); r.setStart(walker.currentNode, i); r.setEnd(walker.currentNode, i + text.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; }
  }, text);
  const blur = (p = page) => p.evaluate(() => { document.activeElement?.blur?.(); getSelection().removeAllRanges(); });
  const menu = async (label, p = page) => { await strip(p).locator('button[data-action=slide]').click(); await ui(p).locator('.deckmenu').getByRole('button', { name: label, exact: true }).click(); await p.waitForTimeout(150); };
  const undo = async (p = page) => { await blur(p); await p.keyboard.press('Control+z'); await p.waitForTimeout(150); };

  step('the deck opens as itself, with every slide’s text editable');
  await open(page);
  assert.deepEqual(await page.evaluate(() => ({ ...document.querySelector('copycat-editor').dataset })), { live: 'on', strip: '', deck: 'on', deckArrange: 'on', shared: 'on', sharedRev: '0', sharedOthers: '0' });
  const barTop = await page.evaluate(() => document.querySelector('.deck-bar').getBoundingClientRect().top);
  assert.ok(barTop >= 44, `deck-bar should sit below the 44px Copycat strip, got top=${barTop}`);
  assert.equal(await page.locator('.deck-slide').count(), 5);
  assert.equal(await page.locator('[data-cc-leaf]').count(), 23, 'paragraphs, items, headings and labels');
  assert.equal(await page.locator('svg.copycat-opaque').count(), 1, 'the figure is shown as built');
  assert.equal(await draft(page), original, 'opening changes nothing');
  assert.match(await status(page).textContent(), /· 5 slides/, 'the printed length of a deck is its slides');
  assert.equal(await strip(page).getByRole('button', { name: 'Source' }).count(), 0, 'an HTML source has no Markdown view');
  await page.screenshot({ path: path.join(shots, 'desktop-1-title.png') });

  step('keys belong to the text while typing, and to the deck otherwise');
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await caret('second boat.');
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'PageDown', 'PageUp', 'End']) await page.keyboard.press(key);
  await page.keyboard.type(' So 2 boats <fast> & p s o f');
  assert.equal(await slide(), 1, 'arrows, Home, End, Page keys, digits, space and letters stayed in the text');
  assert.deepEqual(await page.evaluate(() => [document.body.className, window.__printed, !!document.fullscreenElement]), ['deck-root', 0, false]);
  assert.match(await page.locator('.deck-lede').textContent(), /second boat\. So 2 boats <fast> & p s o f$/);
  // Typing in the editor's own boxes (inside its shadow root) is not the deck's either.
  await strip(page).locator('button[data-action=slide]').click();
  await ui(page).getByLabel('Short label of this slide').fill('');
  await page.keyboard.type('s o p f 3 ');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Home');
  assert.deepEqual([await slide(), await page.evaluate(() => document.body.className), await page.evaluate(() => window.__printed)], [1, 'deck-root', 0]);
  await ui(page).locator('.deckmenu').getByRole('button', { name: 'Close' }).click();
  await blur();
  await page.keyboard.press('ArrowRight'); assert.equal(await slide(), 2);
  await page.keyboard.press(' '); assert.equal(await slide(), 3);
  await page.keyboard.press('End'); assert.equal(await slide(), 5);
  await page.keyboard.press('Home'); assert.equal(await slide(), 1);
  await page.keyboard.press('s'); assert.equal(await page.evaluate(() => document.body.classList.contains('deck-show-notes')), true);
  await page.keyboard.press('s');

  step('a text edit is saved into the file, and nothing else in it changes');
  const edited = original.replace('for the board&rsquo;s vote on a second boat.', 'for the board&rsquo;s vote on a second boat. So 2 boats &lt;fast&gt; &amp; p s o f');
  assert.equal(await settled(), edited, 'the draft is the file with that run changed: the entity before it and the indentation are as they were');
  assert.equal(await page.locator('.deck-slide[data-active] .copycat-edited').count(), 1);
  await strip(page).getByRole('button', { name: 'Review, 1' }).click();
  assert.match(await ui(page).locator('.panel .after').textContent(), /&lt;fast&gt;/, 'Review shows the change as source');
  await ui(page).getByRole('button', { name: 'Save to source' }).click();
  await ui(page).locator('.toast', { hasText: '1 change saved' }).waitFor();
  assert.equal(await disk(), edited, 'the saved file is byte for byte the original outside the edit');
  assert.equal(await page.locator('.copycat-edited').count(), 0);
  assert.equal(await slide(), 1, 'no reload: the deck is where it was');

  step('Enter splits, Backspace and Delete join, bold, italic and links are written as HTML');
  await go(2);
  await caret('below the bus it replaced.');
  await page.keyboard.press('Enter'); await page.keyboard.type('A new point');
  let now = await settled();
  assert.ok(now.includes('      <li>Cost per trip fell below the bus it replaced.</li>\n      <li>A new point</li>\n      <li>Complaints'), 'a new item, laid out like its neighbours');
  assert.equal(await page.locator('.deck-slide[data-active] li').count(), 4);
  await caret('A new point', 'start'); await page.keyboard.press('Backspace');
  now = await settled();
  assert.ok(now.includes('<li>Cost per trip fell below the bus it replaced.A new point</li>'));
  assert.equal(await page.evaluate(() => getSelection().anchorNode.data.slice(getSelection().anchorOffset)), 'A new point', 'the caret is at the join');
  await undo(); await undo(); await undo();
  assert.equal(await settled(), edited, 'three undo steps (the join, the typing, the split) lead back');
  await caret('Ridership rose in every month after ', 10); await page.keyboard.press('Enter');
  now = await settled();
  assert.ok(now.includes('<li>Ridership</li>\n      <li>rose in every month after <strong>the timetable change</strong>.</li>'));
  await caret('Ridership'); await page.keyboard.press('Delete');
  assert.ok((await settled()).includes('<li>Ridershiprose in every month after <strong>'), 'Delete at the end joins the next item');
  await undo(); await undo();
  // Enter inside bold words closes and reopens the bold.
  await caret('the timetable', 'end'); await page.keyboard.press('Enter');
  assert.ok((await settled()).includes('after <strong>the timetable</strong></li>\n      <li><strong>change</strong>.</li>'));
  await undo();
  assert.equal(await settled(), edited);
  await select('March to October'); await page.keyboard.press('Control+b');
  assert.ok((await settled()).includes('ran from <strong>March to October</strong>. Figures'));
  assert.equal(await page.evaluate(() => getSelection().toString()), 'March to October', 'the words stay selected');
  await page.keyboard.press('Control+i');
  assert.ok((await settled()).includes('<strong><em>March to October</em></strong>'));
  await page.keyboard.press('Control+i'); await page.keyboard.press('Control+b');
  assert.equal(await settled(), edited, 'the same keys take the formatting off again');
  await select('operator'); await page.waitForTimeout(260);
  await ui(page).getByRole('button', { name: 'Link', exact: true }).click();
  assert.ok((await settled()).includes('from the <a href="https://example.com/terms">operator</a>&rsquo;s own counts.'));
  answer = ''; await page.keyboard.press('Control+k');
  assert.equal(await settled(), edited, 'an emptied address takes the link off');
  answer = 'https://example.com/terms';
  // Enter in a paragraph, then Backspace at the start of the second half.
  await caret('Figures are', 'start'); await page.keyboard.press('Enter');
  assert.ok((await settled()).includes('<p>The season ran from March to October.</p>\n    <p>Figures are from'));
  await page.keyboard.press('Backspace');
  assert.ok((await settled()).includes('<p>The season ran from March to October.Figures are from'));
  await undo(); await undo();
  assert.equal(await settled(), edited);
  await page.screenshot({ path: path.join(shots, 'desktop-2-bullets.png') });

  step('a block moves within its slide; a figure opens as source, and its labels as words');
  await page.locator('.deck-slide[data-active] li', { hasText: 'Complaints' }).hover();
  const handle = ui(page).locator('.marker:not(.adder)'); await handle.waitFor();
  const grip = await handle.boundingBox(), first = await page.locator('.deck-slide[data-active] li').first().boundingBox();
  await page.mouse.move(grip.x + 14, grip.y + 14); await page.mouse.down();
  await page.mouse.move(grip.x + 30, grip.y - 20, { steps: 3 }); await page.mouse.move(first.x + 60, first.y + 2, { steps: 8 }); await page.mouse.up();
  now = await settled();
  assert.ok(now.includes('<ul>\n      <li>Complaints were about weather &amp; shelter, not the boat.</li>\n      <li>Ridership rose'), 'the item was moved, whole, to the top of its list');
  assert.equal(now.length, edited.length);
  await undo();
  await go(4);
  await page.locator('.deck-slide[data-active] svg rect').first().click();
  const box = ui(page).locator('.srcbox'); await box.waitFor();
  assert.match(await box.locator('textarea').inputValue(), /^<svg viewBox="0 0 400 160"[\s\S]*<\/svg>$/);
  await box.locator('textarea').fill((await box.locator('textarea').inputValue()).replace('height="60"', 'height="70"'));
  await box.getByRole('button', { name: 'Apply' }).click();
  assert.equal(await page.locator('.deck-slide[data-active] rect').first().getAttribute('height'), '70', 'the figure is drawn from the draft');
  assert.ok((await settled()).includes('<rect class="bar-a" x="40" y="80" width="120" height="70"></rect>'));
  await page.locator('.deck-slide[data-active] svg text', { hasText: 'Before' }).click();
  await box.waitFor();
  assert.equal(await box.locator('textarea').inputValue(), 'Before');
  await box.locator('textarea').fill('Before <2024>'); await box.getByRole('button', { name: 'Apply' }).click();
  assert.ok((await settled()).includes('text-anchor="middle">Before &lt;2024&gt;</text>'), 'a label is text: what is typed is escaped');
  await undo(); await undo();
  assert.equal(await settled(), edited);
  await page.screenshot({ path: path.join(shots, 'desktop-3-figure.png') });

  step('drag-and-drop image inserts a figure into a deck slide, replaces an image in place, and undoes cleanly');
  await page.evaluate(() => {
    const target = document.querySelector('.deck-slide[data-active] p[data-block], .deck-slide[data-active] h2[data-block], .deck-slide[data-active]');
    const rect = target.getBoundingClientRect();
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([bytes], 'Slide Pic.png', { type: 'image/png' }));
    target.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: rect.left + 10, clientY: rect.bottom - 2, bubbles: true, cancelable: true }));
  });
  await page.waitForFunction(() => !!document.querySelector('.deck-slide[data-active] figure.deck-figure img[src*="slide-pic-"]'));
  await page.evaluate(() => {
    const img = document.querySelector('.deck-slide[data-active] figure.deck-figure img[src*="slide-pic-"]');
    const rect = img.getBoundingClientRect();
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='), c => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([bytes], 'Updated Pic.png', { type: 'image/png' }));
    img.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: rect.left + 2, clientY: rect.top + 2, bubbles: true, cancelable: true }));
  });
  await page.waitForFunction(() => !!document.querySelector('.deck-slide[data-active] figure.deck-figure img[src*="updated-pic-"]'));
  await undo(); await undo();
  assert.equal(await settled(), edited);

  step('speaker notes: one action adds one, the deck’s Notes toggle is respected');
  await go(3);
  assert.equal(await page.locator('.deck-slide[data-active] .deck-notes').count(), 0);
  await menu('Add a speaker note');
  assert.equal(await page.evaluate(() => document.body.classList.contains('deck-show-notes')), true, 'the note is shown through the deck’s own toggle');
  assert.equal(await page.locator('[data-deck-toggle=notes]').first().getAttribute('aria-pressed'), 'true');
  await page.keyboard.type('Name the limit before the room does.');
  now = await settled();
  assert.ok(now.includes('    </div>\n    <aside class="deck-notes"><b>Speaker note</b>\n      <p>Name the limit before the room does.</p>\n    </aside>\n  </div>\n</section>'), 'written like the notes on the other slides');
  await page.screenshot({ path: path.join(shots, 'desktop-4-notes.png') });
  await blur(); await page.keyboard.press('s');
  assert.equal(await page.locator('.deck-slide[data-active] .deck-notes').isVisible(), false, 'toggled off, the note is hidden and stays so');
  await menu('Go to its note');
  assert.equal(await page.locator('.deck-slide[data-active] .deck-notes').isVisible(), true);
  await page.keyboard.type(' Then stop.');
  const noted = await settled();
  assert.ok(noted.includes('<p>Name the limit before the room does. Then stop.</p>'));
  await blur(); await page.keyboard.press('s');

  step('slides: add, duplicate, delete, move, labels, each one undo step');
  await go(2);
  await strip(page).locator('button[data-action=slide]').click();
  await ui(page).locator('.deckmenu').getByRole('button', { name: 'Add a Bullets slide after this one' }).click(); await page.waitForTimeout(200);
  assert.deepEqual(await shorts(), ['Title', 'What changed', 'Bullets', 'Limits', 'Ridership', 'The ask']);
  assert.deepEqual([await slide(), await page.locator('[data-deck-counter]').first().textContent()], [3, '3 / 6'], 'the deck shows the new slide and counts it');
  assert.equal((await acts())[2], 'Evidence', 'a new slide joins the act it was added in');
  assert.equal(await page.evaluate(() => getSelection().toString()), 'Bullets', 'its title is selected, ready to type over');
  await page.keyboard.type('Why now');
  assert.ok((await settled()).includes('<section class="deck-slide" data-act="Evidence" data-short="Bullets">\n  <div class="deck-inner">\n    <p class="deck-eyebrow">Section</p>\n    <h2>Why now</h2>'));
  assert.equal(await page.locator('.deck-ov-item').count(), 6, 'the overview has it');
  assert.match(await status(page).textContent(), /· 6 slides/);
  await undo(); await undo();
  assert.deepEqual([await shorts(), await settled()], [['Title', 'What changed', 'Limits', 'Ridership', 'The ask'], noted], 'one undo for the typing, one for the slide');
  assert.equal(await page.locator('[data-deck-counter]').first().textContent(), '3 / 5', 'the deck stays at that place, on the slide that followed');
  await go(2); await menu('Duplicate this slide');
  assert.deepEqual([await shorts(), await slide()], [['Title', 'What changed', 'What changed', 'Limits', 'Ridership', 'The ask'], 3]);
  await menu('Delete this slide');
  assert.deepEqual([await shorts(), await settled()], [['Title', 'What changed', 'Limits', 'Ridership', 'The ask'], noted], 'deleting the copy leaves the file as it was');
  await go(5); await menu('Move this slide earlier');
  assert.deepEqual([await shorts(), await acts(), await slide()], [['Title', 'What changed', 'Limits', 'The ask', 'Ridership'], ['Opening', 'Evidence', 'Evidence', 'Evidence', 'Evidence'], 4], 'moved in between two slides of another act, it joins that act, so an act stays one run of slides; the deck follows the slide');
  await undo();
  await go(5); await strip(page).locator('button[data-action=slide]').click();
  await ui(page).getByLabel('Short label of this slide').fill('The "ask" & vote');
  await ui(page).getByLabel('Act this slide belongs to').fill('Decide');
  await ui(page).locator('.deckmenu').getByRole('button', { name: 'Apply labels' }).click(); await page.waitForTimeout(150);
  assert.ok((await settled()).includes('<section class="deck-slide" data-act="Decide" data-short="The &quot;ask&quot; &amp; vote">'));
  assert.equal(await page.locator('.deck-ov-item b').last().textContent(), 'The "ask" & vote', 'the overview reads the new label');
  await undo();
  await go(3); await strip(page).locator('button[data-action=slide]').click();
  await ui(page).getByLabel('Act this slide belongs to').fill('Findings');
  await ui(page).locator('.deckmenu').getByRole('button', { name: 'Apply labels' }).click(); await page.waitForTimeout(150);
  assert.deepEqual(await acts(), ['Opening', 'Findings', 'Findings', 'Findings', 'Decision'], 'renaming an act renames every slide in it');
  assert.deepEqual(await page.locator('.deck-ov-act h5').allTextContents(), ['Opening', 'Findings', 'Decision']);
  await undo();
  assert.equal(await settled(), noted, 'one step back');

  step('dragging a slide in the overview reorders the deck');
  await page.keyboard.press('o');
  await page.locator('.deck-overview').waitFor();
  const from = await page.locator('.deck-ov-item').nth(4).boundingBox(), to = await page.locator('.deck-ov-item').nth(1).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 - 20, from.y + 10, { steps: 3 }); await page.mouse.move(to.x + 12, to.y + to.height / 2, { steps: 8 });
  await page.screenshot({ path: path.join(shots, 'desktop-5-overview-drag.png') });
  await page.mouse.up(); await page.waitForTimeout(200);
  assert.deepEqual([await shorts(), await acts()], [['Title', 'The ask', 'What changed', 'Limits', 'Ridership'], ['Opening', 'Opening', 'Evidence', 'Evidence', 'Evidence']], 'dropped between two acts, the slide joins the one before it');
  assert.equal(await page.evaluate(() => document.body.classList.contains('deck-show-overview')), true, 'the drop is not a click on a slide');
  assert.deepEqual(await page.locator('.deck-ov-item b').allTextContents(), ['Title', 'The ask', 'What changed', 'Limits', 'Ridership']);
  await page.keyboard.press('Escape');
  await undo();
  assert.deepEqual([await shorts(), await settled()], [['Title', 'What changed', 'Limits', 'Ridership', 'The ask'], noted]);

  step('two browsers on the deck work on one draft');
  const other = watch(await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage());
  other.on('dialog', d => d.accept());
  await open(other);
  assert.match(await other.locator('.deck-slide').nth(2).locator('.deck-notes p').textContent(), /Then stop\./, 'the second browser opens on the draft');
  await go(1); await caret('lower cost'); await page.keyboard.type(', every month');
  await go(2, other); await caret('Three things', 'start', other); await other.keyboard.type('Now: ');
  await page.waitForFunction(() => /Now: Three things/.test(document.querySelectorAll('.deck-slide')[1].textContent));
  await other.waitForFunction(() => /lower cost, every month/.test(document.querySelectorAll('.deck-slide')[0].textContent));
  const both = await settled();
  assert.ok(both.includes('<h1>The harbour ferry carries more people at lower cost, every month</h1>') && both.includes('<h2>Now: Three things moved in the first season</h2>'));
  assert.equal(await page.evaluate(() => getSelection().anchorNode.data.slice(0, getSelection().anchorOffset).slice(-11)), 'every month', 'each caret is left where it was');
  assert.deepEqual([await slide(), await slide(other)], [1, 2], 'and each browser stays on its own slide');
  assert.match(await status(page).textContent(), /1 other here/);
  // A slide added in one browser arrives in the other, and its deck counts it.
  await go(5); await strip(page).locator('button[data-action=slide]').click();
  await ui(page).locator('.deckmenu').getByRole('button', { name: 'Add a Statement slide after this one' }).click();
  await other.waitForFunction(() => document.querySelectorAll('.deck-slide').length === 6);
  assert.deepEqual([await shorts(other), await other.locator('[data-deck-counter]').first().textContent(), await slide(other)], [['Title', 'What changed', 'Limits', 'Ridership', 'The ask', 'Statement'], '2 / 6', 2]);
  await undo();
  await other.waitForFunction(() => document.querySelectorAll('.deck-slide').length === 5);

  step('the agent’s edit is made once, in the shared draft, and it is told which slide is in view');
  await go(4);
  const sent = [];
  page.on('request', request => { if (request.url().endsWith('/api/chat-send')) sent.push(JSON.parse(request.postData())); });
  await strip(page).getByRole('button', { name: 'Chat' }).click();
  const chat = page.locator('copycat-chat');
  await chat.locator('textarea').first().waitFor();
  await chat.locator('textarea').first().fill(JSON.stringify({ edits: [{ file, find: '<p>Bars show the monthly average.</p>', replace: '<p>Bars show the <em>monthly</em> average.</p>', reason: 'Say which average' }] }));
  await chat.locator('textarea').first().press('Enter');
  await page.waitForFunction(() => !!document.querySelector('.deck-slide[data-active] p em'));
  await other.waitForFunction(() => !!document.querySelectorAll('.deck-slide')[3].querySelector('p em'));
  const agreed = await settled();
  assert.equal(agreed.split('Bars show the <em>monthly</em> average.').length - 1, 1, 'made once');
  assert.equal(sent[0].selection.slide, 3, 'the request says slide 4 is in view');
  await page.locator('.deck-slide[data-active] .copycat-by-agent').waitFor();   // the rail turns green once the chat has the edit's record
  assert.equal(await page.locator('.deck-slide[data-active] .copycat-by-agent').count(), 1, 'the block it changed is marked as the agent’s');
  assert.equal(await page.locator('.deck-slide[data-active] p em').evaluate(el => el.closest('[data-cc-leaf]').isContentEditable), true, 'and stays editable');
  await page.screenshot({ path: path.join(shots, 'desktop-6-chat.png') });
  await strip(page).getByRole('button', { name: 'Chat' }).click();

  step('a comment is anchored to its slide');
  await go(2); await select('Cost per trip'); await page.waitForTimeout(260);
  await ui(page).getByRole('button', { name: 'Comment on selected text' }).click();
  await ui(page).getByLabel('Comment text').fill('Per trip, or per rider?');
  const hand = ui(page).locator('#cc-hand'); if (await hand.count()) await hand.uncheck();
  await ui(page).getByRole('button', { name: 'Save comment' }).click();
  await ui(page).locator('.comment .meta', { hasText: 'Slide 2 · What changed' }).waitFor();
  const stored = JSON.parse(await readFile(path.join(dir, 'comments.json'), 'utf8')).comments[0];
  assert.deepEqual([stored.file, stored.sourceQuote, edited.slice(stored.start, stored.end)], [file, 'Cost per trip', 'Cost per trip'], 'its anchor is the words in the saved file');
  await go(5); await page.waitForTimeout(200);
  assert.equal(await ui(page).locator('.pin').evaluateAll(pins => pins.filter(p => p.style.display !== 'none').length), 0, 'no pin is drawn for a slide that is not in view');
  await ui(page).getByRole('button', { name: /^Show comment/ }).click(); await page.waitForTimeout(200);
  assert.equal(await slide(), 2, 'Show goes to the comment’s slide');
  await ui(page).locator('.panel').getByRole('button', { name: 'Close comments' }).click();

  step('the change walk goes slide by slide and takes the deck with it');
  await go(5);
  await strip(page).locator('button[data-action=changes]').click();
  const walk = ui(page).locator('.stepper');
  assert.match(await walk.locator('.count').textContent(), /1 of 4/);
  assert.deepEqual([await slide(), await page.locator('.deck-slide.copycat-step').count()], [1, 1], 'the first changed slide is shown and outlined');
  assert.match(await walk.locator('.who').textContent(), /You · changed this slide/);
  await walk.getByRole('button', { name: 'Next change' }).click(); assert.equal(await slide(), 2);
  await walk.getByRole('button', { name: 'Next change' }).click(); assert.equal(await slide(), 3);
  await walk.getByRole('button', { name: 'Next change' }).click(); assert.equal(await slide(), 4);
  assert.match(await walk.locator('.who').textContent(), /Agent · Say which average/);
  await page.screenshot({ path: path.join(shots, 'desktop-7-walk.png') });
  await walk.getByRole('button', { name: 'Undo this change' }).click(); await page.waitForTimeout(200);
  assert.ok(!(await settled()).includes('<em>monthly</em>'), 'Undo on the agent’s slide takes its edit back');
  assert.match(await walk.locator('.count').textContent(), /of 3/);
  await walk.getByRole('button', { name: 'Close the change walk' }).click();

  step('the shared draft is saved from the second browser, and the first follows without a reload');
  const final = await settled();
  await strip(other).getByRole('button', { name: /^Review, / }).click();
  await ui(other).getByRole('button', { name: 'Save to source' }).click();
  await ui(other).locator('.toast', { hasText: 'saved to source' }).waitFor();
  assert.equal(await disk(), final, 'the file is the draft, whole');
  await page.waitForFunction(() => !document.querySelector('.copycat-edited'));
  await strip(page).getByRole('button', { name: 'Review', exact: true }).waitFor();
  const lines = (a, b) => { const x = a.split('\n'), y = b.split('\n'); return x.filter(line => !y.includes(line)).length; };
  assert.equal(lines(original, final), 3, 'three lines of the original changed (a title, a heading, a paragraph); the note is new');
  await page.reload(); await strip(page).waitFor(); await page.waitForTimeout(400);
  assert.deepEqual([await page.locator('.deck-slide').count(), await page.locator('.copycat-edited').count(), await draft(page)], [5, 0, final], 'reloaded, the page is the saved file and there is no draft');
  await other.close();

  step('a deck on artoo-deck before 0.2.0 still edits; arranging slides says what it needs');
  await open(page, old);
  assert.equal(await page.evaluate(() => document.querySelector('copycat-editor').dataset.deckArrange), 'artoo-deck before 0.2.0');
  await caret('second boat.'); await page.keyboard.press('ArrowRight'); await page.keyboard.type(' x p');
  assert.deepEqual([await slide(), await page.evaluate(() => document.body.className)], [1, 'deck-root']);
  await page.waitForTimeout(700);
  assert.ok((await draft(page, 'old/index.html')).includes('second boat. x p</p>'));
  await strip(page).locator('button[data-action=slide]').click();
  assert.equal(await ui(page).locator('.deckmenu').getByRole('button', { name: 'Duplicate this slide' }).isDisabled(), true);
  assert.match(await ui(page).locator('.deckmenu').textContent(), /artoo lib update artoo-deck/);
  // Keys typed in the editor's box are kept from the older script, which cannot see into a shadow root.
  await ui(page).getByLabel('Short label of this slide').fill(''); await page.keyboard.type('s o 3');
  assert.deepEqual([await slide(), await page.evaluate(() => document.body.className)], [1, 'deck-root']);
  await ui(page).locator('.deckmenu').getByRole('button', { name: 'Close' }).click();
  await blur(); await page.keyboard.press('ArrowRight'); assert.equal(await slide(), 2, 'and its own keys still work');
  await context.close();

  step('on a phone: one slide per screen, the block row, the chat sheet, and swipes when not typing');
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const mobile = watch(await phone.newPage());
  mobile.on('dialog', d => d.accept());
  await open(mobile);
  const cdp = await phone.newCDPSession(mobile);
  const finger = (x, y) => [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  const swipe = async (fromX, toX, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(fromX, y) });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(fromX + (toX - fromX) * i / 6, y) }); await mobile.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await mobile.waitForTimeout(150);
  };
  const mstrip = mobile.locator('copycat-strip header[data-slot=app-bar]');
  const stage = await mobile.locator('.deck-stage').boundingBox(), bar = await mstrip.boundingBox(), pager = await mobile.locator('.deck-pager-m').boundingBox();
  assert.ok(stage.y >= bar.height && Math.round(pager.y + pager.height) <= 844 && stage.y + stage.height <= 844.5, 'the slide and the deck’s own pager fill the screen under it');
  assert.ok(await mstrip.getByRole('button').evaluateAll(els => els.every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= 0 && r.right <= innerWidth); })), 'every button of the strip is on screen');
  assert.equal(await ui(mobile).locator('.bar').count(), 0, 'no bar at the bottom');
  assert.ok(bar.y === 0 && bar.x === 0 && bar.width === 390 && Math.round(bar.height) === 44, 'the editor’s strip is the top edge');
  assert.equal(await mobile.evaluate(() => [...document.querySelectorAll('.deck-slide')].filter(s => getComputedStyle(s).visibility === 'visible').length), 1, 'one slide on the screen');
  await mobile.screenshot({ path: path.join(shots, 'phone-1-title.png') });
  await swipe(330, 60, 300); assert.equal(await slide(mobile), 2, 'a swipe turns the slide');
  await swipe(60, 330, 300); assert.equal(await slide(mobile), 1, 'also back, across text that is editable but not being edited');
  await swipe(330, 60, 300);
  // A tap on a block makes it the one being worked on: its row appears, and it takes the caret.
  await mobile.locator('.deck-slide[data-active] li', { hasText: 'Cost per trip' }).tap(); await mobile.waitForTimeout(400);
  const row = ui(mobile).locator('.blockbar'); await row.waitFor();
  assert.deepEqual(await row.locator('button').allTextContents(), ['¶Ask', '+Add', '↑Up', '↓Down', 'Undo', 'Done']);
  const item = await mobile.locator('.deck-slide[data-active] li', { hasText: 'Cost per trip' }).boundingBox();
  await swipe(item.x + 250, item.x + 20, item.y + item.height / 2);
  assert.equal(await slide(mobile), 2, 'a swipe across the text being edited is the text’s: the slide stays');
  await mobile.keyboard.type(' Yes.');
  assert.ok((await settled(mobile)).includes('Yes.'), 'typing reaches the draft');
  await row.getByRole('button', { name: 'Move this block up' }).tap(); await mobile.waitForTimeout(250);
  assert.match(await mobile.locator('.deck-slide[data-active] li').first().textContent(), /Cost per trip/, 'Up moves the item');
  await mobile.screenshot({ path: path.join(shots, 'phone-2-block-row.png') });
  await row.getByRole('button', { name: 'Add a block below this one' }).tap();
  const sheet = ui(mobile).locator('.note.inserts'); await sheet.waitFor();
  const sheetBox = await sheet.boundingBox();
  assert.ok(sheetBox.x === 0 && sheetBox.width === 390 && sheetBox.y + sheetBox.height >= 843, 'menus are bottom sheets');
  await sheet.getByRole('menuitem', { name: 'List item' }).tap(); await mobile.waitForTimeout(250);
  assert.equal(await mobile.locator('.deck-slide[data-active] li').count(), 4);
  await mobile.keyboard.type('A fourth point'); await mobile.waitForTimeout(400);
  // A word composed by the keyboard (every word, on Android) reaches the draft once, when it is done.
  for (const text of [' t', ' to', ' tod', ' toda']) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
  await cdp.send('Input.insertText', { text: ' today' }); await mobile.waitForTimeout(300);
  assert.ok((await settled(mobile)).includes('<li>A fourth point today</li>'), 'the composed word is in the draft, whole');
  assert.match(await mobile.locator('.deck-slide[data-active] li').nth(1).textContent(), /^A fourth point today$/, 'the new item’s placeholder is typed over');
  await ui(mobile).locator('.blockbar').getByRole('button', { name: 'Finish with this block' }).tap(); await mobile.waitForTimeout(200);
  await swipe(330, 60, 200); assert.equal(await slide(mobile), 3, 'done with the text, swipes turn slides again');
  await mstrip.getByRole('button', { name: 'Chat' }).tap();
  await mobile.locator('copycat-chat').locator('textarea').first().waitFor(); await mobile.waitForTimeout(300);
  assert.match(await mobile.evaluate(() => document.querySelector('copycat-editor').getAttribute('data-chat') || ''), /half|peek|full/, 'the chat is a bottom sheet');
  await mobile.screenshot({ path: path.join(shots, 'phone-3-chat.png') });
  await phone.close();

  assert.deepEqual(errors, [], 'no page errors');
  console.log(`Deck editing: every step passed. Screenshots in ${shots}.`);
} catch (error) {
  console.error(log.split('\n').filter(line => /Error|error:/.test(line)).slice(-10).join('\n'));
  throw error;
} finally {
  await browser?.close();
  // The server writes its conversations as it closes: wait for it before removing its folder.
  await new Promise(r => { if (server.exitCode !== null || server.signalCode !== null) return r(); server.once('exit', r); server.kill(); });
  await rm(dir, { recursive: true, force: true });
}
