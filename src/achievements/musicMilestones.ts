import type { Project } from '../projects/store';
import type { PlaybackFrame } from '../editor/playback/timing';
export type MusicFlag = 'returnProject' | 'mathSong';
interface Target { id:string; code:string; ticket:number; revision:number|null; readings:number; first:number|null; heard:boolean; saved:boolean; returned:boolean; math:boolean }
/** Session-bounded provenance, not a reward UI. No parsing, network or audio work. */
export class MusicMilestones {
 private serial=0;
 private closed=new Map<string,string>();
 private returned=new Map<string,string>();
 private math=new Map<string,string>();
 private completed=new Set<MusicFlag>();
 target:Target|null=null;
 private put(map:Map<string,string>,id:string,code:string){map.set(id,code);if(map.size>32)map.delete(map.keys().next().value!);}
 closedProject(p:Project){if(p.engine==='strudel'&&p.code.trim())this.put(this.closed,p.id,p.code);}
 openedProject(p:Project){if(this.closed.get(p.id)===p.code){this.put(this.returned,p.id,p.code);this.closed.delete(p.id);}}
 mathProject(p:Project){if(p.engine==='strudel'&&p.code.trim())this.put(this.math,p.id,p.code);}
 beginRun(id:string,code:string){const ticket=++this.serial;if(this.returned.get(id)!==code&&this.math.get(id)!==code){this.target=null;return ticket;}this.target={id,code,ticket,revision:null,readings:0,first:null,heard:false,saved:false,returned:this.returned.get(id)===code,math:this.math.get(id)===code};return ticket;}
 acceptRun(ticket:number,frame:PlaybackFrame|null){const t=this.target;if(!t||t.ticket!==ticket)return;if(!frame||frame.source!==t.code){this.target=null;return;}t.revision=frame.revision;}
 cancel(){this.serial++;this.target=null;}
 saved(p:Project){const t=this.target;if(t&&t.revision!==null&&p.id===t.id&&p.code===t.code&&p.engine==='strudel')t.saved=true;}
 observe(frame:PlaybackFrame|null,peak:number,id:string,code:string){
  const t=this.target;if(!t||t.revision===null||t.heard)return;
  if(!frame||frame.revision!==t.revision||frame.source!==t.code||id!==t.id||code!==t.code){this.target=null;return;}
  if(!Number.isFinite(peak)||peak<0.00001||!frame.tokens.some(n=>n.start<=frame.time&&n.end>frame.time&&(n.intensity??1)>0))return;
  if(t.first===null)t.first=frame.time;
  if(frame.time>t.first)t.readings++;
  if(t.readings>=3&&frame.time-t.first>=0.15)t.heard=true;
 }
 ready(p:Project|null,durable:boolean):MusicFlag[]{
  const t=this.target;if(!t||!t.heard||!durable||!p||p.id!==t.id||p.code!==t.code||p.engine!=='strudel')return [];
  const flags:MusicFlag[]=[];
  if(t.returned&&!this.completed.has('returnProject'))flags.push('returnProject');
  if(t.math&&t.saved&&!this.completed.has('mathSong'))flags.push('mathSong');
  for(const f of flags)this.completed.add(f);
  return flags;
 }
}
