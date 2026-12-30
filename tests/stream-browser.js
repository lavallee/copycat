// End-to-end check of the live conversation: a served page follows its chat as a stream of
// events instead of polling, takes a dropped stream up again where it stopped, and falls
// back to polling where no stream can be had.
// Uses a temporary copy of tests/fixtures/live and its stand-in app-server (agent.mjs, whose
// "script:" requests are carried out by scripted.mjs); no network, no model.
// It starts from a long conversation (150 finished requests), so that what is measured about
// drawing the reply as it grows is measured where it would hurt.
// Nothing here waits for a length of time: a scripted turn stops at "hold NAME" until the
// test writes that file, and the test waits for what it expects to be on the page.
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { readConversation, fileNameFor, logNameFor } from '@lyra-forge/leyline/server/conversations';
import { pageKey } from '../src/draft.js';
import { chromePath } from './chrome.js';

const project = process.cwd();
const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-stream-'));
await cp(path.join(project, 'tests/fixtures/live'), dir, { recursive: true });
const env = { ...process.env, COPYCAT_PROJECT: project };
const build = [process.execPath, 'build.mjs'];
execFileSync(build[0], [...build.slice(1), 'notes.md', 'notes'], { cwd: dir, env, stdio: 'pipe' });
const notesPage = { name: 'Notes fixture', selector: 'main', serve: { dir: 'notes', path: '/notes/' }, conflicts: 'file', comments: 'notes-comments.json',
  sources: [{ file: 'notes.md', markdown: true, scope: 'article', exclude: 'article > h1', sourceView: true, live: true, footnotes: true }],
  build: { command: [...build, 'notes.md', 'notes'], timeout: 60 },
  agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 },
  chat: { appServer: [process.execPath, path.join(dir, 'agent.mjs')], workspace: 'work' } };
// The same page again under another address, where a question to the owner waits one second: for the question nobody answers.
const quickPage = { ...notesPage, name: 'Quick fixture', serve: { dir: 'notes', path: '/quick/' }, comments: undefined, chat: { ...notesPage.chat, askTimeout: 1 } };
// The same page with a field outside its Markdown: the title, kept in a settings file, which the agent changes by id.
// It can also send work to a runner (Leyline's dispatch contract): here a stand-in that records what it is given.
const fieldsPage = { ...notesPage, name: 'Fields fixture', serve: { dir: 'notes', path: '/fields/' }, comments: undefined,
  sources: [{ file: 'meta.toml', toml: ['doc.title'], scope: 'article > h1' }, ...notesPage.sources],
  dispatch: { destinations: { fix: { label: 'Fix the renderer', runner: [process.execPath, path.join(project, 'tests/fixtures/runner.mjs')],
    env: { RUNNER_LOG: path.join(dir, 'runner-calls.jsonl'), RUNNER_STATUS: path.join(dir, 'runner-status.json') } } } } };
await writeFile(path.join(dir, 'meta.toml'), '[doc]\ntitle = "Live fixture"\n');
await writeFile(path.join(dir, 'copycat.json'), JSON.stringify({ root: '.', state: 'state', pages: [notesPage, quickPage, fieldsPage] }));
// COPYCAT_TEST_PORT moves the test server when another program holds the usual port.
const port = Number(process.env.COPYCAT_TEST_PORT) || 8963, url = `http://127.0.0.1:${port}/notes/index.html`;
const key = pageKey(notesPage), chats = path.join(dir, 'state/chats');
// A long conversation from before: 150 requests, each with a reply and two lines of activity.
const LONG = 150;
await mkdir(chats, { recursive: true });
await writeFile(path.join(chats, fileNameFor(key)), JSON.stringify({ key, page: notesPage.name, turns: Array.from({ length: LONG }, (_, n) => {
  const at = new Date(Date.UTC(2026, 10, 1, 9, n)).toISOString();
  return { id: `earlier-${n}`, user: `Earlier request ${n + 1}: tighten the paragraph about samples.`, status: 'succeeded', createdAt: at, startedAt: at, finishedAt: at, live: true, mode: 'fast', lane: 'main',
    message: `Earlier reply ${n + 1}. ${'I tightened the paragraph and left the figures as they were. '.repeat(4)}`, proposals: [],
    activities: [{ id: `r${n}`, kind: 'reasoning', text: 'Reading the paragraph and deciding what can go.', status: 'done' }, { id: `c${n}`, kind: 'activity', title: 'Reading the document', text: '', quiet: true, status: 'done' }] };
}) }));
let log = '';
const start = async () => {
  const child = spawn(process.execPath, ['src/server.js'], { cwd: project, stdio: 'pipe', env: { ...env, HOME: dir, COPYCAT_CONFIG: path.join(dir, 'copycat.json'), PORT: String(port) } });
  const from = log.length;
  child.stdout.on('data', d => { log += d; }); child.stderr.on('data', d => { log += d; });
  await until(() => log.slice(from).includes('Editing'), 'the server to start');
  return child;
};
const stop = child => new Promise(resolve => { if (child.exitCode !== null || child.signalCode !== null) return resolve(); child.once('exit', resolve); child.kill(); });
// Waits for a condition, however long the machine takes (up to a generous limit), looking again every 50 ms.
async function until(test, what, limit = 60000) {
  const end = Date.now() + limit;
  for (;;) { const value = await test(); if (value) return value; if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`); await new Promise(r => setTimeout(r, 50)); }
}
const release = name => writeFile(path.join(dir, name), '');
// The conversation as the server has it on disk (snapshot and log), read as a stranger would.
const stored = () => readConversation(chats, key).catch(() => null);
const storedTurn = async () => (await stored())?.turns.at(-1);
// How many commands of the newest request have finished, as recorded.
const commandsDone = async () => ((await storedTurn())?.activities || []).filter(a => a.status === 'done').length;
// The number of the last event the server has recorded: the last line of the log, or the snapshot's own number.
async function lastRecorded() {
  const lines = (await readFile(path.join(chats, logNameFor(key)), 'utf8').catch(() => '')).trim().split('\n').filter(Boolean);
  return lines.length > 1 ? JSON.parse(lines.at(-1)).seq : JSON.parse(await readFile(path.join(chats, fileNameFor(key)), 'utf8')).eventSeq;
}

// Every stream connection the page makes is recorded as it is read: the position it resumed
// from, the snapshot it was sent (if any) and the id of each event, in order.
const recordStreams = () => {
  window.__streams = [];
  const real = window.fetch;
  window.fetch = async (input, init) => {
    const response = await real(input, init);
    if (!String(input).startsWith('/chat-stream') || !response.body) return response;
    const record = { after: init?.headers?.['last-event-id'] || null, start: null, ids: [], open: true };
    window.__streams.push(record);
    const [mine, theirs] = response.body.tee();
    (async () => {
      const reader = mine.getReader(), decoder = new TextDecoder(); let buffer = '';
      try {
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          buffer += decoder.decode(value, { stream: true });
          for (let at; (at = buffer.indexOf('\n\n')) >= 0;) {
            const block = buffer.slice(0, at); buffer = buffer.slice(at + 2);
            const id = /^id: (.+)$/m.exec(block)?.[1];
            if (/^event: snapshot$/m.test(block)) record.start = id; else if (id) record.ids.push(id);
          }
        }
      } catch { /* the connection was dropped */ }
      record.open = false;
    })();
    return new Response(theirs, { status: response.status, headers: response.headers });
  };
};

// The panel is watched from outside while the reply grows: each time the editor hands it
// something for one turn (view.live) or the whole conversation (view.update), the time until
// the page's elements have changed is noted, and so is every element that changed.
const watchPanel = () => {
  let real;
  Object.defineProperty(window, 'CopycatChat', { configurable: true, get: () => real, set(value) {
    const mount = value.mount;
    value.mount = (container, props) => {
      const view = mount(container, props);
      const probe = window.__panel = { view, props, root: container.shadowRoot, lives: 0, updates: 0, took: null, from: 0, records: null };
      new MutationObserver(records => { if (probe.took) { probe.took.push(performance.now() - probe.from); probe.took = null; } probe.records?.push(...records); })
        .observe(container.shadowRoot, { subtree: true, childList: true, characterData: true });
      const live = view.live, update = view.update;
      view.live = (id, patch) => { probe.lives++; if (probe.timeLive) { probe.from = performance.now(); probe.took = probe.timeLive; } live(id, patch); };
      view.update = next => { probe.props = next; probe.updates++; update(next); };
      probe.draw = (next, into) => new Promise(resolve => { probe.from = performance.now(); probe.took = into; update(next); const wait = () => probe.took ? setTimeout(wait, 0) : resolve(); wait(); });
      return view;
    };
    real = value;
  } });
};
let server, browser;
const step = name => console.log('·', name);
try {
  server = await start();
  browser = await chromium.launch({ executablePath: chromePath() });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1200 } });
  await context.addInitScript(recordStreams); await context.addInitScript(watchPanel);
  const page = await context.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  // Requests for the whole conversation (what polling is made of), and stream connections.
  const polls = [], streams = [];
  page.on('request', request => { const at = new URL(request.url()); if (at.pathname === '/api/chat' && request.method() === 'POST') polls.push(Date.now()); if (at.pathname === '/chat-stream') streams.push(request); });
  const bar = page.locator('copycat-strip header[data-slot=app-bar]'), chat = page.locator('copycat-chat');
  const open = async () => { await page.goto(url); await bar.waitFor(); await page.locator('.copycat-live').first().waitFor(); };
  // Opens the chat if it is not open. After a reload the editor may be bringing the chat back
  // open itself, so a click is made only while it is closed, and the state is looked at again
  // until the panel is there: a click that lands as it reopens (and closes it) is made again.
  const openChat = () => until(async () => {
    if (await chat.locator('textarea').isVisible().catch(() => false)) return true;
    const toggle = bar.locator('button[data-action=chat]');
    if (!await chat.count() && await toggle.getAttribute('aria-expanded').catch(() => null) === 'false') await toggle.click();
    return false;
  }, 'the chat to open');
  const send = async text => { await chat.locator('textarea').fill(text); await chat.locator('textarea').press('Enter'); };
  const panel = () => chat.locator('aside').innerText();
  // The newest finished reply. (While a reply is still being written it is shown too, but a message sent then would be added to that request.)
  const finalReply = () => chat.locator('[data-reply="final"]').last().innerText().catch(() => '');
  const article = () => page.locator('article').innerText();
  const connections = () => page.evaluate(() => window.__streams.map(s => ({ ...s })));
  const seq = id => Number(id.split(':')[1]);

  step('a served page follows its conversation as a stream; an agent’s work arrives with no polling');
  await open(); await openChat();
  await until(async () => (await connections()).some(s => s.start), 'the stream to open and send the conversation');
  const before = polls.length;
  await send('script: say Looking at the limits. ; hold go-1 ; edit Results from => Findings from ; say Changed.');
  await until(async () => (await storedTurn())?.status === 'running', 'the request to be running');
  await until(async () => /Stop this/.test(await panel()), 'the running request to be shown');
  await release('go-1');
  await until(async () => /Findings from small samples/.test(await article()), 'the agent’s edit to reach the page');
  await until(async () => await finalReply() === 'Looking at the limits. Edit made. Changed.', 'the reply');
  assert.equal(polls.length, before, 'the page did not ask for the whole conversation while the stream was open');
  assert.equal((await connections()).length, 1, 'one connection carried it all');
  assert.ok((await article()).split('Findings from').length === 2, 'the edit landed once');
  // The long conversation is from before the agent's memory was kept across restarts: the agent began this
  // request without it, and the chat says so on this request, once.
  assert.equal(await chat.locator('[data-memory="lost"]').count(), 1);

  step('a dropped stream is taken up where it stopped: no event missed, none twice');
  await send('script: output one ; hold go-2 ; output two ; hold go-3 ; say Three.');
  await until(async () => await commandsDone() === 1 && (await storedTurn()).status === 'running', 'the first command of the request');
  const first = (await connections())[0];
  // The connection is cut from the page's side (the browser says the network is back, and the
  // editor reconnects at once), and the turn goes on while it comes back.
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await release('go-2');
  await until(async () => (await connections()).length === 2 && !(await connections())[0].open, 'a second connection');
  await until(async () => await commandsDone() === 2, 'the second command');
  await release('go-3');
  await until(async () => await finalReply() === 'Three.', 'the reply');
  await until(async () => (await storedTurn())?.status === 'succeeded', 'the request to finish');
  await until(async () => seq((await connections())[1].ids.at(-1) || '0:0') === await lastRecorded(), 'the page to have everything the server recorded');
  {
    const [one, two] = await connections();
    assert.ok(one.start && one.after === null, 'the first connection began with the whole conversation');
    assert.equal(two.start, null, 'the second was sent no snapshot: it resumed');
    assert.equal(two.after, one.ids.at(-1), 'from the last event the first one delivered');
    const all = [...one.ids, ...two.ids].map(seq);
    assert.deepEqual(all, all.map((_, index) => seq(one.start) + 1 + index), 'every event once, in order, across the drop');
  }
  assert.equal(polls.length, before, 'still no polling: the stream came straight back');

  step('a hidden page holds no connection, and catches up when it is shown again');
  const hide = hidden => page.evaluate(hidden => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => hidden ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  await send('script: output before ; hold go-4 ; output away ; hold go-5 ; say After.');
  await until(async () => await commandsDone() === 1 && (await storedTurn()).status === 'running', 'the request to begin');
  await hide(true);
  await until(async () => (await connections()).every(s => !s.open), 'the connection to close');
  const held = (await connections()).length;
  await release('go-4');
  await until(async () => await commandsDone() === 2, 'the turn to go on while the page is hidden');
  assert.equal((await connections()).length, held, 'no connection was made while hidden');
  await hide(false);
  await until(async () => (await connections()).length === held + 1, 'a connection when the page is shown');
  await release('go-5');
  await until(async () => await finalReply() === 'After.', 'the reply after coming back');
  {
    const all = await connections(), last = all.at(-1), earlier = all.at(-2);
    assert.equal(last.start, null, 'coming back resumed the stream; the conversation was not sent again');
    assert.equal(last.after, earlier.ids.at(-1));
    assert.equal(seq(last.ids[0]), seq(earlier.ids.at(-1)) + 1, 'starting with the first event it had missed');
  }
  assert.equal(polls.length, before);

  step('the reply is shown as it is written, and a command’s output as it comes');
  const growing = () => chat.locator('[data-reply="growing"]').last().innerText().catch(() => '');
  const barLine = () => page.evaluate(() => document.querySelector('copycat-strip')?.shadowRoot?.querySelector('[aria-live]').textContent);
  await send('script: say The first sentence is written. ; hold go-7 ; output building the report ; say And the second follows. ; hold go-8 ; say Done.');
  await until(async () => (await growing()).includes('The first sentence is written.'), 'the first sentence, while the request runs');
  assert.equal((await storedTurn()).status, 'running', 'the reply is on the page before the request has ended');
  await until(async () => /Agent: writing its reply…/.test(await barLine()), 'the bar to say the agent is writing');
  await release('go-7');
  await until(async () => (await growing()).includes('The first sentence is written. And the second follows.'), 'the reply to grow');
  await until(async () => (await storedTurn()).activities.find(a => a.title === 'Running a command')?.text === 'make report\n\nbuilding the report', 'the command’s output to be kept under the command');
  assert.equal((await storedTurn()).status, 'running');
  await release('go-8');
  await until(async () => await chat.locator('[data-reply="final"]').last().innerText() === 'The first sentence is written. And the second follows. Done.', 'the finished reply');
  assert.equal(await chat.locator('[data-reply="growing"]').count(), 0, 'the growing text gives way to the reply');
  assert.equal(polls.length, before);

  step('a long reply in a long conversation redraws only its own request (measured)');
  const words = Array.from({ length: 260 }, (_, n) => `word${n}`).join(' ');
  await send(`script: say Start. ; hold go-9a ; say ${words} ; hold go-9 ; say End.`);
  await until(async () => (await growing()).includes('Start.'), 'the long reply to begin');
  // From here until the reply has been written, everything that changes in the panel is recorded.
  await page.evaluate(() => { const probe = window.__panel; probe.lives = 0; probe.updates = 0; probe.records = []; probe.timeLive = []; });
  await release('go-9a');
  await until(async () => (await growing()).includes('word259'), 'the long reply');
  const measured = await page.evaluate(async turns => {
    const probe = window.__panel, records = probe.records, lives = probe.lives, updates = probe.updates, live = probe.timeLive;
    probe.records = null; probe.timeLive = null;
    const mine = probe.root.querySelector('[data-reply="growing"]').parentElement;
    const outside = records.filter(record => !mine.contains(record.target) && record.target !== mine);
    // For comparison, the whole panel handed over again: once with nothing changed, and once with
    // every request made anew, which is what each poll used to cost (and each piece of the reply would have).
    const same = [], all = [];
    for (let n = 0; n < 12; n++) await probe.draw({ ...probe.props, notice: `measuring ${n}` }, same);
    for (let n = 0; n < 12; n++) await probe.draw({ ...probe.props, notice: `measuring all ${n}`, turns: probe.props.turns.map(turn => ({ ...turn })) }, all);
    await probe.draw({ ...probe.props }, []);
    const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? null;
    return { requests: probe.props.turns.length, lives, updates, outside: outside.length, changed: records.length, live: median(live), liveMax: Math.max(...live), same: median(same), all: median(all) };
  });
  console.log(`  measured with ${measured.requests} requests in the conversation: ${measured.lives} pieces of the reply drawn, ${measured.live.toFixed(2)} ms each (median; slowest ${measured.liveMax.toFixed(1)} ms); ` +
    `the whole panel handed over again takes ${measured.same.toFixed(1)} ms when nothing changed and ${measured.all.toFixed(1)} ms when every request is drawn again (what a poll used to do)`);
  assert.ok(measured.requests > LONG && measured.lives >= 3, 'the reply arrived in pieces');
  assert.equal(measured.outside, 0, 'nothing outside the request being answered was touched while its reply grew');
  assert.equal(measured.updates, 0, 'the panel as a whole was not drawn again while the reply grew');
  await release('go-9');
  await until(async () => (await chat.locator('[data-reply="final"]').last().innerText()).endsWith('word259 End.'), 'the long reply to finish');

  step('the agent asks before stepping outside its sandbox; Allow once lets that one thing through, once');
  const pending = chat.locator('[data-ask="pending"]'), outside = name => path.join(dir, 'outside', name);
  const post = (operation, data) => page.evaluate(async ([operation, data]) => {
    const response = await fetch(`/api/${operation}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${document.querySelector('meta[name="copycat-host"]').content}` }, body: JSON.stringify({ ...data, url: location.origin + location.pathname }) });
    return { status: response.status, body: await response.json() };
  }, [operation, data]);
  await send('script: say Asking first. ; ask write outside/allowed.txt ; say After the answer.');
  await pending.waitFor({ timeout: 60000 });
  assert.match(await pending.innerText(), /The agent is waiting for you/);
  assert.ok((await pending.innerText()).includes(`sh -c 'echo ok > ${outside('allowed.txt')}'`), 'the question shows the whole command');
  assert.match(await pending.innerText(), /Its reason: This writes outside the notes folder\./);
  assert.deepEqual(await pending.getByRole('button').allInnerTexts(), ['Allow once', 'Decline'], 'two answers: this once, or no');
  await until(async () => /Agent is waiting for you/.test(await barLine()), 'the bar to say the agent is waiting');
  assert.ok(!existsSync(outside('allowed.txt')), 'nothing is written while the question waits');
  const asked = await until(async () => { const turn = await storedTurn(); return turn?.asks?.[0]?.status === 'pending' && turn; }, 'the question to be recorded');
  assert.deepEqual([asked.status, asked.asks[0].kind, asked.asks[0].options.map(o => o.id)], ['running', 'command', ['accept', 'decline']]);
  assert.equal((await post('chat-answer', { turn: asked.id, ask: asked.asks[0].id, decision: 'acceptForSession' })).status, 400, 'no answer allows more than this one thing');
  await pending.getByRole('button', { name: 'Allow once' }).click();
  await until(async () => await chat.locator('[data-reply="final"]').last().innerText() === 'Asking first. Allowed: wrote allowed.txt. After the answer.', 'the request to carry on after the answer');
  assert.ok(existsSync(outside('allowed.txt')), 'the one thing allowed was done');
  assert.equal(await pending.count(), 0);
  assert.match(await chat.locator('[data-ask="answered"][data-answer="accept"]').last().innerText(), /^You allowed this once: sh -c 'echo ok > /);
  assert.equal((await post('chat-answer', { turn: asked.id, ask: asked.asks[0].id, decision: 'accept' })).status, 409, 'a question is answered once');
  assert.doesNotMatch(await barLine(), /waiting for you/);

  step('Decline refuses it and the request carries on; with the chat closed a note says the agent is waiting');
  await send('script: hold go-10 ; ask write outside/declined.txt ; say Carried on.');
  await until(async () => (await storedTurn())?.status === 'running' && (await storedTurn()).user.includes('go-10'), 'the request to start');
  await chat.getByRole('button', { name: 'Close chat' }).click();
  await until(async () => await chat.count() === 0, 'the chat to close');
  await release('go-10');
  await until(() => page.evaluate(() => document.querySelector('copycat-editor').shadowRoot.querySelector('.toast')?.textContent.includes('The agent is waiting for you. Open Chat to answer it.')), 'the note that the agent is waiting');
  assert.equal(await bar.locator('button[data-attention]').getAttribute('data-action'), 'chat', 'the Chat button is marked');
  await openChat();
  await pending.getByRole('button', { name: 'Decline' }).click();
  await until(async () => await chat.locator('[data-reply="final"]').last().innerText() === 'Declined (decline): declined.txt was not written. Carried on.', 'the request to carry on after a refusal');
  assert.ok(!existsSync(outside('declined.txt')), 'what was declined was not done');
  assert.match(await chat.locator('[data-ask="answered"][data-answer="decline"]').last().innerText(), /^You declined this: sh -c/);
  assert.equal(await bar.locator('button[data-attention]').count(), 0);

  step('a question nobody answers is declined when its time is up, and the chat says so');
  const quick = await context.newPage();
  await quick.goto(`http://127.0.0.1:${port}/quick/index.html`); await quick.locator('copycat-strip header[data-slot=app-bar]').waitFor(); await quick.locator('.copycat-live').first().waitFor();
  const quickChat = quick.locator('copycat-chat');
  if (!await quickChat.count()) await quick.locator('copycat-strip header[data-slot=app-bar]').getByRole('button', { name: 'Chat' }).click();
  await quickChat.locator('textarea').waitFor();
  await quickChat.locator('textarea').fill('script: ask write outside/late.txt ; say Went on without it.'); await quickChat.locator('textarea').press('Enter');
  await until(async () => await quickChat.locator('[data-reply="final"]').last().innerText().catch(() => '') === 'Declined (decline): late.txt was not written. Went on without it.', 'the request to go on once the question ran out of time');
  assert.match(await quickChat.locator('[data-ask="expired"]').innerText(), /^Nobody answered in time, so this was declined: sh -c/);
  assert.ok(!existsSync(outside('late.txt')));
  await quick.close();

  step('a message sent while the agent works is added to that request; the alternative sends a request beside it');
  const hint = chat.locator('[data-steering]'), requests = async () => (await stored()).turns.length;
  assert.equal(await hint.count(), 0, 'with nothing running, a message is simply a request');
  const count = await requests();
  await send('script: say Working. ; steer ; say Finishing.');
  await until(async () => (await growing()).includes('Working.'), 'the request to be under way');
  await hint.waitFor();
  assert.match(await hint.innerText(), /Sending adds to the request it is working on\./);
  assert.ok(await hint.getByRole('button', { name: 'Send as a new request' }).isDisabled(), 'nothing to send yet');
  await send('Use British spelling.');
  const steer = chat.locator('[data-steer]').last();
  await until(async () => (await steer.innerText().catch(() => '')).includes('Use British spelling.'), 'the addition to be shown on the request');
  assert.match(await steer.innerText(), /^Added while it was working\s+Use British spelling\.$/);
  await until(async () => /^Working\. Told while working: Use British spelling\.[\s\S]*Finishing\.$/.test(await chat.locator('[data-reply="final"]').last().innerText()), 'the agent to take the addition and finish');
  assert.equal(await requests(), count + 1, 'the addition did not become a request of its own');
  assert.deepEqual((await storedTurn()).steers.map(s => s.text), ['Use British spelling.']);
  assert.equal(await chat.locator('textarea').inputValue(), '', 'the composer is cleared');
  // The alternative: the same composer, sent as a separate request, which runs beside the first.
  await send('script: say Main. ; hold go-11 ; say Main done.');
  await until(async () => (await growing()).includes('Main.'), 'the main request to be under way');
  await chat.locator('textarea').fill('script: say Beside it.');
  await hint.getByRole('button', { name: 'Send as a new request' }).click();
  await until(async () => (await chat.locator('[data-reply="final"]').allInnerTexts()).includes('Beside it.'), 'the separate request to be answered');
  { const turns = (await stored()).turns.slice(-2);
    assert.deepEqual(turns.map(t => [t.status, t.lane === 'main', (t.steers || []).length]), [['running', true, 0], ['succeeded', false, 0]], 'it ran in a lane of its own while the first went on'); }
  await release('go-11');
  await until(async () => (await chat.locator('[data-reply="final"]').allInnerTexts()).includes('Main. Main done.'), 'the main request to finish');
  assert.equal(await hint.count(), 0);
  // A message meant for a request that has just ended is not lost: it is sent as a request.
  const ended = (await stored()).turns.at(-2);
  const late = await post('chat-send', { message: 'script: say On its own.', steer: ended.id });
  assert.ok(late.status === 200 && late.body.id && late.body.id !== ended.id && late.body.steered === undefined);
  await until(async () => (await chat.locator('[data-reply="final"]').allInnerTexts()).includes('On its own.'), 'that request to be answered');
  assert.equal(await requests(), count + 4);

  step('where no stream can be had the page polls as before');
  const plain = await context.newPage();
  const plainPolls = [];
  plain.on('request', request => { if (new URL(request.url()).pathname === '/api/chat' && request.method() === 'POST') plainPolls.push(1); });
  await plain.route('**/chat-stream*', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"Not found."}' }));
  await plain.goto(url); await plain.locator('copycat-strip header[data-slot=app-bar]').waitFor(); await plain.locator('.copycat-live').first().waitFor();
  const plainChat = plain.locator('copycat-chat');
  if (!await plainChat.count()) await plain.locator('copycat-strip header[data-slot=app-bar]').getByRole('button', { name: 'Chat' }).click();
  await plainChat.locator('textarea').waitFor();
  // The composer does not send until the conversation is there, and Enter before that is ignored.
  await until(async () => !/Loading conversation/.test(await plainChat.locator('aside').innerText()), 'the conversation to load');
  const loaded = plainPolls.length;
  await plainChat.locator('textarea').fill('script: say Polled. ; hold go-6 ; say Still here.'); await plainChat.locator('textarea').press('Enter');
  await until(() => plainPolls.length > loaded + 1, 'the page to poll while the request runs');
  await release('go-6');
  await until(async () => /Polled\. Still here\./.test(await plainChat.locator('aside').innerText()), 'the reply by polling');
  await until(async () => /Polled\. Still here\./.test(await panel()), 'the same reply on the page that streams');
  await plain.close();

  step('the stream is refused without the page’s key, from another origin, or for a page that is not registered');
  const stream = (headers, target = url) => fetch(`http://127.0.0.1:${port}/chat-stream?url=${encodeURIComponent(target)}`, { headers }).then(async response => { const status = response.status; await response.body?.cancel(); return status; });
  const hostKey = await page.evaluate(() => document.querySelector('meta[name="copycat-host"]').content);
  assert.equal(await stream({}), 401);
  assert.equal(await stream({ authorization: 'Bearer nonsense' }), 401);
  assert.equal(await stream({ authorization: `Bearer ${hostKey}` }), 403, 'the key alone is not enough: the request must come from the page');
  assert.equal(await stream({ authorization: `Bearer ${hostKey}`, origin: 'https://elsewhere.example' }), 403);
  assert.equal(await stream({ authorization: `Bearer ${hostKey}`, 'sec-fetch-site': 'cross-site' }), 403);
  assert.equal(await stream({ authorization: `Bearer ${hostKey}`, 'sec-fetch-site': 'same-origin' }, `http://127.0.0.1:${port}/elsewhere/index.html`), 404);
  assert.equal(await stream({ authorization: `Bearer ${hostKey}`, origin: `http://127.0.0.1:${port}` }), 200);
  assert.equal(await fetch(`http://127.0.0.1:${port}/chat-stream?url=${encodeURIComponent(url)}`, { method: 'POST', headers: { authorization: `Bearer ${hostKey}`, origin: `http://127.0.0.1:${port}` } }).then(r => r.status), 405);

  step('after the editor restarts the conversation is intact and the agent remembers it');
  // Every reply's text, whether or not it is drawn: replies scrolled out of view are skipped
  // by content-visibility, and their innerText is then empty.
  const replies = () => chat.locator('[data-reply="final"]').allTextContents();
  await send('script: remember heron ; say Noted it.');
  await until(async () => await finalReply() === 'Noted. Noted it.', 'the word to be noted');
  const told = await replies(), had = await requests();
  await stop(server); server = await start();
  // The page's key belonged to the server that stopped: the stream finds that out, and the chat says to reload.
  await until(async () => /This editing session has ended \(the editor restarted\)\. Reload the page/.test(await panel()), 'the page to say the editor restarted');
  await open(); await openChat();
  await until(async () => (await replies()).length === told.length, 'the conversation to load');
  assert.deepEqual(await replies(), told, 'every reply is there, as it was');
  assert.equal(await requests(), had);
  await send('script: recall');
  await until(async () => await finalReply() === 'I remember: heron.', 'the agent to recall the word from before the restart');
  assert.equal((await storedTurn()).provenance.memory, 'resumed');
  assert.equal(await chat.locator('[data-memory]').count(), 1, 'nothing more is said when memory was kept');
  // And when the agent no longer has its record of the conversation, the chat says so, once.
  await stop(server); await rm(path.join(dir, 'state/agent-work/stand-in-threads.json')); server = await start();
  await open(); await openChat();
  await until(async () => (await replies()).length === told.length + 1, 'the conversation to load again');
  await send('script: recall');
  await until(async () => await finalReply() === 'I remember nothing.', 'the agent to answer without its memory');
  assert.match(await chat.locator('[data-memory="lost"]').last().innerText(), /could not take up its memory of this conversation/);
  assert.equal(await chat.locator('[data-memory="lost"]').count(), 2);
  await send('script: say And on.');
  await until(async () => await finalReply() === 'And on.', 'the next request');
  assert.equal(await chat.locator('[data-memory="lost"]').count(), 2, 'said once, on the request that began afresh');

  step('the agent changes a field outside the Markdown by its id; it is a draft edit the owner can undo');
  {
    const fields = await context.newPage(); fields.on('pageerror', e => errors.push(e.message));
    const strip = fields.locator('copycat-strip header[data-slot=app-bar]'), panel = fields.locator('copycat-chat');
    await fields.goto(`http://127.0.0.1:${port}/fields/index.html`); await strip.waitFor(); await fields.locator('.copycat-live').first().waitFor();
    await strip.getByRole('button', { name: 'Chat' }).click(); await panel.locator('textarea').waitFor();
    await panel.locator('textarea').fill('script: field doc.title => Live fixture, revised'); await panel.locator('textarea').press('Enter');
    await until(async () => await panel.locator('[data-reply="final"]').last().innerText().catch(() => '') === 'Field changed.', 'the agent to change the field');
    await until(async () => await fields.locator('article h1').innerText() === 'Live fixture, revised', 'the title to change on the page');
    assert.equal(await strip.getByRole('button', { name: /^Review/ }).getAttribute('aria-label'), 'Review, 1', 'it is one change to review');
    assert.equal(await readFile(path.join(dir, 'meta.toml'), 'utf8'), '[doc]\ntitle = "Live fixture"\n', 'nothing is saved');
    await panel.getByRole('button', { name: 'Undo', exact: true }).last().click();
    await until(async () => await fields.locator('article h1').innerText() === 'Live fixture', 'the undo to put the title back');

    step('a passage is sent as work: it waits for the owner, goes to the runner, and what the runner says comes back');
    const work = fields.locator('copycat-strip [aria-label="Work sent from this document"]');
    await fields.evaluate(() => { const p = document.querySelector('article p'); const r = document.createRange(); r.selectNodeContents(p.querySelector('.copycat-live') || p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.dispatchEvent(new Event('selectionchange')); });
    await fields.locator('copycat-editor').getByRole('button', { name: 'Send the selected text as work' }).click();
    await work.getByLabel('What should happen').fill('The renderer should say where this note came from.');
    await work.getByRole('button', { name: 'Add', exact: true }).click();
    const item = work.locator('[data-work]').first();
    await until(async () => await item.getAttribute('data-work').catch(() => '') === 'held', 'the item to wait for the owner');
    assert.equal(await strip.locator('button[data-action=work]').getAttribute('aria-label'), 'Work, 1', 'the strip counts what waits on the owner');
    assert.ok(!existsSync(path.join(dir, 'runner-calls.jsonl')), 'nothing is sent before the owner sends it');
    await item.getByRole('button', { name: 'Send' }).click();
    await until(async () => await item.getAttribute('data-work').catch(() => '') === 'queued', 'the runner to take it');
    const [call] = (await readFile(path.join(dir, 'runner-calls.jsonl'), 'utf8')).trim().split('\n').map(line => JSON.parse(line));
    assert.deepEqual([call.operation, call.input.v, call.input.brief, call.input.from.file, call.input.by], ['submit', 1, 'The renderer should say where this note came from.', 'notes.md', 'person']);
    await writeFile(path.join(dir, 'runner-status.json'), JSON.stringify({ status: 'done', summary: 'The renderer now names its source.' }));
    await work.getByRole('button', { name: 'Ask for news' }).click();
    await until(async () => await item.getAttribute('data-work').catch(() => '') === 'done', 'the runner’s answer');
    assert.match(await item.innerText(), /The renderer now names its source\./);
    await fields.close();
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('Live conversation: stream without polling, resume after a drop, hidden pages, the growing reply, questions to the owner, steering, the polling fallback, memory across a restart, an agent’s field edit and work sent to a runner passed.');
} catch (error) {
  console.error(log.split('\n').filter(line => /Error|error:/.test(line)).slice(-10).join('\n'));
  throw error;
} finally { await browser?.close(); if (server) await stop(server); await rm(dir, { recursive: true, force: true }); }
