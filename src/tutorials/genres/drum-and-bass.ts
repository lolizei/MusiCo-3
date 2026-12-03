import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('drum-and-bass','Drum & bass',174,'simple','two-step break','A displaced second kick and snares on beats 2 and 4 make a fast two-step break.',`${kick('0 ~ ~ ~ ~ 0 ~ ~')}
${snare('~ ~ 0 ~ ~ ~ 0 ~')}
${hats('0*16')}`),
 lesson('drum-and-bass','Drum & bass',174,'medium','Reese under the break','Two low saws one hertz apart make a moving Reese-like bass under the break.',`${kick('0 ~ ~ ~ ~ 0 ~ ~')}
${snare('~ ~ 0 ~ ~ ~ 0 ~')}
${hats('0*16')}
$: freq("55 ~ ~ 55 ~ 65.41 ~ 49").s("sawtooth").lpf(800).shape(0.15).decay(0.16).sustain(0).release(0.04).gain(0.03)
$: freq("56 ~ ~ 56 ~ 66.41 ~ 50").s("sawtooth").lpf(800).shape(0.15).decay(0.16).sustain(0).release(0.04).gain(0.03)`),
 lesson('drum-and-bass','Drum & bass',174,'technique','quiet ghost notes','Low-gain noise hits fill the spaces around the two loud backbeats.',`${kick('0 ~ ~ ~ ~ 0 ~ ~')}
$: n("~ 0 0 ~ 0 ~ 0 0").s("white").hpf(1400).decay(0.06).sustain(0).release(0.015).gain("0 0.008 0.04 0 0.009 0 0.04 0.008")
${hats('0*16')}
$: note("c2 ~ ~ c2 ~ eb2 ~ g1").s("sine").decay(0.16).sustain(0).release(0.04).gain(0.07)`),
];
