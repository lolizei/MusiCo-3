import { triggeredNotes, type LiveNote } from '../piano/live';
import type { StrudelWeb } from '../../engines/strudel/StrudelEngine';

export interface InlineVisual { id: string; type: '_scope' | '_pianoroll'; to: number; notes: LiveNote[]; active: boolean; expanded: boolean }
export class InlineVisualRuntime {
  enabled = false;
  revision = 0;
  entries: InlineVisual[] = [];
  pending = new Map<string, InlineVisual>();
  private cleanup: ((id: string) => void) | null = null;
  setCleanup(cleanup: (id: string) => void) { this.cleanup = cleanup; }
  clear() {
    for (const entry of this.pending.values()) { entry.active = false; entry.notes.length = 0; this.cleanup?.(entry.id); }
    this.pending.clear(); this.entries = []; this.revision++;
  }
  setEnabled(enabled: boolean) { if (enabled === this.enabled) return; this.enabled = enabled; if (!enabled) this.clear(); }
  create(id: string, type: InlineVisual['type']) {
    if (!this.enabled || this.pending.size >= 8 || this.pending.has(id)) return null;
    const entry: InlineVisual = { id, type, to: 0, notes: [], active: true, expanded: false };
    this.pending.set(id, entry); return entry;
  }
  install(widgets: unknown, source: string) {
    if (!Array.isArray(widgets)) return;
    this.entries = widgets.slice(0,128).flatMap(w => {
      if (!w || !Number.isInteger(w.to) || w.to < 0 || w.to > source.length) return [];
      const entry=this.pending.get(`${w.id || ''}_widget_${w.type}_${w.index}`);
      if (!entry) return [];
      entry.to = w.to; return [entry];
    });
    this.revision++;
  }
}
/** Reuses the installed transpiler's widget IDs and Superdough's per-event sends. */
export function registerInlineVisuals(mod: StrudelWeb, runtime: InlineVisualRuntime) {
  if (!mod.Pattern || !mod.registerWidgetType || !mod.analysers) return;
  runtime.setCleanup(id => {
    const node=mod.analysers?.[id];
    try { node?.disconnect(); } catch { /* disconnected upstream */ }
    if (mod.analysers) delete mod.analysers[id];
    if (mod.analysersData) delete mod.analysersData[id];
  });
  for (const type of ['_scope','_pianoroll'] as const) {
    mod.registerWidgetType(type);
    mod.Pattern.prototype[type] = function(id: string) {
      const entry = runtime.create(id,type);
      if (!entry) return this;
      if (type === '_scope') return this.withValue(value => entry.active && entry.expanded && runtime.enabled ? {...value, analyze: id, fft: 5} : value);
      return this.onTrigger((hap, _now, cps, target) => {
        if (!entry.active) return;
        try {
          entry.notes.push(...triggeredNotes(hap,cps,target));
          if (entry.notes.length > 256) entry.notes.splice(0,entry.notes.length-256);
        } catch { /* visualization cannot interrupt music */ }
      },false);
    };
  }
}
