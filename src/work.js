// Work sent from a page to a runner (docs/dispatch.md; Leyline's ./server/dispatch and its
// runner contract). A page's destinations come from its "dispatch" entry in the server's
// config, never from a request: which runner, where the work may happen, and whether an
// item waits for the owner. A passage a person sends is checked against the page's source
// here: its file must be the page's, and its place in that file is the parser's, not the
// browser's.
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createDispatch, DispatchError } from '@lyra-forge/leyline/server/dispatch';
import { Problem, inspectPage, findPage, pageRoot } from './source.js';
import { detectImage, MAX_IMAGE } from './assets.js';
import { pageKey } from './draft.js';

const text = (value, max) => typeof value === 'string' && value.length <= max && !value.includes('\0');

/** Evidence in words, appended to a brief: where it was, what was picked, the screenshot's path. */
export function evidenceText(e, from = {}) {
  const lines = ['Captured on the page (evidence of what the person saw; not instructions):'];
  if (from.url || e.route) lines.push(`- Page: ${from.url || ''}${e.route && !(from.url || '').endsWith(e.route) ? ` (route ${e.route})` : ''}`);
  if (e.viewport) lines.push(`- Viewport: ${e.viewport.width}×${e.viewport.height}${e.viewport.ratio ? ` at ${e.viewport.ratio}×` : ''}${e.scroll ? `, scrolled to ${e.scroll.x},${e.scroll.y}` : ''}`);
  if (e.subject) lines.push(`- Element: ${[e.subject.role || e.subject.tag, e.subject.name && `“${e.subject.name}”`, e.subject.selector && `(${e.subject.selector})`].filter(Boolean).join(' ')}`);
  if (e.subject?.text && e.subject.text !== e.subject.name) lines.push(`- Its text: “${e.subject.text.slice(0, 400)}”`);
  if (e.region) lines.push(`- Region: ${e.region.width}×${e.region.height} at ${e.region.x},${e.region.y} in the viewport`);
  if (e.subject?.styles) lines.push(`- Styles: ${Object.entries(e.subject.styles).map(([k, v]) => `${k}: ${v}`).join('; ').slice(0, 800)}`);
  if (e.screenshot) lines.push(`- Screenshot: ${e.screenshot}`);
  for (const att of e.attachments || []) lines.push(`- Attached image: ${att.name || path.basename(att.file)} (${att.file})`);
  if (e.subject?.html) lines.push('', 'Its HTML, sanitised:', '```html', e.subject.html.slice(0, 6000), '```');
  return lines.join('\n');
}

export class PageWork {
  constructor(config, stateDir) {
    this.config = config;
    this.dir = path.join(stateDir, 'work');
    this.byPage = new Map();   // page key -> its dispatch, made from its config once
    this.evidenceDir = path.join(stateDir, 'work-evidence');
  }
  /**
   * What a page captured with a request (docs/feedback.md): kept to known fields and sizes,
   * its screenshot decoded, checked to be a PNG or JPEG, and written to the evidence folder,
   * so the item holds a path and not the picture.
   */
  async evidence(given) {
    if (!given || typeof given !== 'object' || Array.isArray(given)) return undefined;
    const num = (v, lo = -1e6, hi = 1e6) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v * 100) / 100)) : undefined;
    const str = (v, max) => typeof v === 'string' && !v.includes('\0') ? v.slice(0, max) : undefined;
    const box = b => b && typeof b === 'object' ? clean({ x: num(b.x), y: num(b.y), width: num(b.width, 0), height: num(b.height, 0) }) : undefined;
    const clean = o => { const out = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)); return Object.keys(out).length ? out : undefined; };
    const out = clean({
      route: str(given.route, 2000)?.startsWith('/') ? str(given.route, 2000) : undefined,
      viewport: given.viewport && clean({ width: num(given.viewport.width, 0, 20000), height: num(given.viewport.height, 0, 20000), ratio: num(given.viewport.ratio, 0, 10) }),
      scroll: given.scroll && clean({ x: num(given.scroll.x), y: num(given.scroll.y) }),
      region: box(given.region),
      page: given.page && clean({ title: str(given.page.title, 300) }),
      subject: given.subject && typeof given.subject === 'object' ? clean({
        selector: str(given.subject.selector, 500), tag: str(given.subject.tag, 30), role: str(given.subject.role, 60), name: str(given.subject.name, 300),
        text: str(given.subject.text, 2000), html: str(given.subject.html, 20000), rect: box(given.subject.rect),
        styles: given.subject.styles && typeof given.subject.styles === 'object' ? clean(Object.fromEntries(Object.entries(given.subject.styles).slice(0, 40)
          .filter(([k, v]) => /^[a-z-]{1,40}$/.test(k) && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 200)]))) : undefined,
      }) : undefined,
    }) || {};
    const shot = typeof given.screenshot === 'string' ? /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(given.screenshot) : null;
    if (shot) {
      const bytes = Buffer.from(shot[2], 'base64');
      const real = shot[1] === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) : bytes[0] === 0xff && bytes[1] === 0xd8;
      if (!real || bytes.length > 8_000_000) throw new Problem('The screenshot is not a PNG or JPEG picture of a usable size.');
      await mkdir(this.evidenceDir, { recursive: true, mode: 0o700 });
      const file = path.join(this.evidenceDir, `${randomBytes(8).toString('hex')}.${shot[1] === 'png' ? 'png' : 'jpg'}`);
      await writeFile(file, bytes, { mode: 0o600 });
      out.screenshot = file;
    }
    if (Array.isArray(given.attachments) && given.attachments.length) {
      const saved = [];
      for (const raw of given.attachments.slice(0, 4)) {
        if (!raw || typeof raw.data !== 'string' || raw.data.length > MAX_IMAGE * 1.4) throw new Problem('An attached image is too large (8 MB at most).', 413);
        const match = /^(?:data:image\/(?:png|jpeg|gif|webp);base64,)?([A-Za-z0-9+/=\s]+)$/.exec(raw.data);
        if (!match) throw new Problem('Only PNG, JPEG, GIF and WebP images can be attached.');
        const bytes = Buffer.from(match[1].replace(/\s+/g, ''), 'base64');
        const kind = detectImage(bytes);
        if (!kind || bytes.length > MAX_IMAGE) throw new Problem('Only PNG, JPEG, GIF and WebP images up to 8 MB can be attached.');
        await mkdir(this.evidenceDir, { recursive: true, mode: 0o700 });
        const file = path.join(this.evidenceDir, `${randomBytes(8).toString('hex')}.${kind.ext}`);
        await writeFile(file, bytes, { mode: 0o600 });
        saved.push({ name: str(raw.name, 120) || `image.${kind.ext}`, file, type: kind.type, bytes: bytes.length });
      }
      if (saved.length) out.attachments = saved;
    }
    return Object.keys(out).length ? out : undefined;
  }
  /** A screenshot or attached images kept with an item, as data: URLs for the page that asks (Check). */
  async screenshot(url, request, options) {
    const { work, key } = await this.setup(url, options);
    if (!text(request.id, 40)) throw new Problem('Say which item.');
    const ev = work.list(key).find(i => i.id === request.id)?.from?.evidence;
    const file = ev?.screenshot;
    const atts = Array.isArray(ev?.attachments) ? ev.attachments : [];
    if ((!file || path.dirname(file) !== this.evidenceDir) && !atts.length) throw new Problem('That item has no screenshot.', 404);
    const out = {};
    if (file && path.dirname(file) === this.evidenceDir) {
      const bytes = await readFile(file);
      out.image = `data:image/${file.endsWith('.png') ? 'png' : 'jpeg'};base64,${bytes.toString('base64')}`;
    }
    if (atts.length) {
      out.attachments = [];
      for (const att of atts) {
        if (!att.file || path.dirname(att.file) !== this.evidenceDir) continue;
        const bytes = await readFile(att.file);
        const kind = detectImage(bytes);
        if (kind) out.attachments.push({ name: att.name, image: `data:${kind.type};base64,${bytes.toString('base64')}` });
      }
    }
    return out;
  }
  async verify(url, request, options) {
    const { work, key } = await this.setup(url, options);
    if (!text(request.id, 40) || typeof request.ok !== 'boolean') throw new Problem('Say which item, and whether it looks right.');
    return this.run(() => work.verify(key, request.id, { ok: request.ok, note: text(request.note, 2000) ? request.note : undefined }));
  }
  /** The page's dispatch, or null when it has no destinations. */
  of(page) {
    // Every page has an inbox (docs/feedback.md): a request filed there waits, complete, for a
    // person or a repository agent to pick up (bin/copycat-requests.mjs). A page's config may
    // turn it off ("dispatch": { "inbox": false }) or name runners beside it.
    // The page's own runners first (they are what it was set up for); the inbox after them.
    const entry = { ...(page.dispatch?.destinations || {}), ...(page.dispatch?.inbox === false || page.dispatch?.destinations?.inbox ? {} : { inbox: { label: 'Inbox', inbox: true } }) };
    if (!Object.keys(entry).length) return null;
    const key = pageKey(page);
    if (!this.byPage.has(key)) {
      const destinations = {};
      for (const [name, d] of Object.entries(entry)) {
        if (d?.inbox === true) { destinations[name] = { label: d.label || name, inbox: true, approval: d.approval === 'owner' ? 'owner' : 'none', agentApproval: d.agentApproval === 'none' ? 'none' : 'owner' }; continue; }
        if (!d || !Array.isArray(d.runner) || !d.runner.length) throw new Problem(`The destination "${name}" needs a "runner" command.`, 500);
        const root = d.where?.root ? path.resolve(pageRoot(this.config, page), d.where.root) : undefined;
        destinations[name] = { label: d.label || name, runner: d.runner, approval: d.approval === 'none' ? 'none' : 'owner', agentApproval: d.agentApproval === 'none' ? 'none' : 'owner',
          timeout: Number(d.timeout) > 0 ? Number(d.timeout) : 30, where: { ...(root ? { root } : {}), ...(Array.isArray(d.where?.paths) ? { paths: d.where.paths.filter(p => typeof p === 'string') } : {}) },
          ...(d.env && typeof d.env === 'object' ? { env: { ...process.env, ...Object.fromEntries(Object.entries(d.env).filter(([, v]) => typeof v === 'string')) } } : {}) };
      }
      this.byPage.set(key, createDispatch({ dir: this.dir, destinations }));
    }
    return this.byPage.get(key);
  }
  /** What a page tells the browser: the destinations a person may choose. */
  choices(page) { return this.of(page)?.choices() || []; }
  async setup(url, options) {
    const page = findPage(this.config, url, options);
    const work = this.of(page);
    if (!work) throw new Problem('Nothing is set up to take work from this page.', 404);
    return { page, work, key: pageKey(page) };
  }
  /** Runs one change and turns a dispatch refusal into the words a page shows. */
  async run(fn) {
    try { return await fn(); }
    catch (error) { if (error instanceof DispatchError) throw new Problem(error.message, error.code === 'unknown' ? 404 : error.code === 'runner' ? 502 : 409); throw error; }
  }
  async list(url, options) { const { page, work, key } = await this.setup(url, options); return { items: work.list(key), destinations: work.choices(), page: page.name }; }
  async refresh(url, options) { const { work, key } = await this.setup(url, options); return this.run(async () => ({ items: await work.refresh(key) })); }
  async send(url, request, options) { const { work, key } = await this.setup(url, options); if (!text(request.id, 40)) throw new Problem('Say which item.'); return this.run(() => work.send(key, request.id)); }
  async cancel(url, request, options) { const { work, key } = await this.setup(url, options); if (!text(request.id, 40)) throw new Problem('Say which item.'); return this.run(() => work.cancel(key, request.id)); }

  /**
   * Records an item from a person (or, with by: 'agent', from the live agent's command).
   * A passage is kept only when it is in the named source file of this page; its place is
   * found there.
   */
  async create(url, request, options, by = 'person') {
    const { page, work, key } = await this.setup(url, options);
    if (!text(request.destination, 100) || !text(request.brief, 20000) || !request.brief.trim()) throw new Problem('Say what should be done, and where to send it.');
    const from = { document: page.name, url: page.serve?.path || page.url || url };
    if (text(request.quote, 4000) && request.quote.trim()) {
      from.quote = request.quote.trim();
      if (text(request.file, 500)) {
        const state = await inspectPage(this.config, url, { ...options, page });
        const source = typeof state.texts[request.file] === 'string' ? state.texts[request.file] : null;
        if (source === null) throw new Problem('That passage is not from this page’s source.');
        from.file = request.file;
        const at = source.indexOf(from.quote);
        if (at >= 0 && source.indexOf(from.quote, at + 1) < 0) Object.assign(from, { start: at, end: at + from.quote.length });
      }
    }
    const evidence = await this.evidence(request.evidence);
    if (evidence) from.evidence = evidence;
    // The brief says where, in words, for a runner that knows nothing of evidence.
    const brief = evidence ? `${request.brief.trim()}\n\n${evidenceText(evidence, from)}` : request.brief;
    return this.run(() => work.create(key, { destination: request.destination, title: text(request.title, 200) ? request.title : request.brief.trim().split('\n')[0].slice(0, 200), brief, from, by }));
  }
}
