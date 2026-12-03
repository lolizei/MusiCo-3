import { definePlugin, type CompanionContribution, type PluginManifest } from '../../../plugin-api';
import type { CompanionItem } from '../../../terminal/animations';
import { websiteMascotFrame } from '../../../terminal/websiteMascot';
import manifest from './plugin.json';

// "off" (no frames) and the morphing website mascot are built-in specials;
// plugin companions must supply exactly four frames.
export const CORE_COMPANIONS = [
  { id: 'off', name: 'None', frames: [] },
  { id: 'musico', name: 'MusiCo website mascot', frames: [websiteMascotFrame(false),websiteMascotFrame(true),websiteMascotFrame(false,true),websiteMascotFrame(false)] },
  { id: 'cat', name: 'Dancing cat', frames: [
    ' /\\_/\\\n( o.o )\n /| |\\\n  U U',
    ' /\\_/\\\n( ^.^ )\n \\| |/\n  U U',
    ' /\\_/\\\n( -.- )\n /| |\\\n  U U',
    ' /\\_/\\\n( ^o^ )\n \\| |/\n  U U',
  ] },
  { id: 'garden', name: 'Tiny garden', frames: [
    '  .  *  .\n  | \\|/ |\n _|__|__|_\n[_________]',
    '  *  .  *\n  | \\|/ |\n _|__|__|_\n[_________]',
    '  .  +  .\n  | \\|/ |\n _|__|__|_\n[_________]',
    '  +  .  +\n  | \\|/ |\n _|__|__|_\n[_________]',
  ] },
  { id: 'quiet', name: 'Quiet terminal', frames: ['[ . ]','[ : ]','[ . ]','[   ]'] },
  { id: 'bunny', name: 'Headphone bunny', frames: [
    ' (\\_/)\n [^-^]\n /| |\\\n  d b', ' (\\_/)\n [^o^]\n \\| |/\n  d b',
    ' (\\_/)\n [-.-]\n /| |\\\n  d b', ' (\\_/)\n [^o^]\n \\| |/\n  d b',
  ] },
  { id: 'robot', name: 'Tiny robot', frames: [
    '  .-.\n [o_o]\n /|#|\\\n  |_|', '  .-.\n [^_^]\n \\|#|/\n  |_|',
    '  .-.\n [-_-]\n /|#|\\\n  |_|', '  .-.\n [^o^]\n \\|#|/\n  |_|',
  ] },
  { id: 'stars', name: 'Twinkling stars', frames: [
    ' .   +\n   *\n +   .\n   .', ' +   .\n   .\n .   *\n   +',
    ' .   *\n   +\n *   .\n   .', ' *   .\n   .\n .   +\n   *',
  ] },
] as const satisfies readonly CompanionItem[];

// The built-in "off" entry has no frames, which only built-ins may do.
export default definePlugin({ manifest: manifest as PluginManifest, contributes: { companions: CORE_COMPANIONS as unknown as CompanionContribution[] } });
