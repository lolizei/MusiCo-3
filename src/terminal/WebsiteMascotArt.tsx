import {useEffect,useRef,useState} from 'react';
import {websiteScene,websiteMascotGreeting} from './websiteMascot';
import {companionText,type CompanionOptions} from './companion';

/** Paused when hidden/offscreen, stopped on unmount; at most 20 text updates/s. */
export function WebsiteMascotArt({animated,duration,palette,hello=false}:{hello?:boolean;animated:boolean;duration:number;palette:CompanionOptions['palette']}) {
 const pre=useRef<HTMLPreElement>(null);const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{
  if(!animated){setElapsed(0);return;}
  let raf=0,last=0,total=0,visible=true;
  const draw=(now:number)=>{raf=0;if(document.hidden||!visible)return;if(last&&now-last>=50){total+=now-last;setElapsed(total*1.6/duration);last=now;}else if(!last)last=now;raf=requestAnimationFrame(draw);};
  const visibility=()=>{cancelAnimationFrame(raf);last=0;if(!document.hidden&&visible)raf=requestAnimationFrame(draw);};
  const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);visibility();});if(pre.current)observer.observe(pre.current);
  document.addEventListener('visibilitychange',visibility);visibility();
  return()=>{cancelAnimationFrame(raf);observer.disconnect();document.removeEventListener('visibilitychange',visibility);};
 },[animated,duration]);
 const scene=websiteScene(animated?elapsed:0);
 return <pre ref={pre} className={`website-mascot-art${animated?' website-mascot-moving':''}`} style={{animationDuration:`${duration*1.5}s`}} data-look={scene.look} data-morphing={scene.morphing}>
 {companionText(hello?websiteMascotGreeting():scene.text,palette).split(/(\/\/\/|\* \*|\^\^\^|o o)/).map((part,i)=>/^(\/\/\/|\* \*|\^\^\^|o o)$/.test(part)?<span className="website-mascot-cheeks" key={i}>{part}</span>:part)}
 </pre>;
}
