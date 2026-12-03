import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('hard-bounce','Hard bounce',150,'simple','offbeat donk','Short metallic FM bass hits answer each straight kick on the offbeat.',`${kick('0*4',.15)}
$: note("~ c2 ~ c2 ~ c2 ~ eb2").s("sine").fm(3).fmh(1).decay(0.09).sustain(0).release(0.02).gain(0.065)`),
 lesson('hard-bounce','Hard bounce',150,'medium','bounce and hook','An offbeat donk bass and a short square-wave hook sit above a four-kick groove.',`${kick('0*4',.15)}
${snare('~ 0 ~ 0')}
${hats('~ 0 ~ 0 ~ 0 ~ 0')}
$: note("~ c2 ~ c2 ~ ab1 ~ g1").s("sine").fm(3).fmh(1).decay(0.09).sustain(0).release(0.02).gain(0.055)
$: note("c5 ~ eb5 g5 ~ eb5 c5 ~").s("square").lpf(1900).decay(0.08).sustain(0).release(0.025).gain(0.025)`),
 lesson('hard-bounce','Hard bounce',150,'technique','last-offbeat turnaround','Every second bar splits the last offbeat into a rising two-note turnaround.',`${kick('0*4',.15)}
${snare('~ 0 ~ 0')}
$: note("<[~ c2 ~ c2 ~ c2 ~ eb2] [~ c2 ~ c2 ~ g1 ~ [bb1 b1]]>").s("sine").fm(3).fmh(1).decay(0.08).sustain(0).release(0.02).gain(0.06)`),
];
