import {lesson,kick,snare,hats} from './shared';
export const snippets=[
 lesson('reggaeton','Reggaeton',96,'simple','dembow skeleton','The staggered snare accents make a dembow rhythm against steady low kicks.',`${kick('0 ~ ~ ~ 0 ~ ~ ~')}
${snare('~ ~ ~ 0 ~ ~ 0 ~')}`),
 lesson('reggaeton','Reggaeton',96,'medium','piano over dembow','Short piano chords land between drum accents while the sub follows the roots.',`${kick('0 ~ ~ ~ 0 ~ ~ ~')}
${snare('~ ~ ~ 0 ~ ~ 0 ~')}
${hats()}
$: note("<[c4,eb4,g4] [ab3,c4,eb4]>").struct("~ x ~ x ~ ~ x ~").s("piano").gain(0.045)
$: note("<c2 ab1>").struct("x ~ ~ x ~ x ~ ~").s("sine").decay(0.15).sustain(0).release(0.05).gain(0.07)`),
 lesson('reggaeton','Reggaeton',96,'technique','answer behind the beat','late shifts only the piano answer by one eighth-cycle; the dembow stays anchored.',`${kick('0 ~ ~ ~ 0 ~ ~ ~')}
${snare('~ ~ ~ 0 ~ ~ 0 ~')}
$: note("c5 ~ eb5 ~ g5 eb5 ~ c5").late(0.125).s("piano").gain(0.1)`),
];
