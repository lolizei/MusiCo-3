import test from 'node:test';import assert from 'node:assert/strict';
import {DEFAULT_STARTUP,sanitizeStartup,startupFrame,STARTUP_LOGO,startupWink} from '../../src/ui/startup';
import {sanitizeSettings} from '../../src/settings/settings';
test('startup preferences migrate safely and bound untrusted values',()=>{
 assert.deepEqual(sanitizeSettings({}).startupOptions,DEFAULT_STARTUP);
 assert.deepEqual(sanitizeStartup({style:'script',duration:Infinity,glow:'yes'}),DEFAULT_STARTUP);
 assert.equal(sanitizeStartup({duration:99999}).duration,5000);assert.equal(sanitizeStartup({duration:-1}).duration,1200);
 assert.deepEqual(sanitizeSettings({startupOptions:{style:'reveal',duration:4000,glow:false}}).startupOptions,{style:'reveal',duration:4000,glow:false,wink:true,palette:'theme'});
});
test('logo frames preserve dimensions and finish at the supplied logo without HTML',()=>{
 for(const style of ['scramble','reveal'] as const){for(const p of [0,.3,.8,1])assert.deepEqual(startupFrame(p,style).split('\n').map(r=>r.length),STARTUP_LOGO.map(r=>r.length));assert.equal(startupFrame(1,style),STARTUP_LOGO.join('\n'));}
 assert.notEqual(startupFrame(0,'scramble'),startupFrame(1,'scramble'));
});

test('winks preserve the exact logo dimensions and settings use only known palettes',()=>{
 const open=startupFrame(1,'reveal'),wink=startupFrame(1,'reveal',true);
 assert.notEqual(open,wink);assert.deepEqual(wink.split('\n').map(r=>r.length),open.split('\n').map(r=>r.length));
 assert.equal(startupWink(1500,2400),true);assert.equal(startupWink(1000,2400),false);assert.equal(startupWink(2100,2400),false);
 assert.equal(sanitizeStartup({palette:'url(evil)',wink:'yes'}).palette,'theme');assert.equal(sanitizeStartup({wink:false,palette:'amber'}).wink,false);
});
