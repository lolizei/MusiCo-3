import {useEffect,useRef} from 'react';
import type {EngineAudioOutput} from '../engines/types';
import type {PlaybackFrame} from '../editor/playback/timing';
import type {Project} from '../projects/store';
import {saveStatus} from '../projects/desktopStorage';
import {MusicMilestones,type MusicFlag} from './musicMilestones';
interface Options {getAudioOutput():EngineAudioOutput|null;getPlaybackFrame():PlaybackFrame|null;isPlaying():boolean;current():{id:string;code:string};stored(id:string):Project|null;persistent:boolean;record(flag:MusicFlag):void}
/** Main-thread 20Hz signal observation; no audio callback or per-frame allocation. */
export function useMusicMilestones(tracker:MusicMilestones,options:Options){
 const live=useRef(options);live.current=options;
 useEffect(()=>{
  let analyser:AnalyserNode|null=null,output:EngineAudioOutput|null=null;
  const samples=new Float32Array(256);
  const disconnect=()=>{if(analyser&&output){try{output.node.disconnect(analyser);}catch{/* engine closed */}analyser.disconnect();}analyser=null;output=null;};
  const timer=window.setInterval(()=>{
   const o=live.current,t=tracker.target;if(!t||document.hidden){disconnect();return;}
   if(!t.heard&&t.revision!==null){
    if(!o.isPlaying()){tracker.cancel();disconnect();return;}
    const next=o.getAudioOutput();
    if(!next||next.context.state!=='running'){disconnect();return;}
    try{
     if(output?.node!==next.node){disconnect();output=next;analyser=next.context.createAnalyser();analyser.fftSize=256;next.node.connect(analyser);}
     analyser!.getFloatTimeDomainData(samples);let peak=0;for(const n of samples)peak=Math.max(peak,Math.abs(n));
     const current=o.current();tracker.observe(o.getPlaybackFrame(),peak,current.id,current.code);
    }catch{tracker.cancel();disconnect();return;}
   }
   if(tracker.target?.heard){
    disconnect();const status=saveStatus();
    for(const flag of tracker.ready(o.stored(t.id),o.persistent&&(!window.desktopApp?.saves||(status.pending===0&&!status.error))))o.record(flag);
   }
  },50);
  return()=>{clearInterval(timer);disconnect();};
 },[tracker]);
}
