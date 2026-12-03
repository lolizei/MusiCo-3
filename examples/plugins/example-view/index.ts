import { definePlugin, type PluginManifest, type ViewFrame } from '@musico/plugin-api';
import manifest from './plugin.json';

// Reused between frames: views render up to 30 times a second.
let rows: string[] = [];

/** Pure function of the frame, so it can be unit-tested without audio. */
export function renderBars(frame: ViewFrame): string {
  const { columns, rows: height, frequency } = frame;
  if (rows.length !== height) rows = new Array(height).fill('');
  const levels = new Array<number>(columns);
  const bins = Math.max(1, Math.floor(frequency.length / 2 / columns));
  for (let x = 0; x < columns; x++) {
    let sum = 0;
    for (let i = 0; i < bins; i++) sum += frequency[x * bins + i] ?? 0;
    levels[x] = frame.playing ? Math.round((sum / bins / 255) * height) : 0;
  }
  for (let y = 0; y < height; y++) {
    let line = '';
    for (let x = 0; x < columns; x++) line += levels[x] >= height - y ? '#' : y === height - 1 ? '_' : ' ';
    rows[y] = line;
  }
  return rows.join('\n');
}

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: { views: [{ id: 'ascii-bars', label: 'ASCII bars', render: renderBars }] },
});
