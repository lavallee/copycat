// What the stand-in Codex app-servers (agent.mjs beside this file, and ../fake-app-server.js)
// share: threads that can be resumed after the process restarts, steering, and requests
// that are a script. A request whose text starts with "script:" is carried out step by
// step, the steps separated by " ; ":
//
//   say TEXT            write TEXT as the reply, a few characters at a time (item/agentMessage/delta)
//   hold NAME           wait until the file NAME exists in the turn's working folder (the page's
//                       root), so a test decides when the turn goes on; no clock is involved
//   edit FIND => REPLACE   make that edit to the page through bin/copycat-doc.mjs (the first file it shows)
//   field NAME => VALUE    change the page's field NAME (as show lists it) to VALUE through bin/copycat-doc.mjs
//   ask write PATH      ask to run a command that writes PATH (item/commandExecution/requestApproval)
//                       and wait for the answer; when allowed, write the file; say what happened
//   steer               wait for input sent into the running turn (turn/steer) and say what it was
//   output TEXT         run a command whose output is TEXT, passed on while it "runs"
//   remember WORD       keep WORD in this thread's memory (a file, so it survives a restart)
//   recall              say the words this thread remembers
//
// The reply is everything said, in order. A turn can be interrupted at any step.
// Thread memory is kept in stand-in-threads.json in the process's working folder (the
// provider's own work folder); remove that file and no earlier thread can be resumed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

const MEMORY = path.resolve('stand-in-threads.json');
const readMemory = () => { try { return JSON.parse(readFileSync(MEMORY, 'utf8')); } catch { return {}; } };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * @param {object} options
 * @param {(message: object) => void} options.send writes one message to the client
 * @param {(threadId: string, command: string, stdin?: string) => Promise<string>} options.doc runs the page command for a thread
 */
export function createScripted({ send, doc }) {
  const threads = new Map();   // thread id -> the instructions it was started or resumed with
  const active = new Map();    // thread id -> the scripted turn running on it
  const asks = new Map();      // request id -> what to do with the client's answer
  let seq = 0, requests = 1000;

  // Messages that are the same for every stand-in. Returns true when the message was taken.
  function message(msg) {
    const { id, method, params = {} } = msg;
    if (method === undefined && id !== undefined) { const waiting = asks.get(id); asks.delete(id); waiting?.(msg.result); return true; }
    if (method === 'thread/start') {
      const thread = `thread-${randomUUID().slice(0, 8)}`;
      threads.set(thread, params.developerInstructions || '');
      writeFileSync(MEMORY, JSON.stringify({ ...readMemory(), [thread]: { remembered: [] } }));
      send({ id, result: { thread: { id: thread } } });
      return true;
    }
    if (method === 'thread/resume') {
      // Only a thread this stand-in has a record of can be taken up again, as with the real one.
      if (!readMemory()[params.threadId]) { send({ id, error: { code: -32600, message: `no rollout found for thread id ${params.threadId}` } }); return true; }
      threads.set(params.threadId, params.developerInstructions || '');
      send({ id, result: { thread: { id: params.threadId } } });
      return true;
    }
    if (method === 'turn/steer') {
      const turn = active.get(params.threadId);
      if (!turn || turn.id !== params.expectedTurnId) { send({ id, error: { code: -32600, message: 'no active turn to steer' } }); return true; }
      turn.steers.push((params.input || []).map(part => part.text).join('\n'));
      turn.wake?.();
      send({ id, result: { turnId: turn.id } });
      return true;
    }
    if (method === 'turn/interrupt' && active.has(params.threadId)) {
      const turn = active.get(params.threadId);
      turn.interrupted = true; turn.wake?.();
      send({ id, result: {} });
      return true;
    }
    return false;
  }

  // Carries out a scripted request. Resolves false, having done nothing, when the request is not a script.
  async function turn({ threadId, turnId, cwd, prompt }) {
    const match = /^script:\s*([\s\S]*)$/.exec(String(prompt || '').trim());
    if (!match) return false;
    const state = { id: turnId, steers: [], interrupted: false, wake: null };
    active.set(threadId, state);
    const item = `${turnId}-reply`;
    let reply = '', begun = false;
    // Waits for `test` to hold, looking again whenever the turn is woken and every 40 ms besides.
    const until = async test => { while (!state.interrupted && !test()) await Promise.race([pause(40), new Promise(resolve => { state.wake = resolve; })]); state.wake = null; };
    const say = async text => {
      if (!begun) { begun = true; send({ method: 'item/started', params: { threadId, turnId, item: { type: 'agentMessage', id: item, text: '' } } }); }
      for (let at = 0; at < text.length && !state.interrupted; at += 7) {
        const delta = text.slice(at, at + 7);
        reply += delta;
        send({ method: 'item/agentMessage/delta', params: { threadId, turnId, itemId: item, delta } });
        await pause(8);
      }
    };
    const command = async (line, run) => {
      const id = `${turnId}-c${++seq}`;
      send({ method: 'item/started', params: { threadId, turnId, item: { type: 'commandExecution', id, command: line, status: 'inProgress' } } });
      const output = await run(id);
      send({ method: 'item/completed', params: { threadId, turnId, item: { type: 'commandExecution', id, command: line, status: 'completed', exitCode: 0, aggregatedOutput: output || '' } } });
    };
    for (const step of match[1].split(/\s+;\s+/).map(part => part.trim()).filter(Boolean)) {
      if (state.interrupted) break;
      const [, verb, rest = ''] = /^(\S+)\s*([\s\S]*)$/.exec(step);
      if (verb === 'say') await say(`${reply ? ' ' : ''}${rest}`);
      else if (verb === 'hold') await until(() => existsSync(path.resolve(cwd, rest)));
      else if (verb === 'edit') {
        const [find, replace] = rest.split(/\s+=>\s+/);
        const file = /^--- (.+) ---$/m.exec(await doc(threadId, 'show'))?.[1];
        const out = await doc(threadId, 'edit', JSON.stringify({ edits: [{ file, find, replace, reason: 'As scripted' }] }));
        await say(`${reply ? ' ' : ''}Edit ${/made/.test(out) ? 'made' : `not made (${out})`}.`);
      } else if (verb === 'field') {
        const [name, value] = rest.split(/\s+=>\s+/);
        const id = new RegExp(`^(\\S+)  \\S+ · ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ :(]`, 'm').exec(await doc(threadId, 'show'))?.[1];
        const out = id ? await doc(threadId, 'edit', JSON.stringify({ edits: [{ field: id, value, reason: 'As scripted' }] })) : 'no such field';
        await say(`${reply ? ' ' : ''}Field ${/made/.test(out) ? 'changed' : `not changed (${out.trim()})`}.`);
      } else if (verb === 'ask') {
        const target = path.resolve(cwd, rest.replace(/^write\s+/, '')), line = `sh -c 'echo ok > ${target}'`;
        await command(line, async id => {
          const request = ++requests;
          let answer, answered = false;
          asks.set(request, result => { answer = result; answered = true; state.wake?.(); });
          send({ id: request, method: 'item/commandExecution/requestApproval', params: { threadId, turnId, itemId: id, command: line, cwd, reason: 'This writes outside the notes folder.' } });
          await until(() => answered);
          if (state.interrupted) return '';
          if (answer?.decision === 'accept') { await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, 'ok\n'); }
          await say(`${reply ? ' ' : ''}${answer?.decision === 'accept' ? `Allowed: wrote ${path.basename(target)}.` : `Declined (${answer?.decision}): ${path.basename(target)} was not written.`}`);
          return '';
        });
      } else if (verb === 'steer') {
        await until(() => state.steers.length > 0);
        if (state.steers.length) await say(`${reply ? ' ' : ''}Told while working: ${state.steers.shift()}`);
      } else if (verb === 'output') {
        await command('make report', async id => {
          for (const piece of rest.match(/.{1,9}/gs) || []) { send({ method: 'item/commandExecution/outputDelta', params: { threadId, turnId, itemId: id, delta: piece } }); await pause(8); }
          return rest;
        });
      } else if (verb === 'remember') {
        const memory = readMemory();
        (memory[threadId] ||= { remembered: [] }).remembered.push(rest);
        writeFileSync(MEMORY, JSON.stringify(memory));
        await say(`${reply ? ' ' : ''}Noted.`);
      } else if (verb === 'recall') {
        const words = readMemory()[threadId]?.remembered || [];
        await say(`${reply ? ' ' : ''}${words.length ? `I remember: ${words.join(', ')}.` : 'I remember nothing.'}`);
      }
    }
    active.delete(threadId);
    if (state.interrupted) { send({ method: 'turn/completed', params: { threadId, turn: { id: turnId, status: 'interrupted' } } }); return true; }
    send({ method: 'item/completed', params: { threadId, turnId, item: { type: 'agentMessage', id: item, text: reply } } });
    send({ method: 'turn/completed', params: { threadId, turn: { id: turnId, status: 'completed' } } });
    return true;
  }

  return { threads, message, turn };
}
