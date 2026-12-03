import { MATH_MUSIC } from './mathMusic';
export function MathMusicNotes({onTryCode}: {onTryCode(title:string,code:string):void}) {
 return <details className="note-lesson"><summary>Math Music: formulas you can hear</summary>
 <p>A note sequence decides which pitch plays next. A control curve changes pitch, volume or filter. An audio waveform describes the rapid vibration itself. A graph alone does not tell us which of these it represents.</p>
 <p>Sound Math currently samples filter, volume and pan curves at bass-note starts. These lessons add pitch sequences and layered oscillators using ordinary Strudel code; they do not add an arbitrary waveform formula engine.</p>
 <p>Start with the falling pitch, then beating tones. Each example uses quiet built-in synths and works without sample downloads. Find the same examples in guide lessons or snippets → math.</p>
 {MATH_MUSIC.map(item=><details className="note-lesson" key={item.title}><summary>{item.title}</summary><code>{item.formula}</code><p>{item.explanation}</p><p>Try it: {item.experiment}</p><pre className="code-preview">{item.code}</pre><button className="tbtn" onClick={()=>onTryCode(item.title,'setcpm(100/4)\n'+item.code)}>[try this math idea]</button></details>)}
 </details>;
}
