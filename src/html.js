// Server entry for the shared HTML model in extension/html.js.
import { decodeHTML } from 'entities';
import '../extension/html.js';

const model = globalThis.CopycatHtml;
model.setDecoder(decodeHTML);
export const { parse, decode, patchText, runs, applyEdits, shape, slides, leaves, blocks, split, join, wrap, setAttr, moveChild, removeChild, insertChild, locate, find, compile } = model;
export default model;
