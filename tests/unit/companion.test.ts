import test from 'node:test';import assert from 'node:assert/strict';
import {sanitizeCompanion,DEFAULT_COMPANION,smoothEnergy,companionText} from '../../src/terminal/companion';
import {sanitizeSettings} from '../../src/settings/settings';
test('companion settings ignore arbitrary code, CSS and out-of-range values',()=>{
 assert.deepEqual(sanitizeCompanion({size:999,color:'url(secret)',placement:'fixed',palette:'eval',reactive:'yes',code:'run()'}),DEFAULT_COMPANION);
 const expected={size:'large',placement:'left',palette:'binary',color:'accent',reactive:true};assert.deepEqual(sanitizeSettings({companion:expected}).companion,expected);
 assert.deepEqual(sanitizeSettings({}).companion,DEFAULT_COMPANION);
});
test('reactivity is bounded and smooths attack and release without flashes',()=>{
 const high=new Float32Array(1024).fill(1),zero=new Float32Array(1024);
 assert.equal(smoothEnergy(0,zero),0);assert.equal(smoothEnergy(0,high),.2);assert.ok(smoothEnergy(1,zero)>.9);
 assert.equal(smoothEnergy(0,new Float32Array([NaN])),0);
 assert.equal(companionText('#o*','binary'),'101');assert.equal(companionText('#o*','dots'),'.o.');
});
