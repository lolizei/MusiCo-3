import { InlineVisualRuntime } from './visuals';
/** Per-evaluation cells read by Strudel signals, never by an audio callback. */
export interface SliderSpec { id: string; from: number; to: number; value: number; min: number; max: number; step: number }
export class InlineRuntime {
  readonly visuals = new InlineVisualRuntime();
  source = '';
  sliders: SliderSpec[] = [];
  revision = 0;
  private cells = new Map<string, { value: number }>();
  clear() { this.visuals.clear(); this.source = ''; this.sliders = []; this.cells.clear(); this.revision++; }
  begin(source: string) { this.clear(); this.source = source; }
  cell(id: string, value: number) {
    const cell = { value: Number.isFinite(value) ? value : 0 };
    this.cells.set(id, cell);
    return cell; // old patterns retain their own frozen cell after invalidation
  }
  install(widgets: unknown) {
    if (!Array.isArray(widgets)) return;
    this.sliders = widgets.slice(0, 64).flatMap(w => {
      if (w?.type !== 'slider' || !Number.isInteger(w.from) || !Number.isInteger(w.to)) return [];
      const text = this.source.slice(w.from, w.to);
      if (!/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return [];
      const value = Number(text), min = w.min, max = w.max;
      if (![value, min, max].every(Number.isFinite) || min >= max || value < min || value > max || w.from < 0 || w.to > this.source.length) return [];
      const id = 'slider_' + w.from;
      if (!this.cells.has(id)) return [];
      return [{ id, from: w.from, to: w.to, value, min, max, step: Number.isFinite(w.step) && w.step > 0 ? w.step : (max - min) / 1000 }];
    }).sort((a,b) => a.from-b.from);
    this.visuals.install(widgets, this.source);
    this.revision++;
  }
  /** Only changes to numeric slider literals remain live, including undo/redo. */
  edit(source: string) {
    if (source === this.source) return;
    let oldPos = 0, pos = 0;
    const next: SliderSpec[] = [];
    for (const slider of this.sliders) {
      const prefix = this.source.slice(oldPos, slider.from);
      if (!source.startsWith(prefix, pos)) { this.clear(); return; }
      pos += prefix.length;
      const match = source.slice(pos).match(/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
      const value = Number(match?.[0]);
      if (!match || !Number.isFinite(value) || value < slider.min || value > slider.max) { this.clear(); return; }
      next.push({ ...slider, from: pos, to: pos + match[0].length, value });
      pos += match[0].length; oldPos = slider.to;
    }
    if (source.slice(pos) !== this.source.slice(oldPos)) { this.clear(); return; }
    for (const slider of next) { const cell = this.cells.get(slider.id); if (cell) cell.value = slider.value; }
    this.visuals.clear();
    this.source = source; this.sliders = next; this.revision++;
  }
}
