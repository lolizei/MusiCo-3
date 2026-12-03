import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('brazilian-phonk','Brazilian phonk',150,'simple','syncopated low pulse','Short distorted bass hits leave gaps around a syncopated kick.',`${kick('0 ~ ~ 0 ~ ~ 0 ~',.2)}
$: note("c2 ~ c2 eb2 ~ c2 g1 ~").s("square").lpf(900).shape(0.2).decay(0.1).sustain(0).release(0.03).gain(0.055)`),
 lesson('brazilian-phonk','Brazilian phonk',150,'medium','metallic hook groove','A metallic FM hook answers the bass over an uneven percussion groove.',`${kick('0 ~ ~ 0 ~ ~ 0 ~',.2)}
${snare('~ ~ 0 ~ ~ ~ 0 ~')}
${hats()}
$: note("c2 ~ c2 eb2 ~ c2 g1 ~").s("square").lpf(700).decay(0.09).sustain(0).release(0.02).gain(0.045)
$: note("c5 ~ g5 eb5 ~ c5 ~ bb4").s("sine").fm(3).fmh(3.5).decay(0.08).sustain(0).release(0.02).gain(0.035)`),
 lesson('brazilian-phonk','Brazilian phonk',150,'technique','two-bar hook answer','Angle brackets alternate two short metallic phrases; rests create the answer.',`${kick('0 ~ ~ 0 ~ ~ 0 ~',.2)}
${snare('~ ~ 0 ~ ~ ~ 0 ~')}
$: note("<[c5 ~ eb5 g5 ~ g5 eb5 ~] [c5 ~ bb4 g4 ~ eb5 c5 ~]>").s("sine").fm(3).fmh(3.5).decay(0.08).sustain(0).release(0.02).gain(0.04)`),
];
