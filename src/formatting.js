// Server entry for the shared formatting model in extension/formatting.js.
import '../extension/formatting.js';

const model = globalThis.CopycatFormatting;
export const { validateRuns, styled, applyStyle, applyRange, retainRuns } = model;
export default model;
