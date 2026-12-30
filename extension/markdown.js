// Copycat Markdown model. One classic script shared by the server (imported for its
// side effect by src/markdown.js), the extension and the injected host editor.
//
// It mirrors the conservative Markdown subset Artoo renders
// (artoo/generators/notebook_report/markdown.py): ATX headings, paragraphs, flat
// lists, blockquotes, pipe tables, fenced code, `::: name` directives with `::: html`
// passed through verbatim, and the inline rules **bold**, *italic*/_italic_, `code`,
// [label](url) and ![alt](src), applied in Artoo's order with no backslash escapes.
// Every visible text run keeps the exact source span it came from, so a rendered text
// node maps back to the characters that produced it. Anything this model cannot map
// with certainty is reported as not editable rather than guessed.
//
// Footnotes are not part of that subset, so they are read only when a source asks for
// them (options.footnotes: true, or the labels defined outside the text being parsed):
// `[^label]` in text is a run of kind footnote and `[^label]: text` a block of type
// footnote, as markdown-it-footnote reads them. A reference counts only when its label
// is defined; a definition is one paragraph (no indented continuation blocks).
(() => {
  const root = globalThis;
  if (root.CopycatMarkdown) return;
  const HEADING = /^(#{1,6})\s+(.*)$/;
  const ULIST = /^[-*]\s+(.*)$/;
  const OLIST = /^\d+\.\s+(.*)$/;
  const HR = /^(-{3,}|\*{3,}|_{3,})$/;
  const OPEN = /^(:{3,})\s*([a-z][\w-]*)\s*(.*?)\s*$/;
  const STRAY_CLOSE = /^:{3,}$/;
  const TABLE_SEP = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/;
  const FIGURE_IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;
  const FRONT = /^---\n([\s\S]*?)\n---\n?/;
  const H1 = /^#[ \t]+(.+?)[ \t]*$/m;
  const NOTE_DEF = /^\[\^([^\]\s]+)\]:[ \t]*(.*)$/;
  const RAW_TAGS = new Set(['script', 'style', 'svg', 'textarea', 'title', 'template', 'noscript']);
  const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?)\s*(\/?)>/g;
  let decodeEntities = text => text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, name) => {
    const lower = name.toLowerCase();
    if (lower.startsWith('#x')) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith('#')) return String.fromCodePoint(Number(lower.slice(1)));
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[lower] ?? all;
  });
  const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const normalize = text => text.replace(/\s+/g, ' ').trim();
  const isBlockStart = s => s.startsWith('```') || s.startsWith('>') || s.startsWith('|') ||
    HEADING.test(s) || ULIST.test(s) || OLIST.test(s) || HR.test(s);

  // Append one array to another. Not push(...items): a single long line (an image pasted as a
  // data: URI runs to hundreds of thousands of characters) would overflow the call stack.
  const add = (to, items) => { for (const item of items) to.push(item); };   // any iterable, as the spread took

  // ---------------------------------------------------------------- inline
  // Items are single UTF-16 units with their source offset, or marker items that stand
  // in for markup. Regexes run over the projected string exactly as Artoo's do.
  const MARK = '';
  function substitute(items, regex, build) {
    const text = items.map(i => i.c).join('');
    const out = [];
    let last = 0;
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(text))) {
      add(out, items.slice(last, match.index));
      add(out, build(match, (group) => {
        const span = match.indices[group];
        return span ? items.slice(span[0], span[1]) : null;
      }));
      last = match.index + match[0].length;
    }
    add(out, items.slice(last));
    return out;
  }
  const marker = tok => ({ c: MARK, tok });
  function inline(chars, notes = null) {
    let unsafe = false;
    let items = substitute(chars, /`([^`]+)`/gd, (m, group) => [marker({ type: 'code', chars: group(1) })]);
    items = substitute(items, /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/gd, m => [marker({ type: 'image', alt: m[1], src: m[2] })]);
    items = substitute(items, /\[([^\]]+)\]\(([^)\s]+)\)/gd, (m, group) => {
      // Artoo applies emphasis after writing the anchor tag, so * or _ inside a URL can
      // pair with emphasis elsewhere. That is not mapped; the block stays read-only.
      if (/[*_]/.test(m[2])) unsafe = true;
      return [marker({ type: 'open', tag: 'a', href: m[2] }), ...group(1), marker({ type: 'close', tag: 'a' })];
    });
    // A footnote reference, when footnotes are on and the label has a definition.
    if (notes) items = substitute(items, /\[\^([^\]\s]+)\]/gd, (m, group) => {
      const all = group(0);
      return notes.has(m[1]) && all.every(item => !item.tok) ? [marker({ type: 'footnote', label: m[1], start: all[0].p, end: all.at(-1).p + 1 })] : all;
    });
    items = substitute(items, /\*\*([^*]+)\*\*/gd, (m, group) => [marker({ type: 'open', tag: 'strong' }), ...group(1), marker({ type: 'close', tag: 'strong' })]);
    items = substitute(items, /(?<!\*)\*([^*]+)\*(?!\*)|(?<!_)_([^_]+)_(?!_)/gd, (m, group) =>
      [marker({ type: 'open', tag: 'em' }), ...(group(1) || group(2)), marker({ type: 'close', tag: 'em' })]);
    const runs = [];
    const stack = [];
    let run = null;
    const flush = () => { if (run) runs.push(run); run = null; };
    for (const item of items) {
      if (!item.tok) {
        if (!run) run = { text: '', start: item.p, end: item.p + 1, offsets: [], marks: stack.map(s => s.tag), href: stack.find(s => s.tag === 'a')?.href };
        run.text += item.c; run.end = item.p + 1; run.offsets.push(item.p);
        continue;
      }
      flush();
      const tok = item.tok;
      if (tok.type === 'open') stack.push(tok);
      else if (tok.type === 'close') { const i = stack.map(s => s.tag).lastIndexOf(tok.tag); if (i >= 0) stack.splice(i, 1); }
      else if (tok.type === 'code' && tok.chars.length) {
        runs.push({ text: tok.chars.map(c => c.c).join(''), start: tok.chars[0].p, end: tok.chars.at(-1).p + 1,
          offsets: tok.chars.map(c => c.p), marks: [...stack.map(s => s.tag), 'code'], kind: 'code' });
      } else if (tok.type === 'image') runs.push({ image: true, alt: tok.alt, src: tok.src, text: '', marks: stack.map(s => s.tag) });
      else if (tok.type === 'footnote') runs.push({ footnote: true, label: tok.label, text: '', start: tok.start, end: tok.end, marks: stack.map(s => s.tag) });
    }
    flush();
    return { runs, unsafe };
  }
  const charsOf = (text, offset) => Array.from({ length: text.length }, (_, i) => ({ c: text[i], p: offset + i }));

  // ---------------------------------------------------------------- html islands
  function htmlRuns(body, base) {
    const runs = [];
    const raw = [];
    let last = 0;
    let match;
    const text = (a, b) => {
      const segment = body.slice(a, b);
      if (!segment.trim()) return;
      const lead = segment.length - segment.trimStart().length;
      const trimmed = segment.trim();
      runs.push({ text: decodeEntities(trimmed), start: base + a + lead, end: base + a + lead + trimmed.length,
        raw: trimmed, kind: 'html', marks: [], editable: !raw.length });
    };
    TAG.lastIndex = 0;
    while ((match = TAG.exec(body))) {
      text(last, match.index);
      const [, closing, name, , selfClosing] = match;
      const tag = name?.toLowerCase();
      if (tag && RAW_TAGS.has(tag)) {
        if (closing) { if (raw.at(-1) === tag) raw.pop(); }
        else if (!selfClosing) raw.push(tag);
      }
      last = TAG.lastIndex;
    }
    text(last, body.length);
    return runs;
  }

  // ---------------------------------------------------------------- footnotes
  // The labels a text defines, outside fenced code.
  function noteLabels(source) {
    const labels = [];
    let fence = false;
    for (const line of source.split('\n')) {
      const stripped = line.trim();
      if (stripped.startsWith('```')) fence = !fence;
      else if (!fence) { const def = NOTE_DEF.exec(stripped); if (def && !labels.includes(def[1])) labels.push(def[1]); }
    }
    return labels;
  }
  // Labels in the order they are first referred to, which is the order notes are numbered
  // and listed in. Pass the blocks in reading order (containers' contents in place).
  function noteOrder(blocks) {
    const order = [];
    for (const block of blocks) for (const run of block.runs || []) if (run.footnote && !order.includes(run.label)) order.push(run.label);
    return order;
  }

  // ---------------------------------------------------------------- blocks
  function parse(source, options = {}) {
    const blocks = [];
    if (source.includes('\r')) return { blocks, error: 'Carriage returns are not supported.' };
    let body = source;
    const front = FRONT.exec(source);
    if (front) {
      const start = 4;
      let offset = start;
      for (const line of front[1].split('\n')) {
        const colon = line.indexOf(':');
        if (colon > 0 && !line.trimStart().startsWith('#')) {
          const key = line.slice(0, colon).trim();
          const rawValue = line.slice(colon + 1);
          const value = rawValue.trim();
          const valueStart = offset + colon + 1 + (rawValue.length - rawValue.trimStart().length);
          if ((options.frontmatter || []).includes(key) && value)
            blocks.push({ type: 'front', key, start: offset, end: offset + line.length,
              runs: [{ text: value, start: valueStart, end: valueStart + value.length, marks: [], kind: 'front' }] });
        }
        offset += line.length + 1;
      }
      // Artoo blanks the front matter so line numbers stay true.
      body = front[0].replace(/[^\n]/g, ' ') + source.slice(front[0].length);
    }
    let titleLine = -1;
    if (options.title) {
      const h1 = H1.exec(body);
      if (h1) {
        const start = h1.index + h1[0].indexOf(h1[1], 1);
        blocks.push({ type: 'title', start: h1.index, end: h1.index + h1[0].length,
          runs: [{ text: h1[1], start, end: start + h1[1].length, marks: [], kind: 'title' }] });
        titleLine = body.slice(0, h1.index).split('\n').length - 1;
      }
    }
    const lines = body.split('\n');
    const starts = [];
    let offset = 0;
    for (const line of lines) { starts.push(offset); offset += line.length + 1; }
    const figure = options.figureMarker ? new RegExp(options.figureMarker) : /^<!-- figure: ([a-z0-9_-]+) -->$/;
    const lineChars = i => {
      const line = lines[i];
      const lead = line.length - line.trimStart().length;
      return charsOf(line.trim(), starts[i] + lead);
    };
    const span = (a, b) => ({ start: starts[a], end: b < lines.length ? starts[b] - 1 : body.length });
    const notes = options.footnotes ? new Set([...(Array.isArray(options.footnotes) ? options.footnotes : []), ...noteLabels(body)]) : null;
    const pushInline = (block, chars) => {
      const { runs, unsafe } = inline(chars, notes);
      block.runs = runs;
      if (unsafe) block.unsafe = true;
      blocks.push(block);
    };
    let i = 0;
    const n = lines.length;
    while (i < n) {
      const stripped = lines[i].trim();
      if (i === titleLine) { i++; continue; }
      if (stripped.startsWith('```')) {
        const from = i;
        i++;
        while (i < n && !lines[i].trim().startsWith('```')) i++;
        i++;
        blocks.push({ type: 'code', ...span(from, Math.min(i, n)), runs: [] });
        continue;
      }
      if (!stripped) { i++; continue; }
      if (STRAY_CLOSE.test(stripped)) { blocks.push({ type: 'stray', ...span(i, i + 1), runs: [] }); i++; continue; }
      const directive = OPEN.exec(stripped);
      if (directive) {
        const from = i;
        const colons = directive[1];
        i++;
        const bodyStart = i;
        while (i < n && lines[i].trim() !== colons) i++;
        const bodyEnd = i;
        i++;
        const block = { type: 'directive', name: directive[2], args: directive[3], ...span(from, Math.min(i, n)), runs: [] };
        if (directive[2] === 'html' && bodyEnd > bodyStart) {
          const inner = lines.slice(bodyStart, bodyEnd).join('\n');
          block.html = inner;
          block.innerStart = starts[bodyStart];
          block.runs = htmlRuns(inner, starts[bodyStart]);
        }
        blocks.push(block);
        continue;
      }
      if (HR.test(stripped)) { blocks.push({ type: 'hr', ...span(i, i + 1), runs: [] }); i++; continue; }
      const note = notes && NOTE_DEF.exec(stripped);
      if (note) {
        // One paragraph: the line and any that follow it directly.
        const from = i;
        const chars = lineChars(i).slice(stripped.length - note[2].length);
        i++;
        while (i < n && lines[i].trim() && !isBlockStart(lines[i].trim()) && !OPEN.test(lines[i].trim()) && !NOTE_DEF.test(lines[i].trim()) && i !== titleLine) {
          if (chars.length) chars.push({ c: ' ', p: starts[i] - 1 });
          add(chars, lineChars(i));
          i++;
        }
        pushInline({ type: 'footnote', label: note[1], ...span(from, i) }, chars);
        continue;
      }
      const heading = HEADING.exec(stripped);
      if (heading) {
        const at = stripped.length - heading[2].length;
        pushInline({ type: 'heading', level: heading[1].length, ...span(i, i + 1) }, lineChars(i).slice(at));
        i++;
        continue;
      }
      const list = ULIST.exec(stripped) ? 'ul' : OLIST.exec(stripped) ? 'ol' : null;
      if (list) {
        const m = (list === 'ul' ? ULIST : OLIST).exec(stripped);
        pushInline({ type: 'li', list, ...span(i, i + 1) }, lineChars(i).slice(stripped.length - m[1].length));
        i++;
        continue;
      }
      if (stripped.startsWith('>')) {
        const from = i;
        const chars = [];
        while (i < n && lines[i].trim().startsWith('>')) {
          const line = lineChars(i).slice(1);
          while (line.length && /\s/.test(line[0].c)) line.shift();
          while (line.length && /\s/.test(line.at(-1).c)) line.pop();
          if (chars.length) chars.push({ c: ' ', p: starts[i] - 1 });
          add(chars, line);
          i++;
        }
        pushInline({ type: 'quote', ...span(from, i) }, chars);
        continue;
      }
      if (stripped.startsWith('|') && i + 1 < n && TABLE_SEP.test(lines[i + 1].trim())) {
        const from = i;
        const rows = [];
        while (i < n && lines[i].trim().startsWith('|')) {
          if (i !== from + 1) rows.push(tableCells(lineChars(i)));
          i++;
        }
        const align = tableCells(lineChars(from + 1)).map(cell => {
          const t = cell.chars.map(c => c.c).join('');
          return t.endsWith(':') && !t.startsWith(':') ? 'numeric' : '';
        });
        const block = { type: 'table', ...span(from, i), rows: [], align, runs: [] };
        rows.forEach((cells, r) => {
          block.rows.push(cells.map(cell => {
            const { runs, unsafe } = inline(cell.chars, notes);
            if (unsafe || cell.escaped) runs.forEach(run => { run.locked = true; });
            add(block.runs, runs);
            return { header: r === 0, runs };
          }));
        });
        blocks.push(block);
        continue;
      }
      const from = i;
      const chars = [];
      while (i < n && lines[i].trim() && !isBlockStart(lines[i].trim()) && !OPEN.test(lines[i].trim()) && i !== titleLine && !(notes && NOTE_DEF.test(lines[i].trim()))) {
        if (chars.length) chars.push({ c: ' ', p: starts[i] - 1 });
        add(chars, lineChars(i));
        i++;
      }
      const text = chars.map(c => c.c).join('');
      const marker = figure.exec(text);
      if (marker && from + 1 === i) { blocks.push({ type: 'figure', name: marker[1], ...span(from, i), runs: [] }); continue; }
      if (/^<!--[\s\S]*-->$/.test(text)) { blocks.push({ type: 'comment', ...span(from, i), runs: [] }); continue; }
      if (FIGURE_IMAGE.test(text)) { blocks.push({ type: 'image', ...span(from, i), runs: [] }); continue; }
      pushInline({ type: 'paragraph', ...span(from, i) }, chars);
    }
    blocks.sort((a, b) => a.start - b.start);
    return { blocks };
  }
  // Split a table row on unescaped pipes, keeping offsets. A cell with an escaped pipe
  // is rendered with the backslash removed, so it is not mapped.
  function tableCells(chars) {
    let items = chars;
    if (items[0]?.c === '|') items = items.slice(1);
    if (items.at(-1)?.c === '|' && items.at(-2)?.c !== '\\') items = items.slice(0, -1);
    const cells = [];
    let current = [];
    let escaped = false;
    items.forEach((item, i) => {
      if (item.c === '|' && items[i - 1]?.c !== '\\') { cells.push({ chars: current, escaped }); current = []; escaped = false; }
      else { if (item.c === '|') escaped = true; current.push(item); }
    });
    cells.push({ chars: current, escaped });
    return cells.map(cell => {
      const trimmed = cell.chars.slice();
      while (trimmed.length && /\s/.test(trimmed[0].c)) trimmed.shift();
      while (trimmed.length && /\s/.test(trimmed.at(-1).c)) trimmed.pop();
      return { chars: trimmed, escaped: cell.escaped };
    });
  }

  // Editable text runs, each with its exact source span.
  function nodes(source, options = {}) {
    const { blocks, error } = parse(source, options);
    if (error) return [];
    const out = [];
    blocks.forEach((block, index) => {
      if (block.unsafe) return;
      block.runs.forEach((run, position) => {
        if (run.image || run.locked || run.editable === false || !normalize(run.text)) return;
        out.push({ start: run.start, end: run.end, text: run.text, kind: run.kind || 'markdown', block: index, run: position, blockType: block.type });
      });
    });
    return out;
  }

  // A structural fingerprint: block kinds and the markup around every run. An inline
  // edit is accepted only when the fingerprint is unchanged apart from the edited text.
  function shape(source, options = {}) {
    const { blocks, error } = parse(source, options);
    if (error) return null;
    return blocks.map(b => ({ type: b.type, level: b.level, list: b.list, name: b.name, unsafe: !!b.unsafe,
      runs: b.runs.map(r => ({ text: r.text, marks: r.marks.join('>'), kind: r.kind || 'markdown', href: r.href, image: !!r.image, editable: r.editable !== false })) }));
  }

  // Visible text of a source, with the source offset of every character, for anchoring
  // a quote selected on the page to the characters that produced it.
  function visible(source, options = {}) {
    const { blocks } = parse(source, options);
    let text = '';
    const map = [];
    for (const block of blocks) {
      if (!block.runs.length) continue;
      if (text) { text += ' '; map.push(block.start); }
      for (const run of block.runs) {
        if (run.image) continue;
        if (run.kind === 'html' && text && !/\s$/.test(text)) { text += ' '; map.push(run.start); }
        for (let i = 0; i < run.text.length; i++) {
          text += run.text[i];
          // Joined lines map to the line break; decoded entities map into the raw span.
          map.push(run.offsets ? run.offsets[i] : Math.min(run.start + i, run.end - 1));
        }
      }
    }
    return { text, map };
  }
  function collapse(text) {
    let out = '';
    const index = [];
    let space = false;
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text[i])) { space = out.length > 0; continue; }
      if (space) { out += ' '; index.push(i); space = false; }
      out += text[i]; index.push(i);
    }
    return { text: out, index };
  }
  // Find a quote (rendered text) in the source. Returns the source span or null.
  function locate(source, quote, options = {}, context = {}) {
    const view = visible(source, options);
    const flat = collapse(view.text);
    const needle = normalize(quote);
    if (!needle) return null;
    const hits = [];
    for (let at = flat.text.indexOf(needle); at >= 0; at = flat.text.indexOf(needle, at + 1)) hits.push(at);
    if (!hits.length) return null;
    let hit = hits[0];
    if (hits.length > 1) {
      const before = normalize(context.before || '');
      const after = normalize(context.after || '');
      const scored = hits.map(at => {
        let score = 0;
        if (before && flat.text.slice(0, at).trimEnd().endsWith(before.slice(-40))) score += 2;
        if (after && flat.text.slice(at + needle.length).trimStart().startsWith(after.slice(0, 40))) score += 2;
        if (Number.isInteger(context.near)) score -= Math.abs(view.map[flat.index[at]] - context.near) / 1e7;
        return { at, score };
      }).sort((a, b) => b.score - a.score);
      if (scored[0].score === scored[1].score && !Number.isInteger(context.near)) return { ambiguous: hits.length };
      hit = scored[0].at;
    }
    const start = view.map[flat.index[hit]];
    const end = view.map[flat.index[hit + needle.length - 1]] + 1;
    return { start, end, occurrences: hits.length };
  }

  // ---------------------------------------------------------------- line diff
  function diffLines(before, after) {
    const a = before.split('\n');
    const b = after.split('\n');
    let lead = 0;
    while (lead < a.length && lead < b.length && a[lead] === b[lead]) lead++;
    let tail = 0;
    while (tail < a.length - lead && tail < b.length - lead && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
    const x = a.slice(lead, a.length - tail);
    const y = b.slice(lead, b.length - tail);
    const segments = [];
    if (lead) segments.push({ same: a.slice(0, lead) });
    if (x.length * y.length > 4_000_000) segments.push({ before: x, after: y });
    else {
      const table = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1));
      for (let i = x.length - 1; i >= 0; i--)
        for (let j = y.length - 1; j >= 0; j--)
          table[i][j] = x[i] === y[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      let i = 0, j = 0, change = null;
      const close = () => { if (change) segments.push(change); change = null; };
      while (i < x.length || j < y.length) {
        if (i < x.length && j < y.length && x[i] === y[j]) {
          close();
          if (segments.at(-1)?.same) segments.at(-1).same.push(x[i]); else segments.push({ same: [x[i]] });
          i++; j++;
        } else if (j < y.length && (i >= x.length || table[i][j + 1] >= table[i + 1][j])) {
          change ??= { before: [], after: [] }; change.after.push(y[j]); j++;
        } else { change ??= { before: [], after: [] }; change.before.push(x[i]); i++; }
      }
      close();
    }
    if (tail) {
      if (segments.at(-1)?.same) add(segments.at(-1).same, a.slice(a.length - tail));
      else segments.push({ same: a.slice(a.length - tail) });
    }
    return segments;
  }
  // Rebuild text from diff segments, keeping the "before" side of reverted hunks.
  function joinDiff(segments, reverted = new Set()) {
    const lines = [];
    let hunk = 0;
    for (const segment of segments) {
      if (segment.same) add(lines, segment.same);
      else { add(lines, (reverted.has(hunk) ? segment.before : segment.after)); hunk++; }
    }
    return lines.join('\n');
  }

  root.CopycatMarkdown = { parse, nodes, shape, visible, locate, inline, htmlRuns, diffLines, joinDiff, noteLabels, noteOrder,
    normalize, escapeHtml, setDecoder(fn) { decodeEntities = fn; }, decode: text => decodeEntities(text) };
})();
