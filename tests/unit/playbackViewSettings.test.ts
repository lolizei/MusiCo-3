import test from 'node:test';import assert from 'node:assert/strict';
import { PLAYBACK_VIEWS, sanitizePlaybackView } from '../../src/audio/playbackViews';
import { sanitizeSettings, loadSettings, saveSettings } from '../../src/settings/settings';
import { createMemoryStore } from '../../src/projects/store';
test('all thirteen stable Playback view IDs round-trip through the existing settings collection',()=>{
 const kv=createMemoryStore();assert.equal(PLAYBACK_VIEWS.length,13);
 for(const playbackView of PLAYBACK_VIEWS){
  const settings=sanitizeSettings({playbackView});assert.equal(saveSettings(kv,settings),true);
  assert.equal(loadSettings(kv).playbackView,playbackView);
  assert.equal(JSON.parse(kv.getItem('beatexe.settings.v1')!).playbackView,playbackView);
 }
});
test('old or invalid Playback settings safely retain the spectrum default',()=>{
 for(const input of [undefined,null,{},'scope',4,['piano'],{playbackView:'unknown'},{playbackView:'../../private'}])assert.equal(sanitizeSettings(input).playbackView,'spectrum');
 for(const value of ['',undefined,false,{id:'piano'},'Scope'])assert.equal(sanitizePlaybackView(value),'spectrum');
});
