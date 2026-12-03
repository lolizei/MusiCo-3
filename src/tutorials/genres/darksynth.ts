import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('darksynth','Darksynth',110,'simple','shadow arpeggio','A repeating minor arpeggio and dark saw filter suggest a nocturnal synth pulse.',`$: note("c3 g3 eb3 bb3 c3 g3 eb3 g3").s("sawtooth").lpf(1200).decay(0.14).sustain(0).release(0.08).gain(0.07)`),
 lesson('darksynth','Darksynth',110,'medium','night-drive layers','An octave bass sequence drives a minor lead over a straight electronic backbeat.',`${kick('0*4')}
${snare('~ 0 ~ 0')}
${hats()}
$: note("c2 c3 eb2 g2 c2 c3 bb1 g2").s("sawtooth").lpf(850).decay(0.12).sustain(0).release(0.04).gain(0.05)
$: note("c5 ~ g4 bb4 ~ eb5 d5 ~").s("square").lpf(1700).gain(0.025)`),
 lesson('darksynth','Darksynth',110,'technique','two-saw unease','Two quiet saw voices a few hertz apart drift in phase over a minor ostinato.',`${kick('0*4',0,.06)}
$: note("c3 g3 eb3 bb3 c3 g3 eb3 g3").s("sawtooth").lpf(1200).decay(0.14).sustain(0).release(0.08).gain(0.035)
$: freq("132.81 198 158.56 235.08 132.81 198 158.56 198").s("sawtooth").lpf(1200).decay(0.14).sustain(0).release(0.08).gain(0.035)`),
];
