// End-to-end check of the live page: a Markdown source registered with "live": true is
// drawn from the draft, so the page edits like a document (split, join, format, move),
// the chat's edits land in the draft with undo, and a save rebuilds and comes back live.
// Uses a temporary copy of tests/fixtures/live and stand-in agents (a one-shot command and,
// for the notes page, tests/fixtures/live/agent.mjs in place of the Codex app-server); no network.
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, cp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { chromePath } from './chrome.js';

const project = process.cwd();
const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-live-'));
await cp(path.join(project, 'tests/fixtures/live'), dir, { recursive: true });
// An include (docs/includes.md): a document kept elsewhere, named in a temporary catalogue, that a page draws in place.
await mkdir(path.join(dir, 'shared'), { recursive: true });
await writeFile(path.join(dir, 'shared/about.md'), '## Who we are\n\nA small studio that writes clearly.\n');
await writeFile(path.join(dir, 'catalogue.json'), JSON.stringify({ v: 1, entries: { about: { kind: 'markdown', path: path.join(dir, 'shared/about.md'), title: 'About us' } } }));
await writeFile(path.join(dir, 'proposal.md'), 'A proposal for one workflow.\n\n<!-- include: about -->\n\nThe last word of the proposal.\n');
const env = { ...process.env, COPYCAT_PROJECT: project, INCLUDES_CATALOGUE: path.join(dir, 'catalogue.json') };
const build = [process.execPath, 'build.mjs'];
execFileSync(build[0], build.slice(1), { cwd: dir, env, stdio: 'pipe' });
execFileSync(build[0], [...build.slice(1), 'rich.md', 'rich'], { cwd: dir, env, stdio: 'pipe' });
execFileSync(build[0], [...build.slice(1), 'notes.md', 'notes'], { cwd: dir, env, stdio: 'pipe' });
execFileSync(build[0], [...build.slice(1), 'proposal.md', 'proposal'], { cwd: dir, env, stdio: 'pipe' });
await writeFile(path.join(dir, 'copycat.json'), JSON.stringify({ root: '.', state: 'state', pages: [{ name: 'Live fixture', selector: 'main', paper: { size: 'letter', margin: 0.75, target: 1 },
  serve: { dir: 'site', path: '/doc/' }, conflicts: 'file', comments: 'comments.json',
  sources: [{ file: 'content.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true }],
  build: { command: build, timeout: 60 },
  agent: { preset: 'command', command: [process.execPath, path.join(project, 'tests/fixtures/fake-agent.js')], timeout: 30 } },
  { name: 'Rich fixture', selector: 'main', serve: { dir: 'rich', path: '/rich/' }, conflicts: 'file', assets: { dir: 'assets', url: 'assets/' },
    sources: [{ file: 'rich.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true,
      containers: { wide: 'div.article-breakout', callout: 'aside.callout' } }],
    build: { command: [...build, 'rich.md', 'rich'], timeout: 60 } },
  { name: 'Notes fixture', selector: 'main', serve: { dir: 'notes', path: '/notes/' }, conflicts: 'file', comments: 'notes-comments.json',
    sources: [{ file: 'notes.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true, footnotes: true }],
    build: { command: [...build, 'notes.md', 'notes'], timeout: 60 },
    agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 },
    chat: { appServer: [process.execPath, path.join(dir, 'agent.mjs')], workspace: 'work' } },
  { name: 'Includes fixture', selector: 'main', serve: { dir: 'proposal', path: '/proposal/' }, conflicts: 'file',
    sources: [{ file: 'proposal.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true, includes: true }],
    build: { command: [...build, 'proposal.md', 'proposal'], timeout: 60 } }] }));
// COPYCAT_TEST_PORT moves the test server when another program holds the usual port.
const port = Number(process.env.COPYCAT_TEST_PORT) || 8946, url = `http://127.0.0.1:${port}/doc/index.html`;
const server = spawn(process.execPath, ['src/server.js'], { cwd: project, stdio: 'pipe', env: { ...env, HOME: dir, COPYCAT_CONFIG: path.join(dir, 'copycat.json'), PORT: String(port) } });
let log = ''; server.stdout.on('data', d => { log += d; }); server.stderr.on('data', d => { log += d; });
const source = () => readFile(path.join(dir, 'content.md'), 'utf8');
let browser;
const step = name => console.log('·', name);
try {
  for (let i = 0; i < 80 && !log.includes('Editing'); i++) await new Promise(r => setTimeout(r, 100));
  browser = await chromium.launch({ executablePath: chromePath() });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1400 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept('https://example.com/terms'));
  const bar = page.locator('copycat-strip header[data-slot=app-bar]');
  const open = async () => { await page.goto(url); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor(); await page.waitForTimeout(300); };
  const outline = () => page.evaluate(() => [...document.querySelectorAll('article [data-block]')].map(e => `${e.tagName.toLowerCase()}:${e.textContent.slice(0, 12)}`));
  const count = selector => page.locator(selector).count();
  const caret = (text, where) => page.evaluate(([text, where]) => {
    const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(text));
    const at = where === 'end' ? span.textContent.length : where === 'start' ? 0 : span.textContent.indexOf(text) + (where === 'after' ? text.length : 0);
    span.focus(); const r = document.createRange(); r.setStart(span.firstChild, at); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [text, where]);
  const select = text => page.evaluate(text => {
    const span = [...document.querySelectorAll('.copycat-live')].find(s => s.textContent.includes(text));
    const at = span.textContent.indexOf(text); span.focus(); const r = document.createRange(); r.setStart(span.firstChild, at); r.setEnd(span.firstChild, at + text.length);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, text);
  const where = () => page.evaluate(() => { const s = getSelection(); const span = s.anchorNode?.parentElement?.closest('.copycat-live'); return span ? `${span.textContent.slice(0, 14)}@${s.anchorOffset}` : 'none'; });
  const drag = async (fromText, toText, side) => {
    await page.locator('article [data-block]', { hasText: fromText }).first().hover();
    const marker = page.locator('copycat-editor .marker:not(.adder)'); await marker.waitFor(); const box = await marker.boundingBox();
    const to = await page.locator('article [data-block]', { hasText: toText }).first().boundingBox();
    await page.mouse.move(box.x + 14, box.y + 14); await page.mouse.down();
    await page.mouse.move(box.x + 30, box.y + 40, { steps: 3 }); await page.mouse.move(to.x + 40, side === 'before' ? to.y + 3 : to.y + to.height - 3, { steps: 8 });
    await page.mouse.up(); await page.waitForTimeout(200);
  };

  step('the page is drawn live from the source');
  await open();
  assert.equal(await count('article p'), 2); assert.equal(await count('article li'), 3); assert.equal(await count('article strong'), 3);

  await page.waitForFunction(() => /about 1 page/.test(document.querySelector('copycat-strip')?.shadowRoot?.querySelector('[aria-live]')?.textContent || ''), null, { timeout: 8000 });

  step('Enter splits a paragraph, Backspace joins it, Undo steps back');
  await caret('works from Delft.', 'after'); await page.keyboard.press('Enter');
  assert.equal(await count('article p'), 3);
  await page.keyboard.type('Then: ');
  await caret('Then: A gardener', 'start'); await page.keyboard.press('Backspace');
  assert.equal(await count('article p'), 2);
  await page.keyboard.press('Control+z');
  assert.equal(await count('article p'), 3);

  step('Enter at the end of a block opens a new one to type into');
  await caret('after the prototype.', 'end'); await page.keyboard.press('Enter'); await page.keyboard.type('A closing line with terms.');
  assert.equal(await count('article p'), 4);
  await caret('weight its own rules.', 'end'); await page.keyboard.press('Enter'); await page.keyboard.type('A fourth rule.');
  assert.equal(await count('article li'), 4);

  step('bold, italic and link on a selection, by key and from the toolbar');
  await select('private'); await page.keyboard.press('Control+b');
  assert.equal(await count('article strong'), 4);
  await select('quick read'); await page.waitForTimeout(300); await page.locator('copycat-editor .chips').getByRole('button', { name: 'Italic' }).click();
  assert.equal(await count('article em'), 1);
  await select('terms'); await page.keyboard.press('Control+k');
  assert.equal(await count('article a'), 1);
  await select('private'); await page.keyboard.press('Control+b');
  assert.equal(await count('article strong'), 3);

  step('Ctrl+K inside a link changes or removes it; changed blocks carry a rail');
  await caret('terms', 'after'); page.once('dialog', () => {}); await page.keyboard.press('Control+k');
  assert.equal(await count('article a[href="https://example.com/terms"]'), 1);
  assert.ok(await count('article .copycat-edited') >= 3, 'blocks that differ from the saved source are marked');
  assert.equal(await count('article h2.copycat-edited'), 0, 'untouched blocks are not');

  step('dragging the marker moves a list item, and a heading with its section');
  await drag('Clear rules.', 'Tuning.', 'after');
  assert.deepEqual((await outline()).filter(b => b.startsWith('li')).slice(0, 3), ['li:Judgment cal', 'li:Tuning. Each', 'li:Clear rules.']);
  await drag('How we get there', 'What it checks', 'before');
  const moved = await outline();
  assert.ok(moved.indexOf('h2:How we get t') < moved.indexOf('h2:What it chec') && moved.indexOf('p:The estimate') < moved.indexOf('h2:What it chec'), moved.join(' | '));
  await page.keyboard.press('Escape');
  step('arrow keys cross runs and blocks; Delete and Backspace cross them too');
  await caret('Judgment calls.', 'end'); await page.keyboard.press('ArrowRight');
  assert.equal(await where(), ' Anything out @1');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  assert.equal(await where(), 'Judgment calls@14');
  await caret('What it checks', 'end'); await page.keyboard.press('ArrowRight');
  assert.match(await where(), /@0$/);
  await page.keyboard.press('ArrowUp');
  assert.match(await where(), /^What it checks@/);
  await page.keyboard.press('ArrowDown');
  assert.doesNotMatch(await where(), /^What it checks@/);
  const items = await count('article li');
  await caret('flagged for a person.', 'end'); await page.keyboard.press('Delete');
  assert.equal(await count('article li'), items - 1);
  await page.keyboard.press('Control+z');
  assert.equal(await count('article li'), items);
  await caret(' Anything out', 'start'); await page.keyboard.press('Backspace');
  assert.ok((await page.locator('article').innerText()).includes('Judgment calls Anything'), 'Backspace at the start of a run removes the character before it');
  await page.keyboard.press('Control+z');

  step('Markdown typed at the start of a block, and around words, takes effect as you type');
  await caret('A closing line', 'start'); await page.keyboard.type('## ');
  assert.equal(await count('article h2'), 3);
  assert.match(await where(), /^A closing line@0$/);
  await page.keyboard.press('Control+z');
  assert.equal(await count('article h2'), 2);
  const bolds = await count('article strong');
  await caret('A closing line with', 'after'); await page.keyboard.type(' **real**');
  assert.equal(await count('article strong'), bolds + 1);
  await page.keyboard.type(' weight');
  assert.ok((await page.locator('article').innerText()).includes('A closing line with real weight'));

  step('a block becomes a heading, list item or quote from the toolbar or by key');
  await select('fourth rule'); await page.waitForTimeout(300);
  await page.locator('copycat-editor .chips').getByRole('button', { name: 'Quote' }).click();
  assert.equal(await count('article blockquote'), 1);
  await page.keyboard.press('Control+Alt+0');
  assert.equal(await count('article blockquote'), 0);
  await caret('A fourth rule.', 'end'); await page.keyboard.press('Control+Shift+8');
  assert.equal(await count('article li'), items);
  await caret('We propose', 'start'); await page.keyboard.press('Control+Alt+3');
  assert.equal(await count('article h3'), 1);
  await page.keyboard.press('Control+Alt+3');
  assert.equal(await count('article h3'), 0);
  await page.keyboard.press('Escape');

  step('the + beside the marker adds a block below');
  const add = async (at, kind) => { await page.locator('article [data-block]', { hasText: at }).first().hover(); await page.locator('copycat-editor .adder').click(); await page.locator('copycat-editor .inserts').getByRole('menuitem', { name: kind, exact: true }).click(); };
  // A menu left open must never be stuck: a click on the page, Escape, or the + again closes it.
  const menu = page.locator('copycat-editor .inserts');
  const openMenu = async () => { await page.locator('article [data-block]', { hasText: 'A closing line' }).first().hover(); await page.locator('copycat-editor .adder').click(); await menu.waitFor(); };
  await openMenu(); await page.locator('article h1, article h2').first().click(); await menu.waitFor({ state: 'detached' });
  await openMenu(); await page.locator('copycat-editor .adder').click(); await menu.waitFor({ state: 'detached' });
  await openMenu(); await page.keyboard.press('Escape'); await menu.waitFor({ state: 'detached' });
  const heads = await count('article h2');
  await add('A closing line', 'Heading'); await page.keyboard.type('Terms');
  assert.equal(await count('article h2'), heads + 1);
  assert.ok((await outline()).includes('h2:Terms'));
  await add('Terms', 'Text'); await page.keyboard.type('Payment on acceptance.');
  assert.ok((await outline()).includes('p:Payment on a'));
  await add('Payment on acceptance.', 'Table');
  assert.equal(await count('article table td'), 2);
  await page.keyboard.press('Control+z');
  assert.equal(await count('article table'), 0);
  await caret('Payment on acceptance.', 'end'); await page.keyboard.press('Enter'); await page.keyboard.type('/');
  await page.locator('copycat-editor .inserts').getByRole('menuitem', { name: 'Quote', exact: true }).click(); await page.keyboard.type('Typed after a slash.');
  assert.ok((await outline()).includes('blockquote:Typed after '), (await outline()).join(' | '));
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  await page.keyboard.press('Escape');

  step('the chat edits the draft directly, with undo, and a marker note points it');
  await page.locator('article [data-block]', { hasText: 'Judgment calls.' }).first().hover();
  await page.locator('copycat-editor .marker:not(.adder)').click();
  await page.locator('copycat-editor .note textarea').fill('Lead with the point here.'); await page.locator('copycat-editor .note textarea').press('Enter');
  const chat = page.locator('copycat-chat');
  await chat.getByRole('button', { name: 'Undo' }).first().waitFor({ timeout: 20000 });
  assert.ok((await page.locator('article').innerText()).includes('In short: We propose'), 'the agent’s edit is on the page');
  assert.ok(await count('article .copycat-by-agent') >= 1, 'the block the agent wrote carries the agent’s rail');
  assert.ok((await chat.locator('aside').innerText()).includes('¶ “Judgment calls.'), 'the request shows where it was made from');
  await chat.getByRole('button', { name: 'Undo' }).first().click();
  assert.ok(!(await page.locator('article').innerText()).includes('In short: We propose'));

  step('Ask on a selection sends the selected words; the agent is told what was undone');
  await select('hands-on time'); await page.waitForTimeout(300);
  await page.locator('copycat-editor .chips').getByRole('button', { name: 'Ask the agent about the selection' }).click();
  await page.locator('copycat-editor .note textarea').fill('Is this the right phrase?'); await page.locator('copycat-editor .note textarea').press('Enter');
  await page.waitForFunction(() => document.querySelector('copycat-chat')?.shadowRoot?.textContent.includes('Selected: “hands-on time”'), null, { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector('copycat-chat')?.shadowRoot?.textContent.includes('undid 1'), null, { timeout: 20000 });
  await chat.getByRole('button', { name: 'Undo', exact: true }).last().click();

  step('changed blocks are walked in page order with who made each; Keep and Undo work while the draft changes underneath');
  const walk = page.locator('copycat-editor .stepper');
  const walkAt = () => page.evaluate(() => {
    const box = document.querySelector('copycat-editor').shadowRoot.querySelector('.stepper'), on = document.querySelector('article .copycat-step');
    return { count: box?.querySelector('.count')?.textContent || '', who: box?.querySelector('.who')?.textContent || '', on: on?.textContent.slice(0, 22) || '', order: [...document.querySelectorAll('article [data-block]')].indexOf(on) };
  });
  const walkTo = async text => { for (let i = 0; i < 30 && !(await walkAt()).on.startsWith(text); i++) await page.keyboard.press('Alt+ArrowDown'); assert.ok((await walkAt()).on.startsWith(text), `the walk reaches “${text}”`); };
  await page.locator('article [data-block]', { hasText: 'Judgment calls.' }).first().hover();
  await page.locator('copycat-editor .marker:not(.adder)').click();
  await page.locator('copycat-editor .note textarea').fill('Once more, please.'); await page.locator('copycat-editor .note textarea').press('Enter');
  await page.waitForFunction(() => document.querySelector('article').innerText.includes('In short: We propose'), null, { timeout: 20000 });
  await page.waitForTimeout(300);
  const total = await count('article .copycat-edited');
  assert.equal(await bar.getByRole('button', { name: 'Changes' }).count(), 1, 'the bar offers the walk when there are changes');
  await chat.getByRole('button', { name: /^Review \d+ changes$/ }).click();
  await walk.waitFor();
  assert.equal(await count('copycat-editor .panel'), 0, 'the walk opens without the Review panel');
  let at = await walkAt();
  assert.equal(at.count, `1 of ${total}`); assert.match(at.on, /^In short: We propose/);
  assert.doesNotMatch(await walk.innerText(), /null|undefined/);
  assert.match(at.who, /Agent · Lead with the point\./); assert.match(at.who, /From your request: “Once more, please\.”/);
  const seen = [at.order];
  for (let i = 2; i <= total; i++) { await page.keyboard.press('Alt+ArrowDown'); at = await walkAt(); assert.equal(at.count, `${i} of ${total}`); seen.push(at.order); }
  assert.deepEqual(seen, [...new Set(seen)].sort((a, b) => a - b), 'every changed block once, in page order');
  assert.ok(await page.evaluate(() => { const r = document.querySelector('article .copycat-step').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the block in hand is in view');
  await page.keyboard.press('Alt+ArrowDown');
  assert.equal((await walkAt()).count, `1 of ${total}`, 'the walk wraps round');
  await page.keyboard.press('Alt+ArrowDown'); const second = (await walkAt()).on;
  await page.keyboard.press('Alt+ArrowUp');
  await walk.getByRole('button', { name: 'Undo this change' }).click();
  assert.ok(!(await page.locator('article').innerText()).includes('In short: We propose'), 'Undo on an agent’s block takes its edit back');
  at = await walkAt();
  assert.equal(at.count, `1 of ${total - 1}`); assert.equal(at.on, second, 'the walk moves on to what is now first');
  // The draft changes above the block in hand: the walk stays on that block and recounts.
  await caret('works from Delft.', 'after'); await page.keyboard.type(' Truly.');
  at = await walkAt();
  assert.equal(at.count, `2 of ${total}`); assert.equal(at.on, second);
  await page.keyboard.press('Alt+ArrowUp');
  at = await walkAt();
  assert.match(at.who, /You · changed this block/); assert.match(at.who, /split from or joined/);
  assert.ok(await walk.getByRole('button', { name: 'Undo this change' }).isDisabled(), 'a block split from another has no saved text of its own to restore');
  await page.keyboard.press('Control+z');
  at = await walkAt();
  assert.equal(at.count, `1 of ${total - 1}`); assert.equal(at.on, second);
  await caret('What it checks', 'end'); await page.keyboard.type('!');
  await walkTo('What it checks!');
  assert.match((await walkAt()).who, /You · changed this block/);
  await walk.getByRole('button', { name: 'Undo this change' }).click();
  assert.equal(await page.locator('article h2.copycat-edited', { hasText: 'What it checks' }).count(), 0, 'Undo on the owner’s block restores its saved text');
  assert.ok((await outline()).includes('h2:What it chec') && !(await page.locator('article').innerText()).includes('checks!'));
  await caret('Payment on acceptance.', 'end'); await page.keyboard.press('Enter'); await page.keyboard.type('A scrap line.');
  await walkTo('A scrap line.');
  assert.match((await walkAt()).who, /You · added this block/);
  await page.keyboard.press('Alt+u');
  assert.ok(!(await page.locator('article').innerText()).includes('A scrap line.'), 'Undo on a block the owner added removes it');
  const left = Number((await walkAt()).count.split(' of ')[1]), kept = (await walkAt()).on;
  await walk.getByRole('button', { name: 'Keep this change' }).click();
  at = await walkAt();
  assert.equal(Number(at.count.split(' of ')[1]), left - 1, 'Keep takes a block out of the walk'); assert.notEqual(at.on, kept);
  assert.equal(await count('article .copycat-edited'), left, 'and leaves the change in the draft');
  await page.keyboard.press('Escape');
  assert.equal(await walk.count(), 0); assert.equal(await count('article .copycat-step'), 0);

  step('save writes Markdown, rebuilds, and the page comes back live');
  await page.evaluate(() => getSelection().removeAllRanges());
  await bar.getByRole('button', { name: /Review/ }).click();
  await page.locator('copycat-editor .panel').getByRole('button', { name: /Save/ }).click();
  await page.waitForFunction(() => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes('saved to source'), null, { timeout: 20000 });
  const saved = await source();
  assert.match(saved, /works from Delft\.\n\nThen: A gardener/); assert.match(saved, /\*quick read\*/); assert.match(saved, /\[terms\]\(https:\/\/example\.com\/terms\)/);
  assert.match(saved, /- \*\*Tuning\.\*\* .*\n- \*\*Clear rules\.\*\*/); assert.match(saved, /- A fourth rule\./);
  assert.ok(saved.indexOf('## How we get there') < saved.indexOf('## What it checks'));
  await page.locator('.copycat-live').first().waitFor();
  assert.equal(await count('article em'), 1);

  step('a page with a table, an image and code is live too: cells edit, built blocks stay and move');
  await page.goto(`http://127.0.0.1:${port}/rich/index.html`); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor(); await page.waitForTimeout(300);
  assert.equal(await count('article .article-table table.data td .copycat-live'), 4, 'table cells are editable in the table the build styled');
  assert.equal(await count('article p img'), 1); assert.equal(await count('article pre.copycat-opaque'), 1);
  await caret('120', 'end'); await page.keyboard.type('5');
  await drag('const answer', 'The numbers', 'before');
  const rich = await outline();
  assert.ok(rich.indexOf('pre:const answer') < rich.indexOf('h2:The numbers'), rich.join(' | '));

  step('text inside a layout container edits in place; a block can be put in one or taken out');
  assert.equal(await count('article div.article-breakout .copycat-live'), 1);
  await caret('past the text column.', 'end'); await page.keyboard.type(' Still wide.');
  await caret('Still wide.', 'end'); await page.keyboard.press('Enter'); await page.keyboard.type('A second wide paragraph.');
  assert.equal(await count('article div.article-breakout p'), 2);
  await select('second wide'); await page.keyboard.press('Control+b');
  assert.equal(await count('article div.article-breakout strong'), 1);
  await page.locator('article [data-block]', { hasText: 'An article with more' }).first().hover(); await page.locator('copycat-editor .adder').click();
  await page.locator('copycat-editor .inserts').getByRole('menuitem', { name: 'Layout: callout' }).click();
  assert.equal(await count('article aside.callout'), 1);
  await page.locator('article [data-block]', { hasText: 'Still wide.' }).first().hover(); await page.locator('copycat-editor .adder').click();
  await page.locator('copycat-editor .inserts').getByRole('menuitem', { name: 'Layout: plain' }).click();
  assert.equal(await count('article div.article-breakout'), 0);
  await page.keyboard.press('Control+z');
  assert.equal(await count('article div.article-breakout'), 1);

  step('a block shown as built opens its source in place; Apply is one undo step and redraws it as whatever it now is');
  const src = page.locator('copycat-editor .srcbox');
  const code = page.locator('article pre.copycat-opaque');
  assert.equal(await code.getAttribute('tabindex'), '0', 'built blocks take focus');
  await code.click();
  assert.equal(await src.locator('textarea').inputValue(), '```js\nconst answer = 42;\n```'); assert.match(await src.innerText(), /^CODE/i);
  await src.locator('textarea').fill('```js\nconst answer = 43;\n```');
  await src.getByRole('button', { name: 'Apply' }).click();
  assert.equal(await src.count(), 0);
  assert.match(await page.locator('article pre.copycat-raw').innerText(), /const answer = 43;/, 'changed code is shown raw until the build draws it');
  assert.ok(await page.evaluate(() => document.activeElement?.matches('pre.copycat-raw')), 'the block keeps the focus');
  await page.keyboard.press('Enter');
  assert.match(await src.locator('textarea').inputValue(), /answer = 43/, 'Enter on a focused raw block opens it too');
  await src.locator('textarea').fill('nothing kept'); await page.keyboard.press('Escape');
  assert.equal(await src.count(), 0); assert.match(await page.locator('article pre.copycat-raw').innerText(), /answer = 43/);
  await page.keyboard.press('Control+z');
  assert.equal(await count('article pre.copycat-raw'), 0); assert.match(await code.innerText(), /const answer = 42;/, 'one Undo puts the built block back');
  await code.focus(); await page.keyboard.press('Enter');
  await src.locator('textarea').fill('Now a plain *paragraph* instead.');
  // The draft changes while the editor is open: Apply still lands on the right block.
  await caret('The last paragraph.', 'end'); await page.keyboard.type(' More.');
  await src.locator('textarea').focus(); await page.keyboard.press('Control+Enter');
  assert.equal(await count('article pre'), 0);
  assert.equal(await page.locator('article p[data-block]', { hasText: 'Now a plain paragraph instead.' }).locator('.copycat-live').count(), 3, 'a block that became a paragraph is drawn and edits as one');
  assert.equal(await count('article p[data-block] em'), 1);
  assert.match(await where(), /^Now a plain @0$/, 'and takes the caret');
  await page.keyboard.type('See: ');
  assert.ok((await page.locator('article').innerText()).includes('See: Now a plain paragraph instead.'));
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  assert.match(await code.innerText(), /const answer = 42;/); assert.ok(!(await page.locator('article').innerText()).includes('More.'));

  step('a pasted image is stored beside the source, shown at once, and can be described');
  await caret('The last paragraph.', 'end');
  await page.evaluate(() => {
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
    const data = new DataTransfer(); data.items.add(new File([bytes], 'Screen Shot.png', { type: 'image/png' }));
    document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  const pasted = page.locator('article p.copycat-image img'); await pasted.waitFor({ timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('article p.copycat-image img')?.naturalWidth === 1);
  await pasted.dblclick();
  await page.waitForFunction(() => document.querySelector('article p.copycat-image img')?.alt.startsWith('https://example.com'));
  await page.locator('article p.copycat-image').focus(); await page.keyboard.press('Enter');
  assert.match(await src.locator('textarea').inputValue(), /^!\[https:\/\/example\.com\/terms\]\(assets\/screen-shot-[0-9a-f]{8}\.png\)$/, 'a lone image opens as its Markdown');
  await src.getByRole('button', { name: 'Cancel' }).click();
  await page.evaluate(() => getSelection().removeAllRanges());
  await bar.getByRole('button', { name: /Review/ }).click();
  await page.locator('copycat-editor .panel').getByRole('button', { name: /Save/ }).click();
  await page.waitForFunction(() => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes('saved to source'), null, { timeout: 20000 });
  const richSaved = await readFile(path.join(dir, 'rich.md'), 'utf8');
  assert.match(richSaved, /\| Items \| 1205 \|/); assert.ok(richSaved.indexOf('```js') < richSaved.indexOf('## The numbers'));
  assert.match(richSaved, /::: callout\nAn article with more than words in it\.\n:::/); assert.match(richSaved, /::: wide\nA wide passage[^\n]* Still wide\.\n\nA \*\*second wide\*\* paragraph\.\n:::/);
  assert.match(richSaved, /!\[https:\/\/example\.com\/terms\]\(assets\/screen-shot-[0-9a-f]{8}\.png\)/);
  const stored = await readFile(path.join(dir, 'assets', /assets\/(screen-shot-[0-9a-f]{8}\.png)/.exec(richSaved)[1]));
  assert.equal(stored.length, 70);
  await page.locator('.copycat-live').first().waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('article img')].some(i => i.src.includes('screen-shot') && i.naturalWidth === 1));

  step('a reply on a comment is stored and hands it back to the live agent with the thread; the answer joins the thread');
  await page.goto(`http://127.0.0.1:${port}/notes/index.html`); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor(); await page.waitForTimeout(300);
  const panel = page.locator('copycat-editor .panel');
  const comment = async (words, text, hand) => {
    await select(words); await page.waitForTimeout(300);
    await page.locator('copycat-editor .chips').getByRole('button', { name: 'Comment on selected text' }).click();
    await page.locator('copycat-editor .composer textarea').fill(text);
    await page.locator('copycat-editor .composer #cc-hand').setChecked(hand);
    await page.locator('copycat-editor .composer').getByRole('button', { name: 'Save comment' }).click();
  };
  const thread = text => panel.locator('.comment', { hasText: text });
  await comment('two quarters', 'Name the quarters.', true);
  const first = thread('Name the quarters.');
  await first.locator('.reply.agent').waitFor({ timeout: 20000 });
  assert.match(await first.locator('.reply.agent').innerText(), /On it: Name the quarters\./);
  await first.locator('.replybox textarea').fill('Use Q1 and Q2 2026.'); await first.locator('.replybox textarea').press('Enter');
  await first.getByText('The agent is working on this').waitFor({ timeout: 10000 });
  await first.locator('.reply.agent').nth(1).waitFor({ timeout: 20000 });
  assert.deepEqual(await first.locator('.reply').evaluateAll(list => list.map(r => [r.classList.contains('agent') ? 'agent' : 'you', !!r.querySelector('time')?.textContent, r.lastChild.textContent])), [
    ['agent', true, 'On it: Name the quarters.'], ['you', true, 'Use Q1 and Q2 2026.'],
    ['agent', true, 'Thread of 2 seen; the latest is from the owner: Use Q1 and Q2 2026. Changed in the text.']], 'the thread is in order, with authors and times');
  await page.waitForFunction(() => document.querySelector('article').innerText.includes('The sample covers Q1 and Q2 2026 of garden work.'), null, { timeout: 10000 });
  const threads = () => readFile(path.join(dir, 'notes-comments.json'), 'utf8').then(raw => JSON.parse(raw).comments);
  assert.deepEqual((await threads())[0].replies.map(r => r.author), ['agent', 'you', 'agent']);
  await first.getByRole('button', { name: 'Resolve' }).click();
  const resolved = panel.locator('.comment.resolved', { hasText: 'Name the quarters.' });
  await resolved.waitFor();
  assert.equal(await resolved.locator('.reply').count(), 3, 'a resolved comment keeps its thread'); assert.equal(await resolved.locator('textarea').count(), 0);

  step('Send all open comments hands the ones waiting on the agent to it in one request');
  await comment('small samples', 'How small?', false);
  await comment('A note on method', 'Too stiff.', false);
  await thread('Too stiff.').locator('.replybox textarea').fill('A reply half written');
  const turnsBefore = await page.evaluate(() => document.querySelector('copycat-chat').shadowRoot.textContent.split('Work through the comments').length);
  await panel.getByRole('button', { name: 'Send all open comments · 2' }).click();
  await thread('How small?').getByText('The agent is working on this').waitFor({ timeout: 10000 });
  await thread('How small?').locator('.reply.agent').waitFor({ timeout: 20000 }); await thread('Too stiff.').locator('.reply.agent').waitFor({ timeout: 20000 });
  assert.match(await thread('Too stiff.').locator('.reply.agent').innerText(), /Handled with 1 other in one request\./);
  assert.equal(await thread('Too stiff.').locator('.replybox textarea').inputValue(), 'A reply half written', 'a reply being written survives the panel redrawing');
  assert.equal(await page.evaluate(() => document.querySelector('copycat-chat').shadowRoot.textContent.split('Work through the comments').length), turnsBefore + 1, 'one request for all of them');
  await panel.getByText('No open comment is waiting on the agent.').waitFor({ timeout: 10000 });
  assert.equal((await threads()).filter(c => c.status !== 'resolved').every(c => c.replies.length === 1 && c.replies[0].author === 'agent'), true);

  step('footnotes: a reference is a superscript and the notes a list at the end, as the build writes them; the page is still live');
  const notes = () => page.evaluate(() => ({ live: document.querySelector('copycat-editor').dataset.live, refs: [...document.querySelectorAll('article sup.footnote-ref')].map(s => `${s.previousSibling?.textContent.trim().split(' ').at(-1)}${s.textContent}`),
    list: [...document.querySelectorAll('article > section.footnotes > ol > li')].map(li => li.textContent.replace(/\s*↩︎/g, '').trim()), rule: document.querySelectorAll('article > hr.footnotes-sep + section.footnotes').length }));
  assert.deepEqual(await notes(), { live: 'on', refs: ['work.[1]'], list: ['Both quarters are from 2026.'], rule: 1 });
  assert.equal(await count('article section.footnotes li[data-block] .copycat-live'), 1, 'a note’s text edits in place');

  step('Footnote adds a reference where the selection ends and a numbered note at the end, with the caret in it');
  await select('method'); await page.waitForTimeout(300);
  await page.locator('copycat-editor .chips').getByRole('button', { name: 'Footnote' }).click();
  assert.deepEqual((await notes()).refs, ['method[1]', 'work.[2]'], 'numbered by first reference');
  assert.deepEqual((await notes()).list, ['Note', 'Both quarters are from 2026.']);
  await page.keyboard.type('Method as agreed in May.');
  assert.deepEqual((await notes()).list, ['Method as agreed in May.', 'Both quarters are from 2026.']);
  assert.match(await where(), /^Method as agre@24$/);
  await caret('read with care.', 'end'); await page.keyboard.press('Control+Alt+f'); await page.keyboard.type('Fewer than thirty.');
  assert.deepEqual((await notes()).refs, ['method[1]', 'work.[2]', 'care.[3]']);
  assert.equal(await count('article section.footnotes li.copycat-edited'), 2, 'new notes carry the rail');
  // Backspace just after a reference removes it, and its note with it; one Undo brings both back.
  await caret(' for the garden club.', 'start'); await page.keyboard.press('Backspace');
  assert.deepEqual(await notes(), { live: 'on', refs: ['work.[1]', 'care.[2]'], list: ['Both quarters are from 2026.', 'Fewer than thirty.'], rule: 1 });
  await page.keyboard.press('Control+z');
  assert.deepEqual((await notes()).list, ['Method as agreed in May.', 'Both quarters are from 2026.', 'Fewer than thirty.']);
  await caret('Both quarters are from 2026.', 'end'); await page.keyboard.type(' See the plan.');

  step('footnotes round trip: saved as Markdown, rebuilt, and the page comes back live with them');
  await page.evaluate(() => getSelection().removeAllRanges()); await page.keyboard.press('Escape');
  await bar.getByRole('button', { name: /Review/ }).click();
  await page.locator('copycat-editor .panel').getByRole('button', { name: /Save/ }).click();
  await page.waitForFunction(() => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes('saved to source'), null, { timeout: 20000 });
  const notesSaved = await readFile(path.join(dir, 'notes.md'), 'utf8');
  assert.match(notesSaved, /^A note on method\[\^2\] for the garden club\.\n/); assert.match(notesSaved, /read with care\.\[\^3\]\n/);
  assert.match(notesSaved, /\n\n\[\^1\]: Both quarters are from 2026\. See the plan\.\n\n\[\^2\]: Method as agreed in May\.\n\n\[\^3\]: Fewer than thirty\.\n$/);
  await page.locator('.copycat-live').first().waitFor();
  assert.match(await readFile(path.join(dir, 'notes/index.html'), 'utf8'), /method<sup class="footnote-ref"><a href="#fn1" id="fnref1">\[1\]<\/a><\/sup>[\s\S]*<li id="fn1" class="footnote-item"><p>Method as agreed in May\. <a href="#fnref1" class="footnote-backref">/, 'the build drew them');
  assert.deepEqual(await notes(), { live: 'on', refs: ['method[1]', 'work.[2]', 'care.[3]'], list: ['Method as agreed in May.', 'Both quarters are from 2026. See the plan.', 'Fewer than thirty.'], rule: 1 });
  assert.equal(await count('article .copycat-edited'), 0);

  step('Save all saves everything as shown in one click, with no review step');
  const saveAll = bar.getByRole('button', { name: 'Save all' });
  assert.equal(await saveAll.count(), 0, 'nothing to save: no Save all');
  await page.locator('article p', { hasText: 'for the garden club' }).click(); await page.keyboard.press('End'); await page.keyboard.type(' Kept as shown.');
  await saveAll.click();
  await page.waitForFunction(() => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes('saved to source'), null, { timeout: 20000 });
  assert.match(await readFile(path.join(dir, 'notes.md'), 'utf8'), /Kept as shown\./);
  await page.locator('.copycat-live').first().waitFor();
  assert.equal(await saveAll.count(), 0);
  step('an included document is edited where it appears, and saved into its own file');
  await page.goto(`http://127.0.0.1:${port}/proposal/index.html`); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor();
  const shared = page.locator('section[data-include="about"]');
  assert.equal(await shared.locator('p').innerText(), 'A small studio that writes clearly.', 'the include is drawn in place');
  const sharedText = shared.locator('.copycat-text').filter({ hasText: 'A small studio' });
  await sharedText.waitFor();
  assert.equal(await sharedText.getAttribute('contenteditable'), 'plaintext-only', 'its text is editable on this page');
  await sharedText.click(); await page.keyboard.press('End'); await page.keyboard.type(' And plainly.');
  await page.locator('article p', { hasText: 'The last word' }).click(); await page.keyboard.press('End'); await page.keyboard.type(' Really.');
  await bar.getByRole('button', { name: 'Save all' }).click();
  await page.waitForFunction(() => document.querySelector('copycat-editor')?.shadowRoot?.querySelector('.toast')?.textContent.includes('saved to source'), null, { timeout: 20000 });
  assert.equal(await readFile(path.join(dir, 'shared/about.md'), 'utf8'), '## Who we are\n\nA small studio that writes clearly. And plainly.\n', 'the included document saved in its own file');
  assert.equal(await readFile(path.join(dir, 'proposal.md'), 'utf8'), 'A proposal for one workflow.\n\n<!-- include: about -->\n\nThe last word of the proposal. Really.\n', 'and the page’s own text in its file, the include line untouched');
  await page.locator('section[data-include="about"] p', { hasText: 'And plainly.' }).waitFor();

  step('drag-and-drop image shows a drop indicator, inserts into Markdown, and replaces an existing image while keeping its alt text');
  await page.goto(`http://127.0.0.1:${port}/rich/index.html`); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor();
  const dropped = await page.evaluate(() => {
    const target = document.querySelector('article p[data-block]');
    const rect = target.getBoundingClientRect();
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([bytes], 'Hero Shot.png', { type: 'image/png' }));
    target.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, clientX: rect.left + 10, clientY: rect.top + 2, bubbles: true, cancelable: true }));
    const indicator = document.querySelector('[data-drop-indicator]')?.getAttribute('data-drop-indicator') || null;
    target.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: rect.left + 10, clientY: rect.top + 2, bubbles: true, cancelable: true }));
    return { indicator };
  });
  assert.equal(dropped.indicator, 'before', 'dragging over the top half of a block shows the before drop indicator');
  await page.waitForFunction(() => [...document.querySelectorAll('article p.copycat-image img')].some(i => i.src.includes('hero-shot-')));
  const replaced = await page.evaluate(() => {
    const img = [...document.querySelectorAll('article img')].find(i => i.src.includes('screen-shot-'));
    const rect = img.getBoundingClientRect();
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='), c => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([bytes], 'Replaced.png', { type: 'image/png' }));
    img.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, clientX: rect.left + 2, clientY: rect.top + 2, bubbles: true, cancelable: true }));
    const indicator = document.querySelector('[data-drop-indicator]')?.getAttribute('data-drop-indicator') || null;
    img.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: rect.left + 2, clientY: rect.top + 2, bubbles: true, cancelable: true }));
    return { indicator };
  });
  assert.equal(replaced.indicator, 'replace', 'dragging over an image shows the replace indicator');
  await page.waitForFunction(() => [...document.querySelectorAll('article img')].some(i => i.src.includes('replaced-') && i.alt.startsWith('https://example.com')));

  step('dropping an image onto the chat panel attaches it with a preview');
  await page.goto(`http://127.0.0.1:${port}/notes/index.html`); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor();
  if (!(await page.locator('copycat-chat aside').isVisible())) await bar.getByRole('button', { name: 'Chat' }).click();
  await page.locator('copycat-chat aside').waitFor();
  await page.evaluate(() => {
    const aside = document.querySelector('copycat-chat').shadowRoot.querySelector('aside');
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([bytes], 'chat-ref.png', { type: 'image/png' }));
    aside.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await page.waitForFunction(() => !!document.querySelector('copycat-chat')?.shadowRoot?.querySelector('[data-chat-attachments] img[alt="chat-ref.png"]'));

  assert.deepEqual(errors, []);
  console.log('Live page: editing, formatting, moving, agent edits, undo, save and an included document passed.');
} catch (error) { console.error(log.slice(-1500)); throw error; }
finally { await browser?.close(); await new Promise(r => { if (server.exitCode !== null || server.signalCode !== null) return r(); server.once('exit', r); server.kill(); }); await rm(dir, { recursive: true, force: true }); }
