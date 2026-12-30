// What Copycat tells an agent about a deck (a page registered with "deck": true, whose
// source is the HTML file itself): which slide the owner is on, what the markup contract
// of artoo-deck is, and the routines written for slides. Nothing here writes anything.
import html from './html.js';

// The page's `chat.format` replaces this; `artoo edit` writes the same contract there.
export const DECK_FORMAT = 'The document is one HTML file: a slide deck built on artoo-deck, and the file is the page itself (there is no build step). '
  + 'Slides are the <section class="deck-slide" data-act="…" data-short="…"> elements inside <main class="deck-stage" data-deck>, in order. '
  + 'data-act groups consecutive slides into an act in the overview; data-short is the slide’s short label there. '
  + 'A slide’s content is in <div class="deck-inner">; its speaker note is <aside class="deck-notes"><b>Speaker note</b><p>…</p></aside> at the end of that box. '
  + 'Edit by exact find and replace on the HTML: copy "find" from the file, tags and indentation included, and write valid HTML in "replace" with &amp; &lt; &gt; escaped in text. '
  + 'The deck- class prefix belongs to the library: use the deck- classes already in the file (deck-eyebrow, deck-lede, deck-stat-row, deck-stat, deck-grid two/three/four, deck-cell, deck-facts, deck-callout, deck-figure, deck-table-wrap, deck-notes) as they are used there, '
  + 'never invent a new class that starts with deck-, and give any class of your own a name outside that prefix. '
  + 'Do not touch the <head>, the header.deck-bar, the overview, help or script elements. A slide that needs scrolling is two slides: prefer fewer words.';

export const DECK_ROUTINES = [
  { name: 'slide-point', title: 'Tighten this slide to its point', description: 'One claim, fewer words, on the slide in view.',
    code: 'Work on the current slide only (it is given with this request). Decide the one point it makes and tighten the slide to that point: a title that states the claim, and only the words, figures and bullets that carry it. Move anything worth saying but not showing into the slide’s speaker note. Keep every fact and figure that stays exactly as written. Make each change its own edit.' },
  { name: 'slide-notes', title: 'Write speaker notes for this slide', description: 'What to say while the slide in view is up.',
    code: 'Write the speaker note for the current slide only (it is given with this request): what to say aloud while it is up, in the presenter’s voice, in three to five short sentences, adding what the slide leaves out rather than reading it. Use only facts that are in the deck. If the slide has an <aside class="deck-notes">, replace the paragraphs inside it and keep its <b> label; if it has none, add one at the end of the slide’s .deck-inner, written like the notes on the other slides.' },
  { name: 'deck-titles', title: 'Check the titles tell the story', description: 'Read the slide titles in order as one argument.',
    code: 'Read only the slide titles (each slide’s h1 or h2) in order, with each slide’s data-act and data-short. They should read as one argument a listener could follow without the slides. In your reply list the titles in order and say where the story breaks: a title that is a topic rather than a claim, a step that is missing, two slides making the same point, an act label that no longer fits. Then fix the titles and short labels that need it, one edit each, and leave the slides’ other content alone.' },
  { name: 'slide-split', title: 'Split this slide in two', description: 'The slide in view becomes two slides, one point each.',
    code: 'Split the current slide (it is given with this request) into two slides, each making one point. Write the second as a new <section class="deck-slide"> directly after the first, with the same data-act, its own data-short, the same structure and classes the deck already uses, and its own title. Divide the existing content between them rather than adding new claims, and divide the speaker note the same way. Do it as one edit that replaces the whole slide.' },
];

// The slide a request is made from: its number, labels and exact source, read from the
// current draft. `selection.slide` is a slide index from the browser; nothing else of it is trusted.
export function deckSlide(page, texts, selection) {
  if (!page?.deck || !Number.isInteger(selection?.slide) || selection.slide < 0) return null;
  const spec = (page.sources || []).find(s => s.html && typeof texts[s.file] === 'string');
  if (!spec) return null;
  const text = texts[spec.file];
  let deck = null;
  try { deck = html.slides(text, html.parse(text), spec.scope); } catch { deck = null; }
  const slide = deck?.slides[selection.slide];
  if (!slide) return null;
  return { file: spec.file, number: slide.index + 1, of: deck.slides.length, act: slide.act || '', short: slide.short || '', hasNote: !!slide.notes, source: text.slice(slide.start, slide.end).slice(0, 60_000) };
}
export const deckBrief = slide => `<current_slide file="${slide.file}" number="${slide.number}" of="${slide.of}"${slide.act ? ` act=${JSON.stringify(slide.act)}` : ''}${slide.short ? ` short=${JSON.stringify(slide.short)}` : ''}>\n`
  + `The owner is on this slide. "This slide" and "the current slide" mean it. Its source, exactly as in the draft:\n${slide.source}\n</current_slide>`;
