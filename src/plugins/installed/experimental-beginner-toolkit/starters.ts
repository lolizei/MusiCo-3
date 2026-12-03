import type { LessonContribution, SnippetContribution } from '@musico/plugin-api';

// Song starters: five complete, original loops plus their building blocks.
// Plain text only. Every sound is a built-in synth, white noise or the bundled
// piano, so nothing is downloaded. Nothing here runs until the user presses
// [try it], Preview or RUN.

const AMBIENT = `// Ambient starter · 70 BPM · built-in synths, nothing to download
setcpm(70/4)

// CHORDS: one soft chord per bar: C, A minor, F, G
$: note("<[c3,g3,e4] [a2,e3,c4] [f2,c3,a3] [g2,d3,b3]>").s("triangle").attack(0.8).release(2).lpf(1400).room(0.6).gain(0.05)
// BASS: the lowest note of each chord
$: note("<c2 a1 f1 g1>").s("sine").attack(0.2).release(1).gain(0.08)
// MELODY: a few notes with lots of space, plus an echo
$: note("<[~ e5 ~ g5] [~ ~ c5 ~] [~ a4 ~ c5] [~ d5 ~ ~]>").s("sine").release(0.6).delay(0.4).delaytime(0.43).delayfeedback(0.35).room(0.5).gain(0.05)
// DRUMS: one quiet heartbeat at the start of each bar
$: n("0 ~ ~ ~").s("sine").freq(50).attack(0.002).decay(0.3).sustain(0).release(0.05).gain(0.06)
`;

const HOUSE = `// House starter · 124 BPM · built-in synths, nothing to download
setcpm(124/4)

// DRUMS: kick on every beat, clap on 2 and 4, open hat between the kicks
$: n("0*4").s("sine").freq(55).attack(0.001).decay(0.13).sustain(0).release(0.025).gain(0.1)
$: n("~ 0 ~ 0").s("white").hpf(1500).attack(0.001).decay(0.09).sustain(0).release(0.03).room(0.2).gain(0.03)
$: n("~ 0 ~ 0 ~ 0 ~ 0").s("white").hpf(7000).attack(0.001).decay(0.06).sustain(0).release(0.02).gain(0.012)
// BASS: short notes between the kicks
$: note("~ c2 ~ c2 ~ c2 ~ g1").s("sawtooth").lpf(450).attack(0.003).decay(0.15).sustain(0).release(0.05).gain(0.08)
// CHORDS: a short stab; x plays, ~ rests. Two chords over two bars
$: note("<[c3,eb3,g3,bb3] [f3,ab3,c4,eb4]>").struct("~ x ~ ~ ~ x ~ ~").s("square").lpf(1600).attack(0.003).decay(0.18).sustain(0).release(0.08).room(0.3).gain(0.025)
// MELODY: a two-bar hook in C minor
$: note("<[~ g4 ~ bb4 ~ c5 ~ ~] [~ ~ eb5 ~ c5 ~ bb4 ~]>").s("triangle").attack(0.003).decay(0.2).sustain(0).release(0.1).gain(0.06)
`;

const HIPHOP = `// Hip-hop starter · 88 BPM · built-in synths and the bundled piano
setcpm(88/4)

// DRUMS: "boom" kicks, a "bap" snare on beats 2 and 4, soft hats
$: n("0 ~ ~ 0 ~ 0 ~ ~").s("sine").freq(52).attack(0.001).decay(0.18).sustain(0).release(0.03).gain(0.11)
$: n("~ ~ 0 ~ ~ ~ 0 ~").s("white").hpf(1100).attack(0.001).decay(0.11).sustain(0).release(0.03).gain(0.04)
$: n("0*8").s("white").hpf(7500).attack(0.001).decay(0.02).sustain(0).release(0.01).gain("[0.012 0.006]*4")
// BASS: a low sine that follows the kick
$: note("<[c2 ~ ~ c2 ~ eb2 ~ ~] [ab1 ~ ~ ab1 ~ bb1 ~ ~]>").s("sine").attack(0.005).decay(0.3).sustain(0.2).release(0.1).gain(0.1)
// CHORDS: mellow piano, one chord per bar: C minor 7, A-flat major 7
$: note("<[c4,eb4,g4,bb4] [ab3,c4,eb4,g4]>").s("piano").lpf(2500).gain(0.07)
// MELODY: a short piano phrase that answers itself
$: note("<[~ g4 ~ ~ eb4 ~ ~ ~] [~ ~ f4 ~ eb4 ~ c4 ~]>").s("piano").gain(0.08)
`;

const DNB = `// Drum and bass starter · 174 BPM · built-in synths, nothing to download
setcpm(174/4)

// DRUMS: a two-step break: kick on 1 and just after 3, snare on 2 and 4
$: n("0 ~ ~ ~ ~ 0 ~ ~").s("sine").freq(55).attack(0.001).decay(0.13).sustain(0).release(0.025).gain(0.1)
$: n("~ ~ 0 ~ ~ ~ 0 ~").s("white").hpf(1400).attack(0.001).decay(0.08).sustain(0).release(0.02).gain(0.04)
$: n("0*8").s("white").hpf(7000).attack(0.001).decay(0.015).sustain(0).release(0.008).gain(0.012)
// BASS: one long, deep note per bar under the chords
$: note("<c2 ab1 f1 g1>").s("sine").attack(0.01).release(0.1).gain(0.11)
// CHORDS: a slow pad: C minor, A-flat, F minor, G minor
$: note("<[c3,eb3,g3] [ab2,c3,eb3] [f2,ab2,c3] [g2,bb2,d3]>").s("triangle").attack(0.3).release(0.8).lpf(1800).room(0.4).gain(0.04)
// MELODY: a high phrase with an echo
$: note("<[g5 ~ ~ ~ eb5 ~ ~ ~] [~ ~ f5 ~ ~ ~ ~ ~]>").s("sine").attack(0.003).release(0.3).delay(0.3).delaytime(0.26).delayfeedback(0.3).gain(0.04)
`;

const SKETCH = `// Melodic sketch · 96 BPM · the bundled piano and built-in synths
setcpm(96/4)

// CHORDS: C, G, A minor, F, one per bar on the piano
$: note("<[c3,e3,g3] [b2,d3,g3] [a2,c3,e3] [a2,c3,f3]>").s("piano").gain(0.08)
// BASS: the root of each chord
$: note("<c2 g1 a1 f1>").s("triangle").attack(0.01).release(0.3).gain(0.1)
// MELODY: numbers are steps of the C major scale (0 = C, 2 = E, 4 = G)
$: n("<[4 ~ 2 3] [4 ~ 1 ~] [2 ~ 0 1] [2 1 0 ~]>").scale("C4:major").s("triangle").attack(0.003).release(0.2).gain(0.08)
// DRUMS: a soft pulse to keep time; mute it with // if you like
$: n("0 ~ 0 ~").s("sine").freq(60).attack(0.001).decay(0.1).sustain(0).release(0.03).gain(0.06)
`;

const FIND = (name: string) => `Building blocks and variations: open the snippets tab and search “starter: ${name}”. [♫ preview] plays one without touching your code; clicking a snippet adds it to your song.`;

export const STARTER_LESSONS: LessonContribution[] = [
  {
    title: 'Song starter: choose a starting point',
    text: [
      'The next five lessons are complete loops to start a song from: ambient, house, hip-hop, drum and bass and a melodic sketch. They use built-in synths and the bundled piano, so nothing is downloaded.',
      '[try it] opens a starter in the editor. If your current song has unsaved changes, you are asked first. Nothing plays until you press RUN.',
      'Every starter has labelled blocks: DRUMS, BASS, CHORDS and MELODY. Each $: line is one layer. Put // in front of a line to mute it, press RUN, and you hear what that layer was doing.',
      'Each lesson suggests one change. Change one thing, press RUN, listen, and change it back to compare. When you like it, SAVE it under your own name.',
    ],
  },
  {
    title: 'Song starter: ambient (70 BPM)',
    text: [
      'Slow chords fade in (attack) and fade out (release) so they wash into each other; room adds space. Most of the bar is quiet on purpose: in ambient music the space is part of the sound.',
      'CHORDS plays C, A minor, F and G, one per bar. BASS plays the lowest note of each chord. MELODY places a few notes with an echo. DRUMS is one soft heartbeat per bar.',
      'Change one idea: in the CHORDS line change the first e4 to eb4 and press RUN. The first chord becomes C minor and the whole loop starts darker. Change it back to compare.',
      FIND('ambient'),
    ],
    code: AMBIENT,
  },
  {
    title: 'Song starter: house (124 BPM)',
    text: [
      'House is built on a kick on every beat (“four on the floor”), a clap on beats 2 and 4 and an open hat between the kicks. The bass plays in the gaps, so kick and bass take turns.',
      'struct("~ x ~ ~ ~ x ~ ~") gives the chord stab its rhythm: x plays, ~ rests. The chords change every bar between C minor 7 and F minor 7.',
      'Change one idea: in the BASS line change lpf(450) to lpf(1200) and press RUN. The filter lets more high sound through, so the bass gets brighter and buzzier.',
      FIND('house'),
    ],
    code: HOUSE,
  },
  {
    title: 'Song starter: hip-hop (88 BPM)',
    text: [
      'A slow “boom-bap” groove: low kicks (boom) and a snare on beats 2 and 4 (bap). The bass copies the kick rhythm, and a mellow piano plays one chord per bar.',
      'Each drum pattern has eight steps per bar. 0 plays, ~ rests. The hats alternate loud and soft with gain("[0.012 0.006]*4").',
      'Change one idea: in the first DRUMS line change "0 ~ ~ 0 ~ 0 ~ ~" to "0 ~ 0 ~ ~ 0 ~ ~" and press RUN. The second kick comes earlier and the groove feels more pushy.',
      FIND('hip-hop'),
    ],
    code: HIPHOP,
  },
  {
    title: 'Song starter: drum and bass (174 BPM)',
    text: [
      'Fast drums over slow chords: the break has a kick on 1 and just after 3 and a snare on 2 and 4, while the bass and pad change only once per bar. That contrast is the heart of the style.',
      'BASS plays one deep note per chord. The echo time 0.26 seconds is three quarters of a beat at 174 BPM; if you change the tempo, change it too.',
      'Change one idea: in the snare line (the second DRUMS line) change "~ ~ 0 ~ ~ ~ 0 ~" to "~ ~ ~ ~ 0 ~ ~ ~". One snare per bar is “halftime”: the tempo is the same, but it feels half as fast.',
      `${FIND('dnb')} The built-in genre snippets (search “Drum & bass”) add a Reese bass and ghost notes.`,
    ],
    code: DNB,
  },
  {
    title: 'Song starter: melodic sketch (96 BPM)',
    text: [
      'A piano plays C, G, A minor and F, one of the most used chord loops in pop. A triangle synth plays the melody and the bass doubles each chord’s root.',
      'The MELODY uses numbers instead of note names: n("…").scale("C4:major") turns 0 into C, 1 into D, 2 into E and so on, so every number fits the key.',
      'Change one idea: in the MELODY line change the first 4 to 6 and press RUN. G becomes B, a higher note that makes the first bar sound brighter. Try any number from 0 to 7.',
      FIND('sketch'),
    ],
    code: SKETCH,
  },
];

const s = (label: string, category: SnippetContribution['category'], info: string, code: string): SnippetContribution =>
  ({ label: `starter: ${label}`, category, availability: 'offline', info, code });

// Blocks are single statements, so clicking one adds it as a new layer in place
// instead of opening a separate tab.
export const STARTER_SNIPPETS: SnippetContribution[] = [
  s('ambient chords', 'chords', 'Ambient block: four soft chords that fade in and out, one per bar.', '$: note("<[c3,g3,e4] [a2,e3,c4] [f2,c3,a3] [g2,d3,b3]>").s("triangle").attack(0.8).release(2).lpf(1400).room(0.6).gain(0.05)'),
  s('ambient bass', 'bass', 'Ambient block: the lowest note of each ambient chord, very soft.', '$: note("<c2 a1 f1 g1>").s("sine").attack(0.2).release(1).gain(0.08)'),
  s('ambient melody', 'melody', 'Ambient block: a few high notes with lots of space and an echo.', '$: note("<[~ e5 ~ g5] [~ ~ c5 ~] [~ a4 ~ c5] [~ d5 ~ ~]>").s("sine").release(0.6).delay(0.4).delaytime(0.43).delayfeedback(0.35).room(0.5).gain(0.05)'),
  s('ambient heartbeat', 'drums', 'Ambient block: one quiet low pulse per bar instead of a drum kit.', '$: n("0 ~ ~ ~").s("sine").freq(50).attack(0.002).decay(0.3).sustain(0).release(0.05).gain(0.06)'),
  s('ambient shimmer', 'melody', 'Ambient variation: slow, very quiet high notes that drift above the chords.', '$: note("<g5 e5 a5 d5>").s("triangle").attack(0.3).release(1.5).room(0.8).gain(0.025)'),
  s('ambient rain', 'drums', 'Ambient variation: tiny random noise clicks, like rain. degradeBy(0.6) skips about 60% of them.', '$: n("0*16").s("white").hpf(8000).attack(0.001).decay(0.01).sustain(0).release(0.01).degradeBy(0.6).gain(0.008)'),

  s('house drums', 'drums', 'House block: kick on every beat, clap on 2 and 4, open hat between kicks — one layer.', '$: stack(\n  n("0*4").s("sine").freq(55).attack(0.001).decay(0.13).sustain(0).release(0.025).gain(0.1), // kick\n  n("~ 0 ~ 0").s("white").hpf(1500).attack(0.001).decay(0.09).sustain(0).release(0.03).room(0.2).gain(0.03), // clap\n  n("~ 0 ~ 0 ~ 0 ~ 0").s("white").hpf(7000).attack(0.001).decay(0.06).sustain(0).release(0.02).gain(0.012), // open hat\n)'),
  s('house bass', 'bass', 'House block: short sawtooth notes in the gaps between the kicks.', '$: note("~ c2 ~ c2 ~ c2 ~ g1").s("sawtooth").lpf(450).attack(0.003).decay(0.15).sustain(0).release(0.05).gain(0.08)'),
  s('house chord stab', 'chords', 'House block: a short minor-7 chord stab; struct sets the rhythm (x plays, ~ rests).', '$: note("<[c3,eb3,g3,bb3] [f3,ab3,c4,eb4]>").struct("~ x ~ ~ ~ x ~ ~").s("square").lpf(1600).attack(0.003).decay(0.18).sustain(0).release(0.08).room(0.3).gain(0.025)'),
  s('house hook', 'melody', 'House block: a two-bar hook in C minor.', '$: note("<[~ g4 ~ bb4 ~ c5 ~ ~] [~ ~ eb5 ~ c5 ~ bb4 ~]>").s("triangle").attack(0.003).decay(0.2).sustain(0).release(0.1).gain(0.06)'),
  s('house shaker', 'drums', 'House variation: a quiet 16-step shaker; louder on every second step for movement.', '$: n("0*16").s("white").hpf(9000).attack(0.001).decay(0.02).sustain(0).release(0.01).gain("[0.008 0.016]*8")'),
  s('house four-bar chords', 'chords', 'House variation: the stab over four chords instead of two: C minor 7, F minor 7, A-flat major 7, G minor 7.', '$: note("<[c3,eb3,g3,bb3] [f3,ab3,c4,eb4] [ab2,c3,eb3,g3] [g2,bb2,d3,f3]>").struct("~ x ~ ~ ~ x ~ ~").s("square").lpf(1600).attack(0.003).decay(0.18).sustain(0).release(0.08).room(0.3).gain(0.025)'),

  s('hip-hop drums', 'drums', 'Hip-hop block: boom-bap kick, snare on 2 and 4 and soft hats — one layer.', '$: stack(\n  n("0 ~ ~ 0 ~ 0 ~ ~").s("sine").freq(52).attack(0.001).decay(0.18).sustain(0).release(0.03).gain(0.11), // kick\n  n("~ ~ 0 ~ ~ ~ 0 ~").s("white").hpf(1100).attack(0.001).decay(0.11).sustain(0).release(0.03).gain(0.04), // snare\n  n("0*8").s("white").hpf(7500).attack(0.001).decay(0.02).sustain(0).release(0.01).gain("[0.012 0.006]*4"), // hats\n)'),
  s('hip-hop bass', 'bass', 'Hip-hop block: a low sine bass that follows the kick rhythm.', '$: note("<[c2 ~ ~ c2 ~ eb2 ~ ~] [ab1 ~ ~ ab1 ~ bb1 ~ ~]>").s("sine").attack(0.005).decay(0.3).sustain(0.2).release(0.1).gain(0.1)'),
  s('hip-hop piano chords', 'chords', 'Hip-hop block: mellow piano chords, C minor 7 then A-flat major 7.', '$: note("<[c4,eb4,g4,bb4] [ab3,c4,eb4,g4]>").s("piano").lpf(2500).gain(0.07)'),
  s('hip-hop piano phrase', 'melody', 'Hip-hop block: a short two-bar piano phrase.', '$: note("<[~ g4 ~ ~ eb4 ~ ~ ~] [~ ~ f4 ~ eb4 ~ c4 ~]>").s("piano").gain(0.08)'),
  s('hip-hop lazy hats', 'drums', 'Hip-hop variation: hats in groups of three per beat for a rolling, lazy feel. Mute the other hats first.', '$: n("[0 ~ 0]*4").s("white").hpf(7500).attack(0.001).decay(0.02).sustain(0).release(0.01).gain(0.016)'),
  s('hip-hop vinyl crackle', 'effects', 'Hip-hop variation: very quiet random clicks that suggest an old record.', '$: n("0*16").s("white").hpf(3000).attack(0.001).decay(0.005).sustain(0).release(0.005).degradeBy(0.7).gain(0.02)'),

  s('dnb drums', 'drums', 'Drum and bass block: the two-step break (kick, snare and hats) as one layer.', '$: stack(\n  n("0 ~ ~ ~ ~ 0 ~ ~").s("sine").freq(55).attack(0.001).decay(0.13).sustain(0).release(0.025).gain(0.1), // kick\n  n("~ ~ 0 ~ ~ ~ 0 ~").s("white").hpf(1400).attack(0.001).decay(0.08).sustain(0).release(0.02).gain(0.04), // snare\n  n("0*8").s("white").hpf(7000).attack(0.001).decay(0.015).sustain(0).release(0.008).gain(0.012), // hats\n)'),
  s('dnb sub bass', 'bass', 'Drum and bass block: one deep sine note per bar: C, A-flat, F, G.', '$: note("<c2 ab1 f1 g1>").s("sine").attack(0.01).release(0.1).gain(0.11)'),
  s('dnb pad', 'chords', 'Drum and bass block: a slow pad that changes once per bar.', '$: note("<[c3,eb3,g3] [ab2,c3,eb3] [f2,ab2,c3] [g2,bb2,d3]>").s("triangle").attack(0.3).release(0.8).lpf(1800).room(0.4).gain(0.04)'),
  s('dnb echo melody', 'melody', 'Drum and bass block: a high phrase with an echo three quarters of a beat long at 174 BPM.', '$: note("<[g5 ~ ~ ~ eb5 ~ ~ ~] [~ ~ f5 ~ ~ ~ ~ ~]>").s("sine").attack(0.003).release(0.3).delay(0.3).delaytime(0.26).delayfeedback(0.3).gain(0.04)'),
  s('dnb halftime snare', 'drums', 'Drum and bass variation: one snare per bar on beat 3. Mute the other snare first; the tempo stays, the feel halves.', '$: n("~ ~ ~ ~ 0 ~ ~ ~").s("white").hpf(1400).attack(0.001).decay(0.08).sustain(0).release(0.02).gain(0.04)'),
  s('dnb rolling hats', 'drums', 'Drum and bass variation: 16 quiet hats per bar with an accent on each beat.', '$: n("0*16").s("white").hpf(8000).attack(0.001).decay(0.01).sustain(0).release(0.006).gain("[0.018 0.007 0.01 0.007]*4")'),

  s('sketch piano chords', 'chords', 'Melodic sketch block: C, G, A minor and F on the bundled piano, one per bar.', '$: note("<[c3,e3,g3] [b2,d3,g3] [a2,c3,e3] [a2,c3,f3]>").s("piano").gain(0.08)'),
  s('sketch bass', 'bass', 'Melodic sketch block: the root of each chord.', '$: note("<c2 g1 a1 f1>").s("triangle").attack(0.01).release(0.3).gain(0.1)'),
  s('sketch melody', 'melody', 'Melodic sketch block: scale-step numbers in C major, so every number fits the key.', '$: n("<[4 ~ 2 3] [4 ~ 1 ~] [2 ~ 0 1] [2 1 0 ~]>").scale("C4:major").s("triangle").attack(0.003).release(0.2).gain(0.08)'),
  s('sketch pulse', 'drums', 'Melodic sketch block: a soft low pulse on beats 1 and 3.', '$: n("0 ~ 0 ~").s("sine").freq(60).attack(0.001).decay(0.1).sustain(0).release(0.03).gain(0.06)'),
  s('sketch arpeggio', 'melody', 'Melodic sketch variation: the notes of each chord one after another, twice per bar.', '$: note("<[c4 e4 g4 e4]*2 [b3 d4 g4 d4]*2 [a3 c4 e4 c4]*2 [a3 c4 f4 c4]*2>").s("sine").attack(0.003).release(0.15).gain(0.04)'),
  { label: 'starter: sketch echo', category: 'effects', availability: 'context', info: 'Melodic sketch variation: chain after the melody. 0.31 seconds is half a beat at 96 BPM, so the echo lands between the notes.', code: '.delay(0.3).delaytime(0.31).delayfeedback(0.3)' },
];

/** The complete starters, for tests and the smoke run. */
export const STARTER_CODE = { ambient: AMBIENT, house: HOUSE, 'hip-hop': HIPHOP, dnb: DNB, sketch: SKETCH } as const;
