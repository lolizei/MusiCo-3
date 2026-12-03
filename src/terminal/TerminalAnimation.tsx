import {WebsiteMascotArt} from './WebsiteMascotArt';
import { useEffect, useRef, type CSSProperties } from 'react';
import { useReducedMotion } from '../settings/useReducedMotion';
import type { EngineAudioOutput } from '../engines/types';
import { DEFAULT_COMPANION, companionText, smoothEnergy, type CompanionOptions } from './companion';
import { ANIMATION_SPEEDS, TERMINAL_ANIMATIONS, type AnimationSpeed, type TerminalAnimationId } from './animations';

export function TerminalAnimation({ selection, speed, preview = false, options = DEFAULT_COMPANION, getOutput, playing = false, animations = true, testId, hello = false }: {
  hello?:boolean; testId?: string; selection: TerminalAnimationId; speed: AnimationSpeed; preview?: boolean; options?: CompanionOptions; getOutput?: () => EngineAudioOutput | null; playing?: boolean; animations?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el=host.current;
    if(!el || !options.reactive || !animations || !playing || preview || reduced || selection==='off') return;
    const output=getOutput?.();if(!output)return;
    let analyser:AnalyserNode;
    try {analyser=output.context.createAnalyser();analyser.fftSize=1024;output.node.connect(analyser);} catch {return;}
    const buffer=new Float32Array(1024);let frame=0,last=0,energy=0,visible=true;
    const reset=()=>{el.style.transform='';el.dataset.energy='0';};
    const draw=(time:number)=>{frame=0;if(document.hidden || !visible)return;frame=requestAnimationFrame(draw);if(time-last<1000/30)return;last=time;
      try {analyser.getFloatTimeDomainData(buffer);energy=smoothEnergy(energy,buffer);el.style.transform=`translateY(${-energy*2}px)`;el.dataset.energy=energy.toFixed(3);}
      catch {cancelAnimationFrame(frame);frame=0;reset();}
    };
    const visibility=()=>{cancelAnimationFrame(frame);frame=0;if(!document.hidden && visible)frame=requestAnimationFrame(draw);};
    const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);visibility();});observer.observe(el);
    document.addEventListener('visibilitychange',visibility);frame=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',visibility);try {output.node.disconnect(analyser);} catch { /* engine reset */ }analyser.disconnect();reset();};
  },[options.reactive,animations,playing,preview,reduced,selection,getOutput]);
  const animation = TERMINAL_ANIMATIONS.find(item => item.id === selection);
  if (!animation?.frames.length) return null;
  const duration = ANIMATION_SPEEDS[speed];
  return <div ref={host} style={{ '--companion-size': `${options.size === 'small' ? 10 : options.size === 'large' ? 16 : 12}px`, '--companion-lines': Math.max(...animation.frames.map(frame => frame.split('\n').length)), fontSize: options.size === 'small' ? 10 : options.size === 'large' ? 16 : 12, order: options.placement === 'left' ? -1 : 0, color: `var(--${options.color === 'accent' ? 'accent' : options.color === 'muted' ? 'fg-muted' : 'highlight'})` } as CSSProperties} className={`terminal-art${preview ? ' terminal-art-preview' : ''}`} aria-hidden="true"
    data-testid={preview ? 'terminal-animation-preview' : testId ?? 'terminal-animation'} data-animation={selection} data-speed={speed}
    title={`${animation.name} — ${options.reactive ? 'audio-reactive decoration' : 'decorative animation'}`}>
    {selection==='musico'?<WebsiteMascotArt hello={hello&&!reduced&&animations} animated={animations&&!reduced} duration={duration} palette={options.palette}/>:animation.frames.map((frame, index) => <pre key={index} className={`terminal-art-frame terminal-art-frame-${index}`}
      style={{ animationDuration: `${duration}s`, animationDelay: `${-duration * ((4 - index) % 4) / 4}s` }}>{companionText(frame,options.palette)}</pre>)}
  </div>;
}
