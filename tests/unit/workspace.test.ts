import test from 'node:test';import assert from 'node:assert/strict';
import {playbackVisible,togglePlayback,workspacePreset,sanitizeWorkspace,DEFAULT_WORKSPACE,WORKSPACE_PRESETS} from '../../src/settings/workspace';
import {sanitizeSettings,DEFAULT_SETTINGS} from '../../src/settings/settings';
import {TOOLBAR_ITEMS} from '../../src/settings/toolbar';
test('old and untrusted workspace settings migrate safely',()=>{
 assert.deepEqual(sanitizeWorkspace({companion:'false',playback:0,meters:false,terminal:false}),{companion:true,playback:true,meters:false});
 assert.deepEqual(sanitizeSettings({}).workspace,DEFAULT_WORKSPACE);
 for(const name of WORKSPACE_PRESETS)assert.deepEqual(sanitizeSettings({...DEFAULT_SETTINGS,...workspacePreset(name)}).workspace,workspacePreset(name).workspace);
});
test('presets change only layout allowlist; reset restores visibility and toolbar',()=>{
 const allowed=['editorOnly','workspace','beginnerMode','guideOpen','audioVisualizer','inlineControls','inlineVisuals','playbackHighlighting','toolbarOrder','toolbarVisible','toolbarMore'];
 for(const name of WORKSPACE_PRESETS)assert.deepEqual(Object.keys(workspacePreset(name)).sort(),allowed.sort());
 assert.deepEqual(workspacePreset('Focus').toolbarVisible,['settings']);assert.deepEqual(workspacePreset('Beginner').toolbarOrder,TOOLBAR_ITEMS);
 assert.deepEqual(workspacePreset('Beginner').workspace,DEFAULT_WORKSPACE);
});

test('editor-only mode defaults off, persists only valid booleans, reset exits it',()=>{
 assert.equal(sanitizeSettings({}).editorOnly,false);assert.equal(sanitizeSettings({editorOnly:'true'}).editorOnly,false);assert.equal(sanitizeSettings({editorOnly:true}).editorOnly,true);assert.equal(workspacePreset('Beginner').editorOnly,false);
});

test('editor-only optional visuals migrate safely and cannot overwrite normal view preferences',()=>{
 const empty={playback:false,view:'spectrum',inlineVisuals:false,companion:false,highlighting:null,leftCompanion:'robot',leftSpeed:'inherit'};assert.deepEqual(sanitizeSettings({}).editorOnlyExtras,empty);
 assert.deepEqual(sanitizeSettings({editorOnlyExtras:{playback:'yes',view:'execute-code',inlineVisuals:1,companion:{}}}).editorOnlyExtras,empty);
 const normal={playbackView:'fire',audioVisualizer:false,inlineVisuals:false,workspace:{companion:false,meters:true,playback:false}};
 const settings=sanitizeSettings({...normal,editorOnlyExtras:{playback:true,view:'piano',inlineVisuals:true,companion:true}});
 assert.equal(settings.playbackView,'fire');assert.equal(settings.audioVisualizer,false);assert.equal(settings.inlineVisuals,false);assert.equal(settings.workspace.playback,false);assert.equal(settings.editorOnlyExtras.view,'piano');assert.equal(settings.editorOnlyExtras.playback,true);
});

test('editor-only highlights inherit by default and preserve explicit on/off choices',()=>{
 assert.equal(sanitizeSettings({}).editorOnlyExtras.highlighting,null);
 assert.equal(sanitizeSettings({editorOnlyExtras:{highlighting:'yes'}}).editorOnlyExtras.highlighting,null);
 for(const normal of [true,false]) {
  const inherited=sanitizeSettings({playbackHighlighting:normal});
  assert.equal(inherited.editorOnlyExtras.highlighting ?? inherited.playbackHighlighting,normal);
  for(const chosen of [true,false]) {
   const explicit=sanitizeSettings({playbackHighlighting:normal,editorOnlyExtras:{highlighting:chosen}});
   assert.equal(explicit.editorOnlyExtras.highlighting,chosen);
   assert.equal(explicit.playbackHighlighting,normal);
  }
 }
});

test('second editor-only companion defaults safely and accepts only registered presets',()=>{
 assert.equal(sanitizeSettings({}).editorOnlyExtras.leftCompanion,'robot');assert.equal(sanitizeSettings({editorOnlyExtras:{leftCompanion:'run-code'}}).editorOnlyExtras.leftCompanion,'robot');for(const id of ['cat','garden','quiet','off'])assert.equal(sanitizeSettings({editorOnlyExtras:{leftCompanion:id}}).editorOnlyExtras.leftCompanion,id);
});

test('Playback action follows active mode and preserves the other mode and selected views',()=>{
 for(const editorOnly of [false,true])for(const visible of [false,true]){
  const before=sanitizeSettings({...DEFAULT_SETTINGS,editorOnly,workspace:{companion:false,meters:true,playback:visible},editorOnlyExtras:{playback:visible,view:'piano'}});
  const after=sanitizeSettings({...before,...togglePlayback(before)});
  assert.equal(playbackVisible(after),!visible);
  assert.deepEqual(editorOnly?after.workspace:after.editorOnlyExtras,editorOnly?before.workspace:before.editorOnlyExtras);
  assert.equal(after.editorOnlyExtras.view,'piano');assert.equal(after.playbackView,before.playbackView);
 }
});

test('guide visibility migrates from old mode but persists independently of error explanations',()=>{
 assert.equal(sanitizeSettings({beginnerMode:false}).guideOpen,false);
 assert.equal(sanitizeSettings({beginnerMode:true,guideOpen:false}).guideOpen,false);
 assert.equal(sanitizeSettings({beginnerMode:false,guideOpen:true}).guideOpen,true);
 assert.equal(sanitizeSettings({guideOpen:'yes'}).guideOpen,true);
});

test('left companion speed migrates without changing main speed and accepts only known speeds',()=>{
 assert.equal(sanitizeSettings({terminalAnimationSpeed:'slow'}).editorOnlyExtras.leftSpeed,'inherit');
 for(const speed of ['slow','normal','fast']){const s=sanitizeSettings({terminalAnimationSpeed:'slow',editorOnlyExtras:{leftSpeed:speed}});assert.equal(s.editorOnlyExtras.leftSpeed,speed);assert.equal(s.terminalAnimationSpeed,'slow');}
 for(const value of ['execute',100,null])assert.equal(sanitizeSettings({editorOnlyExtras:{leftSpeed:value}}).editorOnlyExtras.leftSpeed,'inherit');
});

test('master boost defaults off, is bounded and persists independently of volume and mute',()=>{
 assert.equal(sanitizeSettings({}).masterBoostDb,0);assert.equal(sanitizeSettings({masterBoostDb:'12'}).masterBoostDb,0);
 const s=sanitizeSettings({masterVolume:50,masterMuted:true,masterBoostDb:50});assert.equal(s.masterBoostDb,12);assert.equal(s.masterVolume,50);assert.equal(s.masterMuted,true);
 assert.equal(sanitizeSettings({masterBoostDb:-4}).masterBoostDb,0);
});
