import type { SnippetPackContribution } from '@musico/plugin-api';

// Hardtekk Pattern Workshop. Fast (180–200 BPM) and built around a short,
// punchy kick with a rolling bass between kicks. Musically distinct from the
// hardstyle collection: no long tuned tail, no reverse bass, far higher tempo,
// and the bass fills the gaps instead of answering on the offbeat.

const EDIT = (extra = '') => `// ── edit these ──────────────────────────────────────────
const BPM  = 190     // hardtekk: 180 … 200. Faster = denser: thin the bass roll
const ROOT = 'g1'    // kick and bass key
${extra}// ─────────────────────────────────────────────────────────
setcpm(BPM / 4)`;

// One short distorted kick: big, fast pitch drop and almost no tail.
const KICK = (pattern: string) => `$: note(ROOT).struct(${pattern}).s("sine").penv(48).pdecay(.025).decay(.11).sustain(0)
  .distort(5).distortvol(.25)   // kick: short and punchy`;
const BASS = (pattern: string) => `$: note(ROOT).add(note(12)).struct(${pattern}).s("sawtooth").lpf(700).lpenv(2).lpdecay(.05)
  .decay(.06).sustain(0).release(.01).gain(.32)   // rolling bass`;

export const hardtekk: SnippetPackContribution = {
  id: 'heavy-lab-hardtekk',
  title: 'Heavy Music Lab · Hardtekk pattern workshop',
  engine: 'strudel',
  snippets: [
    {
      label: 'heavy · hardtekk: minimal starter',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 190 BPM. Short kick on every beat, a bass that rolls through the three sixteenths after each kick, offbeat hats. ROLL changes how busy the bass is.',
      code: `// Hardtekk lab · minimal starter
// kick-bass-bass-bass on every beat: the bass fills the gaps the short kick leaves.
${EDIT(`const ROLL = '[~ x x x]*4'   // busy · '[~ x ~ x]*4' lighter · '[~ ~ x ~]*4' offbeat only
`)}

${KICK("'x*4'")}
${BASS('ROLL')}
$: s("white").struct("[~ x]*4").hpf(8500).decay(.03).sustain(0).gain(.09)   // offbeat hats
`,
    },
    {
      label: 'heavy · hardtekk: repetition and variation',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 190 BPM · 4-bar phrase. Three bars repeat, the fourth changes the bass notes and ends with a kick fill: the classic way to keep a fast loop from getting stale.',
      code: `// Hardtekk lab · repetition and variation (4-bar phrase)
// < a a a b > plays a for three bars and b on the fourth. Repetition builds the
// trance; the small change on bar 4 tells the listener a phrase has ended.
${EDIT()}

${KICK('"<[x x x x] [x x x x] [x x x x] [x x x [x x x x]]>"')}
$: note("<[~ g2 g2 g2]*4 [~ g2 g2 g2]*4 [~ g2 g2 g2]*4 [[~ g2 g2 g2]*2 [~ bb2 bb2 bb2] [~ c3 d3 f3]]>")
  .s("sawtooth").lpf(700).lpenv(2).lpdecay(.05).decay(.06).sustain(0).release(.01).gain(.32)   // bass, bar 4 climbs
$: s("white").struct("[~ x]*4").hpf(8500).decay(.03).sustain(0).gain(.09)
$: s("white").struct("~ x ~ x").bpf(2000).decay(.07).sustain(0).gain(.35)   // clap on 2 and 4
`,
    },
    {
      label: 'heavy · hardtekk: offbeat accents and acid line',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 190 BPM. A squelchy square line whose filter opens harder on the offbeats (lpenv accents), offbeat stabs and the rolling bass thinned to make space.',
      code: `// Hardtekk lab · offbeat accents and an acid-style line
// The lead's filter envelope (lpenv) is bigger on the offbeat notes, so they
// "squelch" louder: an accent made by brightness, not by volume.
${EDIT()}

${KICK("'x*4'")}
${BASS("'[~ x ~ x]*4'")}
$: note("[g3 g3 bb3 g3] [g3 d4 g3 f3] [g3 g3 bb3 c4] [g3 f3 d3 f3]").s("square")
  .lpf(500).lpenv("[1 5]*8").lpdecay(.08).resonance(8).decay(.09).sustain(0).gain(.10)   // acid line, accented offbeats
$: note("[~ [g3,d4]]*4").s("sawtooth").lpf(2200).decay(.05).sustain(0).gain(.04)   // offbeat stab
`,
    },
    {
      label: 'heavy · hardtekk: arrangement sketch (8 bars)',
      category: 'genres',
      availability: 'offline',
      info: 'Offline · 190 BPM · 8 bars. INTRO kick only, DRIVE adds bass and hook, bar 6 is a short BREAK with a riser, bars 7–8 return with a kick fill. Each part is one labelled group with its own bar mask.',
      code: `// Hardtekk lab · arrangement sketch (8 bars, then it repeats)
// Every part has a mask with one 0/1 per bar. Edit the masks to rearrange.
${EDIT(`const INTRO = "<1 1 0 0 0 0 0 0>"
const DRIVE = "<0 0 1 1 1 0 1 1>"
const BREAK = "<0 0 0 0 0 1 0 0>"
`)}

// KICK: rests in bar 6 (~), fill at the end of bar 8
${KICK('"<[x x x x] [x x x x] [x x x x] [x x x x] [x x x x] ~ [x x x x] [x x x [x x x x]]>"')}
// INTRO: hats only above the kick
$: s("white").struct("[~ x]*4").hpf(8500).decay(.03).sustain(0).gain(.09).mask(INTRO)
// DRIVE: rolling bass, hats, clap and the hook
$: note(ROOT).add(note(12)).struct("[~ x x x]*4").s("sawtooth").lpf(700).lpenv(2).lpdecay(.05).decay(.06).sustain(0).release(.01).gain(.32).mask(DRIVE)
$: s("white").struct("[~ x]*4").hpf(8500).decay(.03).sustain(0).gain(.09).mask(DRIVE)
$: s("white").struct("~ x ~ x").bpf(2000).decay(.07).sustain(0).gain(.35).mask(DRIVE)
$: note("<[g4 ~ d5 ~ bb4 ~ a4 g4] [g4 ~ d5 ~ f5 ~ d5 ~]>").s("sawtooth").lpf(3000).decay(.1).sustain(.2).release(.05).gain(.05).mask(DRIVE)
// BREAK: no kick, a held chord and a rising noise sweep into bar 7
$: note("[g3,bb3,d4]").s("supersaw").attack(.1).release(.4).lpf(2500).gain(.08).mask(BREAK)
$: s("white").struct("x*16").hpf(saw.range(500, 8000)).decay(.04).sustain(0).gain(saw.range(.02, .12)).mask(BREAK)
`,
    },
    {
      label: 'heavy · hardtekk: short punchy kick layer',
      category: 'drums',
      availability: 'offline',
      info: 'Offline · one layer. The hardtekk kick on its own: a fast pitch drop and almost no tail, so a bass can follow 80 ms later. On g1.',
      code: `$: note("g1*4").s("sine").penv(48).pdecay(.025).decay(.11).sustain(0).distort(5).distortvol(.25)`,
    },
    {
      label: 'heavy · hardtekk: rolling bass layer',
      category: 'bass',
      availability: 'offline',
      info: 'Offline · one layer. Three short bass notes after every beat on g2. Under a four-beat kick this is the hardtekk engine; use "[~ x ~ x]*4" in struct for a lighter roll.',
      code: `$: note("g2").struct("[~ x x x]*4").s("sawtooth").lpf(700).lpenv(2).lpdecay(.05).decay(.06).sustain(0).release(.01).gain(.32)`,
    },
  ],
  lessons: [{
    title: 'Hardtekk lab: speed, density and variation',
    text: [
      'Hardtekk runs at 180–200 BPM. At 190 BPM one beat lasts 0.32 s and a sixteenth only 79 ms, so the kick must be short: a fast pitch drop (penv, pdecay) and almost no tail. The bass then fills the three sixteenths after each kick.',
      'Speed changes how busy a pattern feels. A roll that sounds driving at 170 can blur at 200. If it feels cluttered after raising BPM, thin the roll (ROLL) before touching anything else.',
      'Repetition is the point of the style, but every 4 or 8 bars something should change: a different bass note, a kick fill, a clap that drops out. < a a a b > is the simplest way to write that.',
      'This differs from the hardstyle lab on purpose: no long tuned tail, no reverse bass, and the bass rolls between kicks instead of answering on the offbeat.',
    ],
    code: `${EDIT(`const ROLL = '[~ x x x]*4'
`)}

${KICK("'x*4'")}
${BASS('ROLL')}
`,
  }],
};
