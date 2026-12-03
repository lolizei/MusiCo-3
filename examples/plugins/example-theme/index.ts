import { definePlugin, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    themes: [{
      id: 'phosphor-blue',
      name: 'Phosphor Blue',
      colors: { bg: '#050A14', bgRaised: '#0B1424', fg: '#BFE3FF', fgMuted: '#7FA7C9', accent: '#FFFFFF', highlight: '#7DF9FF', error: '#FF9A9A', warn: '#FFE08A', border: '#5A7FA6', selection: '#1B3352' },
    }],
  },
});
