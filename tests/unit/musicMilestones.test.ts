import test from 'node:test';import assert from 'node:assert/strict';
import {MusicMilestones} from '../../src/achievements/musicMilestones';
import type {Project} from '../../src/projects/store';
import {discover,emptyDiscoveries} from '../../src/achievements/model';
import {earnedAchievementIds,discoveryStats,syncAchievements} from '../../desktop/achievement-sync.mjs';
import {websiteMascotFrame,websiteMascotGreeting} from '../../src/terminal/websiteMascot';
const p:Project={id:'one',name:'song',code:'note("c4").s("piano")',engine:'strudel',formatVersion:1,createdAt:1,updatedAt:1};
const frame=(time:number,revision=1,source=p.code,intensity=1)=>({time,revision,source,tokens:[{from:0,to:4,start:0,end:8,intensity}]});
function play(m:MusicMilestones){const ticket=m.beginRun(p.id,p.code);m.acceptRun(ticket,frame(0));for(const time of [1,1.06,1.12,1.2])m.observe(frame(time),.1,p.id,p.code);}
test('Sound Math requires actual signal AND same-project/revision save, with durable storage',()=>{
 const m=new MusicMilestones();m.mathProject(p);play(m);assert.deepEqual(m.ready(p,true),[]);
 m.saved({...p,id:'other'});assert.deepEqual(m.ready(p,true),[]);m.saved({...p,code:'different'});assert.deepEqual(m.ready(p,true),[]);
 m.saved(p);assert.deepEqual(m.ready(p,false),[]);assert.deepEqual(m.ready({...p,code:'changed'},true),[]);assert.deepEqual(m.ready(p,true),['mathSong']);assert.deepEqual(m.ready(p,true),[]);
});
test('RUN success, silence, muted events, lookahead, preview and stale source are insufficient',()=>{
 for(const mode of ['no-signal','mute','lookahead','revision','source','tab','no-run'] as const){const m=new MusicMilestones();m.mathProject(p);const ticket=m.beginRun(p.id,p.code);if(mode!=='no-run')m.acceptRun(ticket,frame(0));m.saved(p);
  for(const time of [1,1.1,1.2,1.3]){const f=frame(time,mode==='revision'?2:1,mode==='source'?'other':p.code,mode==='mute'?0:1);if(mode==='lookahead')f.tokens[0].start=9;m.observe(f,mode==='no-signal'?0:.1,mode==='tab'?'other':p.id,p.code);}
  assert.deepEqual(m.ready(p,true),[],mode);
 }
 const fresh=new MusicMilestones();play(fresh);fresh.saved(p);assert.deepEqual(fresh.ready(p,true),[],'no math origin means preview/copy cannot qualify');
});
test('return requires explicit close/open with same persisted identity/code and real playback',()=>{
 const m=new MusicMilestones();m.openedProject(p);play(m);assert.deepEqual(m.ready(p,true),[]);
 m.closedProject(p);m.openedProject({...p,id:'other'});play(m);assert.deepEqual(m.ready(p,true),[]);
 m.openedProject(p);play(m);assert.deepEqual(m.ready(p,true),['returnProject']);assert.deepEqual(m.ready(p,true),[]);
});
test('failed/new evaluation invalidates old candidate; late evaluation cannot overwrite newer run',()=>{
 const m=new MusicMilestones();m.mathProject(p);const old=m.beginRun(p.id,p.code);m.beginRun(p.id,'other');m.acceptRun(old,frame(1));m.saved(p);assert.deepEqual(m.ready(p,true),[]);
 play(m);m.saved(p);m.cancel();assert.deepEqual(m.ready(p,true),[]);
});
test('new fixed flags round-trip through existing guarded Steam eligibility; reconnect is retryable',async()=>{
 let state=emptyDiscoveries();for(const type of ['mathSong','returnProject'] as const)state=discover(state,{type},100).state;
 const text=JSON.stringify(state);assert.deepEqual(earnedAchievementIds(text),['RETURN_TO_PROJECT','MATH_TO_MUSIC']);assert.equal(discoveryStats(text).DISCOVERY_MATH_SONG,1);
 let available=false,calls=0;const accepted=new Set<string>();const steam={account:'76561198000000001',status:()=>({available,enabled:available,error:null}),submitAchievements:(ids:string[])=>{calls++;ids.forEach(id=>accepted.add(id));}};
 const saves={discoveries:async()=>text};assert.ok((await syncAchievements(saves,steam)).error);available=true;assert.equal((await syncAchievements(saves,steam)).error,null);await syncAchievements(saves,steam);assert.equal(calls,2);assert.equal(accepted.size,2);
});
test('greeting is the existing bundled mascot with one eye changed and constant geometry',()=>{
 const normal=websiteMascotFrame(false,true).split('\n'),wink=websiteMascotGreeting().split('\n');assert.equal(wink.length,normal.length);assert.ok(wink.every((row,i)=>row.length===normal[i].length));assert.equal(wink[0],normal[0]);assert.equal(wink[7],normal[7]);assert.notEqual(wink.join('\n'),normal.join('\n'));
});
