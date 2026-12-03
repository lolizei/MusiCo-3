import { definePlugin, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';

// Data only: no plugin hooks or functions; installing it runs no plugin code.
// Each exercise is two lessons: the task with a hint, then the answer with
// what to listen for. The app does not grade music: the answer lessons and
// "practice answer:" snippets let the learner compare by ear, and Preview
// plays an answer without replacing their attempt in the editor.
// All sounds are built-in synths or noise and are kept quiet.

const KICK = 'n("0 0 0 0").s("sine").freq(55).attack(0.001).decay(0.13).sustain(0).release(0.025).gain(0.08)';
const CLAP = (pattern: string) => `n("${pattern}").s("white").hpf(1500).attack(0.001).decay(0.08).sustain(0).release(0.02).gain(0.025)`;
const BASS = (pattern: string) => `note("${pattern}").s("sawtooth").lpf(500).attack(0.003).decay(0.15).sustain(0).release(0.05).gain(0.07)`;
const PIANO = '$: note("<[c4,e4,g4] [a3,c4,e4] [f3,a3,c4] [g3,b3,d4]>").s("piano").gain(0.07)';

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    snippets: [{
      id: 'practice-lab',
      title: 'Practice Lab',
      engine: 'strudel',
      snippets: [
        { label: 'practice answer: backbeat clap', category: 'drums', availability: 'offline', info: 'Practice 1 answer: a clap on beats 2 and 4 only. Preview it to compare with your attempt; your code stays in the editor.', code: `$: ${CLAP('~ 0 ~ 0')}` },
        { label: 'practice answer: syncopated bass', category: 'bass', availability: 'offline', info: 'Practice 2 answer: bass on steps 1, 4 and 7 of 8 (3 + 3 + 2). Preview it to compare with your attempt.', code: `$: ${BASS('c2 ~ ~ c2 ~ ~ c2 ~')}` },
        { label: 'practice answer: root notes', category: 'bass', availability: 'offline', info: 'Practice 3 answer: the bass plays each chord’s root, C, A, F, G, one per bar.', code: '$: note("<c2 a1 f1 g1>").s("triangle").attack(0.01).release(0.2).gain(0.1)' },
        { label: 'practice answer: C G Am F', category: 'chords', availability: 'offline', info: 'Practice 4 answer: C, G, A minor, F with close voicings, one chord per bar.', code: '$: note("<[c3,e3,g3] [b2,d3,g3] [a2,c3,e3] [a2,c3,f3]>").s("triangle").attack(0.05).release(0.4).gain(0.06)' },
      ],
      lessons: [
        {
          title: 'Practice Lab: how it works',
          text: [
            'Four short exercises, one skill each: the pulse, rests and syncopation, bass root notes, and a chord progression.',
            'Each exercise lesson has an example, one task and a hint. [try it] opens the example (you are asked first if your song has unsaved changes). Nothing plays until you press RUN, and the examples are quiet.',
            'The next lesson after each exercise shows the answer and what to listen for. MusiCo does not grade your music: you compare by ear. To hear an answer without losing your attempt, open snippets, search “practice answer” and press [♫ preview]. RUN goes back to your version.',
          ],
        },
        {
          title: 'Practice 1: feel the pulse',
          text: [
            'The pulse is the steady beat you tap your foot to. Here the kick plays it: four beats per bar. Press RUN and count 1 2 3 4 with it.',
            'Task: make the clap play on beats 2 and 4 only, so kick and clap take turns on the main beats.',
            'Hint: the four places inside the clap’s quotes are the four beats. 0 plays and ~ is a rest. Change the 1st and 3rd place to ~.',
            'When you think you have it, press RUN and count along, then go to the next lesson.',
          ],
          code: `setcpm(90/4)\n\n// PULSE: the kick plays every beat. Count 1 2 3 4.\n$: ${KICK}\n// TASK: make this clap play on beats 2 and 4 only.\n$: ${CLAP('0 0 0 0')}\n`,
        },
        {
          title: 'Practice 1: answer and listening check',
          text: [
            'Answer: the clap pattern is "~ 0 ~ 0". Count 1 2 3 4: the kick is alone on 1 and 3, the clap joins on 2 and 4.',
            'Self-check: if the clap still sounds on 1, the first place is not a ~ yet. If it plays twice per beat, you may have added places; keep exactly four.',
            'This “backbeat” is in almost every pop, rock, house and hip-hop song. In your own song: snippets → “offline noise snare” adds the same idea.',
          ],
          code: `setcpm(90/4)\n\n$: ${KICK}\n$: ${CLAP('~ 0 ~ 0')}\n`,
        },
        {
          title: 'Practice 2: rests and syncopation',
          text: [
            'Rests (~) are as important as notes. The bass below plays all eight steps of the bar, so it marches along with the kick.',
            'Task: keep the bass only on steps 1, 4 and 7, and make every other step a rest. That is 3 + 3 + 2: play, rest, rest, play, rest, rest, play, rest.',
            'Hint: there are eight c2 notes. Replace steps 2, 3, 5, 6 and 8 with ~ and keep the spaces between them.',
          ],
          code: `setcpm(100/4)\n\n// The kick keeps the pulse.\n$: ${KICK}\n// TASK: keep steps 1, 4 and 7, rest on the others.\n$: ${BASS('c2 c2 c2 c2 c2 c2 c2 c2')}\n`,
        },
        {
          title: 'Practice 2: answer and listening check',
          text: [
            'Answer: "c2 ~ ~ c2 ~ ~ c2 ~". The 1st note lands with the kick; the 2nd and 3rd fall between kicks.',
            'Notes that land between the main beats pull against the pulse. That pull is syncopation, and the 3 + 3 + 2 rhythm is one of the most common ways to make it.',
            'Self-check: count “1 and 2 and 3 and 4 and”. The bass should play on 1, on the “and” of 2, and on 4.',
            'In your own song: put ~ into a busy line and listen to how the remaining notes get more weight.',
          ],
          code: `setcpm(100/4)\n\n$: ${KICK}\n$: ${BASS('c2 ~ ~ c2 ~ ~ c2 ~')}\n`,
        },
        {
          title: 'Practice 3: bass on the root note',
          text: [
            'A chord is named after its root: C major has the root C, A minor has the root A. A bass that plays the root makes a chord sound settled.',
            'Here the piano plays C, A minor, F and G, one per bar, but the bass plays C under every chord.',
            'Task: change the bass so each bar plays the root of its chord: C, A, F, G.',
            'Hint: change only the letters inside < >. Keep the number low (1 or 2) so it stays a bass note: c2, a1, f1, g1.',
          ],
          code: `setcpm(90/4)\n\n// CHORDS: C, A minor, F, G, one per bar.\n${PIANO}\n// TASK: play each chord's root instead of C every bar.\n$: note("<c2 c2 c2 c2>").s("triangle").attack(0.01).release(0.2).gain(0.1)\n`,
        },
        {
          title: 'Practice 3: answer and listening check',
          text: [
            'Answer: "<c2 a1 f1 g1>". Each bass note now names the chord above it.',
            'Self-check: listen to bars 2 and 4. With C under A minor the bar sounds soft and blurred; with C under G it sounds tense and unfinished. With the roots, every bar sounds settled.',
            'Both can be musical: a held note under changing chords (a “pedal”) is a real technique. The point is to hear the difference and choose.',
          ],
          code: `setcpm(90/4)\n\n${PIANO}\n$: note("<c2 a1 f1 g1>").s("triangle").attack(0.01).release(0.2).gain(0.1)\n`,
        },
        {
          title: 'Practice 4: build a chord progression',
          text: [
            'A chord progression is the order of chords in a song. This one plays C major four times, so nothing moves yet.',
            'Task: replace bars 2, 3 and 4 so the loop plays C, G, A minor, F.',
            'Hint: G is g, b, d. A minor is a, c, e. F is f, a, c. Keep each chord close to the one before: [b2,d3,g3] moves less than [g3,b3,d4] and sounds smoother.',
          ],
          code: `setcpm(90/4)\n\n// TASK: change bars 2, 3 and 4 to G, A minor and F.\n$: note("<[c3,e3,g3] [c3,e3,g3] [c3,e3,g3] [c3,e3,g3]>").s("triangle").attack(0.05).release(0.4).gain(0.06)\n$: note("<c2 c2 c2 c2>").s("sine").gain(0.08)\n`,
        },
        {
          title: 'Practice 4: answer and listening check',
          text: [
            'Answer: "<[c3,e3,g3] [b2,d3,g3] [a2,c3,e3] [a2,c3,f3]>", with the bass following the roots: "<c2 g1 a1 f1>".',
            'Self-check: the loop should sound like it returns home when bar 1 comes round again. Your voicings can differ (for example [g2,b2,d3]); if the notes are the same letters, the chord is the same.',
            'Next step: add a melody. Snippets → “pentatonic playground” fits these chords, or write four notes of your own and RUN.',
          ],
          code: `setcpm(90/4)\n\n$: note("<[c3,e3,g3] [b2,d3,g3] [a2,c3,e3] [a2,c3,f3]>").s("triangle").attack(0.05).release(0.4).gain(0.06)\n$: note("<c2 g1 a1 f1>").s("sine").gain(0.08)\n`,
        },
      ],
    }],
  },
});
