import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('gabber','Gabber',185,'simple','fast distorted march','A fast four-kick pulse with distortion establishes the hardcore foundation.',`${kick('0*4',.45,.075)}
${hats('~ 0 ~ 0 ~ 0 ~ 0')}`),
 lesson('gabber','Gabber',185,'medium','industrial stomp','A distorted low pulse and clipped minor stabs fill a fast kick-and-snare groove.',`${kick('0*4',.4,.065)}
${snare('~ 0 ~ 0')}
${hats('0*16')}
$: note("~ [c4,eb4] ~ [c4,gb4]").s("square").hpf(500).shape(0.25).decay(0.06).sustain(0).release(0.02).gain(0.025)`),
 lesson('gabber','Gabber',185,'technique','end-of-phrase kick fill','Angle brackets replace the last kick with two quick hits every second bar.',`${kick('<[0 0 0 0] [0 0 0 [0 0]]>',.4,.07)}
${snare('~ 0 ~ 0')}
$: note("c3 ~ gb3 ~").s("sawtooth").lpf(1400).shape(0.2).decay(0.06).sustain(0).release(0.02).gain(0.035)`),
];
