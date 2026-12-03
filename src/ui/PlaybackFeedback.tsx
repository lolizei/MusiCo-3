import {useEffect,useState} from 'react';
import {useReducedMotion} from '../settings/useReducedMotion';
export interface PlaybackNotice {kind:'run'|'stop'|'error';serial:number}
/** Decorative confirmation only; engine status/errors remain in the terminal. */
export function PlaybackFeedback({notice,animations}:{notice:PlaybackNotice|null;animations:boolean}) {
 const reduced=useReducedMotion();const [visible,setVisible]=useState(false);
 useEffect(()=>{if(!notice)return;setVisible(true);const timer=setTimeout(()=>setVisible(false),1400);return()=>clearTimeout(timer);},[notice]);
 if(!visible||!notice||!animations||reduced)return null;
 const label=notice.kind==='run'?'[ >> ] CODE LIVE':notice.kind==='stop'?'[ -- ] STOPPED':'[ !! ] CHECK CODE';
 return <div key={notice.serial} className={`playback-feedback playback-feedback-${notice.kind}`} data-testid="playback-feedback" aria-hidden="true">{label}</div>;
}
