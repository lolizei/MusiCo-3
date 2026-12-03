import type { SnippetPackContribution } from '@musico/plugin-api';

// Abrasive Texture / Gore Toolkit. Instrumental only: original synthesis with
// the bundled oscillators and noise, no vocals, no samples, no imagery.
// "Gorestep" here means the electronic, dubstep-derived style (half-time, very
// distorted, metallic basses). "Goregrind-inspired" means rhythmic ideas
// borrowed from grind drumming (blast beats, sudden stops, slow slams),
// played by synths. The two are kept apart on purpose.
// Harshness is controlled: every distorted sound sets its level after the
// distortion (distortvol), and the arrangements rely on contrast, not loudness.

const EDIT = (bpm: number, note: string, root: string, extra = '') => `// ── edit these ──────────────────────────────────────────
const BPM  = ${bpm}     // ${note}
const ROOT = '${root}'    // bass key
${extra}// ─────────────────────────────────────────────────────────
setcpm(BPM / 4)`;

export const abrasive: SnippetPackContribution = {
  id: 'heavy-lab-abrasive',
  title: 'Heavy Music Lab · Abrasive textures (gorestep / goregrind-inspired)',
  engine: 'strudel',
  snippets: [
    {
      label: 'heavy · abrasive: gorestep crushed half-time bass',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 145 BPM · gorestep. Half-time drums with a folded, bit-crushed bass that alternates a dense bar with a sparse one. CRUSH and DRIVE set the grit; the level after distortion stays fixed.',
      code: `// Abrasive lab · gorestep: crushed half-time bass (electronic, dubstep-derived)
// The bass is three tools in a row: bit reduction (CRUSH, lower = harsher), fold
// distortion (DRIVE) and a fixed level after the distortion. Bar 2 leaves gaps on purpose.
// crush comes after gain, so it gets a strong signal (gain(1)); the volume is set later.
${EDIT(145, 'gorestep: 140 … 150, half-time feel', 'e1', `const DRIVE = 6       // fold distortion 2 … 10
const CRUSH = 6       // bits: 8 grainy … 5 shredded (fewer bits can silence quiet input)
`)}

$: note(ROOT).struct("x ~ [~ x] ~").s("sine").penv(36).pdecay(.04).decay(.22).sustain(0).gain(.7)   // kick
$: s("white").struct("~ ~ x ~").bpf(1600).decay(.14).sustain(0).coarse(6).gain(.6)   // grainy snare (coarse)
$: s("white").struct("[x x x ~]*4").hpf(8000).decay(.02).sustain(0).gain(.06)   // tight hats
$: note("<[e1 e1 ~ e1 g1 ~ e1 bb1] [e1 ~ ~ ~ ~ ~ f1 ~]>*2").s("sawtooth").lpf(1400).hpf(70)
  .gain(1).crush(CRUSH).distort(DRIVE).distortvol(.12).distorttype('fold').decay(.12).sustain(.3).release(.02)   // bass
$: note(ROOT).struct("<[x ~ ~ ~ x ~ ~ ~] [x ~ ~ ~ ~ ~ ~ ~]>*2").s("sine").decay(.3).sustain(.2).gain(.35)   // clean sub under it
`,
    },
    {
      label: 'heavy · abrasive: gorestep metallic screech answer',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 145 BPM · gorestep. A low growl (ladder filter, filter LFO) asks and an inharmonic FM screech answers, with industrial FM clanks on the offbeats. FM is real here: fmh 1.41 and 2.7 give clangy, non-musical overtones.',
      code: `// Abrasive lab · gorestep: growl and metallic screech (FM, filter LFO)
// Whole-number fmh ratios sound musical; ratios like 1.41 or 2.7 sound like metal.
${EDIT(145, 'gorestep: 140 … 150', 'e1')}

$: note(ROOT).struct("x ~ [~ x] ~").s("sine").penv(36).pdecay(.04).decay(.22).sustain(0).gain(.7)
$: s("white").struct("~ ~ x ~").bpf(1800).decay(.12).sustain(0).gain(.6)
$: note("[e1@3 e1] [~ g1 ~ ~]").s("sawtooth").lpf(300).lpsync(8).lpdepth(1.4)
  .ftype('ladder').drive(2).hpf(60).gain(.24).mask("<1 0>")   // call: growl
$: note("[e3 ~ e3 [e3 f3]] [~ bb2 ~ ~]").s("square").fm(6).fmh(1.41).fmdecay(.1).fmsustain(.3)
  .hpf(300).lpf(5000).distort(3).distortvol(.06).decay(.1).sustain(.2).mask("<0 1>")   // answer: FM screech
$: note("[~ c5]*4").s("triangle").fm(8).fmh(2.7).fmdecay(.05).fmsustain(0).decay(.06).sustain(0).hpf(600).gain(.08)   // clank
`,
    },
    {
      label: 'heavy · abrasive: goregrind-inspired blast and stop',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 200 BPM · goregrind-inspired. Two bars of blast beat (kick and snare alternating on eighths, constant cymbal) with a folded synth riff, one bar that stops dead after a single hit, one bar of half-time slam.',
      code: `// Abrasive lab · goregrind-inspired: blast beat, dead stop, slam (synths only)
// Grind drumming ideas played by synths: the riff is a folded sawtooth, not a guitar.
// BLAST / STOP / SLAM switch the four bars; contrast does the work, not loudness.
${EDIT(200, 'grind ideas: 180 … 230; the slam bar feels half speed', 'd1', `const BLAST = "<1 1 0 0>"
const STOP  = "<0 0 1 0>"
const SLAM  = "<0 0 0 1>"
`)}

// BLAST: kick and snare alternate every eighth, cymbal noise on every eighth
$: note(ROOT).struct("[x ~]*4").s("sine").penv(40).pdecay(.02).decay(.08).sustain(0).gain(.55).mask(BLAST)
$: s("white").struct("[~ x]*4").bpf(1700).decay(.06).sustain(0).gain(.45).mask(BLAST)
$: s("white").struct("x*8").hpf(6000).decay(.08).sustain(0).gain(.07).mask(BLAST)
$: note("[d2 d2 eb2 d2] [d2 d2 ab2 g2]").s("sawtooth").lpf(1800).hpf(80)
  .distort(5).distortvol(.08).distorttype('fold').decay(.08).sustain(.5).release(.02).mask(BLAST)   // riff
// STOP: one hit with everything, then nothing
$: note("[d1,d2]").struct("x ~ ~ ~").s("sawtooth").lpf(1200).distort(5).distortvol(.10).distorttype('fold').decay(.3).sustain(0).mask(STOP)
// SLAM: kick and snare on half-time, low chugs with silence between them
$: note(ROOT).struct("x ~ [~ x] ~").s("sine").penv(36).pdecay(.04).decay(.3).sustain(0).gain(.7).mask(SLAM)
$: s("white").struct("~ ~ x ~").bpf(1500).decay(.18).sustain(0).gain(.6).mask(SLAM)
$: note("[d1 ~ ~ d1] [~ ~ d1 ~] [eb1 ~ ~ ~] [~ d1 ~ ~]").s("sawtooth").lpf(900).hpf(45)
  .distort(6).distortvol(.10).distorttype('fold').decay(.15).sustain(.4).release(.03).mask(SLAM)   // chugs
`,
    },
    {
      label: 'heavy · abrasive: noise textures and empty space',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 100 BPM. A crackle bed, short grainy noise bursts and a coarse, low drone that come and go, with whole half-bars of near silence between them. Shows how gaps make harsh sounds hit harder.',
      code: `// Abrasive lab · noise textures and empty space
// Harsh textures need room. coarse lowers the sample rate (aliasing grit) and works
// at any level, so it suits quiet noise; struct and ~ leave space between the bursts.
${EDIT(100, 'textures work at any tempo', 'a1')}

$: s("crackle").struct("x").decay(2).sustain(.5).hpf(2000).gain(.35).mask("<1 0 1 1>")   // crackle bed
$: s("white").struct("<[x ~ ~ ~ ~ ~ x x] [~ ~ ~ ~ x ~ ~ ~] [x ~ x ~ ~ ~ ~ ~] ~>").bpf("<900 2500 600>")
  .coarse(12).decay(.07).sustain(0).gain(.4)   // grainy bursts
$: note(ROOT).s("sawtooth").coarse(8).lpf(700).attack(.3).decay(1.5).sustain(0).gain(.12).mask("<1 0 0 1>")   // coarse drone
$: note(ROOT).struct("<x ~ ~ [~ x]>").s("sine").penv(24).pdecay(.08).decay(.5).sustain(0).gain(.5)   // low hits
`,
    },
    {
      label: 'heavy · abrasive: industrial clank layer',
      category: 'drums',
      availability: 'offline',
      info: 'Offline · one layer. Short inharmonic FM hits on the offbeats (fmh 2.7): a metallic, machine-like accent to add above any beat.',
      code: `$: note("[~ c5]*4").s("triangle").fm(8).fmh(2.7).fmdecay(.05).fmsustain(0).decay(.06).sustain(0).hpf(600).gain(.08)`,
    },
    {
      label: 'heavy · abrasive: grainy noise burst layer',
      category: 'effects',
      availability: 'offline',
      info: 'Offline · one layer. Sample-rate-reduced (coarse) noise in short, irregular bursts with gaps. Use it sparingly as a texture between hits.',
      code: `$: s("white").struct("[x ~ ~ ~ ~ ~ x x] [~ ~ ~ ~ x ~ ~ ~]").bpf("<900 2500>").coarse(12).decay(.07).sustain(0).gain(.4)`,
    },
  ],
  lessons: [{
    title: 'Abrasive lab: harsh sounds, under control',
    text: [
      'Gorestep is an electronic style that grew out of dubstep and riddim: half-time drums around 140–150 BPM and basses pushed into heavy, metallic distortion. Goregrind is a metal style; these examples only borrow its drumming ideas (blast beats, dead stops, slow slams) and play them with synths. They are different things, so the lab keeps them separate. No vocals or samples are used.',
      'The harsh tools: distort with a type (fold, diode, hard) adds overtones; crush lowers the bit depth (8 grainy, 5 shredded); coarse lowers the sample rate for aliasing grit; FM with an uneven fmh ratio (1.41, 2.7) sounds like metal instead of a note.',
      'crush works on the level it receives: a quiet sound with few bits rounds down to silence, so give it a strong signal (gain(1)) and set the volume afterwards. coarse does not have that problem, which makes it the better choice for quiet noise.', 'Control: set the level after distortion with distortvol. Once the distortion is saturated, more DRIVE changes the tone while the peak stays put, although a denser sound can feel louder. High-pass harsh layers (hpf) and keep a clean sine sub underneath so the low end does not turn to mush.',
      'Contrast beats loudness. A dense bar next to a sparse one, or a dead stop before a slam, sounds heavier than everything at full volume. Harsh sounds are also tiring to listen to: keep the volume moderate and take breaks.',
    ],
    code: `${EDIT(145, 'gorestep: 140 … 150', 'e1', `const DRIVE = 6
const CRUSH = 6
`)}

$: note(ROOT).struct("x ~ [~ x] ~").s("sine").penv(36).pdecay(.04).decay(.22).sustain(0).gain(.7)
$: s("white").struct("~ ~ x ~").bpf(1600).decay(.14).sustain(0).coarse(6).gain(.6)
$: note("[e1 e1 ~ e1 g1 ~ e1 bb1]").s("sawtooth").lpf(1400).hpf(70)
  .gain(1).crush(CRUSH).distort(DRIVE).distortvol(.12).distorttype('fold').decay(.12).sustain(.3).release(.02)
`,
  }],
};
