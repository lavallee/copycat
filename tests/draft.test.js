// The shared draft store (src/draft.js): ordering, rebase, the overlap rule, persistence,
// what happens when the saved file moves, and the agent's edit as a splice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, readdir, rm, utimes } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DraftDoc, DraftStore, SharedDrafts, applySplice, diffSplice, transform, pageKey } from '../src/draft.js';
import { SourceStore, hash } from '../src/source.js';
import { AgentRunner } from '../src/agent.js';
import { Chat } from '../src/chat.js';

const base = text => ({ hash: hash(text), text });
const TEXT = 'One two three.\n\nFour five six.\n';

test('a splice is the smallest change between two texts, and applies back', () => {
  assert.equal(diffSplice('same', 'same'), null);
  assert.deepEqual(diffSplice('One two three.', 'One 2 three.'), { at: 4, remove: 3, insert: '2' });
  assert.deepEqual(diffSplice('aaa', 'aaaa'), { at: 3, remove: 0, insert: 'a' });
  assert.deepEqual(diffSplice('abcabc', 'abc'), { at: 3, remove: 3, insert: '' });
  for (const [a, b] of [['', 'x'], ['x', ''], ['hello world', 'help world'], ['abab', 'ab'], ['a\nb\n', 'a\nc\nb\n']]) assert.equal(applySplice(a, diffSplice(a, b)), b);
});

test('transform moves a change over one accepted first, and refuses only a real overlap', () => {
  const s = (at, remove, insert) => ({ at, remove, insert });
  // Before, after, touching: all fine.
  assert.deepEqual(transform(s(0, 3, 'A'), s(10, 2, 'xyz')), s(0, 3, 'A'));
  assert.deepEqual(transform(s(10, 2, 'A'), s(0, 3, 'x')), s(8, 2, 'A'));
  assert.deepEqual(transform(s(3, 2, 'A'), s(0, 3, 'xxxx')), s(4, 2, 'A'), 'starts where the other ended');
  assert.deepEqual(transform(s(0, 3, 'A'), s(3, 2, 'x')), s(0, 3, 'A'), 'ends where the other started');
  // Two insertions at one place are both kept: the one accepted first stays first.
  assert.deepEqual(transform(s(5, 0, 'B'), s(5, 0, 'AA')), s(7, 0, 'B'));
  assert.deepEqual(transform(s(5, 0, 'B'), s(5, 0, 'AA'), false), s(5, 0, 'B'));
  // An insertion at either edge of a removed range is kept beside it.
  assert.deepEqual(transform(s(5, 0, 'B'), s(5, 4, '')), s(5, 0, 'B'));
  assert.deepEqual(transform(s(9, 0, 'B'), s(5, 4, 'x')), s(6, 0, 'B'));
  assert.deepEqual(transform(s(5, 4, ''), s(5, 0, 'AA')), s(7, 4, ''));
  assert.deepEqual(transform(s(5, 4, ''), s(9, 0, 'AA')), s(5, 4, ''));
  // Overlap: shared characters, or an insertion strictly inside a removal, either way round.
  assert.equal(transform(s(4, 4, 'A'), s(6, 4, 'B')), null);
  assert.equal(transform(s(6, 0, 'A'), s(4, 4, '')), null);
  assert.equal(transform(s(4, 4, ''), s(6, 0, 'A')), null);
  assert.equal(transform(s(4, 4, 'A'), s(4, 4, 'A')), null, 'even the same change twice');
  // Both orders of two changes that do not overlap end in the same text.
  const text = '0123456789', a = s(2, 3, 'AA'), b = s(7, 1, 'BBB');
  assert.equal(applySplice(applySplice(text, a), transform(b, a)), applySplice(applySplice(text, b), transform(a, b)));
  const i = s(4, 0, 'I'), j = s(4, 0, 'J');
  assert.equal(applySplice(applySplice(text, i), transform(j, i, true)), applySplice(applySplice(text, j), transform(i, j, false)));
});

test('changes are numbered in order and a late one is rebased over what it had not seen', () => {
  const doc = new DraftDoc(base(TEXT));
  assert.deepEqual([doc.rev, doc.dirty, doc.text], [0, false, TEXT]);
  // Ada and Ben both start from revision 0, in different paragraphs.
  assert.deepEqual(doc.change(0, [{ at: 4, remove: 3, insert: '2' }], 'ada', 'a1').results, ['made']);
  assert.deepEqual(doc.change(0, [{ at: 21, remove: 4, insert: '5' }], 'ben', 'b1').results, ['made']);
  assert.equal(doc.text, 'One 2 three.\n\nFour 5 six.\n');
  assert.equal(doc.rev, 2); assert.ok(doc.dirty);
  assert.deepEqual(doc.log.map(e => [e.rev, e.at, e.remove, e.insert, e.by]), [[1, 4, 3, '2', 'ada'], [2, 19, 4, '5', 'ben']]);
  // What Ada has not seen since her revision 1 is Ben's change, as it was applied.
  assert.deepEqual(doc.since(1).map(e => e.rev), [2]);
  assert.deepEqual(doc.since(2), []);
  assert.equal(doc.since(3), null);
  // The same change sent again after a lost answer is not made twice.
  assert.deepEqual(doc.change(0, [{ at: 21, remove: 4, insert: '5' }], 'ben', 'b1'), { results: ['made'], repeat: true });
  assert.equal(doc.rev, 2);
  // Several splices in one change are all in the stated revision's positions.
  assert.deepEqual(doc.change(2, [{ at: 0, remove: 3, insert: '1' }, { at: 21, remove: 3, insert: '6' }], 'ada', 'a2').results, ['made', 'made']);
  assert.equal(doc.text, '1 2 three.\n\nFour 5 6.\n');
  assert.throws(() => doc.change(4, [{ at: 5, remove: 2, insert: '' }, { at: 6, remove: 1, insert: '' }], 'ada'), /in order/);
  assert.throws(() => doc.change(4, [{ at: -1, remove: 0, insert: 'x' }], 'ada'), /splices/);
  assert.deepEqual(doc.change(4, [{ at: 400, remove: 2, insert: '' }], 'ada').results, ['refused: outside the text']);
});

test('the overlap rule: the change accepted first stands, the later one is refused whole and told so', () => {
  const doc = new DraftDoc(base(TEXT));
  doc.change(0, [{ at: 4, remove: 3, insert: 'deux' }], 'ada');
  // Ben rewrote the same word from the same revision, and also changed the other paragraph.
  const reply = doc.change(0, [{ at: 5, remove: 2, insert: 'OO' }, { at: 21, remove: 4, insert: '5' }], 'ben');
  assert.deepEqual(reply.results, ['refused: someone else changed the same text first', 'made']);
  assert.equal(doc.text, 'One deux three.\n\nFour 5 six.\n', 'nothing of the refused splice is in the text');
  assert.ok(!doc.log.some(e => e.insert === 'OO'));
  // Typing at the same spot is not an overlap: both are kept, first come first.
  const two = new DraftDoc(base('ab'));
  two.change(0, [{ at: 1, remove: 0, insert: 'X' }], 'ada');
  assert.deepEqual(two.change(0, [{ at: 1, remove: 0, insert: 'Y' }], 'ben').results, ['made']);
  assert.equal(two.text, 'aXYb');
  // An insertion inside text someone else removed meanwhile is refused.
  const three = new DraftDoc(base('The quick brown fox.'));
  three.change(0, [{ at: 4, remove: 12, insert: '' }], 'ada');
  assert.match(three.change(0, [{ at: 9, remove: 0, insert: ' very' }], 'ben').results[0], /^refused/);
  assert.equal(three.text, 'The fox.');
});

test('the log is bounded: a change against a revision it no longer reaches is refused, not guessed', () => {
  const doc = new DraftDoc(base('x'), null, 3);
  for (let i = 0; i < 5; i++) doc.change(doc.rev, [{ at: doc.text.length, remove: 0, insert: String(i) }], 'ada');
  assert.equal(doc.log.length, 3);
  assert.equal(doc.since(1), null);
  assert.deepEqual(doc.since(2).map(e => e.rev), [3, 4, 5]);
  const late = doc.change(1, [{ at: 0, remove: 0, insert: 'z' }], 'ben');
  assert.ok(late.old); assert.match(late.results[0], /too old/);
  assert.equal(doc.text, 'x01234');
});

test('the draft is written atomically and a new process finds it', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-draft-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = new DraftStore(dir);
  const doc = await store.open('page', 'content.md', base(TEXT));
  doc.change(0, [{ at: 4, remove: 3, insert: '2' }], 'ada', 'a1');
  doc.change(1, [{ at: 0, remove: 0, insert: '# ' }], 'agent:main');
  await Promise.all([store.persist('page', 'content.md'), store.persist('page', 'content.md')]);
  assert.deepEqual((await readdir(path.join(dir, 'page'))).filter(f => f.endsWith('.tmp')), [], 'no temporary file is left');
  const again = await new DraftStore(dir).open('page', 'content.md', base(TEXT));
  assert.deepEqual([again.text, again.rev, again.epoch, again.dirty], ['# One 2 three.\n\nFour five six.\n', 2, doc.epoch, true]);
  assert.deepEqual(again.since(1).map(e => e.by), ['agent:main']);
  // A damaged file is not trusted: the draft starts again from the saved text.
  await writeFile(store.name('page', 'other.md'), '{"v":1,"text":');
  assert.equal((await new DraftStore(dir).open('page', 'other.md', base('saved'))).text, 'saved');
  assert.equal((await readdir(path.join(dir, 'page'))).filter(f => f.includes('.damaged-')).length, 1, 'and the damaged file is set aside, not deleted');
});

test('when the saved file moves: a save ends the draft, an outside change keeps it and reports a conflict', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-draft-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = new DraftStore(dir);
  const doc = await store.open('page', 'a.md', base('One.'));
  doc.change(0, [{ at: 3, remove: 1, insert: '!' }], 'ada');
  // Saved from this draft; the save added the final newline. That is one more change, by "save".
  doc.saved(base('One!\n'), 'One!');
  assert.deepEqual([doc.text, doc.dirty, doc.base, doc.baseRev, doc.log.at(-1).by], ['One!\n', false, hash('One!\n'), 2, 'save']);
  // A change that arrived while the save ran is kept as a draft on the new file.
  doc.change(2, [{ at: 0, remove: 0, insert: 'A' }], 'ada');
  doc.change(3, [{ at: 0, remove: 0, insert: 'B' }], 'ben');
  doc.saved(base('AOne!\n'), 'AOne!\n');
  assert.deepEqual([doc.text, doc.dirty, doc.base], ['BAOne!\n', true, hash('AOne!\n')]);
  // The file changes outside Copycat under that draft: kept, conflict reported, on every open.
  await store.persist('page', 'a.md');
  const reopened = await new DraftStore(dir).open('page', 'a.md', base('Edited elsewhere.\n'));
  assert.deepEqual([reopened.text, !!reopened.conflict, reopened.base], ['BAOne!\n', true, hash('AOne!\n')]);
  // If the file comes back, or the draft is what the file now says, the conflict is over.
  reopened.check(base('AOne!\n')); assert.equal(reopened.conflict, null);
  reopened.check(base('BAOne!\n')); assert.deepEqual([reopened.dirty, reopened.base], [false, hash('BAOne!\n')]);
  // With no draft, an outside change is simply taken, as a change every browser will receive.
  reopened.check(base('New file.\n'));
  assert.deepEqual([reopened.text, reopened.dirty, reopened.conflict, reopened.log.at(-1).by], ['New file.\n', false, null, 'disk']);
});

// ---------------------------------------------------------------- with registered pages
const url = 'http://127.0.0.1:9999/doc/index.html';
async function site(t, extra = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'copycat-shared-unit-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'content.md'), TEXT);
  await writeFile(path.join(dir, 'notes.md'), 'Not live.\n');
  const page = { name: 'Doc', url, selector: 'main', conflicts: 'file', sources: [
    { file: 'content.md', markdown: true, scope: 'article', sourceView: true, live: true },
    { file: 'notes.md', markdown: true, scope: 'aside', sourceView: true }], ...extra };
  const config = { root: dir, pages: [page] }, state = path.join(dir, '.state');
  const store = new SourceStore(config, state);
  return { dir, config, state, store, drafts: new SharedDrafts(config, state), key: pageKey(page) };
}

test('the protocol: open, change and poll one draft from two sessions; only live files have one', async t => {
  const { drafts, state } = await site(t);
  const opened = await drafts.open(url, { file: 'content.md', session: 'ada' });
  assert.deepEqual([opened.text, opened.rev, opened.base, opened.dirty, opened.conflict, opened.others], [TEXT, 0, hash(TEXT), false, false, 0]);
  assert.equal((await drafts.open(url, { file: 'content.md', session: 'ben' })).others, 1);
  await assert.rejects(drafts.open(url, { file: 'notes.md', session: 'ada' }), /no shared draft/);
  await assert.rejects(drafts.open(url, { file: '../outside.md', session: 'ada' }), /no shared draft/);
  await assert.rejects(drafts.change(url, { file: 'content.md', rev: 0, splices: [{ at: 0, remove: 0, insert: 'x' }], session: 'agent:main' }), /session/);
  const a = await drafts.change(url, { file: 'content.md', session: 'ada', id: 'a1', rev: 0, splices: [{ at: 4, remove: 3, insert: '2' }] });
  assert.deepEqual([a.rev, a.results, a.splices.length, a.dirty], [1, ['made'], 1, true]);
  const b = await drafts.change(url, { file: 'content.md', session: 'ben', id: 'b1', rev: 0, splices: [{ at: 21, remove: 4, insert: '5' }] });
  assert.deepEqual(b.splices.map(e => [e.rev, e.by, e.at]), [[1, 'ada', 4], [2, 'ben', 19]], 'Ben is sent what he had not seen, then his own change as it was made');
  const poll = await drafts.poll(url, { file: 'content.md', session: 'ada', rev: 1 });
  assert.deepEqual(poll.splices.map(e => e.by), ['ben']); assert.equal(poll.others, 1);
  // A revision the server cannot answer from gets the whole text instead.
  assert.equal((await drafts.poll(url, { file: 'content.md', session: 'ada', rev: 99 })).text, 'One 2 three.\n\nFour 5 six.\n');
  // A restart keeps the draft.
  const { config } = { config: drafts.config };
  const after = await new SharedDrafts(config, state).open(url, { file: 'content.md', session: 'cy' });
  assert.deepEqual([after.text, after.rev, after.epoch, after.dirty], ['One 2 three.\n\nFour 5 six.\n', 2, opened.epoch, true]);
});

test('saving writes the one draft the owner reviewed, then every session is on the new base', async t => {
  const { drafts, store, dir, config } = await site(t);
  const opened = await drafts.open(url, { file: 'content.md', session: 'ada' });
  await drafts.change(url, { file: 'content.md', session: 'ada', rev: 0, splices: [{ at: 4, remove: 3, insert: '2' }] });
  await drafts.change(url, { file: 'content.md', session: 'ben', rev: 1, splices: [{ at: 0, remove: 0, insert: '> ' }] });
  const files = { 'content.md': opened.base, 'notes.md': hash('Not live.\n') };
  // Ada reviewed revision 1; Ben has changed the draft since. Her save is refused, and nothing is written.
  await assert.rejects(drafts.save(store, { url, files, sources: { 'content.md': 'One 2 three.\n\nFour five six.\n' }, shared: { file: 'content.md', rev: 1 } }), /changed while you were reviewing/);
  assert.equal(await readFile(path.join(dir, 'content.md'), 'utf8'), TEXT);
  const text = '> One 2 three.\n\nFour five six.\n';
  const saved = await drafts.save(store, { url, files, sources: { 'content.md': text }, shared: { file: 'content.md', rev: 2 } });
  assert.deepEqual(saved.files, ['content.md']);
  assert.equal(await readFile(path.join(dir, 'content.md'), 'utf8'), text);
  const poll = await drafts.poll(url, { file: 'content.md', session: 'ben', rev: 2 });
  assert.deepEqual([poll.base, poll.dirty, poll.conflict, poll.splices.length, poll.baseRev], [hash(text), false, false, 0, 2]);
  // The file is then edited outside Copycat. With no draft, the page simply follows it.
  await writeFile(path.join(dir, 'content.md'), 'Rewritten.\n'); await utimes(path.join(dir, 'content.md'), new Date(), new Date(Date.now() + 5000));
  const followed = await drafts.poll(url, { file: 'content.md', session: 'ben', rev: 2 });
  assert.deepEqual([followed.base, followed.conflict, followed.splices.map(e => e.by)], [hash('Rewritten.\n'), false, ['disk']]);
  // With a draft, the draft is kept and the conflict reported until the owner discards it.
  await drafts.change(url, { file: 'content.md', session: 'ben', rev: followed.rev, splices: [{ at: 0, remove: 0, insert: 'Mine. ' }] });
  await writeFile(path.join(dir, 'content.md'), 'Rewritten again.\n'); await utimes(path.join(dir, 'content.md'), new Date(), new Date(Date.now() + 9000));
  const clash = await drafts.poll(url, { file: 'content.md', session: 'ada', rev: followed.rev + 1 });
  assert.deepEqual([clash.conflict, clash.base, clash.dirty], [true, hash('Rewritten.\n'), true]);
  assert.equal(drafts.peek(pageKey(config.pages[0]), 'content.md').text, 'Mine. Rewritten.\n');
  await assert.rejects(drafts.save(store, { url, files: { ...files, 'content.md': clash.base }, sources: { 'content.md': 'Mine. Rewritten.\n' }, shared: { file: 'content.md', rev: clash.rev } }), /source changed/);
  const dropped = await drafts.discard(url, { file: 'content.md', session: 'ada', rev: clash.rev });
  assert.deepEqual([dropped.conflict, dropped.dirty, dropped.base, dropped.splices.length], [false, false, hash('Rewritten again.\n'), 1]);
  // A save that did not come from the draft (an older editor) moves the file under it: same rule.
  await drafts.change(url, { file: 'content.md', session: 'ben', rev: dropped.rev, splices: [{ at: 0, remove: 0, insert: 'Draft. ' }] });
  await drafts.save(store, { url, files: { ...files, 'content.md': dropped.base }, sources: { 'content.md': 'Saved by an older editor.\n' } });
  assert.equal((await drafts.poll(url, { file: 'content.md', session: 'ben', rev: dropped.rev + 1 })).conflict, true);
});

// A live request held open as if the agent were at work on it, so the agent's command can be
// called. `finish` lets it end and waits for the conversation to reach the disk.
async function working(chat, url) {
  let end; chat.runLive = () => new Promise(resolve => { end = resolve; });
  const turn = await chat.send(url, { message: 'Work on this.' });
  return { turn, finish: async () => { end({ message: 'Done.' }); while (turn.status === 'running') await new Promise(r => setTimeout(r, 5)); await chat.store.flush(); } };
}

test('an agent’s edit is one splice into the shared draft, made once and read back at once', async t => {
  const { drafts, store, state, key } = await site(t, { agent: { preset: 'command', command: [process.execPath, '-e', ''], timeout: 30 }, chat: { appServer: ['/bin/false'], workspace: 'work' } });
  const chat = new Chat(new AgentRunner(store, state), state, null, null, drafts);
  const conversation = await chat.conversation(url);
  assert.equal(conversation.key, key);
  const { turn, finish } = await working(chat, url);
  await drafts.open(url, { file: 'content.md', session: 'ada' });
  // The owner types; a browser's whole-text post no longer touches a shared file.
  await drafts.change(url, { file: 'content.md', session: 'ada', rev: 0, splices: [{ at: 0, remove: 3, insert: 'Uno' }] });
  await chat.sync(url, { texts: { 'content.md': 'A stale copy from some browser.' } });
  assert.match((await chat.agent('show', { page: `${key}:main@1` })).files['content.md'], /^Uno two/);
  const made = await chat.agent('edit', { page: `${key}:main@1`, edits: [
    { file: 'content.md', find: 'Four five', replace: 'Four five and a half', reason: 'More' },
    { file: 'content.md', find: 'Uno two', replace: 'Uno, two', reason: 'Comma' },
    { file: 'content.md', find: 'One two', replace: 'x' }] });
  assert.deepEqual(made.results.map(r => r.split(':')[0]), ['made', 'made', 'not made']);
  const doc = drafts.peek(key, 'content.md');
  assert.equal(doc.text, 'Uno, two three.\n\nFour five and a half six.\n');
  // Each is the smallest splice, by the agent's lane; the proposal carries its revision and is applied.
  assert.deepEqual(doc.log.slice(1).map(e => [e.by, e.remove, e.insert]), [['agent:main', 0, 'and a half '], ['agent:main', 0, ',']]);
  assert.deepEqual(turn.proposals.map(p => [p.shared, p.rev, p.fate, p.auto]), [[true, 2, 'applied', true], [true, 3, 'applied', true]]);
  // A browser that had seen revision 1 receives both, once.
  assert.deepEqual((await drafts.poll(url, { file: 'content.md', session: 'ada', rev: 1 })).splices.map(e => e.rev), [2, 3]);
  // The owner undoes one: the agent hears so once. A second browser still saying "applied" does not revive it.
  await chat.sync(url, { seen: { [`${turn.id}:e1`]: 'undone' } });
  await chat.sync(url, { seen: { [`${turn.id}:e1`]: 'applied', [`${turn.id}:e0`]: 'stale' } });
  assert.deepEqual(turn.proposals.map(p => p.fate), ['applied', 'undone']);
  const notes = (await chat.agent('show', { page: `${key}:main@1` })).notes;
  assert.equal(notes.length, 1); assert.match(notes[0], /owner undid your edit “Comma”/);
  // A file with no shared draft still goes the old way: kept as the browser last sent it.
  await chat.sync(url, { texts: { 'notes.md': 'Not live, edited.\n' } });
  await chat.agent('edit', { page: `${key}:main@1`, edits: [{ file: 'notes.md', find: 'edited', replace: 'changed' }] });
  assert.equal((await chat.agent('show', { page: `${key}:main@1` })).files['notes.md'], 'Not live, changed.\n');
  assert.equal(turn.proposals.at(-1).shared, undefined);
  await finish();
});
