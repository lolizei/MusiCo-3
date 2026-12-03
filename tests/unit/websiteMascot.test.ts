import test from 'node:test';import assert from 'node:assert/strict';
import {websiteMascotFrame} from '../../src/terminal/websiteMascot';
import {TERMINAL_ANIMATIONS,isTerminalAnimation} from '../../src/terminal/animations';
import {sanitizeSettings} from '../../src/settings/settings';
test('website mascot matches bounded original artwork and animates eyes without changing dimensions',()=>{
 const frames=[websiteMascotFrame(false),websiteMascotFrame(true),websiteMascotFrame(false,true)];
 for(const frame of frames){assert.equal(frame.split('\n').length,10);assert.ok(frame.split('\n').every(row=>row.length===27));assert.ok(frame.includes('///'));assert.ok(frame.includes('[#'));}
 assert.notEqual(frames[0],frames[1]);assert.notEqual(frames[0],frames[2]);
 assert.equal(TERMINAL_ANIMATIONS.find(a=>a.id==='musico')?.frames.length,4);
});
test('website mascot persists in both existing companion selectors without replacing old choices',()=>{
 assert.equal(isTerminalAnimation('musico'),true);
 const settings=sanitizeSettings({terminalAnimation:'musico',editorOnlyExtras:{leftCompanion:'musico'}});
 assert.equal(settings.terminalAnimation,'musico');assert.equal(settings.editorOnlyExtras.leftCompanion,'musico');
 assert.equal(sanitizeSettings({terminalAnimation:'cat'}).terminalAnimation,'cat');assert.equal(isTerminalAnimation('html-script'),false);
});

test('all website part families are reachable and morphs stay bounded',async()=>{
 const {websiteForm,websiteMorph,websiteScene,WEBSITE_EARS,WEBSITE_EYES,WEBSITE_MOUTHS,WEBSITE_CHEEKS,WEBSITE_EXTRAS}=await import('../../src/terminal/websiteMascot');
 const seen={ears:new Set(),eyes:new Set(),mouth:new Set(),cheeks:new Set(),extra:new Set()};
 for(let i=0;i<20000;i++){const form=websiteForm(i);for(const key of Object.keys(seen) as (keyof typeof seen)[])seen[key].add(form[key]);}
 for(const [key,values] of [['ears',Object.keys(WEBSITE_EARS)],['eyes',Object.keys(WEBSITE_EYES)],['mouth',WEBSITE_MOUTHS],['cheeks',WEBSITE_CHEEKS],['extra',WEBSITE_EXTRAS]] as const)assert.deepEqual([...seen[key]].sort(),[...values].sort());
 const a=websiteMascotFrame(false),b=websiteMascotFrame(false,false,websiteForm(1));
 assert.equal(websiteMorph(a,b,-1),a);assert.equal(websiteMorph(a,b,1400),b);
 for(const t of [0,2500,20001,20700,21400,40001]){const scene=websiteScene(t);assert.equal(scene.text.split('\n').length,10);assert.ok(scene.text.split('\n').every(row=>row.length===27));}
 assert.equal(websiteScene(20700).morphing,true);assert.equal(websiteScene(21400).morphing,false);
});
