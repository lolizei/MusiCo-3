import { definePlugin, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    snippets: [{
      id: 'lofi-starters',
      title: 'Lo-fi starters',
      engine: 'strudel',
      snippets: [
        { label: 'lofi: dusty chords', category: 'chords', availability: 'offline', info: 'Soft seventh chords on a built-in triangle synth.', code: '$: note("<[c3,eb3,g3,bb3] [ab2,c3,eb3,g3]>").s("triangle").lpf(900).room(.4).gain(.08)' },
        { label: 'lofi: lazy bass', category: 'bass', availability: 'offline', info: 'A slow sine bass that leaves space.', code: '$: note("c2 ~ ~ g1 ~ ~ ab1 ~").s("sine").release(.4).gain(.12)' },
      ],
      lessons: [
        { title: 'Lo-fi: slow everything down', text: ['Lo-fi lives at 70–90 BPM. setcpm(80/4) sets four beats per cycle at 80 BPM.', 'Lower the lpf value to make the chords dustier.'], code: 'setcpm(80/4)\n\n$: note("<[c3,eb3,g3,bb3] [ab2,c3,eb3,g3]>").s("triangle").lpf(900).room(.4).gain(.08)\n' },
      ],
    }],
  },
});
