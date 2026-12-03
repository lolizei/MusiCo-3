import { viewRegistry } from '../audio/playbackViews';
import type { Settings } from '../settings/settings';
import { isTerminalAnimation } from '../terminal/animations';
import { availableThemes } from '../themes/themeFiles';
import type { PluginRecord } from './host';

/**
 * Plugin auto-start: right after the person turns a plugin on, show what it
 * adds. Only appearance and panels change (theme, Playback view, companion,
 * guide); it never selects an engine, runs a command or plays sound, and it
 * is not applied on startup or by opening the Plugin Manager.
 */
export function autoStartPatch(record: PluginRecord, settings: Settings): { patch: Partial<Settings>; started: string[] } {
  const patch: Partial<Settings> = {}, started: string[] = [];
  if (record.state !== 'active') return { patch, started };
  const theme = record.contributes.themes?.find(id => availableThemes(settings.customTheme).some(t => t.id === id));
  if (theme) { patch.themeId = theme; started.push(`theme “${availableThemes(settings.customTheme).find(t => t.id === theme)?.name ?? theme}” applied`); }
  const view = record.contributes.views?.find(id => viewRegistry.has(id));
  if (view) {
    if (settings.editorOnly) patch.editorOnlyExtras = { ...settings.editorOnlyExtras, playback: true, view };
    else { patch.playbackView = view; patch.audioVisualizer = true; patch.workspace = { ...settings.workspace, playback: true }; }
    started.push(`Playback view “${viewRegistry.get(view)?.label ?? view}” shown`);
  }
  const companion = record.contributes.companions?.find(isTerminalAnimation);
  if (companion) { patch.terminalAnimation = companion; started.push(`companion “${companion}” selected (moves while music plays)`); }
  if (record.contributes.snippets?.length && !settings.editorOnly) { patch.guideOpen = true; started.push('guide opened: its snippets are in the snippets tab (they play only when you preview or RUN them)'); }
  return { patch, started };
}
