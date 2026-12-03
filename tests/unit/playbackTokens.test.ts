import test from 'node:test';
import assert from 'node:assert/strict';
import { hapTokens } from '../../src/editor/playback/timing';
test('mini locations keep exact offsets and convert cycle duration to absolute audio time', () => {
 const hap = { context: { locations: [{start:3,end:5}, [7,9], [-1,3], [0,100]] }, whole: { begin: 4, end: 4.25 }, value: { duration: 999 } };
 assert.deepEqual(hapTokens(hap, 0.5, 12, 20), [{from:3,to:5,start:12,end:12.5,family:'synth',intensity:1},{from:7,to:9,start:12,end:12.5,family:'synth',intensity:1}]);
 assert.deepEqual(hapTokens(hap, 0, 12, 20), []);
 assert.deepEqual(hapTokens({ context: {} }, .5, 12, 20), []);
});

test('playback metadata classifies sounds and clamps gain without changing audio time', () => {
 const hap = (s:string, gain:number, velocity=1) => ({context:{locations:[[0,2]]},whole:{begin:0,end:1},value:{s,gain,velocity}});
 assert.equal(hapTokens(hap('bd',.25,.5),1,10,2)[0].family,'kick');
 assert.equal(hapTokens(hap('hh',.2),1,10,2)[0].family,'hat');
 assert.equal(hapTokens(hap('sd',10),1,10,2)[0].intensity,1);
 assert.equal(hapTokens(hap('sine',.25,.5),1,10,2)[0].intensity,.125);
});

test('bass families include named low notes while high notes stay synth',()=>{
 const hap=(note:string)=>({context:{locations:[[0,2]]},whole:{begin:0,end:1},value:{s:'sawtooth',note}});
 assert.equal(hapTokens(hap('eb2'),1,0,2)[0].family,'bass');
 assert.equal(hapTokens(hap('c4'),1,0,2)[0].family,'synth');
});
