import { definePlugin, type EngineDescriptor, type PluginManifest } from '../../../plugin-api';
import { StrudelEngine } from '../../../engines/strudel/StrudelEngine';
import { SonicPiEngine } from '../../../engines/sonic-pi/SonicPiEngine';
import { SONIC_PI_TEMPLATE } from '../../../engines/sonic-pi/content';
import { NEW_PROJECT_TEMPLATE } from '../../../projects/examples';
import manifest from './plugin.json';

const sonicPi = typeof window !== 'undefined' ? window.sonicPi : undefined;

export const CORE_ENGINES: EngineDescriptor[] = [
  {
    id: 'strudel',
    starterCode: NEW_PROJECT_TEMPLATE,
    name: 'Strudel',
    description: 'Pattern-based live coding in JavaScript (strudel.cc). Runs in the browser.',
    language: 'javascript',
    capabilities: { run: true, stop: true, liveUpdate: true, visualization: true },
    available: true,
    create: () => new StrudelEngine(),
  },
  {
    id: 'sonic-pi',
    starterCode: SONIC_PI_TEMPLATE,
    name: 'Sonic Pi',
    description: 'Ruby live coding with a separate Sonic Pi 5.0.0 installation. Windows desktop only.',
    language: 'ruby',
    capabilities: { run: !!sonicPi, stop: !!sonicPi, liveUpdate: false, visualization: false },
    available: !!sonicPi,
    unavailableReason: sonicPi ? undefined : 'Sonic Pi requires the Windows desktop app and a separate Sonic Pi 5.0.0 installation.',
    create: sonicPi ? () => new SonicPiEngine(sonicPi) : undefined,
  },
];

export default definePlugin({ manifest: manifest as PluginManifest, contributes: { engines: CORE_ENGINES } });
