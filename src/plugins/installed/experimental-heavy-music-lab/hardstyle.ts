import type { SnippetPackContribution } from '@musico/plugin-api';

// Hardstyle Kick & Groove Lab. Every example is built from the bundled
// oscillators and noise (no samples). The kick is three layers that start
// together; the constants at the top of each example are the editable controls.

const KICK_NOTES = (tail = '0.30', why = 'under one beat (60/BPM)') => `// ── edit these ──────────────────────────────────────────
const BPM   = 150    // 150 euphoric · 155–160 raw
const ROOT  = 'f1'   // tail pitch = your key's root (e1 … g1)
const TAIL  = ${tail}   // tail length in seconds: ${why}
const DRIVE = 4      // tail distortion: 4 warm … 10 harsh
const LEVEL = 0.22   // tail peak level after distortion (set the volume here)
// ─────────────────────────────────────────────────────────
setcpm(BPM / 4)`;

const KICK_LAYERS = (kicks: string) => `$: s("white").struct(${kicks}).hpf(4000).decay(.01).sustain(0).gain(.10)   // click: transient
$: note(ROOT).struct(${kicks}).s("sine").penv(36).pdecay(.05).decay(.12).sustain(0).gain(.75)   // punch: pitch drop, body
$: note(ROOT).struct(${kicks}).s("sine").attack(.006).decay(TAIL).sustain(0).release(.02)
  .distort(DRIVE).distortvol(LEVEL).lpf(2400)   // tail: tuned, distorted`;

export const hardstyle: SnippetPackContribution = {
  id: 'heavy-lab-hardstyle',
  title: 'Heavy Music Lab · Hardstyle kick & groove',
  engine: 'strudel',
  snippets: [
    {
      label: 'heavy · hardstyle: kick anatomy (click, punch, tail)',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 150 BPM. The kick split into three labelled layers you can mute one by one. Edit ROOT, TAIL and DRIVE at the top.',
      code: `// Hardstyle lab · kick anatomy — mute a layer with // to hear what it adds
${KICK_NOTES()}

${KICK_LAYERS("'x x x x'")}
`,
    },
    {
      label: 'heavy · hardstyle: straight driving groove',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 150 BPM. Layered kick on every beat, offbeat bass on the root, clap on 2 and 4, open hats on the offbeats. HATS sets the density.',
      code: `// Hardstyle lab · straight driving groove
${KICK_NOTES('0.17', 'ends before the offbeat bass')}
const HATS = 2       // hats per beat: 1 sparse · 2 driving · 4 busy

${KICK_LAYERS("'x x x x'")}
$: note(ROOT).add(note(12)).struct("~ x ~ x ~ x ~ x").s("sawtooth").lpf(600).decay(.09).sustain(0).release(.02).gain(.22)   // offbeat bass
$: s("white").struct("~ x ~ x").bpf(1800).decay(.06).sustain(0).gain(.45)   // clap
$: s("white").struct("x").fast(4 * HATS).hpf(8000).decay(.03).sustain(0).gain(.08)   // hats
`,
    },
    {
      label: 'heavy · hardstyle: reverse-bass roll',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 150 BPM. Kick on the beat, then two bass notes that swell in and stop sharply before the next kick (a reverse envelope). This is the "boom-ba-da" roll of reverse-bass hardstyle.',
      code: `// Hardstyle lab · reverse-bass roll
// The bass uses a long attack and no release, so each note swells and is cut off:
// it sounds like a kick tail played backwards. Kick and bass never overlap.
${KICK_NOTES('0.18', 'ends before the bass swell')}
const SWELL = 0.07   // bass swell time in seconds (0.04 … 0.09)

${KICK_LAYERS("'x x x x'")}
$: note(ROOT).struct("[~ ~ x x]*4").s("sawtooth").attack(SWELL).decay(0).sustain(1).release(.004).clip(1)
  .lpf(900).distort(2).distortvol(.16)   // reverse bass
$: s("white").struct("~ x ~ x").bpf(1800).decay(.06).sustain(0).gain(.40)   // clap
`,
    },
    {
      label: 'heavy · hardstyle: euphoric foundation',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 150 BPM. Four-chord minor progression on a supersaw pad that pumps around the kick, a lead hook and the reverse bass. Change CHORDS to rewrite the harmony.',
      code: `// Hardstyle lab · euphoric foundation (F minor: Fm – Db – Ab – Eb)
// tremolosync(4) makes the pad's volume dip on every beat and swell back up,
// so the kick has room (the "pumping" usually done with sidechain compression).
// It only changes the pad; the app's master volume is untouched.
${KICK_NOTES('0.18', 'ends before the bass swell')}

$: s("white").struct("x x x x").hpf(4000).decay(.01).sustain(0).gain(.10)
$: note(ROOT).struct("x x x x").s("sine").penv(36).pdecay(.05).decay(.12).sustain(0).gain(.75)
$: note(ROOT).struct("x x x x").s("sine").attack(.006).decay(TAIL).sustain(0).release(.02).distort(DRIVE).distortvol(LEVEL).lpf(2400)
$: note("<f1 db1 ab1 eb1>").struct("[~ ~ x x]*4").s("sawtooth").attack(.07).decay(0).sustain(1).release(.004).clip(1).lpf(900).distort(2).distortvol(.13)
$: note("<[f3,ab3,c4] [db3,f3,ab3] [ab2,c3,eb3] [eb3,g3,bb3]>").s("supersaw").attack(.05).release(.3)
  .lpf(3000).gain(.12).tremolosync(4).tremolodepth(.8).room(.25)   // pad, pumping on every beat
$: note("<[c5 ~ ab4 c5 ~ eb5 ~ db5] [c5 ~ ab4 f4 ~ ab4 ~ g4]>").s("sawtooth").lpf(3500)
  .decay(.18).sustain(.2).release(.1).gain(.08).delay(.25).delaytime(60 / BPM * .75).delayfeedback(.3)   // lead
`,
    },
    {
      label: 'heavy · hardstyle: raw-style variation (restrained)',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 156 BPM. A harder, shorter kick with more DRIVE but the same output LEVEL, a punchy off-kick "screech" stab and space every fourth bar. The peak level stays where it was; the denser tone can feel a little louder.',
      code: `// Hardstyle lab · raw-style variation, restrained on purpose
// More DRIVE and a shorter TAIL make it harsher; LEVEL keeps the peak where it was.
// Every 4th bar the kick drops out so the stab answers alone.
// ── edit these ──────────────────────────────────────────
const BPM   = 156
const ROOT  = 'e1'
const TAIL  = 0.22
const DRIVE = 7
const LEVEL = 0.20
// ─────────────────────────────────────────────────────────
setcpm(BPM / 4)
const KICKS = '<[x x x x] [x x x x] [x x x x] [x x ~ ~]>'

$: s("white").struct(KICKS).hpf(4500).decay(.008).sustain(0).gain(.12)
$: note(ROOT).struct(KICKS).s("sine").penv(40).pdecay(.04).decay(.10).sustain(0).gain(.75)
$: note(ROOT).struct(KICKS).s("triangle").attack(.004).decay(TAIL).sustain(0).release(.015).distort(DRIVE).distortvol(LEVEL).distorttype('diode').lpf(1900)
$: note("<[~ e3 ~ ~ ~ g3 ~ e3] [~ e3 ~ ~ ~ bb3 a3 ~] [~ e3 ~ ~ ~ g3 ~ e3] [~ ~ ~ ~ e3 ~ g3 bb3]>")
  .s("sawtooth").lpf(1400).lpenv(4).lpdecay(.08).decay(.1).sustain(0).release(.02)
  .distort(3).distortvol(.07)   // stab
$: s("white").struct("~ x ~ x").bpf(1600).decay(.05).sustain(0).gain(.35)
`,
    },
    {
      label: 'heavy · hardstyle: kick tail layer',
      category: 'drums',
      availability: 'offline',
      info: 'Offline · one layer. Just the tuned, distorted tail on four beats: add it under a kick you already have. Uses f1; change the note to your key.',
      code: `$: note("f1*4").s("sine").attack(.006).decay(.3).sustain(0).release(.02).distort(4).distortvol(.22).lpf(2400)`,
    },
    {
      label: 'heavy · hardstyle: reverse bass layer',
      category: 'bass',
      availability: 'offline',
      info: 'Offline · one layer. Two swelling, hard-cut bass notes after every beat. Pair it with a four-beat kick; change f1 to your key.',
      code: `$: note("f1").struct("[~ ~ x x]*4").s("sawtooth").attack(.07).decay(0).sustain(1).release(.004).clip(1).lpf(900).distort(2).distortvol(.16)`,
    },
  ],
  lessons: [{
    title: 'Hardstyle lab: build and tune a kick',
    text: [
      'A hardstyle kick is three sounds that start together. The click is a 10 ms noise tick: it is what you feel first. The punch is a sine whose pitch falls three octaves in about 50 ms (penv sets how far, pdecay how fast): that drop is the "body". The tail is a tone tuned to your key, distorted so it rings with harmonics.',
      'Tune the tail to the root of your track (ROOT). If the bass plays a different note while the tail is still ringing, the two beat against each other and the low end gets muddy. Keep TAIL shorter than one beat (60 ÷ BPM seconds) so the tail ends before the next kick and the offbeat bass.',
      'From DRIVE 4 upward the distortion is saturated: turning it up changes the tone while the peak stays where LEVEL puts it (the denser sound can still feel a little louder). Below 4 the tail also gets quieter. So shape the tone with DRIVE and set the volume with LEVEL. Leave headroom: keep the loudest part well below the top of the meter, and lower LEVEL rather than raising the app volume.',
      'Honest limit: this is a synthesized sketch of the kick\'s shape. Release-ready hardstyle kicks are usually designed in a DAW with layered samples, EQ and multiband distortion. Use these to learn the parts and to sketch songs.',
    ],
    code: `${KICK_NOTES()}

${KICK_LAYERS("'x x x x'")}
`,
  }],
};
