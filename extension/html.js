// Copycat HTML model. One classic script shared by the server (imported for its side
// effect by src/html.js), the extension and the injected host editor, like markdown.js.
//
// For a page whose source IS its HTML file (a hand-authored Artoo deck). It reads the file
// with a small tolerant tokenizer that keeps the exact source offsets of every tag,
// attribute value and run of text, so an edit is a replacement of known characters and
// every other byte of the file stays as it was. It never serialises a tree back to HTML.
//
// It is not a full HTML parser. It knows void elements, raw-text elements, the optional
// end tags of p, li, dt, dd and table parts, the <tbody> a browser supplies for rows written
// straight into a table, and foreign (SVG, MathML) content. Where a
// file does something it cannot follow with certainty (a stray or misnested end tag, an
// unterminated tag or comment) it says so (`uncertain`), and callers then offer less
// rather than guess: text is matched by scope instead of by position, and a slide that
// does not read the same in the browser stays as built.
(() => {
  const root = globalThis;
  if (root.CopycatHtml) return;
  const set = words => new Set(words.split(' '));
  const VOID = set('area base br col embed hr img input link meta source track wbr');
  const RAW = set('script style xmp iframe noembed noframes plaintext');
  const RCDATA = set('textarea title');
  const PHRASING = set('a abbr b bdi bdo br cite code data dfn em i kbd mark q s samp small span strong sub sup time u var wbr');
  const TEXT_BLOCKS = set('p li h1 h2 h3 h4 h5 h6 dt dd td th figcaption summary caption blockquote');
  const SPLITS = set('p li h1 h2 h3 h4 h5 h6');
  const CLOSES_P = set('address article aside blockquote details div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre section table ul');
  const OPTIONAL_END = set('p li dt dd td th tr tbody thead tfoot option optgroup colgroup rt rp html head body');
  const OPAQUE = set('svg math canvas video audio iframe img picture object embed button input select textarea form pre script style hr');
  const SPACE = /^[ \t\n\r\f]*$/;
  const isSpace = c => c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f';

  // ---------------------------------------------------------------- entities
  let decodeEntity = text => {
    const basic = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ' };
    if (basic[text]) return basic[text];
    const number = /^&#(x[0-9a-f]+|\d+);?$/i.exec(text);
    if (!number) return text;
    const code = number[1][0].toLowerCase() === 'x' ? parseInt(number[1].slice(1), 16) : parseInt(number[1], 10);
    try { return String.fromCodePoint(code); } catch { return text; }
  };
  const ENTITY = /&(?:#\d+|#[xX][0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);?/g;
  // The text a raw run shows, and where each of its characters begins in the raw run:
  // at[i] is the raw offset of character i, at[text.length] the raw length. Characters
  // that came from one entity share its start, so an edit never cuts an entity in two.
  function decode(raw, attribute = false) {
    let text = '', last = 0;
    const at = [];
    const plain = (from, to) => { for (let i = from; i < to; i++) { at.push(i); } text += raw.slice(from, to); };
    if (raw.includes('&')) for (const match of raw.matchAll(ENTITY)) {
      const value = decodeEntity(match[0]);
      if (value === match[0]) continue;
      // In an attribute a name without its semicolon is an entity only when it stands alone (&copy=1 is not one).
      if (attribute && !match[0].endsWith(';') && (raw[match.index + match[0].length] === '=' || decodeEntity(match[0] + ';') !== value)) continue;
      plain(last, match.index);
      for (let i = 0; i < value.length; i++) at.push(match.index);
      text += value; last = match.index + match[0].length;
    }
    plain(last, raw.length);
    at.push(raw.length);
    return { text, at };
  }
  const escapeText = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escapeAttr = (text, quote = '"') => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(quote === "'" ? /'/g : /"/g, quote === "'" ? '&#39;' : '&quot;');
  // A no-break space the browser put in while typing reads as a space; one the source
  // wrote as an entity stays, because it is not part of what changed.
  const loose = text => text.replace(/ /g, ' ');
  // The raw run rewritten to show `next`, changing only the characters that differ: the
  // common start and end keep their bytes (entities, line breaks, indentation).
  function patchText(raw, next, escape = escapeText, attribute = false) {
    const { text, at } = decode(raw, attribute);
    const a = loose(text), b = loose(next);
    if (a === b) return raw;
    const max = Math.min(a.length, b.length);
    let lead = 0;
    while (lead < max && a[lead] === b[lead]) lead++;
    let tail = 0;
    while (tail < max - lead && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
    while (lead > 0 && at[lead] === at[lead - 1]) lead--;
    let stop = a.length - tail;
    while (stop < a.length && stop > 0 && at[stop] === at[stop - 1]) stop++;
    return raw.slice(0, at[lead]) + escape(b.slice(lead, b.length - (a.length - stop))) + raw.slice(at[stop]);
  }

  // ---------------------------------------------------------------- tokenizer and tree
  function readTag(text, lt) {
    const n = text.length;
    let j = lt + 1;
    while (j < n && !isSpace(text[j]) && text[j] !== '/' && text[j] !== '>') j++;
    const rawName = text.slice(lt + 1, j), attrs = [];
    for (;;) {
      while (j < n && (isSpace(text[j]) || (text[j] === '/' && text[j + 1] !== '>'))) j++;
      if (j >= n) return null;
      if (text[j] === '>') return { rawName, attrs, end: j + 1, selfClosing: false };
      if (text[j] === '/') return { rawName, attrs, end: j + 2, selfClosing: true };
      const start = j;
      j++;
      while (j < n && !isSpace(text[j]) && text[j] !== '/' && text[j] !== '>' && text[j] !== '=') j++;
      const nameEnd = j;
      let k = j;
      while (k < n && isSpace(text[k])) k++;
      const attr = { rawName: text.slice(start, nameEnd), name: text.slice(start, nameEnd).toLowerCase(), start, end: nameEnd, valueStart: nameEnd, valueEnd: nameEnd, quote: null };
      if (text[k] === '=') {
        k++;
        while (k < n && isSpace(text[k])) k++;
        if (text[k] === '"' || text[k] === "'") {
          const close = text.indexOf(text[k], k + 1);
          if (close < 0) return null;
          Object.assign(attr, { quote: text[k], valueStart: k + 1, valueEnd: close, end: close + 1 });
          j = close + 1;
        } else {
          let e = k;
          while (e < n && !isSpace(text[e]) && text[e] !== '>') e++;
          Object.assign(attr, { quote: '', valueStart: k, valueEnd: e, end: e });
          j = e;
        }
      }
      attrs.push(attr);
    }
  }
  function parse(text) {
    const n = text.length;
    const doc = { type: 'root', name: '#root', ns: 'html', start: 0, openEnd: 0, closeStart: n, end: n, attrs: [], children: [], parent: null };
    let cur = doc, i = 0, uncertain = false;
    const addText = (from, to, type = 'text') => {
      if (to <= from) return;
      const last = cur.children.at(-1);
      if (type === 'text' && last?.type === 'text' && last.end === from) last.end = to;
      else cur.children.push({ type, start: from, end: to, parent: cur });
    };
    // Closes the open elements down to and including `target`; those above it had no end tag.
    const closeTo = (target, at, end) => {
      while (cur !== target) { cur.closeStart = cur.end = at; cur.implied = true; cur = cur.parent; }
      cur.closeStart = at; cur.end = end; if (end === at) cur.implied = true;
      cur = cur.parent;
    };
    const implied = names => { if (cur !== doc && cur.ns === 'html' && names.includes(cur.name)) closeTo(cur, i, i); };
    while (i < n) {
      const lt = text.indexOf('<', i);
      if (lt < 0) { addText(i, n); break; }
      const c = text[lt + 1] || '';
      if (c === '!' || c === '?') {
        addText(i, lt);
        let end;
        if (text.startsWith('<!--', lt)) { const close = text.indexOf('-->', lt + 4); end = close < 0 ? n : close + 3; if (close < 0) uncertain = true; }
        else { const close = text.indexOf('>', lt); end = close < 0 ? n : close + 1; if (close < 0) uncertain = true; }
        cur.children.push({ type: 'comment', start: lt, end, parent: cur });
        i = end;
      } else if (c === '/' && /[a-zA-Z]/.test(text[lt + 2] || '')) {
        addText(i, lt);
        const gt = text.indexOf('>', lt);
        if (gt < 0) { uncertain = true; i = lt; addText(lt, n); break; }
        const name = /^[^\s/>]+/.exec(text.slice(lt + 2, gt))[0].toLowerCase();
        let target = cur;
        while (target !== doc && target.name !== name) target = target.parent;
        if (target === doc) {
          // An end tag with nothing to end. Browsers drop most of them and turn a few into elements.
          uncertain = true;
          cur.children.push({ type: 'comment', stray: true, start: lt, end: gt + 1, parent: cur });
        } else {
          for (let el = cur; el !== target; el = el.parent) if (!OPTIONAL_END.has(el.name)) uncertain = true;
          closeTo(target, lt, gt + 1);
        }
        i = gt + 1;
      } else if (/[a-zA-Z]/.test(c)) {
        addText(i, lt);
        const tag = readTag(text, lt);
        if (!tag) { uncertain = true; i = lt; addText(lt, n); break; }
        const name = tag.rawName.toLowerCase();
        i = lt;
        if (cur.ns === 'html') {
          if (CLOSES_P.has(name)) implied(['p']);
          if (name === 'li') implied(['li']);
          else if (name === 'dt' || name === 'dd') implied(['dt', 'dd']);
          else if (name === 'td' || name === 'th') implied(['td', 'th']);
          else if (name === 'tr') {
            implied(['td', 'th']); implied(['tr']);
            // A row written straight into a table sits in a <tbody> the browser supplies. The
            // tree has it too, with no characters of its own, so the two read alike.
            if (cur.name === 'table') { const body = { type: 'element', name: 'tbody', rawName: 'tbody', ns: 'html', ghost: true, start: lt, openEnd: lt, closeStart: lt, end: lt, attrs: [], children: [], parent: cur }; cur.children.push(body); cur = body; }
          }
          else if (name === 'tbody' || name === 'thead' || name === 'tfoot') { implied(['td', 'th']); implied(['tr']); implied(['tbody', 'thead', 'tfoot']); }
          else if (name === 'option') implied(['option']);
        }
        const foreign = cur.ns !== 'html' && !(cur.ns === 'svg' && ['foreignobject', 'desc', 'title'].includes(cur.name));
        const ns = name === 'svg' ? 'svg' : name === 'math' ? 'math' : foreign ? cur.ns : 'html';
        const el = { type: 'element', name, rawName: tag.rawName, ns, start: lt, openEnd: tag.end, closeStart: tag.end, end: tag.end, attrs: tag.attrs, children: [], parent: cur };
        cur.children.push(el);
        i = tag.end;
        if (ns === 'html' ? VOID.has(name) : tag.selfClosing) { el.void = true; continue; }
        if (ns === 'html' && (RAW.has(name) || RCDATA.has(name))) {
          const close = new RegExp(`</${name}(?=[\\s/>])`, 'i').exec(text.slice(i));
          const stop = close ? i + close.index : n;
          if (stop > i) el.children.push({ type: RAW.has(name) ? 'raw' : 'text', start: i, end: stop, parent: el });
          const gt = close ? text.indexOf('>', stop) : -1;
          el.closeStart = stop; el.end = gt < 0 ? n : gt + 1;
          if (gt < 0) { uncertain = true; if (!close) el.implied = true; }
          i = el.end;
          continue;
        }
        cur = el;
      } else { addText(i, lt + 1); i = lt + 1; }
    }
    while (cur !== doc) { if (!OPTIONAL_END.has(cur.name)) uncertain = true; cur.closeStart = cur.end = n; cur.implied = true; cur = cur.parent; }
    return { root: doc, uncertain };
  }
  const elements = node => node.children.filter(c => c.type === 'element');
  function walk(node, visit) { for (const child of node.children || []) { if (visit(child) !== false) walk(child, visit); } }
  const attrOf = (el, name) => el.attrs?.find(a => a.name === name) || null;
  const attrValue = (text, el, name) => { const a = attrOf(el, name); return a ? decode(text.slice(a.valueStart, a.valueEnd), true).text : null; };
  const classesOf = (text, el) => (attrValue(text, el, 'class') || '').split(/\s+/).filter(Boolean);

  // ---------------------------------------------------------------- selectors
  // The subset a source's scope and exclude are written in: tag, #id, .class,
  // [attr], [attr="value"], joined by a space or ">" and listed with commas.
  function compile(selector) {
    if (!selector || typeof selector !== 'string') return null;
    return selector.split(',').map(part => {
      const steps = [];
      let rest = part.trim(), comb = ' ';
      if (!rest) throw new Error(`Unsupported selector: ${selector}`);
      while (rest) {
        const m = /^([a-zA-Z][\w-]*|\*)?((?:#[\w-]+|\.[\w-]+|\[[\w-]+(?:=(?:"[^"]*"|'[^']*'|[^\]\s]*))?\])*)/.exec(rest);
        if (!m || !m[0]) throw new Error(`Unsupported selector: ${selector}`);
        const step = { comb, tag: m[1] && m[1] !== '*' ? m[1].toLowerCase() : null, id: null, classes: [], attrs: [] };
        for (const bit of m[2].match(/#[\w-]+|\.[\w-]+|\[[^\]]*\]/g) || []) {
          if (bit[0] === '#') step.id = bit.slice(1);
          else if (bit[0] === '.') step.classes.push(bit.slice(1));
          else { const [, name, , value] = /^\[([\w-]+)(=(.*))?\]$/.exec(bit); step.attrs.push([name.toLowerCase(), value === undefined ? null : value.replace(/^(["'])(.*)\1$/, '$2')]); }
        }
        steps.push(step);
        rest = rest.slice(m[0].length);
        const gap = /^\s*(>?)\s*/.exec(rest);
        if (rest && !gap[0]) throw new Error(`Unsupported selector: ${selector}`);
        comb = gap[1] || ' ';
        rest = rest.slice(gap[0].length);
      }
      return steps;
    });
  }
  function matches(text, el, compiled) {
    if (!compiled || el?.type !== 'element') return false;
    const one = (node, step) => node.type === 'element' && (!step.tag || step.tag === node.name)
      && (!step.id || attrValue(text, node, 'id') === step.id)
      && step.classes.every(name => classesOf(text, node).includes(name))
      && step.attrs.every(([name, value]) => { const a = attrOf(node, name); return a && (value === null || decode(text.slice(a.valueStart, a.valueEnd), true).text === value); });
    const from = (node, steps, k) => {
      if (!one(node, steps[k])) return false;
      if (k === 0) return true;
      if (steps[k].comb === '>') return !!node.parent && from(node.parent, steps, k - 1);
      for (let up = node.parent; up; up = up.parent) if (from(up, steps, k - 1)) return true;
      return false;
    };
    return compiled.some(steps => from(el, steps, steps.length - 1));
  }
  function find(text, tree, selector) {
    const compiled = typeof selector === 'string' ? compile(selector) : selector, out = [];
    walk(tree.root || tree, node => { if (node.type === 'element' && matches(text, node, compiled)) out.push(node); });
    return out;
  }
  // A selector for one element, as the browser will see it: its place among siblings of
  // the same name from <body> down. Null where the tree cannot be trusted that far.
  function pathOf(el) {
    const parts = [];
    for (let node = el; node && node.type === 'element'; node = node.parent) {
      if (node.name === 'body') return ['body', ...parts].join(' > ');
      if (node.name === 'table' || node.ns !== 'html') return null;
      const same = elements(node.parent).filter(s => s.name === node.name);
      parts.unshift(`${node.name}:nth-of-type(${same.indexOf(node) + 1})`);
    }
    return null;
  }

  // ---------------------------------------------------------------- editable runs (the source adapter)
  // Every run of text the page shows inside `scope` and outside `exclude`, with its exact
  // span. Text in script, style, title and textarea is never offered; text in SVG only
  // inside <text> under an element `svgText` names; attributes only those listed.
  function runs(text, options = {}) {
    const tree = parse(text);
    const scope = compile(options.scope), exclude = compile(options.exclude), svg = options.svgText === true ? compile('svg') : compile(options.svgText || '');
    const wanted = (options.attributes || []).map(name => String(name).toLowerCase());
    const out = [];
    const visit = (node, inside, named, inText) => {
      for (const child of node.children) {
        if (child.type === 'text') {
          if (!inside || RCDATA.has(node.name) || SPACE.test(text.slice(child.start, child.end))) continue;
          if (node.ns !== 'html' && !(node.ns === 'svg' && named && inText)) continue;
          const path = tree.uncertain || node.ns !== 'html' ? null : pathOf(node);
          out.push({ start: child.start, end: child.end, text: decode(text.slice(child.start, child.end)).text, kind: node.ns === 'html' ? 'htmltext' : 'svgtext',
            ...(path ? { scope: path } : {}), ...(node.ns !== 'html' ? { hidden: true } : {}) });
        } else if (child.type === 'element') {
          if (exclude && matches(text, child, exclude)) continue;
          const here = inside || !scope || matches(text, child, scope);
          if (here) for (const a of child.attrs) {
            if (!wanted.includes(a.name) || a.quote === null || SPACE.test(text.slice(a.valueStart, a.valueEnd))) continue;
            out.push({ start: a.valueStart, end: a.valueEnd, text: decode(text.slice(a.valueStart, a.valueEnd), true).text, kind: 'htmlattr', attr: a.name, quote: a.quote, element: child.name, hidden: true });
          }
          if (child.ns === 'html' && RAW.has(child.name)) continue;
          visit(child, here, named || (!!svg && matches(text, child, svg)), inText || (child.ns === 'svg' && (child.name === 'text' || child.name === 'tspan')));
        }
      }
    };
    visit(tree.root, false, false, false);
    return { nodes: out, uncertain: tree.uncertain };
  }
  // The file with each edit { start, end, kind, quote, text } written in place, escaped
  // for where it sits. Text typed is never markup: < > & become entities.
  function applyEdits(text, edits) {
    let out = text;
    for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
      const raw = text.slice(edit.start, edit.end);
      let next;
      if (edit.kind === 'htmlattr') {
        const value = patchText(raw, edit.text, value => escapeAttr(value, edit.quote || '"'), true);
        next = edit.quote === '' ? `"${value.replace(/"/g, '&quot;')}"` : value;
      } else next = patchText(raw, edit.text);
      out = out.slice(0, edit.start) + next + out.slice(edit.end);
    }
    return out;
  }
  // The shape of a file: its elements and attributes in order, without the text. An
  // in-place edit must leave it exactly as it was.
  function shape(text) {
    const tree = parse(text), parts = [];
    walk(tree.root, node => { parts.push(node.type === 'element' ? `<${node.name} ${node.attrs.map(a => a.name).join(' ')}${node.implied ? '~' : ''}>` : node.type === 'text' ? (SPACE.test(text.slice(node.start, node.end)) ? '' : 't') : node.type[0]); });
    return parts.join('') + (tree.uncertain ? '?' : '');
  }

  // ---------------------------------------------------------------- blocks of a slide
  const phrasingOnly = el => el.children.every(c => c.type !== 'element' ? c.type !== 'raw' : c.ns === 'html' && PHRASING.has(c.name) && phrasingOnly(c));
  const ownText = (text, el) => el.children.some(c => c.type === 'text' && !SPACE.test(text.slice(c.start, c.end)));
  const anyText = (text, el) => el.children.some(c => c.type === 'text' ? !SPACE.test(text.slice(c.start, c.end)) : c.type === 'element' && anyText(text, c));
  // What can be edited in place inside `container`: `block` (a paragraph, list item or
  // heading: text with inline markup, which Enter can split), `inline` (a label such as
  // <b> or <span> standing alone, or a box holding only text), `run` (bare text between
  // blocks) and `opaque` (a figure, table, image: shown as built).
  function leaves(text, container) {
    const out = [];
    const visit = el => {
      if (el.ns !== 'html' || OPAQUE.has(el.name)) { out.push({ kind: 'opaque', node: el }); return; }
      if (phrasingOnly(el)) {
        if (TEXT_BLOCKS.has(el.name)) { out.push({ kind: 'block', node: el }); return; }
        if (PHRASING.has(el.name) || ownText(text, el)) { if (anyText(text, el)) out.push({ kind: 'inline', node: el }); return; }
      }
      for (const child of el.children) {
        if (child.type === 'element') visit(child);
        else if (child.type === 'text' && !SPACE.test(text.slice(child.start, child.end))) out.push({ kind: 'run', node: child });
      }
    };
    for (const child of elements(container)) visit(child);
    return out;
  }
  // The deck: its stage and slides, read from the markup contract of artoo-deck.
  function slides(text, tree, scope = '[data-deck]') {
    const stage = find(text, tree, scope)[0];
    if (!stage) return null;
    const list = elements(stage).filter(el => classesOf(text, el).includes('deck-slide'));
    return { stage, slides: list.map((node, index) => {
      const within = name => { let hit = null; walk(node, n => { if (!hit && n.type === 'element' && classesOf(text, n).includes(name)) hit = n; return !hit; }); return hit; };
      return { node, index, start: node.start, end: node.end, act: attrValue(text, node, 'data-act'), short: attrValue(text, node, 'data-short'), inner: within('deck-inner') || node, notes: within('deck-notes') };
    }) };
  }
  // The blocks of a slide that can be pointed at and moved: every editable block and
  // label, everything shown as built, and each direct child of the slide's content box.
  function blocks(text, slide) {
    const seen = new Set(), out = [];
    const add = (node, kind) => { if (!seen.has(node)) { seen.add(node); out.push({ node, kind }); } };
    for (const leaf of leaves(text, slide.node)) if (leaf.kind !== 'run') add(leaf.node, leaf.kind);
    for (const child of elements(slide.inner)) add(child, 'box');
    return out.sort((a, b) => a.node.start - b.node.start || b.node.end - a.node.end);
  }

  // ---------------------------------------------------------------- structural edits, by offset
  // Each takes the file's text and returns { text, caret } or { error }. Nothing outside
  // the block (or, for a move, the blocks' parent) is rewritten.
  const deepest = (tree, offset, inner = true) => {
    let node = tree.root;
    for (;;) {
      const next = elements(node).find(el => inner ? el.openEnd <= offset && offset <= el.closeStart && !el.void : el.start <= offset && offset < el.end);
      if (!next) return node;
      node = next;
    }
  };
  const blockAt = (tree, offset, names = TEXT_BLOCKS) => {
    let found = null;
    for (let node = deepest(tree, offset); node && node.type === 'element'; node = node.parent) if (names.has(node.name) && node.ns === 'html' && phrasingOnly(node)) found = node;
    return found;
  };
  const indentOf = (text, at) => { const line = text.slice(text.lastIndexOf('\n', at - 1) + 1, at); return SPACE.test(line) && text.lastIndexOf('\n', at - 1) >= 0 ? '\n' + line : ''; };
  const openTag = (text, el, keepId = false) => {
    const id = keepId ? null : attrOf(el, 'id');
    if (!id) return text.slice(el.start, el.openEnd);
    let from = id.start; while (from > el.start && isSpace(text[from - 1])) from--;
    return text.slice(el.start, from) + text.slice(id.end, el.openEnd);
  };
  // Enter: the paragraph, list item or heading holding `offset` becomes two at that place.
  // Inline markup open there (bold, a link) is closed in the first and reopened in the second.
  function split(text, offset) {
    const tree = parse(text), block = blockAt(tree, offset, SPLITS);
    if (!block) return { error: 'Enter starts a new paragraph only inside a paragraph, a list item or a heading.' };
    let at = offset, chain = [];
    for (;;) {
      chain = [];
      for (let node = deepest(tree, at); node !== block; node = node.parent) chain.unshift(node);
      const last = chain.at(-1);
      if (last && at === last.openEnd) at = last.start;
      else if (last && at === last.closeStart) at = last.end;
      else break;
    }
    const head = text.slice(block.openEnd, at).replace(/[ \t\n\r]+$/, '') + [...chain].reverse().map(el => `</${el.rawName}>`).join('');
    const openers = chain.map(el => text.slice(el.start, el.openEnd)).join('');
    const tail = text.slice(at, block.closeStart).replace(/^[ \t\n\r]+/, '');
    const heading = /^h[1-6]$/.test(block.name), close = `</${block.rawName}>`;
    const second = heading && !tail.trim() ? ['<p>', '</p>'] : [openTag(text, block), close];
    const sep = indentOf(text, block.start);
    const first = text.slice(block.start, block.openEnd) + head + close + sep + second[0] + openers;
    return { text: text.slice(0, block.start) + first + tail + second[1] + text.slice(block.implied ? block.closeStart : block.end), caret: block.start + first.length };
  }
  const siblingOf = (text, el, dir) => {
    const list = el.parent.children, at = list.indexOf(el);
    for (let i = at + dir; i >= 0 && i < list.length; i += dir) {
      const node = list[i];
      if (node.type === 'element') return node;
      if (node.type === 'text' && !SPACE.test(text.slice(node.start, node.end))) return null;
    }
    return null;
  };
  // Backspace at the start of a block (dir -1) or Delete at its end (dir 1): the two
  // blocks become one, keeping the first one's element. An empty block is taken out.
  function join(text, offset, dir) {
    const tree = parse(text), block = blockAt(tree, offset, SPLITS);
    if (!block) return { error: null };
    const other = siblingOf(text, block, dir);
    const joinable = other && other.ns === 'html' && SPLITS.has(other.name) && phrasingOnly(other) && (other.name === 'li') === (block.name === 'li');
    if (!joinable) {
      // An empty block goes when its parent holds anything else; the last thing in a box stays, to type in.
      const alone = !block.parent.children.some(c => c !== block && (c.type === 'element' || (c.type === 'text' && !SPACE.test(text.slice(c.start, c.end)))));
      if (anyText(text, block) || alone) return { error: null };
      // An empty block with nothing to join: it goes, with the whitespace before it.
      let from = block.start; while (from > block.parent.openEnd && isSpace(text[from - 1])) from--;
      const next = text.slice(0, from) + text.slice(block.end), before = siblingOf(text, block, -1);
      return { text: next, caret: before ? Math.min(before.closeStart, from) : from, removed: true };
    }
    const [a, b] = dir < 0 ? [other, block] : [block, other];
    const inner = text.slice(b.openEnd, b.closeStart), head = text.slice(0, a.closeStart);
    return { text: head + inner + (a.implied ? `</${a.rawName}>` : text.slice(a.closeStart, a.end)) + text.slice(b.end), caret: a.closeStart };
  }
  const SAME = { strong: ['strong', 'b'], em: ['em', 'i'], a: ['a'] };
  // Bold, italic or a link over [from, to), inside one editable block. On words already
  // inside that markup it is taken off instead (for a link: `href` empty takes it off,
  // any other value changes where it goes).
  function wrap(text, from, to, tag, href) {
    const tree = parse(text);
    if (from > to) [from, to] = [to, from];
    while (from < to && isSpace(text[from])) from++;
    while (to > from && isSpace(text[to - 1])) to--;
    const leafOf = offset => { let found = null; for (let node = deepest(tree, offset); node && node.type === 'element'; node = node.parent) if (node.ns === 'html' && phrasingOnly(node) && !OPAQUE.has(node.name)) found = node; return found; };
    const leaf = leafOf(from);
    if (!leaf || leaf !== leafOf(to) || from < leaf.openEnd || to > leaf.closeStart) return { error: 'Select words inside one paragraph, list item or label.' };
    // Lift each end out of markup it only touches the edge of, until both sit in one element.
    let a = deepest(tree, from), b = deepest(tree, to);
    for (let guard = 0; a !== b && guard < 50; guard++) {
      const depth = node => { let d = 0; for (let n = node; n; n = n.parent) d++; return d; };
      if (depth(a) >= depth(b)) { if (from !== a.openEnd || a === leaf) break; from = a.start; a = a.parent; }
      else { if (to !== b.closeStart || b === leaf) break; to = b.end; b = b.parent; }
    }
    if (a !== b) return { error: 'Start and end the selection in the same stretch of text: it runs across the edge of bold, italic or linked words.' };
    const names = SAME[tag];
    let inside = null;
    for (let node = a; node && node !== leaf.parent; node = node.parent) if (names.includes(node.name) && node !== leaf) { inside = node; break; }
    if (!inside) { const only = elements(a).find(el => el.start === from && el.end === to && names.includes(el.name)); if (only) inside = only; }
    if (inside && (tag !== 'a' || href === '')) {
      const next = text.slice(0, inside.start) + text.slice(inside.openEnd, inside.closeStart) + text.slice(inside.end);
      return { text: next, from: inside.start, to: inside.start + (inside.closeStart - inside.openEnd) };
    }
    if (inside && tag === 'a') {
      const next = setAttr(text, inside, 'href', href), grown = next.length - text.length;
      return { text: next, from: inside.openEnd + grown, to: inside.closeStart + grown };
    }
    if (from === to) return { error: 'Select the words first.' };
    if (tag === 'a' && !href) return { error: null };
    const open = tag === 'a' ? `<a href="${escapeAttr(href)}">` : `<${tag}>`;
    return { text: text.slice(0, from) + open + text.slice(from, to) + `</${tag}>` + text.slice(to), from: from + open.length, to: to + open.length };
  }
  // An attribute set to `value` (escaped), added when it is not there, removed for null.
  function setAttr(text, el, name, value) {
    const a = attrOf(el, name);
    if (value === null) {
      if (!a) return text;
      let from = a.start; while (from > el.start && isSpace(text[from - 1])) from--;
      return text.slice(0, from) + text.slice(a.end);
    }
    if (a && a.quote !== null) return text.slice(0, a.valueStart) + (a.quote === '' ? `"${escapeAttr(value)}"` : escapeAttr(value, a.quote)) + text.slice(a.valueEnd);
    if (a) return text.slice(0, a.end) + `="${escapeAttr(value)}"` + text.slice(a.end);
    let at = el.openEnd - 1; if (text[at - 1] === '/') at--;
    while (at > el.start && isSpace(text[at - 1])) at--;
    return text.slice(0, at) + ` ${name}="${escapeAttr(value)}"` + text.slice(at);
  }
  // The element children of `parent` as movable pieces: each with the whitespace and
  // comments before it. Null when text stands between them, which a move could lose.
  function pieces(text, parent) {
    const out = [];
    let from = parent.openEnd;
    for (const child of parent.children) {
      if (child.type === 'text' && !SPACE.test(text.slice(child.start, child.end))) return null;
      if (child.type !== 'element') continue;
      out.push({ node: child, start: from, end: child.end, lead: text.slice(from, child.start) });
      from = child.end;
    }
    return { list: out, head: parent.openEnd, tail: from };
  }
  const NOT_MOVABLE = 'There is text between the blocks here, so they cannot be reordered in place. Edit this part’s source instead.';
  // Child `from` of `parent` moved so that it becomes child `to`.
  function moveChild(text, parent, from, to) {
    const p = pieces(text, parent);
    if (!p) return { error: NOT_MOVABLE };
    if (from === to || from < 0 || to < 0 || from >= p.list.length || to >= p.list.length) return { error: null };
    const parts = p.list.map(piece => text.slice(piece.start, piece.end)), leads = p.list.map(piece => piece.lead);
    const bodies = parts.map((part, i) => part.slice(leads[i].length));
    bodies.splice(to, 0, bodies.splice(from, 1)[0]);
    // The whitespace stays where it was and the elements change places.
    const next = text.slice(0, p.head) + bodies.map((body, i) => leads[i] + body).join('') + text.slice(p.tail);
    let caret = p.head; for (let i = 0; i < to; i++) caret += leads[i].length + bodies[i].length;
    return { text: next, caret: caret + leads[to].length };
  }
  function removeChild(text, parent, index) {
    const p = pieces(text, parent);
    if (!p) return { error: NOT_MOVABLE };
    const piece = p.list[index];
    if (!piece) return { error: null };
    // The first child keeps the whitespace that opens the parent; the others take theirs along.
    const from = index === 0 && p.list.length > 1 ? piece.node.start : piece.start, to = index === 0 && p.list.length > 1 ? p.list[1].node.start : piece.end;
    return { text: text.slice(0, from) + text.slice(to), caret: from };
  }
  // `html` added as child `index` of `parent` (after the last when past the end), laid out like its neighbours.
  function insertChild(text, parent, index, html) {
    const p = pieces(text, parent);
    if (!p) return { error: NOT_MOVABLE };
    const lead = (p.list[Math.min(index, p.list.length - 1)] || p.list[0])?.lead ?? (indentOf(text, parent.start) ? indentOf(text, parent.start) + '  ' : '');
    const laid = lead.includes('\n') ? html.replace(/\n/g, '\n' + lead.slice(lead.lastIndexOf('\n') + 1)) : html;
    if (index >= p.list.length) {
      const empty = !p.list.length, close = empty && lead ? indentOf(text, parent.start) : '';
      return { text: text.slice(0, p.tail) + lead + laid + close + text.slice(empty ? parent.closeStart : p.tail), caret: p.tail + lead.length };
    }
    const at = p.list[index].start;
    return { text: text.slice(0, at) + lead + laid + text.slice(at), caret: at + lead.length };
  }
  // Where rendered words sit in the file: the first place (nearest `near`) inside `within`
  // whose shown text, whitespace collapsed, reads `quote`.
  function locate(text, quote, { within = null, near = 0 } = {}) {
    const tree = parse(text), wanted = quote.replace(/\s+/g, ' ').trim();
    if (!wanted) return null;
    let shown = '', space = false;
    const map = [];
    const visit = node => {
      for (const child of node.children) {
        if (child.type === 'text' && !RCDATA.has(node.name)) {
          const d = decode(text.slice(child.start, child.end));
          for (let i = 0; i < d.text.length; i++) {
            if (/\s/.test(d.text[i])) { space = shown.length > 0; continue; }
            if (space) { shown += ' '; map.push([child.start + d.at[i], child.start + d.at[i]]); space = false; }
            let end = i + 1; while (end < d.text.length && d.at[end] === d.at[i]) end++;
            shown += d.text[i]; map.push([child.start + d.at[i], child.start + d.at[end]]);
          }
        } else if (child.type === 'element' && !(child.ns === 'html' && RAW.has(child.name))) { visit(child); if (!PHRASING.has(child.name)) space = shown.length > 0; }
      }
    };
    visit(within || tree.root);
    const hits = [];
    for (let at = shown.indexOf(wanted); at >= 0 && hits.length < 50; at = shown.indexOf(wanted, at + 1)) hits.push(at);
    if (!hits.length) return null;
    const at = hits.sort((x, y) => Math.abs(map[x][0] - near) - Math.abs(map[y][0] - near))[0];
    return { start: map[at][0], end: map[at + wanted.length - 1][1] };
  }

  root.CopycatHtml = { parse, decode, patchText, escapeText, escapeAttr, compile, matches, find, pathOf, runs, applyEdits, shape, leaves, slides, blocks, split, join, wrap,
    setAttr, pieces, moveChild, removeChild, insertChild, locate, elements, walk, attrOf, attrValue, classesOf, phrasingOnly, anyText, deepest, loose,
    VOID, RAW, PHRASING, TEXT_BLOCKS, SPLITS, OPAQUE, SPACE, setDecoder(fn) { decodeEntity = fn; } };
})();
