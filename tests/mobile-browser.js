// The editor on a phone: a live page worked on by touch at 390x844 (iPhone-class) and
// 412x915 (Android-class), with a stand-in agent. Uses a temporary copy of
// tests/fixtures/live; no network.
//
// What is real here: Chromium's mobile emulation (hasTouch, isMobile, a phone viewport and
// user agent, so `pointer: coarse` and the narrow layout apply); taps, which are real
// touch events (locator.tap, page.touchscreen.tap, and CDP touch sequences for the drag);
// and word composition, which goes through the browser's own IME path (CDP
// Input.imeSetComposition), so compositionstart, the composing input events and
// compositionend are the browser's.
//
// What is simulated:
// - The on-screen keyboard. Emulation has none, so `window.visualViewport` is replaced by a
//   stand-in whose height the test sets (`__keyboard(336)`), which is how iOS Safari and
//   Chrome on Android report a keyboard: the layout viewport stays, the visual one shrinks.
// - Keys that an on-screen keyboard sends without a usable keydown: a keydown with key
//   "Unidentified" (229) followed by a synthetic `beforeinput` (insertParagraph,
//   deleteContentBackward, deleteContentForward, formatBold), and a line break put into
//   the text followed by `input`, for a keyboard whose break cannot be refused.
// - Autocorrect: the word is replaced in the text and `input` (insertReplacementText) sent.
// - A selection made by long press: the range is set by script. Typing is page.keyboard,
//   which sends real key events, as a hardware keyboard would.
//
// What this cannot prove, and needs a real device: that iOS Safari and Android keyboards
// (Gboard, Samsung, SwiftKey) send the events assumed above; where the browser's own
// selection callout and handles sit against the docked toolbar; that a tap on a toolbar
// button leaves the selection alone in Safari; how fixed rows behave while the keyboard
// animates or the page is pinch-zoomed; safe-area insets; iOS zoom on focus; touch
// scrolling feel and the drag under a real finger; selection across bold or linked words.
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, cp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromePath } from './chrome.js';

const project = process.cwd();
const shots = process.env.COPYCAT_MOBILE_SHOTS || path.join(os.tmpdir(), 'copycat-mobile-shots');
await mkdir(shots, { recursive: true });
const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-mobile-'));
await cp(path.join(project, 'tests/fixtures/live'), dir, { recursive: true });
// The fixture's build draws a desktop page. A page read on a phone declares its viewport
// and narrows its margins; that is the site's job, so it is added to this copy's build.
const buildFile = path.join(dir, 'build.mjs');
const built = (await readFile(buildFile, 'utf8')).replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">')
  .replace('img{max-width:100%}', 'img{max-width:100%}@media(max-width:700px){main{padding:28px 20px}}');
assert.ok(built.includes('name="viewport"'), 'the fixture build was given a viewport');
await writeFile(buildFile, built);
const env = { ...process.env, COPYCAT_PROJECT: project };
const build = [process.execPath, 'build.mjs'];
execFileSync(build[0], build.slice(1), { cwd: dir, env, stdio: 'pipe' });
execFileSync(build[0], [...build.slice(1), 'notes.md', 'notes'], { cwd: dir, env, stdio: 'pipe' });
await writeFile(path.join(dir, 'copycat.json'), JSON.stringify({ root: '.', state: 'state', pages: [{ name: 'Live fixture', selector: 'main', paper: { size: 'letter', margin: 0.75, target: 1 },
  serve: { dir: 'site', path: '/doc/' }, conflicts: 'file', comments: 'comments.json',
  sources: [{ file: 'content.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true }],
  build: { command: build, timeout: 60 },
  agent: { preset: 'command', command: [process.execPath, path.join(project, 'tests/fixtures/fake-agent.js')], timeout: 30 } },
  // A page with a live agent (the stand-in app-server, whose "script:" requests are in tests/fixtures/live/scripted.mjs).
  { name: 'Notes fixture', selector: 'main', serve: { dir: 'notes', path: '/notes/' }, conflicts: 'file',
    sources: [{ file: 'notes.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true, footnotes: true }],
    build: { command: [...build, 'notes.md', 'notes'], timeout: 60 },
    agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 },
    chat: { appServer: [process.execPath, path.join(dir, 'agent.mjs')], workspace: 'work' } }] }));
// COPYCAT_TEST_PORT moves the test server when another program holds the usual port.
const port = Number(process.env.COPYCAT_TEST_PORT) || 8948, url = `http://127.0.0.1:${port}/doc/index.html`;
const server = spawn(process.execPath, ['src/server.js'], { cwd: project, stdio: 'pipe', env: { ...env, HOME: dir, COPYCAT_CONFIG: path.join(dir, 'copycat.json'), PORT: String(port) } });
let log = ''; server.stdout.on('data', d => { log += d; }); server.stderr.on('data', d => { log += d; });
const source = () => readFile(path.join(dir, 'content.md'), 'utf8');
const IPHONE = { name: 'iphone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' };
const ANDROID = { name: 'android', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625,
  userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36' };
const KEYBOARD = 336;
// The stand-in for the on-screen keyboard (see the header): a visual viewport the test can shrink.
const fakeViewport = () => {
  const fake = new EventTarget(); let covered = 0;
  Object.defineProperties(fake, { height: { get: () => innerHeight - covered }, width: { get: () => innerWidth }, offsetTop: { get: () => 0 }, offsetLeft: { get: () => 0 },
    pageTop: { get: () => scrollY }, pageLeft: { get: () => scrollX }, scale: { get: () => 1 } });
  Object.defineProperty(window, 'visualViewport', { get: () => fake, configurable: true });
  window.__keyboard = height => {
    covered = height; fake.dispatchEvent(new Event('resize'));
    let picture = document.querySelector('#fake-keyboard');
    if (!height) { picture?.remove(); return; }
    if (!picture) { picture = document.createElement('div'); picture.id = 'fake-keyboard'; document.documentElement.append(picture); }
    picture.textContent = 'on-screen keyboard (simulated)';
    picture.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${height}px;z-index:2147483647;background:#d1d4d9;color:#555;font:14px system-ui;display:flex;align-items:center;justify-content:center;pointer-events:none`;
  };
};
let browser;
const step = name => console.log('·', name);
try {
  for (let i = 0; i < 80 && !log.includes('Editing'); i++) await new Promise(r => setTimeout(r, 100));
  browser = await chromium.launch({ executablePath: chromePath() });
  const errors = [];
  const phone = async device => {
    const context = await browser.newContext({ viewport: device.viewport, deviceScaleFactor: device.deviceScaleFactor, userAgent: device.userAgent, hasTouch: true, isMobile: true });
    await context.addInitScript(fakeViewport);
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept('https://example.com/terms'));
    // The strip across the top (the shared shell's AppBar), as on a desk. There is no bar at the bottom.
    const editor = page.locator('copycat-editor'), strip = page.locator('copycat-strip header[data-slot=app-bar]'), chat = page.locator('copycat-chat'), blockbar = editor.locator('.blockbar');
    const { width, height } = device.viewport;
    const h = {
      page, context, editor, strip, chat, blockbar, width, height,
      open: async () => { await page.goto(url); await strip.waitFor(); await page.locator('.copycat-live').first().waitFor(); await page.waitForTimeout(350); },
      shot: async name => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(shots, `${device.name}-${name}.png`) }); },
      count: selector => page.locator(selector).count(),
      text: () => page.locator('article').innerText(),
      outline: () => page.evaluate(() => [...document.querySelectorAll('article [data-block]')].map(e => `${e.tagName.toLowerCase()}:${e.textContent.slice(0, 12)}`)),
      keyboard: on => page.evaluate(([on, size]) => window.__keyboard(on ? size : 0), [on, KEYBOARD]),
      // Nothing may be wider than the screen, in the page or in the editor's own layers.
      fits: async where => {
        const wide = await page.evaluate(() => {
          const out = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`page ${document.documentElement.scrollWidth}`);
          const walk = rootNode => { for (const el of rootNode.querySelectorAll('*')) { if (el.shadowRoot) walk(el.shadowRoot); const r = el.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(el).position === 'fixed' && (r.left < -1 || r.right > innerWidth + 1)) out.push(`${el.className || el.tagName} ${Math.round(r.left)}..${Math.round(r.right)}`); } };
          walk(document);
          return out;
        });
        assert.deepEqual(wide, [], `nothing overflows sideways (${where})`);
      },
      // Every button a finger can reach in the editor's layers is at least 44px each way.
      targets: async where => {
        const small = await page.evaluate(() => {
          const out = [];
          for (const hostEl of document.querySelectorAll('copycat-editor, copycat-chat')) for (const el of hostEl.shadowRoot.querySelectorAll('button, select, [role="button"], [role="separator"][tabindex="0"], summary, textarea')) {
            const r = el.getBoundingClientRect();
            const look = getComputedStyle(el);
            if (!r.width || !r.height || look.visibility === 'hidden' || look.opacity === '0' || look.pointerEvents === 'none') continue;
            // A control may draw smaller than the area that takes its touch.
            const pad = el.matches('.pin, .copycat-sheet-grabber') ? getComputedStyle(el, '::after') : null;
            const grow = pad ? -(parseFloat(pad.top) || 0) - (parseFloat(pad.bottom) || 0) : 0;
            const w = r.width + (pad ? -(parseFloat(pad.left) || 0) - (parseFloat(pad.right) || 0) : 0), tall = r.height + grow;
            if (w < 43.5 || tall < 43.5) out.push(`${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30)} ${Math.round(w)}x${Math.round(tall)}`);
          }
          return out;
        });
        assert.deepEqual(small, [], `touch targets are at least 44px (${where})`);
        // The strip is one row 44px tall across the top; its buttons are the shared shell's, 36px
        // square at least on a touch screen, with the row's height around them.
        const tight = await page.evaluate(() => [...document.querySelector('copycat-strip').shadowRoot.querySelectorAll('header[data-slot=app-bar] button')].map(el => [el.getAttribute('aria-label') || el.textContent.trim(), el.getBoundingClientRect()])
          .filter(([, r]) => r.width && (r.width < 35.5 || r.height < 35.5)).map(([name, r]) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`));
        assert.deepEqual(tight, [], `the strip's buttons are at least 36px (${where})`);
        const off = await page.evaluate(() => [...document.querySelector('copycat-strip').shadowRoot.querySelectorAll('header[data-slot=app-bar] button')].map(el => [el.getAttribute('aria-label') || el.textContent.trim(), el.getBoundingClientRect()])
          .filter(([, r]) => r.width && (r.left < 0 || r.right > innerWidth)).map(([name]) => name));
        assert.deepEqual(off, [], `every button of the strip is on screen (${where})`);
      },
      box: async locator => { const b = await locator.boundingBox(); assert.ok(b, 'element is on screen'); return b; },
      // A tap on the words themselves, as a finger would place the caret.
      tapText: async (words, where = 'middle') => {
        await page.evaluate(words => [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(words)).scrollIntoView({ block: 'center' }), words);
        await page.waitForTimeout(120);
        const at = await page.evaluate(([words, where]) => {
          const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(words));
          const from = span.textContent.indexOf(words), r = document.createRange();
          r.setStart(span.firstChild, from); r.setEnd(span.firstChild, from + words.length);
          const rects = r.getClientRects(), rect = where === 'end' ? rects[rects.length - 1] : rects[0];
          return { x: where === 'end' ? rect.right - 1 : rect.left + Math.min(rect.width / 2, 30), y: rect.top + rect.height / 2 };
        }, [words, where]);
        await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(320);
      },
      caret: (words, where) => page.evaluate(([words, where]) => {
        const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(words));
        const at = where === 'end' ? span.textContent.length : where === 'start' ? 0 : span.textContent.indexOf(words) + (where === 'after' ? words.length : 0);
        span.focus(); const r = document.createRange(); r.setStart(span.firstChild, at); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      }, [words, where]),
      // Stands in for a long press and dragged handles.
      select: async words => {
        await page.evaluate(words => {
          const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(words));
          span.scrollIntoView({ block: 'center' });
          const at = span.textContent.indexOf(words); span.focus(); const r = document.createRange(); r.setStart(span.firstChild, at); r.setEnd(span.firstChild, at + words.length);
          const s = getSelection(); s.removeAllRanges(); s.addRange(r);
        }, words);
        await editor.locator('.chips.docked').waitFor(); await page.waitForTimeout(300);
      },
      // What an on-screen keyboard sends for a key it does not name: keydown 229, then beforeinput.
      softKey: (inputType, data = null) => page.evaluate(([inputType, data]) => {
        const el = document.activeElement;
        if (!el.matches('.copycat-text')) throw new Error(`a key was sent while the caret was not in the text (${el.tagName.toLowerCase()}.${el.className})`);
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified', keyCode: 229, which: 229, bubbles: true, cancelable: true }));
        const event = new InputEvent('beforeinput', { inputType, data, bubbles: true, cancelable: true, composed: true });
        el.dispatchEvent(event);
        return event.defaultPrevented;
      }, [inputType, data]),
      // The draft Markdown as stored by the editor (it is written a moment after each edit).
      draft: async expected => {
        const read = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('copycat:draft:'))) || 'null')?.sources?.['content.md'] || '');
        for (let i = 0; i < 40 && !expected.test(await read()); i++) await page.waitForTimeout(100);
        assert.match(await read(), expected);
        return read();
      },
      toolbar: name => editor.locator('.chips.docked').getByRole('button', { name, exact: true }),
      // An action under More, by the words on its row.
      more: async name => { await strip.getByRole('button', { name: 'More', exact: true }).tap(); await page.locator('copycat-strip').getByRole('button', { name, exact: true }).tap(); },
      // The strip's own buttons, by accessible name, left to right.
      actions: () => strip.getByRole('button').evaluateAll(els => els.filter(e => e.getBoundingClientRect().width).map(e => (e.getAttribute('aria-label') || e.textContent).trim())),
    };
    return h;
  };

  // ------------------------------------------------------------------ iPhone-class
  const p = await phone(IPHONE), { page, editor, strip, chat, blockbar } = p;
  const cdp = await p.context.newCDPSession(page);

  step('first load: the strip across the top as on a desk, the status under More, nothing wider than the screen');
  await p.open();
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches && matchMedia('(max-width: 700px)').matches), true, 'the phone layout applies');
  assert.equal(await editor.locator('.bar').count(), 0, 'there is no bar at the bottom');
  await p.fits('first load'); await p.targets('first load');
  assert.deepEqual(await p.actions(), ['Comments', 'Routines', 'Review', 'Chat', 'More'], 'the strip holds the page’s actions and More');
  const stripBox = await p.box(strip);
  assert.ok(stripBox.x === 0 && stripBox.y === 0 && stripBox.width === p.width && Math.round(stripBox.height) === 44, 'the strip is the top edge, one row');
  assert.ok((await strip.getByRole('button').evaluateAll(els => new Set(els.map(e => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2))).size)) === 1, 'the buttons are one row');
  assert.equal(await strip.getByRole('status').first().getAttribute('aria-label'), 'Connected to source');
  // What a wider strip says after the title is the first row under More on a phone.
  await strip.getByRole('button', { name: 'More', exact: true }).tap();
  const moreMenu = page.locator('copycat-strip').locator('[data-slot=popover-content]');
  await page.waitForFunction(() => /about 1 page/.test(document.querySelector('copycat-strip').shadowRoot.querySelector('[data-slot=popover-content]')?.textContent || ''), null, { timeout: 8000 });
  assert.deepEqual(await moreMenu.getByRole('button').allInnerTexts(), ['Tap text to edit · about 1 page', 'Undo', 'Read', 'Source', 'History', 'Capture', 'Work', 'Close'], 'More holds the status and the rest');
  assert.ok(await moreMenu.evaluate(el => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && [...el.querySelectorAll('button')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height >= 43.5); }), 'the menu is on screen, its rows whole and 44px tall');
  await p.shot('01-more');
  await page.keyboard.press('Escape'); await moreMenu.waitFor({ state: 'detached' });
  await p.shot('01-first-load');

  step('reading mode folds the strip to one Edit button and tapping text no longer edits');
  await page.evaluate(() => getSelection().removeAllRanges());
  await p.more('Read');
  await page.waitForFunction(() => document.querySelector('copycat-editor').hasAttribute('data-reading'));
  assert.deepEqual(await p.actions(), ['Edit', 'More'], 'the strip is the page’s name, Edit and More');
  assert.equal(await page.locator('.copycat-live[contenteditable="plaintext-only"]').count(), 0, 'nothing is editable while reading');
  await page.locator('article p').first().tap(); await page.waitForTimeout(200);
  assert.ok(!(await page.evaluate(() => document.activeElement?.classList.contains('copycat-live'))), 'a tap does not put the caret in the text');
  assert.equal(await blockbar.count(), 0, 'no block row while reading');
  await p.fits('reading'); await p.shot('01-reading');
  await page.reload(); await strip.waitFor(); await page.waitForFunction(() => document.querySelector('copycat-editor')?.hasAttribute('data-reading'));
  assert.deepEqual(await p.actions(), ['Edit', 'More'], 'reading is remembered for this browser');
  await strip.getByRole('button', { name: 'Edit' }).tap();
  await page.waitForFunction(() => !document.querySelector('copycat-editor').hasAttribute('data-reading'));
  await page.locator('.copycat-live[contenteditable="plaintext-only"]').first().waitFor();
  assert.deepEqual(await p.actions(), ['Comments', 'Routines', 'Review', 'Chat', 'More']);

  step('tap into text and type; the block gets its own row of actions');
  await p.tapText('quick read', 'end');
  assert.ok(await page.evaluate(() => document.activeElement.classList.contains('copycat-live') && getSelection().isCollapsed), 'a tap puts the caret in the text');
  await page.keyboard.type(' today');
  assert.ok((await p.text()).includes('quick read today'));
  await blockbar.waitFor();
  assert.deepEqual(await blockbar.getByRole('button').evaluateAll(els => els.filter(e => e.getBoundingClientRect().width).map(e => e.getAttribute('aria-label'))),
    ['Ask the agent, starting from this block', 'Add a block below this one', 'Move this block up', 'Move this block down', 'Finish with this block']);
  const marker = editor.locator('.marker:not(.adder)');
  const markerBox = await p.box(marker);
  assert.ok(markerBox.width >= 44 && markerBox.height >= 44 && markerBox.x + markerBox.width <= p.width && markerBox.x > p.width / 2, 'the ¶ sits on the block’s right, within reach');
  await p.fits('editing'); await p.targets('editing');
  await p.shot('02-editing');

  step('with the keyboard up only the block’s row stays, on top of the keyboard, and the caret stays in view');
  await p.keyboard(true);
  await page.waitForTimeout(150);
  assert.ok(await strip.isVisible() && (await p.box(strip)).y === 0, 'the strip stays at the top; nothing else of the editor is above the keyboard but the block’s row');
  const rowBox = await p.box(blockbar);
  assert.equal(Math.round(rowBox.y + rowBox.height), p.height - KEYBOARD, 'the block’s row sits on the keyboard');
  assert.ok(await blockbar.getByRole('button', { name: 'Undo' }).isVisible(), 'Undo joins the row while typing');
  await p.caret('after the prototype.', 'end'); await page.waitForTimeout(400);
  const caretBottom = await page.evaluate(() => { const r = getSelection().getRangeAt(0).cloneRange(); r.setStart(r.startContainer, r.startOffset - 1); return r.getClientRects()[0].bottom; });
  assert.ok(caretBottom < p.height - KEYBOARD - rowBox.height, `the caret is above the row (${caretBottom})`);
  await p.shot('03-keyboard');

  step('Enter and Backspace arrive as beforeinput (keydown 229): split and join, once each');
  await p.caret('works from Delft.', 'after');
  const paragraphs = await p.count('article p');
  assert.equal(await p.softKey('insertParagraph'), true, 'the browser’s own line break is refused');
  assert.equal(await p.count('article p'), paragraphs + 1);
  await page.keyboard.type('Then: ');
  await p.draft(/works from Delft\.\n\nThen: A gardener/);
  await p.caret('Then: A gardener', 'start');
  assert.equal(await p.softKey('deleteContentBackward'), true, 'Backspace at a block’s start is taken from beforeinput');
  assert.equal(await p.count('article p'), paragraphs, 'Backspace at the start joins the paragraphs');
  assert.equal(await p.softKey('deleteContentBackward'), false, 'inside the text Backspace is the browser’s');
  await blockbar.getByRole('button', { name: 'Undo' }).tap();
  assert.equal(await p.count('article p'), paragraphs + 1, 'Undo in the row steps back');
  // A keyboard that does name its keys goes through keydown alone.
  await p.caret('Then: A gardener', 'start'); await page.keyboard.press('Backspace');
  assert.equal(await p.count('article p'), paragraphs);
  await p.caret('works from Delft.', 'after'); await page.keyboard.press('Enter');
  assert.equal(await p.count('article p'), paragraphs + 1, 'a real Enter splits once, not twice');
  const items = await p.count('article li');
  await p.caret('flagged for a person.', 'end');
  assert.equal(await p.softKey('deleteContentForward'), true, 'Delete at a block’s end is taken from beforeinput');
  assert.equal(await p.count('article li'), items - 1, 'Delete at the end joins the next item');
  await blockbar.getByRole('button', { name: 'Undo' }).tap();
  assert.equal(await p.count('article li'), items);
  // A break the keyboard put in regardless is taken out and made a paragraph.
  await p.caret('weight its own rules.', 'end');
  await page.evaluate(() => { const s = getSelection(), node = s.anchorNode; node.insertData(s.anchorOffset, '\n'); s.collapse(node, s.anchorOffset + 1);
    document.activeElement.dispatchEvent(new InputEvent('input', { inputType: 'insertParagraph', bubbles: true })); });
  await page.waitForTimeout(150); await page.keyboard.type('A fourth rule.');
  assert.equal(await p.count('article li'), items + 1);
  await p.draft(/- \*\*Tuning\.\*\* Each member can weight its own rules\.\n- A fourth rule\./);

  step('composition and autocorrect keep the source in step with the page');
  await p.caret('A fourth rule.', 'end');
  for (const text of [' w', ' wo', ' wor', ' word']) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
  assert.ok(await page.evaluate(() => document.activeElement.textContent.endsWith('A fourth rule. word')), 'the composed word is in the text');
  await cdp.send('Input.insertText', { text: ' words' });
  await page.waitForTimeout(120);
  await p.draft(/- A fourth rule\. words\n/);
  // Markdown composed by the keyboard is drawn once the composition ends.
  const bold = await p.count('article strong');
  await cdp.send('Input.imeSetComposition', { text: ' **now**', selectionStart: 8, selectionEnd: 8 });
  assert.equal(await p.count('article strong'), bold, 'no redraw under a composition');
  await cdp.send('Input.insertText', { text: ' **now**' });
  await page.waitForFunction(n => document.querySelectorAll('article strong').length === n + 1, bold);
  await page.keyboard.type(' ok');
  // (As on a desktop, typing on from the end of bold words stays bold.)
  await p.draft(/- A fourth rule\. words \*\*now ok\*\*\n/);
  // Autocorrect swaps a word after the fact.
  await p.caret('Typos, grammar', 'start');
  await page.evaluate(() => { const el = document.activeElement, node = el.firstChild; node.replaceData(node.data.indexOf('Typos'), 5, 'Misspellings');
    el.dispatchEvent(new InputEvent('input', { inputType: 'insertReplacementText', data: 'Misspellings', bubbles: true })); });
  await p.caret('seed catalogue.', 'end'); await page.keyboard.type(' Always.');
  await p.draft(/- \*\*Clear rules\.\*\* Misspellings, grammar and names that do not match the seed catalogue\. Always\.\n/);
  // The page drawn again from the source says what it said: no offset drifted.
  const before = await p.text();
  await p.keyboard(false);
  await p.more('Read'); await strip.getByRole('button', { name: 'Edit' }).tap(); await page.locator('.copycat-live[contenteditable="plaintext-only"]').first().waitFor();
  assert.equal(await p.text(), before);

  step('the selection toolbar is docked on the bottom edge, scrolls sideways, and keeps the selection');
  await p.select('private');
  const chips = editor.locator('.chips.docked'), chipsBox = await p.box(chips);
  const selected = await page.evaluate(() => getSelection().getRangeAt(0).getBoundingClientRect().toJSON());
  assert.ok(Math.abs(chipsBox.y + chipsBox.height - p.height) <= 1 && chipsBox.x === 0 && chipsBox.width === p.width, 'docked on the bottom edge, edge to edge');
  assert.ok(chipsBox.y - selected.bottom > 120, 'well clear of the selection and the browser’s callout beside it');
  assert.ok(await chips.evaluate(el => el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === 'auto'), 'what does not fit scrolls');
  await p.targets('selection'); await p.fits('selection');
  await p.shot('04-selection');
  const strong = await p.count('article strong');
  await p.toolbar('Bold').tap();
  assert.equal(await p.count('article strong'), strong + 1);
  assert.equal(await page.evaluate(() => getSelection().toString()), 'private', 'the words are still selected after the tap');
  await p.toolbar('Italic').tap();
  assert.equal(await page.evaluate(() => getSelection().toString()), 'private');
  assert.equal(await p.count('article strong em, article em strong'), 1);
  await p.toolbar('Italic').tap(); await p.toolbar('Bold').tap();
  assert.equal(await p.count('article strong'), strong, 'tapped again, both come off');
  await p.select('hands-on time'); await p.toolbar('Link').tap();
  assert.equal(await p.count('article a[href="https://example.com/terms"]'), 1);
  await p.select('A fourth rule'); await p.toolbar('Quote').tap();
  assert.equal(await p.count('article blockquote'), 1);
  await p.select('A fourth rule'); await p.toolbar('List item').tap();
  assert.equal(await p.count('article blockquote'), 0); assert.equal(await p.count('article li'), items + 1);
  // The browser's own formatting command (iOS offers Bold in its callout) goes the same way.
  await p.select('quick read');
  await page.evaluate(() => document.activeElement.dispatchEvent(new InputEvent('beforeinput', { inputType: 'formatItalic', bubbles: true, cancelable: true })));
  assert.equal(await p.count('article em'), 1);

  step('Comment from the toolbar: a sheet above the keyboard, then the Comments sheet');
  await p.select('working prototype');
  await p.toolbar('Comment on selected text').scrollIntoViewIfNeeded(); await p.toolbar('Comment on selected text').tap();
  const composer = editor.locator('.composer'); await composer.waitFor();
  await p.keyboard(true); await page.waitForTimeout(120);
  const composerBox = await p.box(composer);
  assert.ok(Math.round(composerBox.y + composerBox.height) <= p.height - KEYBOARD && composerBox.y >= 0, 'the comment box is whole above the keyboard');
  await p.targets('comment'); await p.shot('05-comment');
  await composer.locator('textarea').fill('Name the prototype.');
  await p.keyboard(false);
  await composer.getByRole('button', { name: 'Save comment' }).tap();
  const panel = editor.locator('.panel'); await panel.getByText('Name the prototype.').waitFor();
  const panelBox = await p.box(panel);
  assert.ok(panelBox.x === 0 && panelBox.width === p.width && Math.round(panelBox.y + panelBox.height) === p.height, 'Comments is a full-width sheet');
  await p.targets('comments'); await p.fits('comments'); await p.shot('06-comments');
  await panel.getByRole('button', { name: 'Close comments' }).tap();

  step('block controls by tap: Move down and up, with a heading taking its section');
  await p.tapText('What it checks');
  await blockbar.getByRole('button', { name: 'Move this block down' }).tap();
  let order = await p.outline();
  assert.ok(order.indexOf('h2:How we get t') < order.indexOf('h2:What it chec') && order.indexOf('li:Tuning. Each') > order.indexOf('h2:What it chec'), order.join(' | '));
  assert.ok(await page.evaluate(() => !document.activeElement.classList.contains('copycat-live')), 'moving lets the keyboard go');
  assert.match(await marker.evaluate(el => el.style.display), /^$/, 'the ¶ follows the moved block');
  await blockbar.getByRole('button', { name: 'Move this block up' }).tap();
  order = await p.outline();
  assert.ok(order.indexOf('h2:What it chec') < order.indexOf('h2:How we get t'), order.join(' | '));
  await p.tapText('Judgment calls');
  await blockbar.getByRole('button', { name: 'Move this block up' }).tap();
  assert.deepEqual((await p.outline()).filter(b => b.startsWith('li')).slice(0, 2), ['li:Judgment cal', 'li:Clear rules.']);
  await p.shot('07-moved');
  // A paragraph steps over a whole list, not into it.
  await p.tapText('The estimate includes');
  await blockbar.getByRole('button', { name: 'Move this block up' }).tap(); await blockbar.getByRole('button', { name: 'Move this block up' }).tap();
  order = await p.outline();
  assert.ok(order.indexOf('p:The estimate') < order.indexOf('li:Judgment cal') && order.indexOf('p:The estimate') > order.indexOf('h2:What it chec'), order.join(' | '));
  await p.more('Undo'); await p.more('Undo');

  step('dragging the ¶ by touch moves a block');
  await p.tapText('Judgment calls');
  await page.evaluate(() => document.activeElement.blur());
  const grip = await p.box(marker), to = await p.box(page.locator('article [data-block]', { hasText: 'Clear rules.' }).first());
  const finger = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }];
  const fromX = grip.x + grip.width / 2, fromY = grip.y + grip.height / 2, toY = to.y + to.height - 3;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(fromX, fromY) });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(fromX - 40 * i / 8, fromY + (toY - fromY) * i / 8) }); await page.waitForTimeout(30); }
  assert.equal(await editor.locator('.dropline').count(), 1, 'a line shows where it will land');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(250);
  assert.deepEqual((await p.outline()).filter(b => b.startsWith('li')).slice(0, 2), ['li:Clear rules.', 'li:Judgment cal'], 'the item was dragged below its neighbour');
  assert.equal(await editor.locator('.note').count(), 0, 'a drag is not a tap on the ¶');

  step('Add: a sheet of block kinds, and a new heading to type into');
  await p.tapText('We would confirm');
  await blockbar.getByRole('button', { name: 'Add a block below this one' }).tap();
  const inserts = editor.locator('.note.inserts'); await inserts.waitFor();
  const insertsBox = await p.box(inserts);
  assert.ok(insertsBox.x === 0 && insertsBox.width === p.width && Math.round(insertsBox.y + insertsBox.height) === p.height, 'the menu is a bottom sheet');
  await p.targets('insert'); await p.shot('08-insert');
  const heads = await p.count('article h2');
  await inserts.getByRole('menuitem', { name: 'Heading', exact: true }).tap();
  await page.keyboard.type('Terms');
  assert.equal(await p.count('article h2'), heads + 1); assert.ok((await p.outline()).includes('h2:Terms'));
  await p.tapText('Terms'); await blockbar.getByRole('button', { name: 'Add a block below this one' }).tap();
  await inserts.getByRole('menuitem', { name: 'Text', exact: true }).tap(); await page.keyboard.type('Payment on acceptance.');
  assert.ok((await p.outline()).includes('p:Payment on a'));
  // A tap on the page closes the menu.
  await blockbar.getByRole('button', { name: 'Add a block below this one' }).tap(); await inserts.waitFor();
  await page.touchscreen.tap(p.width / 2, 120); await page.waitForTimeout(150);
  assert.equal(await inserts.count(), 0);

  step('Ask from a spot: a note above the keyboard, the chat sheet, the agent’s edit and Undo');
  await p.tapText('Judgment calls');
  await blockbar.getByRole('button', { name: 'Ask the agent, starting from this block' }).tap();
  const note = editor.locator('.note'); await note.waitFor();
  await p.keyboard(true); await page.waitForTimeout(200);
  const noteBox = await p.box(note);
  assert.equal(Math.round(noteBox.y + noteBox.height), p.height - KEYBOARD, 'the note sits on the keyboard');
  const marked = await p.box(page.locator('article .copycat-marked'));
  assert.ok(marked.y >= 0 && marked.y + Math.min(marked.height, 40) <= noteBox.y, 'the block being asked about is in view above the note');
  await p.targets('note'); await p.shot('09-note');
  await note.locator('textarea').fill('Lead with the point here.');
  await note.getByRole('button', { name: 'Ask from here' }).tap();
  await p.keyboard(false);
  await chat.getByRole('button', { name: 'Undo' }).first().waitFor({ timeout: 20000 });
  assert.ok((await p.text()).includes('In short: We propose'), 'the agent’s edit is on the page');
  // The reply now arrives the moment it is made (the conversation is a stream), which can be while the
  // sheet is still opening and the list is still finding its place: wait for both to come to rest.
  await page.waitForFunction(() => document.querySelector('copycat-chat').shadowRoot.querySelector('aside').innerText.includes('¶ “Judgment calls.'), null, { timeout: 20000 }).catch(() => {});
  assert.ok((await chat.locator('aside').innerText()).includes('¶ “Judgment calls.'), 'the request shows where it was made from');
  const sheet = chat.locator('[data-dock="sheet"]');
  assert.equal(await sheet.getAttribute('data-sheet'), 'half');
  await page.waitForFunction(() => {
    const sheet = document.querySelector('copycat-chat').shadowRoot.querySelector('[data-dock="sheet"]').getBoundingClientRect();
    return Math.round(sheet.bottom) === innerHeight;
  }, null, { timeout: 20000 }).catch(() => {});
  const sheetBox = await p.box(sheet), input = chat.getByRole('textbox', { name: 'Message' }), inputBox = await p.box(input);
  assert.ok(sheetBox.x === 0 && sheetBox.width === p.width && Math.round(sheetBox.y + sheetBox.height) === p.height, 'the chat is a sheet on the bottom edge');
  assert.ok(inputBox.y > sheetBox.y && inputBox.y + inputBox.height <= p.height, 'the composer is on screen');
  const stripOverSheet = await p.box(strip);
  assert.ok(stripOverSheet.y === 0 && sheetBox.y > stripOverSheet.height, 'the strip stays at the top, clear of the sheet');
  assert.ok(await page.evaluate(([top, bottom]) => [...document.querySelectorAll('article [data-block]')].some(b => { const r = b.getBoundingClientRect(); return r.top >= top && r.bottom <= bottom; }), [stripOverSheet.height, sheetBox.y]) && sheetBox.y > p.height * 0.35, 'the page is still there to read between them');
  await page.waitForTimeout(400);
  await p.fits('chat'); await p.targets('chat'); await p.shot('10-chat');
  assert.ok(await chat.getByRole('button', { name: 'Close chat' }).evaluate(el => { const r = el.getBoundingClientRect(); return el.contains(el.getRootNode().elementFromPoint(r.left + 3, r.top + 3)); }), 'the grabber’s touch area stops short of the header’s buttons');
  await chat.getByRole('button', { name: 'Undo' }).first().tap();
  assert.ok(!(await p.text()).includes('In short: We propose'), 'Undo in the chat takes the edit back');

  step('the chat sheet: full, header only, and filling the space above the keyboard');
  const grabber = chat.getByRole('separator', { name: 'Resize chat' });
  await grabber.tap(); await page.waitForTimeout(300);
  assert.equal(await sheet.getAttribute('data-sheet'), 'full');
  const fullBox = await p.box(sheet);
  assert.ok(Math.round(fullBox.y) === 88 && Math.round(fullBox.y + fullBox.height) === p.height && await strip.isVisible(), 'a full sheet fills the screen under the strip, with a line of the page left above it');
  await p.shot('11-chat-full');
  // Routines are the strip's, as on a desk: the chat has no menu of its own for them.
  assert.equal(await chat.getByRole('button', { name: 'Routines' }).count(), 0);
  await strip.getByRole('button', { name: 'Routines' }).tap();
  const routines = page.locator('copycat-strip').locator('[data-slot="popover-content"]').first(); await routines.waitFor();
  const routinesBox = await p.box(routines);
  assert.ok(routinesBox.x >= 0 && routinesBox.x + routinesBox.width <= p.width && routinesBox.y >= 0 && routinesBox.y + routinesBox.height <= p.height, 'the Routines menu is whole on screen');
  assert.ok(await routines.getByText('Tighten').first().isVisible());
  await p.targets('routines'); await p.shot('12-chat-routines');
  await page.keyboard.press('Escape');
  await grabber.tap();
  // The sheet animates to its new height: wait for it to settle instead of a fixed pause.
  for (let i = 0; i < 40 && !((await sheet.getAttribute('data-sheet')) === 'min' && (await p.box(sheet)).height < 80); i++) await page.waitForTimeout(100);
  assert.equal(await sheet.getAttribute('data-sheet'), 'min');
  assert.ok((await p.box(sheet)).height < 80 && await strip.isVisible(), 'header only: the page is back under the strip');
  await p.shot('13-chat-min');
  // Dragging the grabber sets the height; it settles on the nearest rest.
  const grab = await p.box(grabber);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(grab.x + grab.width / 2, grab.y + 8) });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(grab.x + grab.width / 2, grab.y + 8 - 60 * i) }); await page.waitForTimeout(20); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(350);
  assert.equal(await sheet.getAttribute('data-sheet'), 'half', 'a drag to mid-screen rests at half');
  await input.tap(); await p.keyboard(true); await page.waitForTimeout(350);
  const typingSheet = await p.box(sheet), typingInput = await p.box(input);
  assert.ok(Math.round(typingSheet.y + typingSheet.height) === p.height - KEYBOARD && Math.abs(typingSheet.y - 44) <= 1, 'while typing in it, the chat fills the space between the strip and the keyboard');
  assert.ok(typingInput.y + typingInput.height <= p.height - KEYBOARD, 'the composer is above the keyboard');
  await p.shot('14-chat-typing');
  await page.evaluate(() => document.querySelector('copycat-chat').shadowRoot.activeElement?.blur()); await p.keyboard(false); await page.waitForTimeout(300);

  step('a routine from the selection toolbar runs on the selected words');
  await grabber.tap(); await grabber.tap(); await page.waitForTimeout(300);   // out of the way: header only
  assert.equal(await sheet.getAttribute('data-sheet'), 'min');
  await p.select('still time to fix things');
  await p.toolbar('Run a routine on the selection').scrollIntoViewIfNeeded(); await p.toolbar('Run a routine on the selection').tap();
  const menu = editor.locator('.note.routines'); await menu.waitFor();
  assert.deepEqual(await menu.getByRole('menuitem').evaluateAll(els => els.map(e => e.firstChild.textContent)), ['Proofread', 'Work through the comments', 'Tighten', 'Plain English']);
  await p.targets('selection routines'); await p.shot('15-selection-routines');
  await menu.getByRole('menuitem', { name: /^Tighten/ }).tap();
  await page.waitForFunction(() => { const text = document.querySelector('copycat-chat')?.shadowRoot?.textContent || ''; return text.includes('Selected: “still time to fix things”') && text.includes('Request: Do this for the selected words only'); }, null, { timeout: 20000 });
  assert.ok((await chat.locator('aside').evaluate(el => el.textContent)).includes('fix things”\n\nTighten'), 'the request is shown by the routine’s title');
  await chat.getByRole('button', { name: 'Undo', exact: true }).last().waitFor(); await grabber.tap(); await page.waitForTimeout(300);
  await chat.getByRole('button', { name: 'Undo', exact: true }).last().tap();
  assert.ok(!(await p.text()).includes('In short: We propose'));
  await chat.getByRole('button', { name: 'Close chat' }).tap();
  assert.equal(await chat.count(), 0);


  step('More: the rest of the actions, the Source view with its tabs, and Proofread from Routines');
  await strip.getByRole('button', { name: 'More', exact: true }).tap();
  const more = page.locator('copycat-strip').locator('[data-slot=popover-content]');
  assert.deepEqual(await more.getByRole('button').allInnerTexts(), ['Tap text to edit · about 1 page', 'Undo', 'Read', 'Source', 'Changes', 'History', 'Capture', 'Work', 'Save all', 'Close']);
  const moreBox = await p.box(more);
  assert.ok(moreBox.x >= 0 && moreBox.x + moreBox.width <= p.width && moreBox.y >= 0 && moreBox.y + moreBox.height <= p.height, 'the menu is whole on screen');
  await p.targets('more'); await p.fits('more'); await p.shot('16-more');
  // A tap in the page's margin, clear of the text, closes it.
  await page.touchscreen.tap(8, 600);
  await more.waitFor({ state: 'detached' });
  await p.more('Source');
  const modal = editor.locator('.modal'); await modal.locator('.rendered .cc-run').first().waitFor();
  const modalBox = await p.box(modal);
  assert.ok(modalBox.x === 0 && modalBox.y === 0 && modalBox.width === p.width && modalBox.height === p.height, 'the Source view fills the screen');
  await p.targets('source'); await p.shot('17-source-rendered');
  await modal.getByRole('tab', { name: 'Markdown' }).tap();
  const area = modal.getByRole('textbox', { name: /^Markdown source of/ });
  assert.ok(await area.isVisible() && !(await modal.locator('.rendered').isVisible()), 'the Markdown tab shows the Markdown alone');
  await p.keyboard(true); await page.waitForTimeout(150);
  assert.equal(Math.round((await p.box(modal)).height), p.height - KEYBOARD, 'the view shrinks to stay above the keyboard');
  await p.shot('18-source-markdown');
  await p.keyboard(false);
  await modal.getByRole('tab', { name: 'Rendered' }).tap();
  assert.ok(await modal.locator('.rendered').isVisible());
  await modal.getByRole('button', { name: 'Done' }).tap();
  await strip.getByRole('button', { name: 'Routines' }).tap();
  const banked = page.locator('copycat-strip').locator('[data-slot="popover-content"]').first(); await banked.waitFor();
  await p.shot('16-routines');
  const bankedBox = await p.box(banked);
  assert.ok(bankedBox.x >= 0 && bankedBox.x + bankedBox.width <= p.width && bankedBox.y + bankedBox.height <= p.height, 'the Routines menu is whole on screen');
  await banked.getByRole('button', { name: 'Run Proofread' }).tap();
  await page.waitForFunction(() => (document.querySelector('copycat-chat')?.shadowRoot?.textContent || '').includes('Request: Proofread the whole page'), null, { timeout: 20000 });
  await chat.getByRole('button', { name: 'Undo', exact: true }).last().waitFor();
  assert.ok((await p.text()).includes('In short: We propose'), 'the proofreading edit is in the draft');
  await chat.getByRole('button', { name: 'Close chat' }).tap();

  step('review on a full-width sheet, and save');
  await page.evaluate(() => getSelection().removeAllRanges());
  await strip.getByRole('button', { name: /Review/ }).tap();
  await panel.getByRole('button', { name: /Save/ }).waitFor();
  const reviewBox = await p.box(panel);
  assert.ok(reviewBox.x === 0 && reviewBox.width === p.width && Math.round(reviewBox.y + reviewBox.height) === p.height, 'Review is a full-width sheet');
  assert.ok(await panel.locator('.edit').count() >= 3);
  await p.targets('review'); await p.fits('review'); await p.shot('19-review');
  await panel.getByRole('button', { name: /Save/ }).tap();
  await page.waitForFunction(() => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes('saved to source'), null, { timeout: 20000 });
  const saved = await source();
  assert.match(saved, /^In short: We propose a private garden club that works from Delft\.\n\nThen: A gardener/);
  assert.match(saved, /\*quick read\* today/); assert.match(saved, /\[hands-on time\]\(https:\/\/example\.com\/terms\)/);
  assert.match(saved, /- \*\*Clear rules\.\*\* Misspellings.* Always\.\n- \*\*Judgment calls\.\*\*/); assert.match(saved, /- A fourth rule\. words \*\*now ok\*\*/);
  assert.match(saved, /## Terms\n\nPayment on acceptance\./);
  assert.ok(saved.indexOf('## What it checks') < saved.indexOf('## How we get there'));
  await page.locator('.copycat-live').first().waitFor();
  const toast = await p.box(editor.locator('.toast'));
  assert.ok(toast.x >= 0 && toast.x + toast.width <= p.width && toast.y >= 44 && toast.y + toast.height <= p.height, 'the message sits on the page, under the strip');
  await p.fits('saved'); await p.shot('20-saved');
  await p.context.close();

  // ------------------------------------------------------------------ Android-class
  step('412x915: the same layout holds, and a comment pin can be tapped');
  const a = await phone(ANDROID);
  await a.open();
  await a.fits('android reading'); await a.targets('android reading');
  assert.deepEqual(await a.actions(), ['Comments, 1', 'Routines', 'Review', 'Chat', 'More']);
  await a.shot('01-reading');
  await a.tapText('Always.', 'end');
  await a.page.keyboard.type('!');
  await a.blockbar.waitFor(); await a.keyboard(true); await a.page.waitForTimeout(150);
  const aRow = await a.box(a.blockbar);
  assert.equal(Math.round(aRow.y + aRow.height), a.height - KEYBOARD);
  assert.equal(await a.softKey('insertParagraph'), true, 'Enter by beforeinput at 412px');
  await a.page.keyboard.type('Second thought.');
  assert.ok((await a.outline()).some(b => b.startsWith('li:Second thoug')), (await a.outline()).join(' | '));
  await a.fits('android typing'); await a.targets('android typing'); await a.shot('02-keyboard');
  await a.keyboard(false);
  await a.select('quick read');
  await a.fits('android selection'); await a.targets('android selection'); await a.shot('03-selection');
  await a.page.evaluate(() => { const s = getSelection(); s.collapseToEnd(); });
  await a.editor.locator('.chips').waitFor({ state: 'detached' });
  await a.blockbar.getByRole('button', { name: 'Finish with this block' }).tap();
  assert.equal(await a.blockbar.count(), 0, 'Done puts the block’s row away');
  assert.ok(await a.page.evaluate(() => !document.activeElement.classList.contains('copycat-live')), 'and lets the keyboard go');
  await a.strip.getByRole('button', { name: 'Chat' }).tap();
  const aSheet = a.chat.locator('[data-dock="sheet"]'); await aSheet.waitFor(); await a.page.waitForTimeout(500);
  const aInput = await a.box(a.chat.getByRole('textbox', { name: 'Message' }));
  assert.ok(aInput.y + aInput.height <= a.height && aInput.x >= 0 && aInput.x + aInput.width <= a.width, 'the composer is on screen');
  await a.fits('android chat'); await a.targets('android chat'); await a.shot('04-chat');
  await a.chat.getByRole('button', { name: 'Close chat' }).tap();
  const pin = a.editor.locator('.pin').first(); await pin.waitFor();
  await pin.tap();
  await a.editor.locator('.panel .comment.active').waitFor();
  await a.shot('05-comment-pin');
  await a.editor.locator('.panel').getByRole('button', { name: 'Close comments' }).tap();
  await a.strip.getByRole('button', { name: /Review/ }).tap();
  await a.editor.locator('.panel').getByRole('button', { name: /Save/ }).tap();
  await a.page.waitForFunction(() => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes('saved to source'), null, { timeout: 20000 });
  assert.match(await source(), /seed catalogue\. Always\.!\n- Second thought\./);
  await a.context.close();

  // ------------------------------------------------------------------ no plaintext-only
  step('a browser without contenteditable="plaintext-only" edits the same text as plain text');
  const old = await phone(IPHONE);
  await old.context.addInitScript(() => {
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'contentEditable');
    Object.defineProperty(HTMLElement.prototype, 'contentEditable', { ...own, set(value) { if (value === 'plaintext-only') throw new DOMException('not supported', 'SyntaxError'); own.set.call(this, value); } });
  });
  await old.open();
  assert.equal(await old.page.evaluate(() => [...document.querySelectorAll('.copycat-live')].every(s => s.getAttribute('contenteditable') === 'true')), true, 'text is editable the ordinary way');
  await old.tapText('today', 'end'); await old.page.keyboard.type(' still');
  assert.ok((await old.text()).includes('today still'));
  // Rich text pasted in arrives as its words; a formatting command is refused.
  const pasted = await old.page.evaluate(() => {
    const data = new DataTransfer(); data.setData('text/html', '<b>bold</b> <i>words</i>'); data.setData('text/plain', ' and\npasted words');
    const event = new InputEvent('beforeinput', { inputType: 'insertFromPaste', dataTransfer: data, bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(event);
    const format = new InputEvent('beforeinput', { inputType: 'formatUnderline', bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(format);
    return [event.defaultPrevented, format.defaultPrevented, document.activeElement.innerHTML];
  });
  assert.deepEqual(pasted.slice(0, 2), [true, true]);
  assert.ok(!/</.test(pasted[2]) && pasted[2].includes('today still and pasted words'), pasted[2]);
  await old.draft(/\*quick read\* today still and pasted words/);
  assert.equal(await old.softKey('insertParagraph'), true, 'Enter by beforeinput without plaintext-only');
  await old.context.close();

  step('a live agent on a phone: the reply grows on the chat sheet, and its question is answered there');
  // (A scripted turn stops at "hold NAME" until that file is written: nothing here waits for a length of time.)
  const waitFor = async (test, what) => { for (const end = Date.now() + 60000; ;) { if (await test()) return; if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`); await new Promise(r => setTimeout(r, 50)); } };
  const n = await phone(IPHONE);
  await n.page.goto(`http://127.0.0.1:${port}/notes/index.html`); await n.strip.waitFor(); await n.page.locator('.copycat-live').first().waitFor();
  await n.strip.getByRole('button', { name: 'Chat' }).tap();
  const liveSheet = n.chat.locator('[data-dock="sheet"]'), liveInput = n.chat.getByRole('textbox', { name: 'Message' });
  await liveInput.waitFor();
  await liveInput.fill('script: say The reply is being written while you watch, on the phone as anywhere. ; hold go-phone ; ask write outside/phone.txt ; say Done after your answer.');
  await n.chat.getByRole('button', { name: 'Send' }).tap();
  const growingReply = n.chat.locator('[data-reply="growing"]');
  await waitFor(async () => (await growingReply.innerText().catch(() => '')).includes('on the phone as anywhere.'), 'the reply to grow on the sheet');
  const inSheet = async locator => { const box = await n.box(locator), around = await n.box(liveSheet); return box.x >= 0 && box.x + box.width <= n.width && box.y >= around.y && box.y + box.height <= n.height; };
  await waitFor(() => inSheet(growingReply), 'the growing reply to be in view on the sheet');
  assert.ok(await n.chat.getByRole('button', { name: 'Stop this' }).isVisible(), 'the request is still running, and can be stopped');
  await n.fits('reply growing'); await n.shot('20-reply-growing');
  await writeFile(path.join(dir, 'go-phone'), '');
  const question = n.chat.locator('[data-ask="pending"]');
  await question.waitFor({ timeout: 60000 });
  const allow = question.getByRole('button', { name: 'Allow once' }), refuse = question.getByRole('button', { name: 'Decline' });
  await waitFor(async () => await inSheet(allow) && await inSheet(refuse), 'the question’s answers to be in view on the sheet');
  assert.ok((await question.innerText()).includes('outside/phone.txt'), 'the question says what would be written');
  for (const answerButton of [allow, refuse]) { const box = await n.box(answerButton); assert.ok(box.width >= 44 && box.height >= 44, 'each answer is a full touch target'); }
  await n.fits('question'); await n.targets('question'); await n.shot('21-question');
  assert.equal(await n.strip.locator('button[data-attention]').count(), 1, 'the strip marks Chat while the agent waits');
  assert.ok(!existsSync(path.join(dir, 'outside/phone.txt')));
  await allow.tap();
  await waitFor(async () => (await n.chat.locator('[data-reply="final"]').last().innerText().catch(() => '')).endsWith('Allowed: wrote phone.txt. Done after your answer.'), 'the request to carry on after the answer');
  assert.ok(existsSync(path.join(dir, 'outside/phone.txt')), 'what was allowed was done');
  assert.equal(await question.count(), 0);
  await n.fits('answered'); await n.shot('22-answered');
  await n.context.close();

  assert.deepEqual(errors, []);
  console.log(`Phone: reading, typing, keys by beforeinput, composition, selection toolbar, block actions, move, insert, ask, chat sheet, routines, source, review and save, a live agent’s growing reply and its question passed. Screenshots in ${shots}`);
} catch (error) { console.error(log.slice(-1500)); throw error; }
finally { await browser?.close(); await new Promise(r => { if (server.exitCode !== null || server.signalCode !== null) return r(); server.once('exit', r); server.kill(); }); await rm(dir, { recursive: true, force: true }); }
