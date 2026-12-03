import { definePlugin, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';
import { STARTER_LESSONS, STARTER_SNIPPETS } from './starters';

// Data only: no plugin hooks or functions; installing it runs no plugin code.
// Every snippet uses built-in synths, noise or the bundled piano, so it works
// offline. Labels start with "toolkit:" or "starter:" so they are easy to find
// and never collide with the built-in snippet labels. The plugin id and the
// eight original "toolkit:" labels are unchanged from 0.1.0 (favorites and
// discoveries refer to them).
export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    snippets: [{
      id: 'beginner-toolkit',
      title: 'Song starter kit',
      engine: 'strudel',
      snippets: [
        { label: 'toolkit: synth kick on every beat', category: 'drums', availability: 'offline', info: 'A short low sine "thump" four times per cycle — a kick drum made from a synth, no download.', code: '$: n("0*4").s("sine").freq(55).decay(0.12).sustain(0).gain(0.2)' },
        { label: 'toolkit: soft hi-hats', category: 'drums', availability: 'offline', info: 'White noise with a high-pass filter, eight times per cycle, very quiet.', code: '$: n("0*8").s("white").hpf(7000).decay(0.02).sustain(0).gain(0.03)' },
        { label: 'toolkit: two-note bassline', category: 'bass', availability: 'offline', info: 'Root note, then a fifth below. ~ is a rest. lpf darkens the sawtooth.', code: '$: note("c2 ~ g1 ~").s("sawtooth").lpf(400).gain(0.12)' },
        { label: 'toolkit: four-note melody', category: 'melody', availability: 'offline', info: 'Four notes share one cycle. Change any note name and RUN again.', code: '$: note("c4 e4 g4 e4").s("triangle").gain(0.12)' },
        { label: 'toolkit: one chord', category: 'chords', availability: 'offline', info: 'Commas inside [ ] play notes together: C major.', code: '$: note("[c3,e3,g3]").s("triangle").gain(0.06)' },
        { label: 'toolkit: chord change', category: 'chords', availability: 'offline', info: '< > picks one chord per cycle: C major, then A minor.', code: '$: note("<[c3,e3,g3] [a2,c3,e3]>").s("triangle").gain(0.06)' },
        { label: 'toolkit: add an echo', category: 'effects', availability: 'context', info: 'Chain after a sound: delay repeats it, room adds space.', code: '.delay(0.25).room(0.3)' },
        { label: 'toolkit: set the tempo', category: 'tempo', availability: 'offline', info: '90 beats per minute with four beats per cycle. Put it at the top.', code: 'setcpm(90/4)' },
        ...STARTER_SNIPPETS,
      ],
      lessons: [...STARTER_LESSONS, { title: 'Toolkit: build a tiny song', text: ['Start with the tempo, then add a beat, a bass and a melody — one $: line each.', 'RUN after every change. Put // in front of a line to mute it.'], code: 'setcpm(90/4)\n\n$: n("0*4").s("sine").freq(55).decay(0.12).sustain(0).gain(0.2)\n$: note("c2 ~ g1 ~").s("sawtooth").lpf(400).gain(0.12)\n$: note("c4 e4 g4 e4").s("triangle").gain(0.12)\n' }],
    }],
  },
});
