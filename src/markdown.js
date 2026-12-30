// Server entry for the shared Markdown model in extension/markdown.js.
import { decodeHTML } from 'entities';
import '../extension/markdown.js';

const model = globalThis.CopycatMarkdown;
model.setDecoder(decodeHTML);
export const { parse, nodes, shape, visible, locate, diffLines, joinDiff, escapeHtml } = model;
export default model;
