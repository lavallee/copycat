// Copycat formatting model: bold and italic for editable JSX text, as runs of
// { text, bold, italic }. One classic script shared by the server (imported for its side
// effect by src/formatting.js), the extension and the injected host editor, like
// extension/markdown.js. Runs are structured content only: they never carry markup, a
// path or a source position, and the server writes them as escaped strings inside
// <strong> and <em> (src/source.js).
(() => {
  const root = typeof globalThis !== 'undefined' ? globalThis : window;
  if (root.CopycatFormatting) return;

  // The runs of `text` in canonical form: empty runs dropped, equal neighbours joined.
  // Throws when the runs carry anything but text, bold and italic, or do not spell `text`.
  function validateRuns(text, runs) {
    if (runs === undefined) runs = [{ text, bold: false, italic: false }];
    if (!Array.isArray(runs) || runs.length > 500) throw new Error('Choose up to 500 formatted text runs.');
    const result = [];
    for (const run of runs) {
      if (!run || typeof run !== 'object' || Object.keys(run).some(k => !['text', 'bold', 'italic'].includes(k)) || typeof run.text !== 'string'
        || typeof run.bold !== 'boolean' || typeof run.italic !== 'boolean') throw new Error('Only text, bold and italic are supported in formatting runs.');
      if (!run.text) continue;
      const previous = result.at(-1);
      if (previous && previous.bold === run.bold && previous.italic === run.italic) previous.text += run.text;
      else result.push({ text: run.text, bold: run.bold, italic: run.italic });
    }
    if (result.map(r => r.text).join('') !== text) throw new Error('Formatted text no longer matches this draft. Your draft is kept.');
    return result;
  }
  const styled = runs => runs?.some(r => r.bold || r.italic) || false;
  // Style the one place `target` occurs inside `quote`, which must occur once in `text`:
  // a phrase in its context names a place without a source offset.
  function applyStyle(text, runs, quote, style, toggle = false, target = quote) {
    if (typeof quote !== 'string' || !quote.trim() || text.indexOf(quote) < 0 || text.indexOf(quote) !== text.lastIndexOf(quote))
      throw new Error('Formatting needs an exact, unique context phrase. Include surrounding words if it repeats.');
    if (typeof target !== 'string' || !target.trim() || !quote.includes(target) || quote.indexOf(target) !== quote.lastIndexOf(target))
      throw new Error('The formatting target must occur once inside its context phrase.');
    const start = text.indexOf(quote) + quote.indexOf(target);
    return applyRange(text, runs, start, start + target.length, style, toggle);
  }
  // Used only for a selection in the page's own text, never as a source mapping.
  function applyRange(text, runs, start, end, style, toggle = false) {
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > text.length || end <= start) throw new Error('Select text to format.');
    if (!['bold', 'italic', 'plain'].includes(style)) throw new Error('Choose bold, italic or plain text.');
    let cursor = 0;
    const pieces = [];
    for (const run of validateRuns(text, runs)) {
      const next = cursor + run.text.length;
      const points = [...new Set([cursor, next, Math.max(cursor, Math.min(next, start)), Math.max(cursor, Math.min(next, end))])].sort((a, b) => a - b);
      for (let i = 0; i < points.length - 1; i++)
        pieces.push({ ...run, text: run.text.slice(points[i] - cursor, points[i + 1] - cursor), inside: points[i] >= start && points[i + 1] <= end });
      cursor = next;
    }
    // With `toggle`, a selection that is already all bold (or italic) loses it.
    const remove = toggle && style !== 'plain' && pieces.filter(r => r.inside).every(r => r[style]);
    return validateRuns(text, pieces.map(({ inside, ...run }) => inside ? (style === 'plain' ? { ...run, bold: false, italic: false } : { ...run, [style]: !remove }) : run));
  }
  // The formatting of `before` carried onto `after`, for each styled phrase that is still
  // there exactly once. A phrase that was reworded or now repeats goes back to plain text.
  function retainRuns(before, after, runs) {
    const previous = validateRuns(before, runs);
    if (before === after) return previous;
    let result = validateRuns(after);
    for (const run of previous) {
      if (!styled([run]) || !run.text.trim() || !after.includes(run.text) || after.indexOf(run.text) !== after.lastIndexOf(run.text)) continue;
      if (run.bold) result = applyStyle(after, result, run.text, 'bold');
      if (run.italic) result = applyStyle(after, result, run.text, 'italic');
    }
    return result;
  }

  root.CopycatFormatting = { validateRuns, styled, applyStyle, applyRange, retainRuns };
})();
