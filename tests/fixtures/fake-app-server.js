// A stand-in for the Codex app-server in tests (the shared package's Codex app-server provider speaks to it over stdio, one
// JSON message per line). On each turn it does what a live agent does: it runs
// bin/copycat-doc.mjs with the --page value from its instructions, here to make the edits
// the request spells out as JSON ({"edits":[…]}, optionally followed by "wait N" to pause
// N ms first), or one fixed edit, and then replies. A request that starts with "script:" is
// carried out by live/scripted.mjs instead (a reply that streams, an approval request, a
// steer, a thread taken up again after a restart): see the list of steps there.
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createScripted } from './live/scripted.mjs';

const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../bin/copycat-doc.mjs');
const send = message => process.stdout.write(JSON.stringify(message) + '\n');
let turns = 0;
function doc(page, command, stdin = '') {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [cli, '--page', page, command], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = ''; child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; });
    child.on('exit', () => resolve(out.trim()));
    child.stdin.end(stdin);
  });
}
// The --page value a thread was told to use, from its instructions.
const pageOf = threadId => /--page (\S+) show/.exec(scripted.threads.get(threadId) || '')?.[1] || '';
const scripted = createScripted({ send, doc: (threadId, command, stdin) => doc(pageOf(threadId), command, stdin) });
readline.createInterface({ input: process.stdin }).on('line', async line => {
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params = {} } = msg;
  if (scripted.message(msg)) return;
  if (method === 'initialize' || method === 'config/read') return send({ id, result: {} });
  if (method === 'model/list') return send({ id, result: { data: [] } });
  if (method === 'turn/interrupt') return send({ id, result: {} });
  if (method !== 'turn/start') { if (id !== undefined) send({ id, result: {} }); return; }
  const turn = `turn-${++turns}`, threadId = params.threadId, page = pageOf(threadId);
  send({ id, result: { turn: { id: turn } } });
  const prompt = params.input.at(-1).text;
  if (await scripted.turn({ threadId, turnId: turn, cwd: params.cwd, prompt })) return;
  let edits;
  try { edits = JSON.parse(prompt.replace(/\s*wait \d+$/, '')).edits; } catch { edits = [{ file: 'content.md', find: 'We would confirm', replace: 'We will confirm', reason: 'Firmer.' }]; }
  const wait = Number(/wait (\d+)/.exec(prompt)?.[1] || 0);
  if (wait) await new Promise(r => setTimeout(r, wait));
  const out = await doc(page, 'edit', JSON.stringify({ edits }));
  send({ method: 'item/completed', params: { threadId, item: { id: `${turn}-m`, type: 'agentMessage', text: `Edited. ${out}` } } });
  send({ method: 'turn/completed', params: { threadId, turn: { id: turn, status: 'completed' } } });
});
