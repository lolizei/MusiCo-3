import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('hardstyle','Hardstyle',150,'simple','kick and offbeat bass','Four distorted kicks anchor short offbeat bass notes.',`${kick('0*4',.35,.07)}
$: note("~ c2 ~ c2 ~ ab1 ~ g1").s("sawtooth").lpf(700).decay(0.1).sustain(0).release(0.025).gain(0.055)`),
 lesson('hardstyle','Hardstyle',150,'medium','minor lead anthem','A bright minor lead rides a straight kick with alternating bass roots.',`${kick('0*4',.35,.07)}
${snare('~ 0 ~ 0')}
${hats('~ 0 ~ 0 ~ 0 ~ 0')}
$: note("<c2 ab1 f1 g1>").s("sawtooth").lpf(700).gain(0.035)
$: note("<[c5 eb5 g5 eb5] [ab4 c5 eb5 c5]>").s("sawtooth").lpf(2800).decay(0.12).sustain(0).release(0.06).gain(0.04)`),
 lesson('hardstyle','Hardstyle',150,'technique','gated chord lift','struct gates a minor chord into staccato eighths; the kick keeps four-beat time.',`${kick('0*4',.3,.07)}
$: note("<[c4,eb4,g4] [ab3,c4,eb4]>").struct("x ~ x x ~ x x ~").s("sawtooth").lpf(2200).decay(0.09).sustain(0).release(0.025).gain(0.018)`),
];
