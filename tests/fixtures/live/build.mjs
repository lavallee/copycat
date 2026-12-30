// A stand-in for a site's build in the live-page test: draws content.md with Copycat's own
// Markdown model into site/index.html, the way a real page's build would with its renderer.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
await import(pathToFileURL(path.resolve(process.env.COPYCAT_PROJECT, 'extension/markdown.js')).href);
const M = globalThis.CopycatMarkdown;
const [file = 'content.md', out = 'site'] = process.argv.slice(2);
const text = readFileSync(file, 'utf8');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Footnotes are written the way markdown-it-footnote writes them, and worked out here from
// the text, not taken from Copycat's reading of footnotes (the model is asked for none):
// a reference whose label has a definition becomes a superscript link numbered by first
// reference, and the definitions leave the text and come back as a list at the end.
const NOTE = /^\[\^([^\]\s]+)\]:[ \t]*/;
const labels = new Set([...text.matchAll(/^\[\^([^\]\s]+)\]:/gm)].map(m => m[1]));
const order = [], uses = new Map(), notes = new Map();
const refs = html => html.replace(/\[\^([^\]\s]+)\]/g, (all, label) => {
  if (!labels.has(label)) return all;
  if (!order.includes(label)) order.push(label);
  const n = order.indexOf(label) + 1, again = uses.get(label) || 0;
  uses.set(label, again + 1);
  return `<sup class="footnote-ref"><a href="#fn${n}" id="fnref${n}${again ? `:${again}` : ''}">[${n}${again ? `:${again}` : ''}]</a></sup>`;
});
const runs = (block, list = block.runs || []) => list.map(run => run.image ? `<img src="${esc(run.src)}" alt="${esc(run.alt || '')}">`
  : run.marks.reduceRight((html, mark) => mark === 'a' ? `<a href="${esc(run.href)}">${html}</a>` : `<${mark}>${html}</${mark}>`, run.marks.includes('code') ? esc(run.text) : refs(esc(run.text)))).join('');
let html = '', list = null;
const close = () => { if (list) { html += `</${list}>\n`; list = null; } };
const KIT = { wide: ['div', 'article-breakout'], callout: ['aside', 'callout'] };
// An include line (docs/includes.md) is drawn as the catalogue's document, marked with its name.
const catalogue = (() => { try { return JSON.parse(readFileSync(process.env.INCLUDES_CATALOGUE, 'utf8')).entries; } catch { return {}; } })();
const draw = (source, blocks) => { for (const block of blocks) {
  if (block.type === 'comment') {
    const name = /^<!-- include: (\S+) -->$/.exec(drawing.slice(block.start, block.end).trim())?.[1];
    if (name && catalogue[name]?.kind === 'markdown') { close(); html += `<section class="include" data-include="${esc(name)}">\n`; drawText(readFileSync(catalogue[name].path, 'utf8')); close(); html += '</section>\n'; }
    continue;
  }
  if (block.type === 'directive' && KIT[block.name]) {
    close();
    const from = source.indexOf('\n', block.start) + 1, to = source.lastIndexOf('\n', block.end - 1), inner = source.slice(from, to);
    html += `<${KIT[block.name][0]} class="${KIT[block.name][1]}">\n`; drawText(inner); close(); html += `</${KIT[block.name][0]}>\n`;
    continue;
  }
  if (block.type !== 'li') close();
  const note = block.type === 'paragraph' && NOTE.exec(drawing.slice(block.start, block.end));
  if (note) {
    // The definition's own words: its runs without the "[^label]: " they open with.
    let cut = note[0].length;
    const words = block.runs.map(run => { const drop = Math.min(cut, run.image ? 0 : run.text.length); cut -= drop; return run.image ? run : { ...run, text: run.text.slice(drop) }; }).filter(run => run.image || run.text);
    notes.set(note[1], runs(block, words));
    continue;
  }
  if (block.type === 'heading') html += `<h${block.level}>${runs(block)}</h${block.level}>\n`;
  else if (block.type === 'paragraph') html += `<p>${runs(block)}</p>\n`;
  else if (block.type === 'quote') html += `<blockquote><p>${runs(block)}</p></blockquote>\n`;
  else if (block.type === 'hr') html += '<hr>\n';
  else if (block.type === 'li') { if (list !== block.list) { close(); list = block.list; html += `<${list}>\n`; } html += `<li>${runs(block)}</li>\n`; }
  else if (block.type === 'table') html += `<div class="article-table"><table class="data">${block.rows.map(row => `<tr>${row.map(cell => `<${cell.header ? 'th' : 'td'}>${runs(block, cell.runs)}</${cell.header ? 'th' : 'td'}>`).join('')}</tr>`).join('')}</table></div>\n`;
  else if (block.type === 'image') { const m = /^!\[([^\]]*)\]\(([^)\s]+)/.exec(drawing.slice(block.start, block.end)); html += `<figure class="shot"><img src="${esc(m[2])}" alt="${esc(m[1])}"></figure>\n`; }
  else if (block.type === 'code') html += `<pre><code>${esc(drawing.slice(block.start, block.end).replace(/^```.*\n|\n```$/g, ''))}</code></pre>\n`;
} };
let drawing = text;
const runsOf = (block, list) => runs(block, list);
function drawText(source) { const saved = drawing; drawing = source; draw(source, M.parse(source, {}).blocks); drawing = saved; }
drawText(text);
close();
if (order.some(label => notes.has(label))) html += `<hr class="footnotes-sep">\n<section class="footnotes">\n<ol class="footnotes-list">\n${order.filter(label => notes.has(label)).map(label => { const n = order.indexOf(label) + 1;
  return `<li id="fn${n}" class="footnote-item"><p>${notes.get(label)}${Array.from({ length: uses.get(label) }, (_, k) => ` <a href="#fnref${n}${k ? `:${k}` : ''}" class="footnote-backref">\u21a9\ufe0e</a>`).join('')}</p>\n</li>`; }).join('\n')}\n</ol>\n</section>\n`;
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/dot.svg`, '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><circle cx="6" cy="6" r="5" fill="#205e48"/></svg>');
writeFileSync(`${out}/index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Live fixture</title>
<style>body{font:17px/1.55 Georgia,serif;margin:0}main{max-width:44rem;margin:auto;padding:40px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}img{max-width:100%}</style></head>
<body><main><article><h1>Live fixture</h1>
${html}</article></main></body></html>\n`);
