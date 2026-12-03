import { useEffect, useRef } from 'react';

/** Keep the foreground compositor active independently of AudioContext/playback.
 * One pixel is redrawn at the selected target. No React render or audio scheduler
 * runs per frame; hidden/minimized windows stop and resume on visibilitychange.
 */
export function useInterfaceFrames(target:30|60|120) {
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d',{alpha:false});if(!canvas||!ctx)return;
  let raf=0,last=0,start=0,frames=0,phase=false,nativeVisible=true;const interval=1000/target;
  const tick=(now:number)=>{
   raf=0;if(document.hidden || !nativeVisible)return;
   if(!start)start=now;
   const delta=now-last;
   if(!last||delta>=interval-.5){last=now-(delta%interval);ctx.fillStyle=phase?'#101010':'#111111';ctx.fillRect(0,0,1,1);phase=!phase;frames++;}
   if(now-start>=1000){window.dispatchEvent(new CustomEvent('musico-interface-rate',{detail:{target,measured:Math.round(frames*1000/(now-start))}}));frames=0;start=now;}
   raf=requestAnimationFrame(tick);
  };
  const resume=()=>{cancelAnimationFrame(raf);raf=0;last=0;start=0;frames=0;if(!document.hidden && nativeVisible)raf=requestAnimationFrame(tick);};
  const unsubscribe=window.desktopApp?.onVisibility?.(visible=>{nativeVisible=visible;resume();});
  document.addEventListener('visibilitychange',resume);resume();
  return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',resume);unsubscribe?.();};
 },[target]);
 return ref;
}
