import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('techno','Techno',130,'simple','four-beat machine','A steady kick and offbeat noise hats make space for a repeating low pulse.',`${kick('0*4')}
${hats('~ 0 ~ 0 ~ 0 ~ 0')}
$: note("c2 ~ c2 ~ c2 ~ eb2 ~").s("sawtooth").lpf(500).decay(0.08).sustain(0).release(0.025).gain(0.05)`),
 lesson('techno','Techno',130,'medium','filter-step warehouse','An eight-step cutoff sequence changes the bass tone on each new note.',`${kick('0*4')}
${snare('~ 0 ~ 0')}
${hats('0*16')}
$: note("c2 c2 g2 c2 eb2 c2 bb1 c2").s("sawtooth").lpf("350 700 1400 500 1900 800 400 1200").shape(0.15).decay(0.09).sustain(0).release(0.02).gain(0.04)`),
 lesson('techno','Techno',130,'technique','three against eight','Three Euclidean metallic hits rotate attention around a steady four-kick grid.',`${kick('0*4')}
${hats('~ 0 ~ 0 ~ 0 ~ 0')}
$: note("c4").euclid(3,8).s("square").hpf(500).decay(0.05).sustain(0).release(0.015).gain(0.035)`),
];
