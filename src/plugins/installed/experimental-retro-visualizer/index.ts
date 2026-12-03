import { definePlugin, type PluginManifest, type PluginSettings, type ViewFrame } from '@musico/plugin-api';
import manifest from './plugin.json';

const CHARSETS: Record<string, { fill: string; peak: string; floor: string }> = {
  blocks: { fill: '█', peak: '▀', floor: '▁' },
  ascii: { fill: '#', peak: '=', floor: '_' },
  dots: { fill: ':', peak: '.', floor: '.' },
};
const FALL: Record<string, number> = { slow: 0.15, normal: 0.35, fast: 0.7 };

// Per-activation state: set in activate, cleared in deactivate (so a re-enable starts clean).
let settings: PluginSettings | null = null;
let levels = new Float32Array(0), peaks = new Float32Array(0);
let rows: string[] = [];

/** Pure enough to unit-test: a frame and settings in, text out. Buffers are reused between frames. */
export function renderRetro(frame: ViewFrame, options: { intensity: number; fall: string; charset: string }): string {
  const { columns, rows: height, frequency, playing } = frame;
  if (levels.length !== columns) { levels = new Float32Array(columns); peaks = new Float32Array(columns); }
  if (rows.length !== height) rows = new Array(height).fill('');
  const chars = CHARSETS[options.charset] ?? CHARSETS.blocks;
  const fall = (FALL[options.fall] ?? FALL.normal) * height / 30;
  // Logarithmic bins: more columns for low frequencies, like a hardware analyser.
  const usable = Math.max(1, Math.floor(frequency.length * 0.7));
  for (let x = 0; x < columns; x++) {
    const from = Math.floor(usable ** (x / columns)), to = Math.max(from + 1, Math.floor(usable ** ((x + 1) / columns)));
    let max = 0;
    for (let i = from; i < to && i < frequency.length; i++) max = Math.max(max, frequency[i]);
    const target = playing ? Math.min(height, (max / 255) * height * options.intensity) : 0;
    levels[x] = target > levels[x] ? target : Math.max(target, levels[x] - fall);
    peaks[x] = levels[x] >= peaks[x] ? levels[x] : Math.max(0, peaks[x] - fall / 3);
  }
  for (let y = 0; y < height; y++) {
    const fromBottom = height - y;
    let line = '';
    for (let x = 0; x < columns; x++) {
      line += levels[x] >= fromBottom - 0.5 ? chars.fill : Math.round(peaks[x]) === fromBottom ? chars.peak : y === height - 1 ? chars.floor : ' ';
    }
    rows[y] = line;
  }
  return rows.join('\n');
}

export default definePlugin({
  manifest: manifest as PluginManifest,
  settings: {
    intensity: { type: 'range', label: 'Intensity', min: 0.5, max: 2, step: 0.25, default: 1, help: 'Scales bar height; 1 = measured level.' },
    fall: { type: 'choice', label: 'Fall speed', options: [{ value: 'slow', label: 'slow' }, { value: 'normal', label: 'normal' }, { value: 'fast', label: 'fast' }], default: 'normal' },
    charset: { type: 'choice', label: 'Characters', options: [{ value: 'blocks', label: 'blocks █▀' }, { value: 'ascii', label: 'ASCII #=' }, { value: 'dots', label: 'dots :.' }], default: 'blocks' },
  },
  activate: ctx => { settings = ctx.settings; },
  deactivate: () => { settings = null; levels = new Float32Array(0); peaks = new Float32Array(0); rows = []; },
  contributes: {
    views: [{
      id: 'retro-bars',
      label: 'Retro bars (experimental)',
      render: frame => renderRetro(frame, {
        intensity: settings?.get<number>('intensity') ?? 1,
        fall: settings?.get<string>('fall') ?? 'normal',
        charset: settings?.get<string>('charset') ?? 'blocks',
      }),
    }],
  },
});
