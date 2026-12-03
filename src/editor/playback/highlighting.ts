import { RangeSet, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, GutterMarker, gutterLineClass, ViewPlugin, type DecorationSet } from '@codemirror/view';
import type { PlaybackFrame, SoundFamily } from './timing';

// Strudel's highlightMiniLocations/updateMiniLocations use StateEffects and
// Decoration marks keyed by source offsets. Here edits invalidate all marks
// instead of remapping a now-unevaluated document onto an old playing pattern.
type Mark = { from: number; to: number; level: number; progress: number; family: SoundFamily };
const showTokens = StateEffect.define<readonly Mark[]>();
class Pulse extends GutterMarker { elementClass = 'cm-beat-playing-gutter'; }
const pulse = new Pulse();
const IDLE_POLL_MS = 100;
const field = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(current, tr) {
    if (tr.docChanged) return Decoration.none;
    for (const e of tr.effects) if (e.is(showTokens)) {
      const lines = new Set<number>();
      const marks = e.value.flatMap(({from, to, level, progress, family}) => {
        if (from < 0 || to > tr.state.doc.length || to <= from) return [];
        for (let n = tr.state.doc.lineAt(from).number; n <= tr.state.doc.lineAt(to - 1).number; n++) lines.add(tr.state.doc.line(n).from);
        return [Decoration.mark({ class: `cm-beat-playing-token cm-beat-family-${family}`, attributes: { style: `--beat-level:${level / 12};--beat-progress:${progress / 12 * 100}%` } }).range(from, to)];
      });
      current = Decoration.set([...marks, ...[...lines].map(from => Decoration.line({ class: 'cm-beat-playing-line' }).range(from))], true);
    }
    return current;
  },
  provide: f => EditorView.decorations.from(f),
});

export function playbackHighlighting(getFrame: () => PlaybackFrame | null, enabled: () => boolean) {
  return [field, gutterLineClass.compute([field], state => {
    const ranges: ReturnType<Pulse['range']>[] = [];
    state.field(field).between(0, state.doc.length, (from, _to, value) => {
      if (value.spec.class === 'cm-beat-playing-line') ranges.push(pulse.range(from));
    });
    return RangeSet.of(ranges, true);
  }), ViewPlugin.fromClass(class {
    raf = 0;
    idle: ReturnType<typeof setTimeout> | undefined;
    signature = '';
    invalid = false;
    previousRevision = -1;
    active = new Map<number, Mark>();
    ranges: Mark[] = [];
    pool: Mark[] = [];
    constructor(readonly view: EditorView) { this.raf = requestAnimationFrame(this.tick); }
    update(update: { docChanged: boolean }) { if (update.docChanged) this.invalid = true; }
    tick = () => {
      const frame = enabled() ? getFrame() : null;
      if (frame && frame.revision !== this.previousRevision) { this.invalid = this.view.state.doc.toString() !== frame.source; this.previousRevision = frame.revision; }
      this.active.clear();
      this.ranges.length=0;
      if (frame && !this.invalid) for (const token of frame.tokens) {
        if (token.start > frame.time || frame.time >= token.end || token.intensity===0) continue;
        const progress = Math.max(0, Math.min(1, (frame.time - token.start) / (token.end - token.start)));
        const intensity = .3 + .7 * Math.sqrt(token.intensity ?? 1);
        const level = Math.max(1, Math.round(12 * intensity * (1 - .75 * progress)));
        const key = token.from * (frame.source.length+1) + token.to;
        const old = this.active.get(key);
        if (!old) {
          const index=this.ranges.length;
          const mark=this.pool[index]??(this.pool[index]={from:0,to:0,level:0,progress:0,family:'synth'});
          mark.from=token.from;mark.to=token.to;mark.level=level;mark.progress=Math.round(progress*12);mark.family=token.family??'synth';
          this.active.set(key,mark);this.ranges.push(mark);
        } else if (level>old.level) {old.level=level;old.progress=Math.round(progress*12);old.family=token.family??'synth';}
      }
      let signature='';
      for(const r of this.ranges)signature+=`${r.from}:${r.to}:${r.level}:${r.progress}:${r.family},`;
      if (signature !== this.signature) { this.signature = signature; this.view.dispatch({ effects: showTokens.of(this.ranges.map(mark=>({...mark}))) }); }
      // Nothing is playing and nothing is shown: check a few times per second
      // instead of every display frame, and return to frame rate on the next RUN.
      if (!frame && !signature) this.idle = setTimeout(() => { this.idle = undefined; this.raf = requestAnimationFrame(this.tick); }, IDLE_POLL_MS);
      else this.raf = requestAnimationFrame(this.tick);
    };
    destroy() { cancelAnimationFrame(this.raf); clearTimeout(this.idle); }
  }), EditorView.theme({
    '.cm-beat-playing-line': { backgroundColor: 'color-mix(in srgb, var(--accent) 10%, transparent)' },
    '.cm-beat-playing-gutter': { color: 'var(--highlight)', boxShadow: 'inset 2px 0 var(--accent)' },
    '.cm-beat-family-kick': { '--beat-color': 'var(--accent)' },
    '.cm-beat-family-snare': { '--beat-color': 'var(--warn)' },
    '.cm-beat-family-hat': { '--beat-color': 'var(--highlight)' },
    '.cm-beat-family-bass': { '--beat-color': 'var(--fg)' },
    '.cm-beat-family-synth': { '--beat-color': 'color-mix(in srgb, var(--accent) 55%, var(--highlight))' },
    '.cm-beat-playing-token': { color: 'color-mix(in srgb, var(--bg) calc(var(--beat-level) * 100%), var(--fg)) !important', backgroundColor: 'color-mix(in srgb, var(--beat-color) calc(var(--beat-level) * 100%), var(--bg))', boxShadow: '0 0 8px color-mix(in srgb, var(--beat-color) calc(var(--beat-level) * 65%), transparent)', borderRadius: '2px', backgroundImage:'linear-gradient(var(--beat-color),var(--beat-color))', backgroundSize:'var(--beat-progress) 2px', backgroundRepeat:'no-repeat', backgroundPosition:'left bottom', transition:'background-color 30ms linear' },
  })];
}
