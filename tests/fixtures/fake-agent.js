import { existsSync } from 'node:fs';
// A stand-in for the host's coding agent in tests: reads Copycat's prompt on stdin and
// proposes one edit to the first file (its first paragraph's first sentence gains a
// prefix), plus one edit that cannot apply, then answers in Copycat's JSON form.
const waitIdx = process.argv.indexOf('--wait');
const waitFile = waitIdx >= 0 ? process.argv[waitIdx + 1] : null;
let input = '';
process.stdin.on('data', d => { input += d; });
process.stdin.on('end', () => {
  const context = JSON.parse(input.slice(input.indexOf('Context (JSON):') + 'Context (JSON):'.length));
  const file = context.files[0];
  const paragraph = file.text.split('\n\n').find(block => /^[A-Z]/.test(block) && !block.startsWith('#'));
  const sentence = paragraph.split('. ')[0];
  const finish = () => {
    if (waitFile && !existsSync(waitFile)) return setTimeout(finish, 10);
    process.stdout.write(JSON.stringify({
      summary: `Read ${context.files.length} file(s) and ${(context.openComments || []).length} open comment(s). Request: ${context.request}${context.conversation?.length ? ` After ${context.conversation.length} earlier turn(s).` : ''}${context.ownerUndid?.length ? ` The owner undid ${context.ownerUndid.length}.` : ''}`,
      edits: [
        { file: file.file, find: sentence, replace: `In short: ${sentence}`, reason: 'Lead with the point.' },
        { file: file.file, find: 'text that is not in the file', replace: 'x', reason: 'Should be refused.' },
      ],
    }));
  };
  finish();
});
