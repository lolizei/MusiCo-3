import { definePlugin, type PluginManifest, type ViewContribution } from '../../../plugin-api';
import type { PlaybackViewItem } from '../../../audio/playbackViews';
import manifest from './plugin.json';

// Built-in views keep their optimised in-app renderers ("renderer" is only
// honoured for built-in plugins). Order is the V-key cycle order; IDs are persisted.
const view = (id: string, label: string, renderer: PlaybackViewItem['renderer']): PlaybackViewItem => ({ id, label, renderer });
export const CORE_VIEWS: PlaybackViewItem[] = [
  view('spectrum', 'Spectrum', 'graphic'),
  view('scope', 'Scope', 'graphic'),
  view('hacker', 'Hacker', 'ascii'),
  view('rain', 'ASCII rain', 'ascii'),
  view('pulse', 'ASCII pulse', 'ascii'),
  view('orbit', 'Orbit scope', 'graphic'),
  view('stars', 'Starfield', 'graphic'),
  view('tunnel', 'ASCII tunnel', 'ascii'),
  view('city', 'ASCII city', 'ascii'),
  view('donut', 'ASCII donut', 'ascii'),
  view('fire', 'ASCII fire', 'ascii'),
  view('notes', 'Note timeline', 'notes'),
  view('piano', 'Live piano', 'piano'),
];

export default definePlugin({ manifest: manifest as PluginManifest, contributes: { views: CORE_VIEWS as unknown as ViewContribution[] } });
