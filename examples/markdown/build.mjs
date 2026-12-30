// A very small site build, so that this example needs no other tools: it draws content.md
// into site/index.html. Your own page uses whatever you already build it with (Eleventy,
// Hugo, Pandoc, a script); Copycat only runs the command you name and serves the result.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../extension/markdown.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const text = readFileSync(path.join(here, 'content.md'), 'utf8');
const escape = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inline = runs => runs.map(run => run.image ? `<img src="${escape(run.src)}" alt="${escape(run.alt || '')}">` : run.marks.reduceRight(
  (html, mark) => mark === 'a' ? `<a href="${escape(run.href)}">${html}</a>` : `<${mark}>${html}</${mark}>`, escape(run.text))).join('');

let html = '', list = '';
for (const block of globalThis.CopycatMarkdown.parse(text, {}).blocks) {
  if (list && block.type !== 'li') { html += `</${list}>\n`; list = ''; }
  if (block.type === 'li') { if (!list) { list = block.list; html += `<${list}>\n`; } html += `<li>${inline(block.runs)}</li>\n`; }
  else if (block.type === 'heading') html += `<h${block.level}>${inline(block.runs)}</h${block.level}>\n`;
  else if (block.type === 'quote') html += `<blockquote><p>${inline(block.runs)}</p></blockquote>\n`;
  else if (block.type === 'paragraph') html += `<p>${inline(block.runs)}</p>\n`;
  else if (block.type === 'hr') html += '<hr>\n';
  else if (block.type === 'image') {
    const [, alt, src] = /^!\[([^\]]*)\]\(([^)\s]+)/.exec(text.slice(block.start, block.end));
    html += `<figure><img src="${escape(src)}" alt="${escape(alt)}"></figure>\n`;
  } else if (block.type !== 'comment') html += `<pre>${escape(text.slice(block.start, block.end))}</pre>\n`;   // tables, code: shown as written
}
if (list) html += `</${list}>\n`;

mkdirSync(path.join(here, 'site'), { recursive: true });
if (existsSync(path.join(here, 'assets'))) cpSync(path.join(here, 'assets'), path.join(here, 'site/assets'), { recursive: true });
writeFileSync(path.join(here, 'site/index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Growing tomatoes</title>
<style>body{margin:0;background:#fbfaf5;color:#22281f;font:18px/1.6 Georgia,serif}main{max-width:40rem;margin:auto;padding:56px 24px 160px}h1,h2{font-weight:400;line-height:1.2}h1{font-size:44px}img{max-width:100%}blockquote{margin:28px 0;padding-left:20px;border-left:3px solid #2f6b46;font-style:italic}</style></head>
<body><main><article><h1>Growing tomatoes</h1>
${html}</article></main></body></html>
`);
