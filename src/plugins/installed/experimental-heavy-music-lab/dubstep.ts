import type { SnippetPackContribution } from '@musico/plugin-api';

// Dubstep Bass & Drop Toolkit. Built-in oscillators and noise only. The wobble
// is a real low-pass filter LFO synced to the bar (lpsync/lpdepth in the
// installed superdough), so held notes sweep continuously. FM is used only where
// it says FM (fm/fmh/fmdecay); nothing here is wavetable synthesis.

const EDIT = (extra = '') => `// ── edit these ──────────────────────────────────────────
const BPM  = 140     // dubstep sits at 140; drums feel half-time (70)
const ROOT = 'f1'    // bass key: e1 … g1
${extra}// ─────────────────────────────────────────────────────────
setcpm(BPM / 4)`;

// Half-time drums: kick on 1 and the "and" of 3, snare on beat 3.
const DRUMS = `$: note(ROOT).struct("x ~ [~ x] ~").s("sine").penv(30).pdecay(.04).decay(.25).sustain(0).gain(.7)   // kick
$: s("white").struct("~ ~ x ~").bpf(2200).decay(.12).sustain(0).gain(.6)   // snare noise
$: note("e3").struct("~ ~ x ~").s("triangle").penv(12).pdecay(.03).decay(.09).sustain(0).gain(.35)   // snare body
$: s("white").struct("x*8").hpf(9000).decay(.025).sustain(0).gain("[.08 .035]*4")   // hats, accented on the beat`;

export const dubstep: SnippetPackContribution = {
  id: 'heavy-lab-dubstep',
  title: 'Heavy Music Lab · Dubstep bass & drop',
  engine: 'strudel',
  snippets: [
    {
      label: 'heavy · dubstep: half-time foundation',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 140 BPM. Kick, snare on beat 3 and accented hats: the half-time pocket, with a clean sine sub that follows ROOT. Start every dubstep sketch here.',
      code: `// Dubstep lab · half-time foundation
// 140 BPM, but the snare on beat 3 (not 2 and 4) makes it feel like 70.
${EDIT()}

${DRUMS}
$: note(ROOT).struct("x ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ x ~ ~ ~").s("sine").decay(.5).sustain(.4).release(.08).gain(.45)   // sub
`,
    },
    {
      label: 'heavy · dubstep: wobble bass (synced filter LFO)',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 140 BPM. A sawtooth through a low-pass filter whose cutoff moves 4, 8 or 16 times per bar (lpsync), over a clean sine sub. WOBBLES picks the rates.',
      code: `// Dubstep lab · wobble bass
// lpsync(n) moves the filter n times per bar, even while one note is held.
// The wobble layer is high-passed so the clean sine sub owns the lowest octave.
${EDIT(`const WOBBLES = "<4 8 [8 16] [4 3]>"   // filter moves per bar, one value per bar
`)}

${DRUMS}
$: note("<[f1@3 f1] [f1@2 ab1 f1] [f1@3 eb1] [f1 ~ c2 bb1]>").s("sawtooth")
  .lpf(260).lpsync(WOBBLES).lpdepth(1.2).hpf(90).gain(.30)   // mid bass wobble
$: note("<[f1@3 f1] [f1@2 ab1 f1] [f1@3 eb1] [f1 ~ c2 bb1]>").s("sine").gain(.40)   // clean sub
`,
    },
    {
      label: 'heavy · dubstep: call and response',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 140 BPM. Bar 1: a growling filtered sawtooth asks; bar 2: a brighter FM square answers an octave up. Two contrasting timbres take turns over the same drums.',
      code: `// Dubstep lab · call and response
// mask("<1 0>") plays a layer in odd bars, mask("<0 1>") in even bars.
// The answer uses FM (fm, fmh, fmdecay): a second oscillator bends the pitch fast.
${EDIT()}

${DRUMS}
$: note("[f1 ~ f1 f1] [~ ab1 ~ ~] [f1 ~ ~ c2] [~ bb1 ab1 ~]").s("sawtooth")
  .lpf(500).lpenv(3).lpdecay(.12).ftype('ladder').drive(1.2).hpf(80).gain(.22).mask("<1 0>")   // call: growl
$: note("[f2 ~ ~ f2] [~ ~ eb2 ~] [f2 f2 ~ ab2] [~ c3 ~ ~]").s("square")
  .fm(2).fmh(1.5).fmdecay(.15).fmsustain(.1).lpf(1800).hpf(120).decay(.12).sustain(.3).gain(.12).mask("<0 1>")   // response: FM
$: note(ROOT).struct("x ~ ~ ~ x ~ ~ ~").s("sine").decay(.4).sustain(.3).gain(.4)   // sub under both
`,
    },
    {
      label: 'heavy · dubstep: build → pause → drop (8 bars)',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 140 BPM · 8 bars. Bars 1–3 build with a speeding snare roll and rising noise, bar 4 is almost silent, bars 5–8 drop with half-time drums and the wobble. One line per part, each switched by bar.',
      code: `// Dubstep lab · build → pause → drop (8 bars, then it repeats)
// Each part has a mask with one 0/1 per bar. Change the masks to rearrange.
${EDIT(`const BUILD = "<1 1 1 0 0 0 0 0>"
const PAUSE = "<0 0 0 1 0 0 0 0>"
const DROP  = "<0 0 0 0 1 1 1 1>"
`)}

// BUILD: snare roll that doubles every bar, noise riser, chord stab on 1
$: s("white").struct("<[x*4] [x*8] [x*16] ~>").bpf(1800).decay(.06).sustain(0).gain(.35).mask(BUILD)
$: s("white").struct("x*16").hpf(saw.range(400, 7000).slow(4)).decay(.05).sustain(0).gain(saw.range(.02, .12).slow(4)).mask(BUILD)
$: note("[f3,ab3,c4]").s("supersaw").attack(.02).decay(.6).sustain(0).lpf(2000).gain(.10).mask(BUILD)
// PAUSE: one low hit, then silence for the drop to land
$: note(ROOT).s("sine").penv(24).pdecay(.2).decay(.6).sustain(0).gain(.35).mask(PAUSE)
// DROP: half-time drums, wobble and sub
$: note(ROOT).struct("x ~ [~ x] ~").s("sine").penv(30).pdecay(.04).decay(.25).sustain(0).gain(.7).mask(DROP)
$: s("white").struct("~ ~ x ~").bpf(2200).decay(.12).sustain(0).gain(.6).mask(DROP)
$: note("e3").struct("~ ~ x ~").s("triangle").penv(12).pdecay(.03).decay(.09).sustain(0).gain(.35).mask(DROP)
$: note("<[f1@3 f1] [f1@2 ab1 f1] [f1@3 eb1] [f1 ~ c2 bb1]>").s("sawtooth")
  .lpf(260).lpsync("<8 4 [8 16] [4 3]>").lpdepth(1.2).hpf(90).gain(.30).mask(DROP)
$: note("<[f1@3 f1] [f1@2 ab1 f1] [f1@3 eb1] [f1 ~ c2 bb1]>").s("sine").gain(.40).mask(DROP)
`,
    },
    {
      label: 'heavy · dubstep: clean sub layer',
      category: 'bass',
      availability: 'offline',
      info: 'Offline · one layer. A plain sine sub on f1 with a short release: put it under any bass sound that you high-pass, so the low end stays clean.',
      code: `$: note("f1").struct("x ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ x ~ ~ ~").s("sine").decay(.5).sustain(.4).release(.08).gain(.45)`,
    },
    {
      label: 'heavy · dubstep: wobble layer',
      category: 'bass',
      availability: 'offline',
      info: 'Offline · one layer. A held sawtooth on f1 with the filter moving 4 then 8 times per bar. Change lpsync to change the rhythm of the wobble.',
      code: `$: note("f1").s("sawtooth").lpf(260).lpsync("<4 8>").lpdepth(1.2).hpf(90).gain(.30)`,
    },
  ],
  lessons: [{
    title: 'Dubstep lab: half-time, wobble and the drop',
    text: [
      'Dubstep is usually 140 BPM, but the snare lands on beat 3 instead of 2 and 4, so the groove feels half as fast. That leaves long gaps for the bass to move in.',
      'The wobble is a low-pass filter opening and closing in time: lpf sets where it rests, lpsync how many times it moves per bar (4, 8, 16, or 3 for a triplet feel) and lpdepth how far it opens. Because it is a real LFO, a single held note keeps wobbling.',
      'Split the bass in two: a clean sine sub for the lowest octave and a brighter, moving layer high-passed above it (hpf). The sub keeps the low end steady while the top layer does the talking.',
      'A drop works by contrast: build tension (faster rolls, rising noise), take almost everything away for a moment, then bring back drums and bass together. In the 8-bar example each part is switched on and off per bar with mask.',
      'No samples are needed. If you have downloaded the drum samples you can swap the noise snare for s("sd"), but that needs the internet the first time.',
    ],
    code: `${EDIT()}

${DRUMS}
$: note(ROOT).s("sawtooth").lpf(260).lpsync("<4 8>").lpdepth(1.2).hpf(90).gain(.30)
$: note(ROOT).s("sine").gain(.40)
`,
  }],
};
