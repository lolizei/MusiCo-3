import test from 'node:test';
import assert from 'node:assert/strict';
import { InlineRuntime } from '../../src/editor/inline/runtime';
import { sanitizeSettings } from '../../src/settings/settings';
function setup() {
 const r = new InlineRuntime();r.begin('s("sine").gain(slider(0.3, 0, 1))');
 const from=r.source.indexOf('0.3');const cell=r.cell('slider_'+from,.3);
 r.install([{type:'slider',from,to:from+3,min:0,max:1}]);return {r,cell};
}
test('slider edits, undo and redo update cells without evaluation, preserving offsets',()=>{
 const {r,cell}=setup(); const original=r.source;
 r.edit(original.replace('0.3','0.72'));assert.equal(cell.value,.72);assert.equal(r.sliders[0].to-r.sliders[0].from,4);
 r.edit(original);assert.equal(cell.value,.3);r.edit(original.replace('0.3','0.72'));assert.equal(cell.value,.72);
});
test('unrelated edits, out-of-range input, STOP/new evaluation invalidate widgets and freeze old cells',()=>{
 for(const code of ['//edit\ns("sine").gain(slider(0.3, 0, 1))','s("sine").gain(slider(20, 0, 1))']) {const {r,cell}=setup();r.edit(code);assert.equal(r.sliders.length,0);assert.equal(cell.value,.3);}
 const {r,cell}=setup();r.begin('new');assert.equal(r.sliders.length,0);r.cell('other',1);assert.equal(cell.value,.3);
});
test('unsupported expressions and invalid bounds do not create controls; old settings migrate',()=>{
 const {r}=setup();r.install([{type:'slider',from:0,to:5,min:0,max:1},{type:'slider',from:20,to:23,min:5,max:0}]);assert.equal(r.sliders.length,0);
 assert.equal(sanitizeSettings({}).inlineControls,true);assert.equal(sanitizeSettings({inlineControls:false}).inlineControls,false);
});

test('inline visualization resources are bounded, separate and disposed on edits/off',()=>{
 const r=new InlineRuntime();r.visuals.setEnabled(true);r.begin('s("sine")._scope()');
 const cleaned:string[]=[];r.visuals.setCleanup(id=>cleaned.push(id));
 const entry=r.visuals.create('_widget__scope_0','_scope')!;
 r.install([{type:'_scope',index:0,to:r.source.length}]);assert.equal(r.visuals.entries[0],entry);
 r.edit('//changed');assert.equal(entry.active,false);assert.deepEqual(cleaned,['_widget__scope_0']);
 r.visuals.setEnabled(true);for(let i=0;i<20;i++)r.visuals.create(String(i),'_scope');assert.equal(r.visuals.pending.size,8);
 r.visuals.setEnabled(false);assert.equal(r.visuals.pending.size,0);assert.equal(r.visuals.entries.length,0);
 assert.equal(sanitizeSettings({}).inlineVisuals,false);
});
