import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet } from '@codemirror/view';
import type { InlineRuntime } from './runtime';
import type { InlineVisual } from './visuals';

const setVisuals = StateEffect.define<DecorationSet>();
const visualField = StateField.define<DecorationSet>({
 create: () => Decoration.none,
 update(value,tr) {
   if (tr.docChanged) value=Decoration.none;
   for(const effect of tr.effects) if(effect.is(setVisuals)) value=effect.value;
   return value;
 },
 provide: field => EditorView.decorations.from(field),
});
const visualCleanups = new WeakMap<HTMLElement, () => void>();
class VisualWidget extends WidgetType {
 constructor(readonly entry: InlineVisual, readonly getAnalyser: (id: string) => AnalyserNode|null, readonly getTime: () => number) {super();}
 eq(other: VisualWidget) { return this.entry === other.entry; }
 toDOM(view: EditorView) {
   const host=document.createElement('div');host.className='inline-visual';host.dataset.kind=this.entry.type;
   const title=document.createElement('button');title.className='inline-visual-toggle';title.type='button';
   const label=this.entry.type === '_scope' ? 'scope' : 'piano roll';
   title.textContent=`${this.entry.expanded?'▾':'▸'} ${label}`;title.setAttribute('aria-expanded',String(this.entry.expanded));title.setAttribute('aria-label',`${this.entry.expanded?'Collapse':'Expand'} inline ${label}`);host.dataset.expanded=String(this.entry.expanded);title.title='This expression only. Expand for a live view.';
   const canvas=document.createElement('canvas');canvas.height=100;canvas.setAttribute('aria-label',`Inline ${label}: this expression`);canvas.hidden=!this.entry.expanded;canvas.setAttribute('role','img');
   host.append(title,canvas);
   const ctx=canvas.getContext('2d'); if(!ctx) return host;
   let frame=0,last=0,visible=false,disposed=false,frames=0;
   let buffer=new Float32Array(1024);
   const draw=(now: number) => {
     frame=0;
     if(disposed || !visible || document.hidden || !this.entry.active || !this.entry.expanded) return;
     frame=requestAnimationFrame(draw);
     if(now-last<1000/30) return; last=now;
     try {
       const width=Math.max(80,Math.min(1400,host.clientWidth-16));if(canvas.width!==width) canvas.width=width;
       const color=getComputedStyle(host).getPropertyValue('--accent').trim() || '#80ffb0';
       ctx.clearRect(0,0,width,100);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.5;
       if(this.entry.type === '_scope') {
         const analyser=this.getAnalyser(this.entry.id);
         if(analyser) {if(buffer.length!==analyser.fftSize) buffer=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(buffer);} else buffer.fill(0);
         let peak=0;ctx.beginPath();
         for(let x=0;x<width;x++){const sample=buffer[Math.floor(x*buffer.length/width)];peak=Math.max(peak,Math.abs(sample));const y=50-Math.max(-1,Math.min(1,sample))*44;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
         ctx.stroke();canvas.dataset.peak=String(peak);
       } else {
         // Same audio clock as event targets; never infer a pattern from master FFT.
         const time=this.getTime();
         for(let i=this.entry.notes.length-1;i>=0;i--) if(this.entry.notes[i].end<time-4) this.entry.notes.splice(i,1);
         ctx.globalAlpha=.25;for(let row=0;row<8;row++){ctx.beginPath();ctx.moveTo(0,row*12+3);ctx.lineTo(width,row*12+3);ctx.stroke();}ctx.globalAlpha=1;
         for(const note of this.entry.notes){const x=(note.start-time+3)/4*width;const w=Math.max(2,(note.end-note.start)/4*width);const y=88-(note.midi%48)/48*80;ctx.fillRect(x,y,w,4);}
         ctx.beginPath();ctx.moveTo(width*.75,0);ctx.lineTo(width*.75,100);ctx.stroke();
         canvas.dataset.notes=this.entry.notes.map(n=>n.midi).join(',');
       }
       canvas.dataset.frames=String(++frames);
     } catch { cancelAnimationFrame(frame);frame=0;disposed=true;title.textContent='Inline visualization unavailable; playback is unchanged.'; }
   };
   const resume=()=>{if(!frame && visible && !document.hidden && !disposed && this.entry.expanded) frame=requestAnimationFrame(draw);};
   const pause=()=>{cancelAnimationFrame(frame);frame=0;};
   const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible)resume();else pause();});observer.observe(host);
   title.addEventListener('click',()=>{this.entry.expanded=!this.entry.expanded;canvas.hidden=!this.entry.expanded;host.dataset.expanded=String(this.entry.expanded);title.textContent=`${this.entry.expanded?'▾':'▸'} ${label}`;title.setAttribute('aria-expanded',String(this.entry.expanded));title.setAttribute('aria-label',`${this.entry.expanded?'Collapse':'Expand'} inline ${label}`);if(this.entry.expanded)resume();else pause();view.requestMeasure();});
   const visibility=()=>{if(document.hidden)pause();else resume();};document.addEventListener('visibilitychange',visibility);
   visualCleanups.set(host,()=>{disposed=true;pause();observer.disconnect();document.removeEventListener('visibilitychange',visibility);});
   return host;
 }
 destroy(dom: HTMLElement) {visualCleanups.get(dom)?.();visualCleanups.delete(dom);}
 ignoreEvent() {return true;}
}
export function inlineVisualWidgets(getRuntime:()=>InlineRuntime|null,enabled:()=>boolean,getAnalyser:(id:string)=>AnalyserNode|null,getTime:()=>number) {
 return [visualField,ViewPlugin.fromClass(class {
   timer: ReturnType<typeof setInterval>;key='';
   constructor(readonly view: EditorView) {getRuntime()?.visuals.setEnabled(enabled());this.timer=setInterval(()=>this.refresh(),80);}
   refresh() {
     const runtime=getRuntime();if(!runtime)return;
     runtime.visuals.setEnabled(enabled());
     const valid=enabled() && runtime.source===this.view.state.doc.toString();
     const key=`${valid}:${runtime.visuals.revision}`;if(key===this.key)return;this.key=key;
     const ranges=valid ? runtime.visuals.entries.map(entry=>Decoration.widget({widget:new VisualWidget(entry,getAnalyser,getTime),block:true,side:1}).range(this.view.state.doc.lineAt(entry.to).to)) : [];
     this.view.dispatch({effects:setVisuals.of(Decoration.set(ranges,true))});
   }
   destroy(){clearInterval(this.timer);}
 })];
}
