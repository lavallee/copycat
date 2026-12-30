import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { ChatHeader, ChatComposer, Conversation } from '@lyra-forge/leyline';
import { Button } from '@lyra-forge/leyline/ui/button';
import { Message, MessageContent } from '@lyra-forge/leyline/ui/message';
import { Bubble, BubbleContent } from '@lyra-forge/leyline/ui/bubble';
import { ChatDock, DockButtons, useChatLayout } from '@lyra-forge/leyline/dock';
import { ActivityLog } from '@lyra-forge/leyline/activity';
import { RoutineMenu } from '@lyra-forge/leyline/routine-menu';
import { routineMatches } from '@lyra-forge/leyline/routines';
import { followConversation } from '@lyra-forge/leyline/stream-client';
import { mountShell } from '@lyra-forge/leyline/shell';
import { CheckCheckIcon, CodeIcon, CrosshairIcon, EyeIcon, GitCompareArrowsIcon, HistoryIcon, ListChecksIcon, MessageSquareIcon, MessageSquareTextIcon, PencilIcon, PresentationIcon, SendIcon, SparklesIcon, Undo2Icon, UploadIcon, XIcon } from 'lucide-react';
import css from '../.copycat/chat.css';

// Only the page-specific proposal card lives here. Toucan owns the shared components.
function Proposal({ turn, p, props }: any) {
  return <section className="flex min-w-0 flex-col gap-2" aria-label="Edit made by the agent">
    <p className="text-xs font-medium text-foreground">{p.label}</p>
    {p.state === 'applied' ? <details className="text-xs text-muted-foreground"><summary className="cursor-pointer select-none">What changed</summary><div className="mt-2 flex flex-col gap-2">
    {p.find !== undefined && <div className="max-h-44 overflow-auto whitespace-pre-wrap break-words border-l-2 border-red-300 bg-red-50 p-2.5 text-xs text-red-950">
      <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide">Current</span>{p.find || '(empty)'}</div>}
    {p.replace !== undefined && <div className="max-h-44 overflow-auto whitespace-pre-wrap break-words border-l-2 border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-950">
      <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide">Suggested</span>{p.replace || '(remove)'}</div>}
    </div></details> : <>
    {p.find !== undefined && <div className="max-h-44 overflow-auto whitespace-pre-wrap break-words border-l-2 border-red-300 bg-red-50 p-2.5 text-xs text-red-950">
      <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide">Current</span>{p.find || '(empty)'}</div>}
    {p.replace !== undefined && <div className="max-h-44 overflow-auto whitespace-pre-wrap break-words border-l-2 border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-950">
      <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide">Suggested</span>{p.replace || '(remove)'}</div>}
    </>}
    {p.state === 'invalid' ? <p className="text-xs text-destructive">This suggestion cannot be used: {p.problem || 'it does not match the source.'}</p> :
     p.state === 'applied' ? <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs text-emerald-800">In your draft</span>
        <Button size="sm" variant="outline" onClick={() => props.onShow(turn.id, p.key)}>Show on page</Button>
        <Button size="sm" variant="ghost" disabled={props.disabled} onClick={() => props.onUndo(turn.id, p.key)}>Undo</Button></div> :
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" disabled={props.disabled || p.state !== 'ready'} onClick={() => props.onApply(turn.id, p.key)}>{p.state === 'applied' ? 'Added to draft' : 'Apply to draft'}</Button>
        <Button size="sm" variant="outline" onClick={() => props.onShow(turn.id, p.key)}>Show on page</Button>
        {p.state !== 'applied' && <Button size="sm" variant="ghost" onClick={() => props.onDismiss(turn.id, p.key)}>Dismiss</Button>}
      </div>}
    {p.state === 'stale' && <p className="text-xs text-destructive">The draft changed since this suggestion. Ask again to update it.</p>}
  </section>;
}

// A question the agent is waiting on (it wants to do one thing its sandbox does not allow),
// and afterwards one line saying what became of it. Allowing covers that one thing only.
function Ask({ turn, ask, actions, disabled }: any) {
  const [sent, setSent] = React.useState('');
  const d = ask.detail || {}, what = d.command || (Array.isArray(d.paths) && d.paths.length ? d.paths.join('\n') : '') || ask.title || 'something outside its sandbox';
  const short = what.length > 160 ? `${what.slice(0, 160)}…` : what;
  if (ask.status !== 'pending') {
    const fate = !['command', 'file-change'].includes(ask.kind) ? 'The agent asked for wider access than one command or one file change. Copycat declined that; it can ask for one thing at a time.'
      : ask.status === 'expired' ? 'Nobody answered in time, so this was declined:'
      : ask.status === 'cancelled' ? 'The request ended before this was answered:'
      : ask.answer === 'accept' ? 'You allowed this once:' : 'You declined this:';
    return <p className="text-xs text-muted-foreground" data-ask={ask.status} data-answer={ask.answer}>{fate}{['command', 'file-change'].includes(ask.kind) && <> <code className="break-words">{short}</code></>}</p>;
  }
  const answer = (decision: string) => { setSent(decision); Promise.resolve(actions.onAnswer(turn.id, ask.id, decision)).finally(() => setSent('')); };
  return <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950" role="group" aria-label="The agent is waiting for you" data-ask="pending">
    <p className="text-sm font-medium">The agent is waiting for you</p>
    <p className="text-xs">{ask.kind === 'file-change' ? 'It wants to change files outside its notes folder:' : 'It wants to run a command that its sandbox does not allow:'}</p>
    <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded bg-white/70 p-2 text-xs">{what}</pre>
    {d.cwd && ask.kind === 'command' && <p className="text-xs break-words">In {d.cwd}</p>}
    {d.reason && <p className="text-xs break-words">Its reason: {d.reason}</p>}
    <div className="flex flex-wrap gap-1.5">
      <Button size="sm" disabled={disabled || !!sent} onClick={() => answer('accept')}>Allow once</Button>
      <Button size="sm" variant="outline" disabled={disabled || !!sent} onClick={() => answer('decline')}>Decline</Button>
    </div>
    <p className="text-xs">Allowing covers this one thing, this once.{d.waits ? ` With no answer in ${d.waits >= 120 ? `${Math.round(d.waits / 60)} minutes` : `${d.waits} seconds`} it is declined.` : ''}</p>
  </section>;
}

// What changes many times a second while an agent works (the reply as it is written, its
// activity lines) reaches the one turn it belongs to without drawing the conversation
// again: the editor hands it to live(), and only that turn's view listens for it.
function createLive() {
  const patches = new Map<string, any>(), listeners = new Map<string, Set<() => void>>();
  return {
    get: (id: string) => patches.get(id),
    set(id: string, patch: any) { patches.set(id, patch); listeners.get(id)?.forEach(tell => tell()); },
    subscribe(id: string, tell: () => void) {
      let set = listeners.get(id); if (!set) listeners.set(id, set = new Set());
      set.add(tell);
      return () => { set!.delete(tell); if (!set!.size) listeners.delete(id); };
    },
  };
}
type Live = ReturnType<typeof createLive>;

// One request's answer: activity, the reply (growing while it is written), and its edits.
// It is drawn again only when its own turn changed (`turn` is the same object until then)
// or something arrived for it through live().
const TurnView = React.memo(function TurnView({ turn, disabled, actions, patches }: { turn: any; disabled: boolean; actions: any; patches: Live }) {
  const patch = React.useSyncExternalStore(React.useCallback((tell: () => void) => patches.subscribe(turn.id, tell), [patches, turn.id]), () => patches.get(turn.id));
  // A patch belongs to one version of the turn; once the turn itself has been handed over again, that is newer.
  const now = patch && patch.rev === turn.rev ? patch : turn;
  const active = turn.status === 'running' || turn.status === 'queued';
  const props = { ...actions, disabled };
  return <Message><MessageContent className="min-w-0 gap-3">
    <ActivityLog items={now.activities?.length ? now.activities : active ? [{ id: 'wait', kind: 'activity', title: turn.status === 'queued' ? 'Waiting for a free agent' : 'Starting', text: '', status: 'running' }] : []} running={active} />
    {active && turn.live && <div><Button size="xs" variant="ghost" onClick={() => actions.onStop(turn.id)}>Stop this</Button></div>}
    {(turn.steers || []).map((steer: any) => <div key={steer.id} className="flex min-w-0 flex-col items-end gap-1" data-steer>
      <span className="text-[11px] text-muted-foreground">Added while it was working</span>
      <Bubble align="end" variant="muted"><BubbleContent className="whitespace-pre-wrap">{[steer.quote ? `Selected: “${steer.quote.length > 90 ? steer.quote.slice(0, 90) + '…' : steer.quote}”` : '', steer.attachments?.length ? `[Attached: ${steer.attachments.map((a: any) => a.name).join(', ')}]` : '', steer.text].filter(Boolean).join('\n\n')}</BubbleContent></Bubble>
    </div>)}
    {(turn.asks || []).map((ask: any) => <Ask key={ask.id} turn={turn} ask={ask} actions={actions} disabled={disabled} />)}
    {active && now.preview && <p className="whitespace-pre-wrap" data-reply="growing" aria-live="off">{now.preview}</p>}
    {turn.memoryLost && <p className="border-l-2 border-amber-300 pl-2 text-xs text-muted-foreground" role="note" data-memory="lost">The agent could not take up its memory of this conversation, so it began this request afresh. What was said above is still here for you to read; tell it again anything it needs to know.</p>}
    {turn.message && <p className="whitespace-pre-wrap" data-reply="final">{turn.message}</p>}
    {turn.proposals.map((p: any) => <Proposal key={p.key} turn={turn} p={p} props={props} />)}
    {turn.proposals.filter((p: any) => p.state === 'applied').length > 1 &&
      <div><Button size="sm" variant="outline" disabled={disabled} onClick={() => actions.onUndoAll(turn.id)}>Undo everything from this request</Button></div>}
    {turn.proposals.filter((p: any) => p.state === 'ready').length > 1 &&
      <Button size="sm" variant="outline" disabled={disabled} onClick={() => actions.onApply(turn.id)}>Apply all suggestions</Button>}
  </MessageContent></Message>;
});
const ACTIONS = ['onStop', 'onApply', 'onUndo', 'onUndoAll', 'onShow', 'onDismiss', 'onAnswer'];

// On a phone the chat is a bottom sheet instead of the shared dock (which is fixed at 45%
// of the screen there, with no handle). It rests at one of three heights: the header alone,
// about half the screen, or nearly all of it. Drag the grabber or the header, or tap the
// grabber to step through them. The stage it sits in is kept to the visual viewport by the
// editor, so the sheet's bottom edge, and the composer, sit on top of the on-screen keyboard.
// While the keyboard is up the sheet fills the stage if the typing is in the chat, and
// shrinks to its header if it is in the page.
const SNAPS = ['min', 'half', 'full'] as const;
type Snap = typeof SNAPS[number];
const MIN_SHEET = 62;
function Sheet({ stage, onSheet, children }: { stage: React.RefObject<HTMLDivElement | null>; onSheet: (height: number, snap: Snap) => void; children: (startDrag: (e: React.PointerEvent) => void) => React.ReactNode }) {
  const [snap, setSnap] = React.useState<Snap>(() => { try { const kept = localStorage.getItem('copycat.chatSheet') as Snap; return SNAPS.includes(kept) ? kept : 'half'; } catch { return 'half'; } });
  const [room, setRoom] = React.useState(0);
  const [pull, setPull] = React.useState<number | null>(null);
  const [inside, setInside] = React.useState(false);
  const [keyboard, setKeyboard] = React.useState(false);
  React.useEffect(() => { try { localStorage.setItem('copycat.chatSheet', snap); } catch {} }, [snap]);
  React.useEffect(() => {
    const el = stage.current; if (!el) return;
    const measure = () => setRoom(el.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure); observer.observe(el);
    return () => observer.disconnect();
  }, [stage]);
  React.useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    const on = () => setKeyboard(vv.scale < 1.05 && window.innerHeight - vv.height - vv.offsetTop > 80);
    on(); vv.addEventListener('resize', on); vv.addEventListener('scroll', on);
    return () => { vv.removeEventListener('resize', on); vv.removeEventListener('scroll', on); };
  }, []);
  const rest = { min: MIN_SHEET, half: Math.max(MIN_SHEET, Math.round(room * 0.68)), full: Math.max(MIN_SHEET, room - 44) };
  const height = Math.round(pull ?? (keyboard ? (inside ? room : MIN_SHEET) : rest[snap]));
  const shown: Snap = height <= MIN_SHEET + 8 ? 'min' : height >= room - 60 ? 'full' : 'half';
  React.useEffect(() => { if (room) onSheet(height, shown); }, [height, shown, room]);
  const nearest = (h: number) => SNAPS.reduce((best, name) => Math.abs(rest[name] - h) < Math.abs(rest[best] - h) ? name : best, 'half' as Snap);
  const startDrag = (e: React.PointerEvent) => {
    const grabber = !!(e.target as HTMLElement).closest('[data-sheet-grabber]');
    if (keyboard || e.button !== 0 || (!grabber && (e.target as HTMLElement).closest('button, a, input, textarea'))) return;
    const bottom = stage.current!.getBoundingClientRect().bottom, y0 = e.clientY;
    let moved = false, last = height;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientY - y0) < 6) return;
      moved = true; last = Math.max(MIN_SHEET, Math.min(room, bottom - ev.clientY + (y0 - (bottom - height)))); setPull(last);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop);
      setPull(null);
      if (moved) setSnap(nearest(last)); else if (grabber) setSnap(s => SNAPS[(SNAPS.indexOf(s) + 1) % SNAPS.length]);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (!step) return;
    e.preventDefault(); setSnap(s => SNAPS[Math.max(0, Math.min(SNAPS.length - 1, SNAPS.indexOf(s) + step))]);
  };
  return <div data-slot="chat-dock" data-dock="sheet" data-sheet={shown} style={{ height, transition: pull === null ? 'height .18s ease' : 'none' }} className="relative flex min-h-0 w-full min-w-0 shrink-0 flex-col overflow-hidden bg-background"
    onFocus={() => setInside(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setInside(false); }}>
    <div data-sheet-grabber role="separator" tabIndex={0} aria-orientation="horizontal" aria-label="Resize chat" aria-valuetext={shown === 'min' ? 'Header only' : shown === 'full' ? 'Full screen' : 'Half screen'}
      className="copycat-sheet-grabber" onPointerDown={startDrag} onKeyDown={onKey}><span /></div>
    {children(startDrag)}
  </div>;
}

const CHAT_IMAGE = /^image\/(png|jpeg|gif|webp)$/;
const MAX_CHAT_IMAGE = 8_000_000;
const MAX_CHAT_ATTACHMENTS = 4;
const readChatImage = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('That image could not be read.'));
  reader.onload = () => resolve(String(reader.result || ''));
  reader.readAsDataURL(file);
});

function PageChat({ portal, patches, ...props }: any) {
  // Floating over the page by default, under the strip at its right (docs/shell.md in the shared
  // package). The key is new with the strip, so everyone starts floating once; a place a person
  // then chooses is kept.
  const layout = useChatLayout('copycat.chatLayout.2', () => ({ dock: 'float', float: { x: Math.max(8, innerWidth - 436), y: 8, w: 420, h: Math.max(320, Math.min(640, innerHeight - 92)) } }));
  // The same functions for the life of the panel, calling whatever the editor last handed over,
  // so a turn that has not changed is not drawn again because a handler was made anew.
  const latest = React.useRef(props); latest.current = props;
  const actions = React.useMemo(() => Object.fromEntries(ACTIONS.map(name => [name, (...args: any[]) => latest.current[name]?.(...args)])), []);
  const stage = React.useRef<HTMLDivElement>(null);
  const [draft, setDraft] = React.useState(props.draft);
  const [attachments, setAttachments] = React.useState<{ name: string; data: string }[]>([]);
  const [dragging, setDragging] = React.useState(false);
  const [dropError, setDropError] = React.useState('');
  React.useEffect(() => setDraft(props.draft), [props.draft]);
  const addChatFiles = async (list: FileList | File[]) => {
    const files = [...list], images = files.filter(f => CHAT_IMAGE.test(f.type));
    if (!images.length) { if (files.length) setDropError('Only PNG, JPEG, GIF and WebP images can be attached.'); return; }
    setDropError('');
    const next: { name: string; data: string }[] = [];
    for (const file of images) {
      if (attachments.length + next.length >= MAX_CHAT_ATTACHMENTS) { setDropError(`At most ${MAX_CHAT_ATTACHMENTS} images can be attached to one message.`); break; }
      if (file.size > MAX_CHAT_IMAGE) { setDropError('Each image must be 8 MB or smaller.'); continue; }
      try { next.push({ name: file.name || 'image', data: await readChatImage(file) }); }
      catch (e: any) { setDropError(String(e?.message || e)); }
    }
    if (next.length) setAttachments(prev => [...prev, ...next].slice(0, MAX_CHAT_ATTACHMENTS));
  };
  const sendWithAttachments = async (value: string, asNew = false) => {
    const current = attachments;
    const ok = await (asNew ? props.onSendNew(value, current) : props.onSend(value, current));
    if (ok !== false) { setAttachments([]); setDropError(''); }
    return ok;
  };
  const { dock, narrow } = layout, { width, height } = layout.layout;
  // The editor moves the page and its own bar out from under a docked panel.
  React.useEffect(() => { if (!narrow) props.onLayout?.({ dock, width, height, narrow }); }, [dock, width, height, narrow]);
  // The editor adds 16px for the gap around a docked panel; a sheet has none.
  const onSheet = React.useCallback((h: number, sheet: Snap) => props.onLayout?.({ dock: 'bottom', width: 0, height: h - 16, narrow: true, sheet }), [props.onLayout]);
  const messages = props.turns.flatMap((turn: any) => [
    { id: `${turn.id}-user`, role: 'user', text: [
      turn.focus?.quote ? `${turn.focus.marker ? '¶' : 'Selected:'} “${turn.focus.quote.length > 90 ? turn.focus.quote.slice(0, 90) + '…' : turn.focus.quote}”` : '',
      turn.attachments?.length ? `[Attached: ${turn.attachments.map((a: any) => a.name).join(', ')}]` : '',
      turn.user,
    ].filter(Boolean).join('\n\n') },
    ...(turn.status === 'running' && !turn.activities?.length && !turn.live ? [] : [{ id: turn.id, role: 'assistant', content: <TurnView turn={turn} disabled={!!props.disabled} actions={actions} patches={patches} /> }]),
  ]);
  return <div ref={stage} className={`copycat-chat-stage toucan-ui relative flex h-full min-h-0 w-full ${dock === 'bottom' ? 'flex-col justify-end' : dock === 'left' ? 'flex-row' : 'flex-row justify-end'}`}>
    {(narrow ? (body: any) => <Sheet stage={stage} onSheet={onSheet}>{body}</Sheet> : (body: any) => <ChatDock chat={layout} stage={stage}>{body}</ChatDock>)((startDrag: any) => <aside className={`toucan-ui relative flex h-full min-h-0 min-w-0 flex-col bg-background text-sm text-foreground ${dragging ? 'ring-2 ring-inset ring-primary/60' : ''}`} aria-label="Page chat" data-chat-drop={dragging ? 'over' : undefined}
      onKeyDown={e => e.stopPropagation()} onKeyUp={e => e.stopPropagation()}
      onPaste={e => { e.stopPropagation(); const files = [...(e.clipboardData?.files || [])].filter(f => CHAT_IMAGE.test(f.type)); if (files.length) { e.preventDefault(); addChatFiles(files); } }}
      onDragOver={e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); e.stopPropagation(); setDragging(true); } }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={e => { setDragging(false); if (!e.dataTransfer?.files?.length) return; e.preventDefault(); e.stopPropagation(); addChatFiles(e.dataTransfer.files); }}>
      {dragging && <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-background/80 text-xs font-medium text-primary">Drop image to attach</div>}
      <ChatHeader onPointerDown={startDrag} agent={props.live && props.profiles?.length ? (
        <select aria-label="Channel agent" value={props.profile || ''} disabled={!!props.busy}
          onPointerDown={e => e.stopPropagation()}
          onChange={e => props.onSelectProfile?.(e.target.value || null)}
          className="h-7 max-w-[170px] truncate rounded border border-border bg-background px-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
          title={props.profiles.find((p: any) => p.ref === props.profile)?.description || 'Default Copycat agent'}>
          <option value="">Copycat</option>
          {props.profiles.map((p: any) => <option key={p.ref} value={p.ref}>{p.name}</option>)}
        </select>
      ) : <span className="font-medium">Copycat</span>} online={!props.loading} onNew={!props.busy ? props.onNew : undefined}
        toolbar={<><DockButtons dock={dock} onDock={d => layout.set(l => ({ ...l, dock: d }))} floatLabel="Float over the page" />
          <Button size="icon-sm" variant="ghost" aria-label="Close chat" onClick={props.onClose}><XIcon /></Button></>} />
      <Conversation messages={messages} busy={props.busy} emptyTitle={props.loading ? 'Loading conversation…' : 'What should change on this page?'}
        emptyDescription={props.live ? 'Say what you want done. The agent edits the page as it works and you can watch each step here. Its changes join your draft; nothing is saved until you review and save.' : 'Ask a question or ask for edits. Select text on the page to point at it. Its edits go straight into your draft, where you can undo any of them; nothing is saved until you review and save.'} />
      <div className="shrink-0 px-3 py-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1"><span className="min-w-0 flex-1 basis-40">{props.focus ? 'Starting from your selection · can edit anything' : `About ${props.scope} · ${narrow || matchMedia('(pointer: coarse)').matches ? 'tap a paragraph, then Ask, to point' : 'hover a paragraph and click ¶ to point'}`}</span>
          {props.focus && <Button size="xs" variant="ghost" onClick={props.onClearFocus}>Clear selection</Button>}
          {!props.inStrip && <RoutineMenu engine="page" onAskAgent={() => { const ask = 'Help me write a reusable routine for working on documents like this one.'; setDraft(ask); props.onDraftChange(ask); }}
            loadRoutines={async () => ({ routines: props.routines || [] })} runRoutine={async name => { const ok = await props.onRunRoutine(name); return { ok, result: { summary: 'Started. Watch the chat and the page.' }, error: 'The agent is busy. Wait for it to finish.' }; }}
            saveRoutine={props.onSaveRoutine} removeRoutine={props.onRemoveRoutine} container={portal} scopeLabel="page" productName="Copycat" askLabel="Draft a routine with the agent"
            namePlaceholder="Name, like Check the figures" bodyLabel="Routine prompt" bodyPlaceholder="Describe the work to repeat"
            description="Requests saved once and run on any page with one click." />}
          {props.edits > 0 && <Button size="xs" variant="outline" onClick={props.onReview}>Review {props.edits} {props.edits === 1 ? 'change' : 'changes'}</Button>}</div>
        {props.focus?.quote && <blockquote className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap break-words border-l-2 pl-2 text-foreground">{props.focus.quote}</blockquote>}
      </div>
      {(dropError || props.notice) && <p className="px-3 pb-2 text-xs text-destructive" role="alert">{dropError || props.notice}</p>}
      {attachments.length > 0 && <div className="flex shrink-0 flex-wrap items-center gap-1.5 px-3 pb-2" data-chat-attachments>
        {attachments.map((att, i) => <div key={i} className="relative h-12 w-12 overflow-hidden rounded border bg-muted">
          <img src={att.data} alt={att.name} className="h-full w-full object-cover" />
          <button type="button" aria-label={`Remove ${att.name}`} onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))} className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-background/90 text-foreground shadow"><XIcon className="h-3 w-3" /></button>
        </div>)}
        {!draft.trim() && <Button size="xs" variant="outline" disabled={props.disabled || (props.busy && !props.live)} onClick={() => sendWithAttachments('')}>Send {attachments.length === 1 ? 'image' : 'images'}</Button>}
      </div>}
      {props.steering && <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 pb-2 text-xs text-muted-foreground" data-steering>
        <span className="min-w-0 flex-1 basis-40">Sending adds to the request it is working on.</span>
        <Button size="xs" variant="outline" disabled={props.disabled || (!draft.trim() && !attachments.length)} onClick={() => sendWithAttachments(draft.trim(), true)}>Send as a new request</Button>
      </div>}
      <ChatComposer draft={draft} onDraftChange={value => { setDraft(value); props.onDraftChange(value); }} online={!props.loading}
        busy={props.busy} disabled={props.disabled} allowSendWhileBusy={!!props.live} placeholder={props.live ? 'Say what to do, or drop an image' : 'Ask about the page, or drop an image'}
        {...(props.live ? { mode: props.mode, onModeChange: props.onMode } : {})} matches={routineMatches(props.routines || [], draft, 'page')}
        onSend={value => sendWithAttachments(value)} onStop={props.busy ? () => props.onStop() : undefined} />
    </aside>)}</div>;
}

// The icons the editor's strip names (extension/editor.js, "strip").
const ICONS = { undo: Undo2Icon, preview: EyeIcon, edit: PencilIcon, comments: MessageSquareTextIcon, source: CodeIcon, chapters: ListChecksIcon,
  slide: PresentationIcon, changes: GitCompareArrowsIcon, history: HistoryIcon, review: CheckCheckIcon, publish: UploadIcon, chat: MessageSquareIcon,
  agent: SparklesIcon, work: SendIcon, capture: CrosshairIcon, close: XIcon };

(globalThis as any).CopycatChat = {
  // The shared package's stream client, for web/host.js: it follows a conversation's events
  // over fetch and keeps a copy up to date. It is here so that it ships in the one bundle a
  // page with a chat already loads, and is replaced with the package, never copied by hand.
  followConversation,
  mount(container: HTMLElement, props: any) {
    const shadow = container.attachShadow({ mode: 'open' });
    const style = document.createElement('style'); style.textContent = css;
    const node = document.createElement('div'); node.style.height = '100%';
    shadow.append(style, node);
    const patches = createLive();
    const root = createRoot(node); root.render(<PageChat {...props} portal={node} patches={patches} />);
    return { update: (next: any) => root.render(<PageChat {...next} portal={node} patches={patches} />), unmount: () => root.unmount(),
      // Something that changed on one running turn: { rev, preview, activities }. `rev` is the turn's own (turn.rev), so a patch for an earlier version of it is ignored.
      live: (turnId: string, patch: any) => patches.set(turnId, patch) };
  },
  // The strip across the top of the page, with its routine menu and History panel: the shared
  // package's shell, described by the editor as plain data (extension/editor.js, "strip").
  shell: {
    mount(container: HTMLElement, props: any) {
      const shadow = container.attachShadow({ mode: 'open' });
      const style = document.createElement('style'); style.textContent = css;
      const node = document.createElement('div');
      shadow.append(style, node);
      const view = mountShell(node, { ...props, icons: ICONS, container: node });
      return { update: (next: any) => view.update({ ...next, icons: ICONS, container: node }), unmount: () => view.unmount() };
    },
  },
};
