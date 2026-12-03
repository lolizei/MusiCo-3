import {useReducedMotion} from '../settings/useReducedMotion';
import {useEffect,useRef,useState} from 'react';
import {DEFAULT_STARTUP,startupFrame,startupWink,type StartupOptions} from './startup';

/** Adapted from the owner's musicoindex.html loader; never runs its demo code. */
export function StartupGreeting({enabled,animations,options=DEFAULT_STARTUP}:{enabled:boolean;animations:boolean;options?:StartupOptions}) {
 const reduced=useReducedMotion();const box=useRef<HTMLElement>(null);
 const [visible,setVisible]=useState(()=>enabled&&animations&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{
  if(!visible||!enabled||!animations||reduced)return;
  const dismiss=()=>setVisible(false);
  const pointer=(event:PointerEvent)=>{if(!(event.target instanceof Node)||!box.current?.contains(event.target))dismiss();};
  let raf=0,last=-Infinity;const start=performance.now();
  const frame=(now:number)=>{if(now-last>=1000/30){setElapsed(now-start);last=now;}raf=requestAnimationFrame(frame);};
  raf=requestAnimationFrame(frame);
  const timer=window.setTimeout(dismiss,options.duration);
  window.addEventListener('keydown',dismiss,true);window.addEventListener('pointerdown',pointer,true);
  return()=>{cancelAnimationFrame(raf);clearTimeout(timer);window.removeEventListener('keydown',dismiss,true);window.removeEventListener('pointerdown',pointer,true);};
 },[visible,enabled,animations,reduced,options.duration]);
 useEffect(()=>{if(reduced||!enabled||!animations)setVisible(false);},[reduced,enabled,animations]);
 if(!visible||!enabled||!animations||reduced)return null;
 const p=Math.min(1,elapsed/(options.duration*.6));const progress=Math.max(0,Math.min(1,(elapsed/options.duration-.6)/.3));const filled=Math.round(progress*20);
 return <section ref={box} data-palette={options.palette} className={`startup-greeting startup-logo-welcome${options.glow?' startup-glow':''}`} aria-label="Welcome" data-testid="startup-greeting">
  <pre className="startup-logo" aria-hidden="true">{startupFrame(p,options.style,options.wink&&startupWink(elapsed,options.duration))}</pre>
  <pre className="startup-progress" aria-hidden="true">{`welcome MusiCo:3 [${'#'.repeat(filled)}${'.'.repeat(20-filled)}] ${Math.round(progress*100)}%`}</pre>
  <small>MusiCo:3 · Code for Music — press any key to skip</small>
  <button className="tbtn" onClick={()=>setVisible(false)}>Skip welcome</button>
 </section>;
}
