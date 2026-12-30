import { test } from "node:test";
import assert from "node:assert/strict";
import {applyStyle,applyRange,validateRuns,retainRuns} from '../src/formatting.js';
test('bold and italic overlap without changing words, and clearing preserves surrounding styles',()=>{
  const text='One useful phrase and another.';
  let runs=applyStyle(text,undefined,'useful phrase','bold');runs=applyStyle(text,runs,'phrase and','italic');
  assert.equal(runs.map(r=>r.text).join(''),text);assert.deepEqual(runs.find(r=>r.text==='phrase'),{text:'phrase',bold:true,italic:true});
  runs=applyStyle(text,runs,'phrase','plain');assert.ok(runs.find(r=>r.text==='useful ').bold);assert.ok(!runs.find(r=>r.text==='phrase').bold);
});
test('a unique context can identify repeated target words without source offsets',()=>{
  const text='agent and agent';assert.throws(()=>applyStyle(text,undefined,'agent','bold'),/unique/);
  const runs=applyStyle(text,undefined,'agent and','bold',false,'agent');assert.deepEqual(runs,[{text:'agent',bold:true,italic:false},{text:' and agent',bold:false,italic:false}]);
  assert.deepEqual(applyRange(text,runs,0,5,'bold',true),validateRuns(text));
});
test('runs retain repeated text and reject markup, paths, offsets and mismatched content',()=>{
  const runs=[{text:'yes',bold:true,italic:false},{text:' yes',bold:false,italic:true}];assert.equal(validateRuns('yes yes',runs).length,2);
  for(const bad of [[{text:'yes yes',bold:true,italic:false,html:'<script>'}],[{text:'wrong',bold:true,italic:false}],[{text:'yes yes',bold:1,italic:false}]])assert.throws(()=>validateRuns('yes yes',bad));
  assert.ok(retainRuns('A bold word.','Keep bold word.',applyStyle('A bold word.',undefined,'bold','bold')).some(r=>r.bold&&r.text==='bold'));
});
