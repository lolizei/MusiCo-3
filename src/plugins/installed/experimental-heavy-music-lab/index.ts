import { definePlugin, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';
import { hardstyle } from './hardstyle';
import { dubstep } from './dubstep';
import { hardtekk } from './hardtekk';
import { abrasive } from './abrasive';

// Data only: no plugin hooks or functions; installing or switching it on runs
// no plugin code and no music. Each genre is its own snippet pack, so its
// lessons are grouped under the pack title in the guide. Labels start with
// "heavy · " so the whole lab is one search away and never collides with the
// built-in genre lessons. Every sound is a built-in oscillator or noise.
export const HEAVY_PACKS = [hardstyle, dubstep, hardtekk, abrasive];

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: { snippets: HEAVY_PACKS },
});
