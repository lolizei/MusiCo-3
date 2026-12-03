import type {Snippet} from '../content';
export type Difficulty='simple'|'medium'|'technique';
export interface GenreSnippet extends Snippet {genre:string; difficulty:Difficulty}
export function lesson(genre:string,name:string,bpm:number,difficulty:Difficulty,title:string,explanation:string,code:string):GenreSnippet {
 return {availability:'offline',genre,difficulty,label:`${name}: ${title}`,category:'genres',info:`Offline · ${difficulty}. ${explanation}`,code:`// ${name}: ${explanation}\nsetcpm(${bpm}/4)\n${code}\n`};
}
export const kick=(pattern:string,shape=0,gain=.09)=>`$: n("${pattern}").s("sine").freq(55).attack(0.001).decay(0.13).sustain(0).release(0.025).shape(${shape}).gain(${gain})`;
export const snare=(pattern:string)=>`$: n("${pattern}").s("white").hpf(1400).attack(0.001).decay(0.07).sustain(0).release(0.02).gain(0.035)`;
export const hats=(pattern='0*8')=>`$: n("${pattern}").s("white").hpf(6500).attack(0.001).decay(0.012).sustain(0).release(0.008).gain(0.012)`;
