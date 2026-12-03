import { definePlugin, type CommandApi, type PluginManifest } from '@musico/plugin-api';
import manifest from './plugin.json';

/** Finds setcpm(<bpm>/<beats>) or setcpm(<number>) without evaluating code. */
export function describeTempo(code: string): string {
  const match = /setcpm\(\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?\s*\)/.exec(code);
  if (!match) return 'no setcpm(...) found; Strudel defaults to 30 cycles per minute';
  const cpm = match[2] ? Number(match[1]) / Number(match[2]) : Number(match[1]);
  const beats = match[2] ? Number(match[2]) : 4;
  return `${cpm} cycles per minute ≈ ${Math.round(cpm * beats)} BPM at ${beats} beats per cycle`;
}

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    commands: [{
      name: 'tempo',
      aliases: ['bpm'],
      usage: 'tempo',
      summary: 'show the tempo set by setcpm(...) in the editor',
      run: (_args: string[], api: CommandApi) => api.print(describeTempo(api.editorText?.() ?? ''), 'info'),
    }],
  },
});
