import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('drift-phonk','Drift phonk',160,'simple','metal bell loop','A short minor FM bell phrase gives a metallic cowbell-like hook over a low pulse.',`${kick('0 ~ ~ 0 ~ ~ 0 ~',.2)}
$: note("c5 g5 eb5 c5 ~ bb4 g4 ~").s("sine").fm(4).fmh(2.7).decay(0.07).sustain(0).release(0.02).gain(0.055)`),
 lesson('drift-phonk','Drift phonk',160,'medium','bell and distorted sub','The metallic hook contrasts with a low distorted bass and tight sixteenth hats.',`${kick('0 ~ ~ 0 ~ ~ 0 ~',.2)}
${snare('~ ~ 0 ~ ~ ~ 0 ~')}
${hats('0*16')}
$: note("c2 ~ c2 ~ eb2 ~ bb1 ~").s("sine").shape(0.25).lpf(700).decay(0.18).sustain(0).release(0.04).gain(0.065)
$: note("c5 g5 eb5 c5 ~ bb4 g4 ~").s("sine").fm(4).fmh(2.7).decay(0.07).sustain(0).release(0.02).gain(0.035)`),
 lesson('drift-phonk','Drift phonk',160,'technique','chromatic bell return','A quiet chromatic passing note leads back to C in the second-bar answer.',`${kick('0 ~ ~ 0 ~ ~ 0 ~',.2)}
${snare('~ ~ 0 ~ ~ ~ 0 ~')}
$: note("<[c5 g5 eb5 c5 ~ bb4 g4 ~] [c5 ~ eb5 g5 bb4 g4 b4 c5]>").s("sine").fm(4).fmh(2.7).decay(0.07).sustain(0).release(0.02).gain(0.045)`),
];
