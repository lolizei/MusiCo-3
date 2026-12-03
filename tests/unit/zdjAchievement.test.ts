import test from 'node:test';
import assert from 'node:assert/strict';
import { isZdjTrack } from '../../src/achievements/trackName';
import { discover, emptyDiscoveries, loadDiscoveries, saveDiscoveries } from '../../src/achievements/model';
import { earnedAchievementIds, discoveryStats } from '../../desktop/achievement-sync.mjs';

test('ZDJ requires exact case-insensitive title and nonempty saved content', () => {
  for (const name of ['zdj', 'ZDJ', ' ZdJ ']) assert.equal(isZdjTrack({ name, code: 'note("c4")' }), true);
  for (const name of ['zdj remix', 'my zdj', 'zdj.beat', 'z dj', 'ｚｄｊ', '']) assert.equal(isZdjTrack({ name, code: 'note("c4")' }), false);
  assert.equal(isZdjTrack({ name: 'zdj', code: ' \n ' }), false);
});
test('ZDJ persists additively and unlocks only once through guarded native eligibility', () => {
  const original = discover(emptyDiscoveries(), {type:'theme'}, 10).state;
  const {state, earned} = discover(original, {type:'zdj'}, 20);
  assert.deepEqual(earned, ['ZDJ']); assert.equal(state.unlocked.NEW_LOOK, 10);
  assert.deepEqual(discover(state, {type:'zdj'}, 30).earned, []);
  let text = '';
  const kv = {removeItem:()=>{text='';}, getItem:()=>text, setItem:(_key:string,value:string)=>{text=value;}};
  assert.equal(saveDiscoveries(kv,state),true);
  assert.equal(loadDiscoveries(kv).unlocked.ZDJ,20);
  assert.deepEqual(earnedAchievementIds(text),['NEW_LOOK','ZDJ']);
  assert.equal(discoveryStats(text).DISCOVERY_ZDJ,1);
  assert.ok(!earnedAchievementIds(JSON.stringify({...state,flags:['theme']})).includes('ZDJ'));
  assert.ok(!earnedAchievementIds(JSON.stringify({...state,unlocked:{NEW_LOOK:10}})).includes('ZDJ'));
});
