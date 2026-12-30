// A stand-in for the Codex app-server in the live-page test: it speaks the same JSON-RPC
// over stdio (see @lyra-forge/leyline/server/rpc and its Codex app-server provider) and, like the real
// agent, reaches the page only through bin/copycat-doc.mjs. Handed a comment it replies on
// it, saying how much of the thread it was given; when the owner's latest reply reads
// "Use X." it also puts X in place of the commented words. Handed the open comments in
// one request it replies on each. A request that starts with "script:" is carried out by
// scripted.mjs beside this file (a reply that streams, an approval request, a steer, a
// thread taken up again after a restart): see the list of steps there.
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import { createScripted } from './scripted.mjs';

const send = message => process.stdout.write(JSON.stringify(message) + '\n');
let seq = 0;
const run = (args, stdin) => new Promise(resolve => {
  const child = spawn(process.execPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = ''; child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; });
  child.on('close', () => resolve(out)); child.stdin.end(stdin || '');
});
// The page command a thread was told to use, from its instructions.
const cliOf = threadId => (/node (\S+copycat-doc\.mjs) --page (\S+) show/.exec(scripted.threads.get(threadId) || '') || []).slice(1);
const scripted = createScripted({ send, doc: (threadId, command, stdin) => { const [cli, page] = cliOf(threadId); return run([cli, '--page', page, command], stdin); } });
async function work(threadId, turnId, cwd, input) {
  if (await scripted.turn({ threadId, turnId, cwd, prompt: input.at(-1)?.text })) return;
  const [cli, page] = cliOf(threadId);
  const doc = (...args) => run([cli, '--page', page, ...args.filter(a => typeof a === 'string')], args.find(a => typeof a === 'object') && JSON.stringify(args.find(a => typeof a === 'object')));
  const text = input.map(part => part.text).join('\n');
  await new Promise(r => setTimeout(r, 700));
  const batch = /<open_comments count="(\d+)">([\s\S]*?)<\/open_comments>/.exec(text);
  const single = batch ? null : /<comment id="([^"]+)"[^>]*>([\s\S]*?)<\/comment>/.exec(text);
  let message = 'Nothing asked of the document.';
  if (batch) {
    const ids = [...batch[2].matchAll(/<comment id="([^"]+)"/g)].map(m => m[1]);
    for (const id of ids) await doc('reply', id, `Handled with ${ids.length - 1} other in one request.`);
    message = `Replied on ${ids.length} comments.`;
  } else if (single) {
    const [, id, body] = single;
    const said = [...body.matchAll(/^- (you \(the agent\)|the owner)(?:, \S+)?: (.*)$/gm)];
    const latest = said.at(-1), selected = /^The words they selected: (.*)$/m.exec(body)?.[1];
    const use = latest?.[1] === 'the owner' ? /^Use (.+)\.$/.exec(latest[2])?.[1] : null;
    let made = '';
    if (use && selected) made = (await doc('edit', { edits: [{ file: /file="([^"]+)"/.exec(single[0])[1], find: selected, replace: use, reason: 'As the reply asked' }] })).includes('made') ? ' Changed in the text.' : ' Could not change the text.';
    await doc('reply', id, said.length ? `Thread of ${said.length} seen; the latest is from ${latest[1]}: ${latest[2]}${made}` : `On it: ${/^The comment: (.*)$/m.exec(body)?.[1]}`);
    message = 'Replied on the comment.';
  }
  send({ method: 'item/completed', params: { threadId, item: { type: 'agentMessage', id: `m${++seq}`, text: message } } });
  send({ method: 'turn/completed', params: { threadId, turn: { id: `turn${seq}`, status: 'completed' } } });
}
readline.createInterface({ input: process.stdin }).on('line', line => {
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const { method, id, params = {} } = msg;
  if (id === undefined) return;
  if (scripted.message(msg)) return;
  if (method === 'turn/start') { const turn = `turn${++seq}`; send({ id, result: { turn: { id: turn } } }); work(params.threadId, turn, params.cwd, params.input || []).catch(error => send({ method: 'error', params: { threadId: params.threadId, error: { message: String(error.message || error) } } })); return; }
  send({ id, result: method === 'config/read' ? { config: {} } : method === 'model/list' ? { data: [] } : {} });
});
