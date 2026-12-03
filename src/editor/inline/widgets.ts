import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet } from '@codemirror/view';
import { isolateHistory } from '@codemirror/commands';
import type { InlineRuntime, SliderSpec } from './runtime';

class SliderWidget extends WidgetType {
  constructor(readonly spec: SliderSpec, readonly runtime: InlineRuntime) { super(); }
  eq(other: SliderWidget) { return this.spec.id === other.spec.id && this.spec.value === other.spec.value && this.runtime === other.runtime; }
  toDOM(view: EditorView) {
    const wrap = document.createElement('span'); wrap.className = 'inline-slider';
    const input = document.createElement('input'); input.type = 'range';
    input.setAttribute('aria-label', `Live slider at character ${this.spec.from + 1}`);
    input.dataset.slider = this.spec.id;
    const output = document.createElement('output');
    const sync = (spec: SliderSpec) => { input.min = String(spec.min); input.max = String(spec.max); input.step = String(spec.step); input.value = String(spec.value); output.textContent = String(spec.value); };
    sync(this.spec);
    // Range keeps keyboard focus; CodeMirror maps its selection through changes.
    input.addEventListener('input', () => {
      const spec = this.runtime.sliders.find(s => s.id === this.spec.id);
      if (!spec || this.runtime.source !== view.state.doc.toString()) return;
      view.dispatch({ changes: { from: spec.from, to: spec.to, insert: String(Number(input.value)) }, annotations: isolateHistory.of('full') });
    });
    wrap.append(input, output); return wrap;
  }
  updateDOM(dom: HTMLElement) {
    const spec = this.runtime.sliders.find(s => s.id === this.spec.id);
    const input = dom.querySelector('input'), output = dom.querySelector('output');
    if (spec && input && output) { input.value = String(spec.value); output.textContent = String(spec.value); }
    return true;
  }
  ignoreEvent() { return true; }
}
export function inlineWidgets(getRuntime: () => InlineRuntime | null, enabled: () => boolean) {
  return ViewPlugin.fromClass(class {
    decorations: DecorationSet = Decoration.none;
    private timer: ReturnType<typeof setInterval>;
    private key = '';
    constructor(readonly view: EditorView) { this.timer = setInterval(() => this.refresh(true), 70); }
    update() { getRuntime()?.edit(this.view.state.doc.toString()); this.refresh(); }
    refresh(notify = false) {
      const runtime = getRuntime();
      const valid = enabled() && runtime?.source === this.view.state.doc.toString();
      const key = `${valid}:${runtime?.revision}`;
      if (key === this.key) return;
      this.key = key;
      this.decorations = valid && runtime ? Decoration.set(runtime.sliders.map(spec => Decoration.widget({ widget: new SliderWidget(spec, runtime), side: 1 }).range(spec.to)), true) : Decoration.none;
      this.view.requestMeasure();
      // A transaction makes a timer-driven decoration change visible.
      if (notify) this.view.dispatch({});
    }
    destroy() { clearInterval(this.timer); }
  }, { decorations: v => v.decorations });
}
