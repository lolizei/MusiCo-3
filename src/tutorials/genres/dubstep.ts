import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('dubstep','Dubstep',140,'simple','halftime sub pocket','A snare on beat 3 leaves a wide halftime pocket for the sub.',`${kick('0 ~ ~ ~ 0 ~ ~ 0')}
${snare('~ ~ 0 ~')}
$: note("c2 ~ c2 ~ eb2 ~ g1 ~").s("sine").decay(0.2).sustain(0).release(0.05).gain(0.09)`),
 lesson('dubstep','Dubstep',140,'medium','stepped wobble groove','Fast bass events sample changing cutoff values; held notes do not sweep continuously.',`${kick('0 ~ ~ ~ 0 ~ ~ 0')}
${snare('~ ~ 0 ~')}
${hats()}
$: note("c2*8").s("sawtooth").lpf("300 700 1800 700 300 1200 2400 500").shape(0.15).decay(0.08).sustain(0).release(0.025).gain(0.045)`),
 lesson('dubstep','Dubstep',140,'technique','FM growl answer','Alternating FM depths give two bass answers without loading samples.',`${kick('0 ~ ~ ~ 0 ~ ~ 0')}
${snare('~ ~ 0 ~')}
$: note("<[c2 ~ c2 eb2 ~ c2 ~ g1] [c2 c3 ~ c2 ~ eb2 g1 ~]>").s("sine").fm("1 4 2 6").fmh(1).lpf(1500).decay(0.12).sustain(0).release(0.03).gain(0.055)`),
];
