import test from 'node:test';
import assert from 'node:assert/strict';
import { explainError } from '../../src/engines/explain';
import { toDiagnostic } from '../../src/engines/diagnostics';
const names=['note','sound','gain','setcpm'];
test('recognized hints retain the original diagnostic and location without mutating it', () => {
 const fixtures=[
  ['nte is not defined',/Did you mean "note"/],
  ['myMissingValue is not defined',/define this value before/],
  ['pattern.gaib is not a function',/gain/],
  ["Cannot read properties of undefined (reading 'gain')",/defined before chaining/],
  ['[mini] Unexpected token ]',/Brackets inside patterns/],
  ['Unterminated string constant',/opening and a closing quote/],
  ['Unexpected token (4:2)',/brackets/],
  ['Unable to decode audio data',/save\/export first/],
  ['Failed to fetch',/connection/],
  ['sound missing_bank not found! Is it loaded?',/sound name and sample source/],
  ['AudioWorklet processor unavailable',/restart/],
 ];
 for(const [message,expected] of fixtures){
  const diagnostic={...toDiagnostic(String(message)),line:4,column:3};const before=structuredClone(diagnostic);
  const result=explainError(diagnostic,names);assert.match(result.details.join(' '),expected as RegExp);
  assert.equal(result.technical,message);assert.equal(result.line,4);assert.deepEqual(diagnostic,before);
 }
});
test('unknown errors retain their exact text without speculative syntax advice',()=>{
 for(const message of ['Arrangement service unavailable','parse error in JSON configuration','<script>alert(1)</script>','unexpected external condition']){
  const result=explainError({message,line:7},names);
  assert.equal(result.technical,message);assert.equal(result.headline,message);assert.deepEqual(result.details,[]);assert.equal(result.line,7);
 }
});
test('resource and worklet errors never become name or mini-notation advice',()=>{
 for(const message of ['could not load AudioWorklet effects: Failed to fetch','Unable to decode audio data','sound bd not found! Is it loaded?']){
  const result=explainError(toDiagnostic(message),names);
  assert.doesNotMatch(result.details.join(' '),/Did you mean|Brackets inside patterns/);
 }
});
