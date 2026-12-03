import type { ViewContribution, ViewFrame } from '../plugin-api';
import { ContributionRegistry } from '../plugins/registry';
import { pluginHost, type PluginRecord } from '../plugins/host';
import corePlaybackViews from '../plugins/builtin/core-views';

/** Built-in output views with in-app renderers. IDs are persisted; never rename. */
export const VISUALIZER_MODES = ['spectrum', 'scope', 'hacker', 'rain', 'pulse', 'orbit', 'stars', 'tunnel', 'city', 'donut', 'fire'] as const;
export type VisualizerMode = typeof VISUALIZER_MODES[number];

/**
 * A registered Playback view. Built-ins name an in-app renderer; plugin views
 * render text from a read-only ViewFrame and are isolated on error.
 */
export interface PlaybackViewItem {
  id: string;
  label: string;
  renderer: 'graphic' | 'ascii' | 'notes' | 'piano' | 'plugin';
  render?: (frame: ViewFrame) => string;
  /** Plugin that contributed it (for isolation). */
  plugin?: string;
}

export const PLAYBACK_VIEW_ITEMS: PlaybackViewItem[] = [];
export const viewRegistry = new ContributionRegistry<PlaybackViewItem>('view', item => item.id, PLAYBACK_VIEW_ITEMS);
/** Stable persisted IDs in V-key cycle order (built-ins first). */
export const PLAYBACK_VIEWS: string[] = [];
viewRegistry.subscribe(() => { PLAYBACK_VIEWS.length = 0; PLAYBACK_VIEWS.push(...viewRegistry.ids()); });
export type PlaybackView = string;

export function validateViewContribution(value: unknown, plugin?: Pick<PluginRecord, 'builtin' | 'manifest'>): PlaybackViewItem {
  const item = value as Partial<ViewContribution & PlaybackViewItem> | null;
  if (!item || typeof item !== 'object') throw new Error('A view must be an object.');
  if (typeof item.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(item.id)) throw new Error('View id must be lowercase letters, digits or hyphens.');
  if (typeof item.label !== 'string' || !item.label.trim() || item.label.length > 40) throw new Error('View label must be 1–40 characters.');
  if (plugin?.builtin && item.renderer && item.renderer !== 'plugin') return { id: item.id, label: item.label, renderer: item.renderer };
  if (typeof item.render !== 'function') throw new Error('Plugin views must provide render(frame).');
  return { id: item.id, label: item.label.trim(), renderer: 'plugin', render: item.render, plugin: plugin?.manifest.id };
}

pluginHost.defineKind({ kind: 'view', field: 'views', registry: viewRegistry, prepare: validateViewContribution, requires: ['audio-analysis'] });
pluginHost.install(corePlaybackViews, { builtin: true });

export const viewLabel = (id: string) => viewRegistry.get(id)?.label ?? id;
export function sanitizePlaybackView(value: unknown): PlaybackView {
  return typeof value === 'string' && viewRegistry.has(value) ? value : 'spectrum';
}
