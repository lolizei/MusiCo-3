import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SNIPPETS,TUTORIAL} from '../../src/tutorials/content';
import {GENRE_SNIPPETS} from '../../src/tutorials/genres';
import {discover,emptyDiscoveries,loadDiscoveries,REWARDS_KEY,STARTER_SOUNDS} from '../../src/achievements/model';
import {createMemoryStore} from '../../src/projects/store';
import {discoveryStats,earnedAchievementIds} from '../../desktop/achievement-sync.mjs';
import definitions from '../../desktop/achievement-definitions.json';
import stats from '../../desktop/stat-definitions.json';

test('October catalogue retains legacy progress while genre previews count once',()=>{
 assert.equal(SNIPPETS.length,118);assert.equal(TUTORIAL.length,20);assert.equal(GENRE_SNIPPETS.length,30);
 assert.equal(new Set(SNIPPETS.map(s=>s.label)).size,118);
 assert.ok(SNIPPETS.every(s=>s.label.length>0&&s.label.length<=128));
 let state=emptyDiscoveries();
 for(const snippet of SNIPPETS.filter(s=>s.category!=='genres').slice(0,5))state=discover(state,{type:'snippet',id:snippet.label},100).state;
 state=discover(state,{type:'snippet',id:'legacy label retained'},100).state;
 for(const snippet of GENRE_SNIPPETS)for(let i=0;i<3;i++)state=discover(state,{type:'snippet',id:snippet.label},200).state;
 assert.equal(state.snippets.length,36);assert.equal(state.unlocked.SNIPPETS_5,100);assert.equal(state.unlocked.SNIPPETS_20,200);
 const store=createMemoryStore();store.setItem(REWARDS_KEY,JSON.stringify(state));const loaded=loadDiscoveries(store);
 assert.deepEqual(loaded,state);assert.equal(discoveryStats(JSON.stringify(loaded)).DISCOVERY_SNIPPETS,36);
 assert.deepEqual(earnedAchievementIds(JSON.stringify(loaded)),['SNIPPETS_5','SNIPPETS_20']);
});

test('all 118 snippet IDs and nine starter sounds fit existing Steam bounds',()=>{
 let state=emptyDiscoveries();
 for(const s of SNIPPETS)state=discover(state,{type:'snippet',id:s.label},100).state;
 for(const id of [...STARTER_SOUNDS,'white','custom-import'])state=discover(state,{type:'sound',id},100).state;
 assert.equal(state.sounds.length,9);assert.equal(state.snippets.length,118);
 const progress=discoveryStats(JSON.stringify(state));
 for(const definition of stats){assert.ok(Number.isInteger(progress[definition.id]));assert.ok(progress[definition.id]>=0&&progress[definition.id]<=definition.max);}
 assert.equal(progress.DISCOVERY_SOUNDS,9);assert.equal(progress.DISCOVERY_SNIPPETS,118);
 assert.ok(earnedAchievementIds(JSON.stringify(state)).includes('SOUNDS_9'));
});

test('Steam catalogue IDs and thresholds retain the prepared compatibility contract',()=>{
 const contract:Record<string,[string,number]>={NEW_LOOK:['DISCOVERY_THEME',1],TERMINAL_FRIEND:['DISCOVERY_COMPANION',1],GUIDE:['DISCOVERY_GUIDE',1],FIRST_SONG:['DISCOVERY_SONG',1],FIRST_RECORDING:['DISCOVERY_RECORDING',1],FIRST_EXPORT:['DISCOVERY_EXPORT',1],PIANO:['DISCOVERY_PIANO',1],MATH:['DISCOVERY_MATH',1],SOUNDS_3:['DISCOVERY_SOUNDS',3],SOUNDS_5:['DISCOVERY_SOUNDS',5],SOUNDS_9:['DISCOVERY_SOUNDS',9],SNIPPETS_5:['DISCOVERY_SNIPPETS',5],SNIPPETS_20:['DISCOVERY_SNIPPETS',20],HOURS_1:['DISCOVERY_ACTIVE_SECONDS',3600],HOURS_10:['DISCOVERY_ACTIVE_SECONDS',36000],HOURS_50:['DISCOVERY_ACTIVE_SECONDS',180000]};
 assert.deepEqual(Object.fromEntries(definitions.slice(0,16).map(d=>[d.id,[d.stat,d.statGoal]])),contract);
 const links=readFileSync('steam/achievements/progress-links.tsv','utf8').trimEnd().split('\n').slice(1,17).map(line=>line.split('\t'));
 assert.equal(links.length,16);
 for(const [id,stat,min,max] of links){assert.deepEqual([stat,Number(max)],contract[id]);assert.equal(Number(min),0);}
 const bounds=Object.fromEntries(stats.slice(0,11).map(s=>[s.id,s.max]));
 assert.deepEqual(bounds,{DISCOVERY_THEME:1,DISCOVERY_COMPANION:1,DISCOVERY_GUIDE:1,DISCOVERY_SONG:1,DISCOVERY_RECORDING:1,DISCOVERY_EXPORT:1,DISCOVERY_PIANO:1,DISCOVERY_MATH:1,DISCOVERY_SOUNDS:9,DISCOVERY_SNIPPETS:256,DISCOVERY_ACTIVE_SECONDS:1000000});
});
