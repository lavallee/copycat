// The include catalogue (docs/includes.md, "The catalogue"): one JSON file that
// names documents and pictures any document may draw in place with a line of its own,
// <!-- include: NAME -->. Copycat reads it so that an included document is part of the page
// that includes it: its text is edited where it appears and saved into its own file.
//
// The catalogue is the machine's own configuration, like Copycat's config: a name resolves
// only through it, never through a path a browser sends.
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const INCLUDE_LINE = /^<!-- include: ([a-z0-9][a-z0-9._:/-]{0,199}) -->$/gm;
export const INCLUDE_KEY = 'include:';

export const cataloguePath = () => process.env.INCLUDES_CATALOGUE
  || path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'includes', 'catalogue.json');

/** The catalogue's entries, or {} when there is none. A catalogue that cannot be read is an error. */
export async function readCatalogue() {
  let raw;
  try { raw = await readFile(cataloguePath(), 'utf8'); } catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
  let data;
  try { data = JSON.parse(raw); } catch { throw Object.assign(new Error(`The include catalogue at ${cataloguePath()} is not valid JSON.`), { status: 500 }); }
  return data?.v === 1 && data.entries && typeof data.entries === 'object' ? data.entries : {};
}

/** The names a document's text includes, in order, once each. */
export const includedNames = text => [...new Set([...String(text).matchAll(INCLUDE_LINE)].map(m => m[1]))];

/** The file of an included document, or null when the name is not a document in the catalogue. */
export async function includedFile(name) {
  const entry = (await readCatalogue())[name];
  return entry?.kind === 'markdown' && typeof entry.path === 'string' && path.isAbsolute(entry.path) ? entry : null;
}
