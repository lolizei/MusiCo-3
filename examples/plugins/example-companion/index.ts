import { definePlugin, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    companions: [{
      id: 'ghost',
      name: 'Tiny ghost',
      frames: [
        ' .-.\n(o o)\n| O |\n\'~~~\'',
        ' .-.\n(^ ^)\n| o |\n\'~~~\'',
        ' .-.\n(- -)\n| O |\n\'~~~\'',
        ' .-.\n(^ ^)\n| o |\n\'~~~\'',
      ],
    }],
  },
});
