#!/usr/bin/env node
// The live agent's way to the page it is working on (see src/chat.js). It reads the
// owner's current draft, makes edits that land on their page as draft changes, and reads
// and answers comments. It talks to the running Copycat server over loopback with the key
// that server wrote for this agent (the shared package's command pattern); it cannot write
// a source file.
import os from 'node:os';
import path from 'node:path';
import { call as send, readStdin } from '@lyra-forge/leyline/server/commands';

const args = process.argv.slice(2);
let page = '';
if (args[0] === '--page') { page = args[1] || ''; args.splice(0, 2); }
const [command, ...rest] = args;
const usage = `usage: copycat-doc.mjs --page KEY show | edit (JSON on stdin) | dispatch (JSON on stdin) | comments | reply ID "text"`;
if (!page || !['show', 'edit', 'dispatch', 'comments', 'reply'].includes(command)) { console.error(usage); process.exit(2); }

// --page is KEY:LANE@PORT; the server on that port left its address and this agent's key
// in a private file under the user's state folder: ~/.local/state/copycat/agent-PORT.json.
async function call(operation, data = {}) {
  const port = /@(\d+)$/.exec(page)?.[1];
  try { return await send({ app: 'copycat', name: `agent-${port}`, operation, data: { ...data, page }, stateDir: path.join(os.homedir(), '.local/state') }); }
  catch (error) {
    if (/^No copycat session found/.test(error.message)) throw new Error('No Copycat session for that --page value. Copy it exactly from your instructions.');
    throw error;
  }
}

try {
  if (command === 'show') {
    const { files, fields = [], notes = [] } = await call('show');
    for (const note of notes) console.log(`NOTE: ${note}`);
    for (const [file, text] of Object.entries(files)) console.log(`--- ${file} ---\n${text}`);
    // The page's other parts, each changed with {"field": id, "value": …} in an edit.
    if (fields.length) {
      console.log('--- Fields ---');
      for (const f of fields) console.log(`${f.id}  ${f.file} · ${f.name}${f.format ? ` (${f.format})` : ''}: ${JSON.stringify(f.value)}`);
    }
  } else if (command === 'edit') {
    let body;
    try { body = JSON.parse(await readStdin()); } catch { throw new Error('Give JSON on stdin: {"edits":[{"file":"…","find":"…","replace":"…","reason":"…"}]}, or {"edits":[{"field":"…","value":"…","reason":"…"}]} for a field'); }
    const edits = Array.isArray(body) ? body : body.edits || [body];
    const { results, notes = [] } = await call('edit', { edits });
    for (const note of notes) console.log(`NOTE: ${note}`);
    results.forEach((result, i) => console.log(`${i + 1}. ${result}`));
    if (results.some(r => !r.startsWith('made'))) process.exitCode = 1;
  } else if (command === 'dispatch') {
    let body;
    try { body = JSON.parse(await readStdin()); } catch { throw new Error('Give JSON on stdin: {"destination":"…","title":"…","brief":"…","quote":"…"}'); }
    const { item } = await call('dispatch', body);
    console.log(item.status === 'held' ? `proposed: ${item.id} waits for the owner to send it to ${item.destination}` : `sent: ${item.id} is ${item.status} at ${item.destination}`);
    if (item.error) console.log(`NOTE: ${item.error}`);
  } else if (command === 'comments') {
    const { comments } = await call('comments');
    if (!comments.length) console.log('No open comments.');
    for (const c of comments) console.log([`# ${c.id}${c.file ? ` · ${c.file}${c.line ? `:${c.line}` : ''}` : ' · on the page furniture, not in a source file'}`,
      c.sits ? `On: ${c.sits}` : c.selected ? `Selected: ${c.selected}` : '', `Comment: ${c.comment}`, ...c.replies.map(r => `  ${r}`), ''].filter(Boolean).join('\n') + '\n');
  } else {
    const [id, ...words] = rest;
    if (!id || !words.length) throw new Error('usage: reply ID "text"');
    await call('reply', { id, text: words.join(' ') });
    console.log('Reply posted on the comment.');
  }
} catch (error) { console.error(String(error.message || error)); process.exit(1); }
