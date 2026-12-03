import { createElement, type ComponentType } from 'react';

// Panels opened on demand are split out of the entry chunk and fetched from the
// local bundle (or beat://app on desktop). Once loaded they render
// synchronously; `whenLoaded` lets an open action wait for the chunk instead of
// flashing an empty frame.
function lazyPanel<P extends object>(load: () => Promise<ComponentType<P>>) {
  let component: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;
  const preload = () => pending ??= load().then(c => { component = c; }, error => { pending = null; throw error; });
  function Panel(props: P) {
    if (!component) throw preload();
    return createElement(component, props);
  }
  const whenLoaded = (open: () => void) => { if (component) open(); else preload().then(open, () => {}); };
  return Object.assign(Panel, { preload, whenLoaded });
}

export const DuoPanel = lazyPanel(() => import('../duo/DuoPanel').then(m => m.DuoPanel));
export const SettingsPanel = lazyPanel(() => import('../settings/SettingsPanel').then(m => m.SettingsPanel));
export const CommandPalette = lazyPanel(() => import('./CommandPalette').then(m => m.CommandPalette));
export const PianoRoll = lazyPanel(() => import('../editor/piano/PianoRoll').then(m => m.PianoRoll));
export const SoundMathPanel = lazyPanel(() => import('../editor/soundMath/SoundMathPanel').then(m => m.SoundMathPanel));
export const SampleManager = lazyPanel(() => import('../samples/SampleManager').then(m => m.SampleManager));
export const PluginManagerPanel = lazyPanel(() => import('../plugins/PluginManagerPanel').then(m => m.PluginManagerPanel));
export const CloudPanel = lazyPanel(() => import('../projects/CloudPanel').then(m => m.CloudPanel));
/** The guide is open by default; it streams in right after the editor. */
export const BeginnerPanel = lazyPanel(() => import('../tutorials/BeginnerPanel').then(m => m.BeginnerPanel));

/** Small, commonly opened panels: fetched once the engine is ready (off the startup path). */
const AFTER_READY = [SettingsPanel, CommandPalette, PianoRoll, SoundMathPanel, SampleManager, CloudPanel, PluginManagerPanel];
let started = false;
/**
 * Fetch the small panels once, after startup has finished. Duo (Yjs and its
 * editor binding, the largest split chunk) is fetched only on intent: hovering
 * or focusing the DUO button, or opening it. The guide loads when it is shown.
 */
export function preloadPanels(): void {
  if (started) return;
  started = true;
  requestAnimationFrame(() => setTimeout(() => { for (const panel of AFTER_READY) void panel.preload().catch(() => { started = false; }); }, 0));
}
export const preloadDuo = () => { void DuoPanel.preload().catch(() => {}); };
