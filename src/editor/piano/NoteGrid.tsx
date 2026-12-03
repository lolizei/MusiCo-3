import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { DRUMS } from './model';
import {
  addNote, deleteNotes, DRUM_LABELS, duplicateNotes, HIGHEST, isBlackKey, LOWEST, midiLabel, moveNotes, noteAt, resizeNotes, STEPS_PER_BAR, toggleDrum, totalSteps,
  type Sketch, type SketchNote,
} from './sketch';

export type Tool = 'draw' | 'select';
export interface Cursor { midi: number; step: number }
const KEYS_W = 64, RULER_H = 24;
const ROWS = Array.from({ length: HIGHEST - LOWEST + 1 }, (_, i) => HIGHEST - i);

interface Drag {
  kind: 'move' | 'resize' | 'draw' | 'marquee';
  base: Sketch; start: Sketch; current?: Sketch; x0: number; y0: number; ids: number[]; moved: boolean; length0?: number; additive?: Set<number>;
}

export interface NoteGridProps {
  sketch: Sketch;
  selection: ReadonlySet<number>;
  onSelect(ids: Set<number>): void;
  /** Show an in-progress edit (drag) without adding an undo step. */
  onLive(next: Sketch): void;
  /** Finish an edit: `base` is what Undo returns to. */
  onCommit(next: Sketch, base?: Sketch): void;
  tool: Tool;
  snap: number;
  noteLength: number;
  onNoteLength(length: number): void;
  stepWidth: number;
  rowHeight: number;
  onZoom(time: number, pitch: number): void;
  onSnap(index: number): void;
  playStep: number | null;
  cursor: Cursor;
  onCursor(cursor: Cursor): void;
  onTogglePlay(): void;
  onUndo(): void;
  onRedo(): void;
  onToggleHelp(): void;
  onTool(tool: Tool): void;
}

const snapDown = (step: number, snap: number) => Math.floor(step / snap) * snap;

/** The editing surface: pitch rows × sixteenth steps, plus the drum lane. */
export function NoteGrid(p: NoteGridProps) {
  const { sketch, selection, rowHeight: rh, snap } = p;
  const scroll = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const steps = totalSteps(sketch);
  // Short sketches stretch to fill the window; zooming in goes beyond that.
  const sw = Math.max(p.stepWidth, Math.floor((available - KEYS_W - 2) / steps));
  const width = steps * sw, height = ROWS.length * rh;
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const measure = () => setAvailable(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const drag = useRef<Drag | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [drumFocus, setDrumFocus] = useState(0);
  const latest = useRef(p);
  latest.current = p;

  // Open on the notes (or around C4) instead of the top of seven octaves.
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const midis = sketch.notes.map(n => n.midi);
    const centre = midis.length ? (Math.min(...midis) + Math.max(...midis)) / 2 : 62;
    el.scrollTop = Math.max(0, (HIGHEST - centre) * rh - el.clientHeight / 2 + RULER_H);
    // Only on first layout; later the person controls scrolling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ctrl/Cmd + wheel zooms time (Shift: pitch). Needs a non-passive listener.
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const direction = e.deltaY < 0 ? 1 : -1;
      if (e.shiftKey) latest.current.onZoom(0, direction); else latest.current.onZoom(direction, 0);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const point = (e: { clientX: number; clientY: number }) => {
    const box = grid.current!.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    return { x, y, step: Math.max(0, Math.min(steps - 1, Math.floor(x / sw))), midi: Math.max(LOWEST, Math.min(HIGHEST, HIGHEST - Math.floor(y / rh))) };
  };
  const noteFrom = (target: EventTarget | null): SketchNote | undefined => {
    const id = Number((target as HTMLElement | null)?.closest<HTMLElement>('[data-note-id]')?.dataset.noteId);
    return Number.isFinite(id) ? sketch.notes.find(n => n.id === id) : undefined;
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const at = point(e), note = noteFrom(e.target);
    scroll.current?.focus({ preventScroll: true });
    p.onCursor({ midi: note?.midi ?? at.midi, step: note?.start ?? snapDown(at.step, snap) });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (note) {
      const element = (e.target as HTMLElement).closest<HTMLElement>('[data-note-id]')!;
      const box = element.getBoundingClientRect();
      if (e.shiftKey && selection.has(note.id)) { const next = new Set(selection); next.delete(note.id); p.onSelect(next); return; }
      const ids = selection.has(note.id) ? [...selection] : e.shiftKey ? [...selection, note.id] : [note.id];
      p.onSelect(new Set(ids));
      const edge = box.width > 12 && e.clientX > box.right - 7;
      drag.current = { kind: edge ? 'resize' : 'move', base: sketch, start: sketch, x0: at.x, y0: at.y, ids, moved: false };
      return;
    }
    if (p.tool === 'select' || e.shiftKey) {
      drag.current = { kind: 'marquee', base: sketch, start: sketch, x0: at.x, y0: at.y, ids: [], moved: false, additive: e.shiftKey ? new Set(selection) : new Set() };
      if (!e.shiftKey) p.onSelect(new Set());
      return;
    }
    const start = snapDown(at.step, snap);
    const added = addNote(sketch, at.midi, start, p.noteLength);
    if (added.id === null) return;
    p.onSelect(new Set([added.id]));
    p.onLive(added.sketch);
    drag.current = { kind: 'draw', base: sketch, start: added.sketch, x0: at.x, y0: at.y, ids: [added.id], moved: false, length0: added.sketch.notes.find(n => n.id === added.id)!.length };
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const at = point(e), dx = at.x - d.x0, dy = at.y - d.y0;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    if (d.kind === 'marquee') {
      const x = Math.min(d.x0, at.x), y = Math.min(d.y0, at.y), w = Math.abs(dx), h = Math.abs(dy);
      setMarquee({ x, y, w, h });
      const hit = sketch.notes.filter(n => n.start * sw < x + w && (n.start + n.length) * sw > x && (HIGHEST - n.midi) * rh < y + h && (HIGHEST - n.midi + 1) * rh > y).map(n => n.id);
      p.onSelect(new Set([...d.additive!, ...hit]));
    } else if (d.kind === 'move') {
      d.current = moveNotes(d.start, d.ids, Math.round(dx / sw / snap) * snap, -Math.round(dy / rh));
      p.onLive(d.current);
    } else if (d.kind === 'resize') {
      d.current = resizeNotes(d.start, d.ids, Math.round(dx / sw / snap) * snap);
      p.onLive(d.current);
    } else {
      const note = d.start.notes.find(n => n.id === d.ids[0])!;
      const length = Math.max(snap, Math.ceil((at.step + 1 - note.start) / snap) * snap);
      d.current = resizeNotes(d.start, d.ids, length - d.length0!);
      p.onLive(d.current);
    }
  };

  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Pointer moves may be coalesced or still awaiting a React render when the
    // button is released. Commit the release position, not the last rendered prop.
    move(e);
    const d = drag.current;
    drag.current = null;
    setMarquee(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!d || d.kind === 'marquee') return;
    const current = d.current ?? d.start;
    if (current !== d.base) p.onCommit(current, d.base);
    if (d.kind === 'draw' && d.moved) { const n = current.notes.find(x => x.id === d.ids[0]); if (n) p.onNoteLength(n.length); }
  };

  const cancel = () => { const d = drag.current; drag.current = null; setMarquee(null); if (d && d.kind !== 'marquee') p.onLive(d.base); };

  // By position, not target: pointer capture retargets the click events of a double-click to the grid.
  const remove = (e: { clientX: number; clientY: number; preventDefault(): void }) => {
    const at = point(e), note = noteAt(sketch, at.midi, at.step);
    if (!note) return;
    e.preventDefault();
    p.onCommit(deleteNotes(sketch, [note.id]));
    const next = new Set(selection); next.delete(note.id); p.onSelect(next);
  };

  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.pr-drums')) return;
    const mod = e.ctrlKey || e.metaKey, selected = sketch.notes.filter(n => selection.has(n.id)).map(n => n.id);
    const key = e.key, cursor = p.cursor;
    const handled = () => { e.preventDefault(); e.stopPropagation(); };
    if (mod && key.toLowerCase() === 'z') { handled(); if (e.shiftKey) p.onRedo(); else p.onUndo(); return; }
    if (mod && key.toLowerCase() === 'y') { handled(); p.onRedo(); return; }
    if (mod && key.toLowerCase() === 'a') { handled(); p.onSelect(new Set(sketch.notes.map(n => n.id))); return; }
    if (mod && key.toLowerCase() === 'd') {
      handled();
      const copy = duplicateNotes(sketch, selected);
      if (copy.ids.length) { p.onCommit(copy.sketch); p.onSelect(new Set(copy.ids)); }
      return;
    }
    if (mod || e.altKey) return;
    if (key === 'Escape' && selected.length) { handled(); p.onSelect(new Set()); return; }
    if (key === 'Delete' || key === 'Backspace') { if (selected.length) { handled(); p.onCommit(deleteNotes(sketch, selected)); p.onSelect(new Set()); } return; }
    if (key === ' ') { handled(); p.onTogglePlay(); return; }
    if (key === '?') { handled(); p.onToggleHelp(); return; }
    if (key === '+' || key === '=') { handled(); p.onZoom(1, 0); return; }
    if (key === '-' || key === '_') { handled(); p.onZoom(-1, 0); return; }
    if (key === ']') { handled(); p.onZoom(0, 1); return; }
    if (key === '[') { handled(); p.onZoom(0, -1); return; }
    if (/^[1-5]$/.test(key)) { handled(); p.onSnap(Number(key) - 1); return; }
    if (key.toLowerCase() === 'd') { handled(); p.onTool('draw'); return; }
    if (key.toLowerCase() === 'v') { handled(); p.onTool('select'); return; }
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (arrows[key]) {
      handled();
      const [dx, dy] = arrows[key];
      if (selected.length) {
        if (e.shiftKey && dx) { p.onCommit(resizeNotes(sketch, selected, dx * snap)); return; }
        const next = moveNotes(sketch, selected, dx * snap, dy * (e.shiftKey ? 12 : 1));
        if (next !== sketch) {
          p.onCommit(next);
          const first = next.notes.find(n => n.id === selected[0]);
          if (first) p.onCursor({ midi: first.midi, step: first.start });
        }
        return;
      }
      const midi = Math.max(LOWEST, Math.min(HIGHEST, cursor.midi + dy * (e.shiftKey ? 12 : 1)));
      const step = Math.max(0, Math.min(steps - 1, cursor.step + dx * snap));
      p.onCursor({ midi, step });
      scrollIntoView(midi, step);
      return;
    }
    if (key === 'Enter') {
      handled();
      const existing = noteAt(sketch, cursor.midi, cursor.step);
      if (existing) { p.onSelect(new Set([existing.id])); return; }
      const added = addNote(sketch, cursor.midi, cursor.step, p.noteLength);
      if (added.id === null) return;
      p.onCommit(added.sketch);
      const step = Math.min(steps - 1, cursor.step + p.noteLength);
      p.onCursor({ midi: cursor.midi, step });
      scrollIntoView(cursor.midi, step);
    }
  };

  const scrollIntoView = (midi: number, step: number) => {
    const el = scroll.current;
    if (!el) return;
    const x = KEYS_W + step * sw, y = RULER_H + (HIGHEST - midi) * rh;
    if (x < el.scrollLeft + KEYS_W) el.scrollLeft = x - KEYS_W - sw;
    else if (x + sw > el.scrollLeft + el.clientWidth) el.scrollLeft = x + 2 * sw - el.clientWidth;
    if (y < el.scrollTop + RULER_H) el.scrollTop = y - RULER_H - rh;
    else if (y + rh > el.scrollTop + el.clientHeight - 4 * 22) el.scrollTop = y + rh * 2 - el.clientHeight + 4 * 22;
  };

  const drumKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -steps, ArrowDown: steps }[e.key];
    if (delta === undefined) return;
    e.preventDefault(); e.stopPropagation();
    const next = Math.max(0, Math.min(DRUMS.length * steps - 1, index + delta));
    setDrumFocus(next);
    e.currentTarget.closest('.pr-drums')?.querySelector<HTMLButtonElement>(`[data-drum-cell="${next}"]`)?.focus();
  };

  const beatLabels = sw * 4 >= 40;
  const labelEvery = rh >= 15;
  const selectedCount = sketch.notes.filter(n => selection.has(n.id)).length;

  return <div ref={scroll} className={`pr-scroll pr-tool-${p.tool}`} tabIndex={0} data-autofocus role="application" data-testid="piano-grid"
    aria-label={`Note grid: ${sketch.notes.length} notes, ${selectedCount} selected. Arrows move, Enter adds a note, Delete removes, Space plays. Press ? for all shortcuts.`}
    onKeyDown={keyDown} style={{ ['--step-w' as string]: `${sw}px`, ['--row-h' as string]: `${rh}px` }}>
    <div className="pr-canvas" style={{ gridTemplateColumns: `${KEYS_W}px ${width}px`, gridTemplateRows: `${RULER_H}px ${height}px auto` }}>
      <div className="pr-corner" aria-hidden="true">{sketch.bars} bar{sketch.bars === 1 ? '' : 's'}</div>
      <div className="pr-ruler" aria-hidden="true">
        {Array.from({ length: sketch.bars * 4 }, (_, beat) => (beat % 4 === 0 || beatLabels) &&
          <span key={beat} className={beat % 4 === 0 ? 'pr-ruler-bar' : 'pr-ruler-beat'} style={{ left: beat * 4 * sw }}>{Math.floor(beat / 4) + 1}{beat % 4 ? `.${beat % 4 + 1}` : ''}</span>)}
        {p.playStep !== null && <span className="pr-ruler-head" style={{ left: p.playStep * sw }} />}
      </div>
      <div className="pr-keys" aria-hidden="true">
        {ROWS.map(midi => <div key={midi} className={`pr-key${isBlackKey(midi) ? ' pr-key-black' : ''}${midi % 12 === 0 ? ' pr-key-c' : ''}${midi === p.cursor.midi ? ' pr-key-cursor' : ''}`} style={{ height: rh }}>
          {(labelEvery || midi % 12 === 0) && midiLabel(midi)}
        </div>)}
      </div>
      <div ref={grid} className="pr-grid" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}
        onDoubleClick={remove} onContextMenu={remove}>
        {ROWS.map((midi, row) => <div key={midi} className={`pr-row${isBlackKey(midi) ? ' pr-row-black' : ''}${midi % 12 === 0 ? ' pr-row-c' : ''}`} style={{ top: row * rh, height: rh }} />)}
        <div className="pr-cursor" style={{ left: p.cursor.step * sw, top: (HIGHEST - p.cursor.midi) * rh, width: Math.max(sw, p.noteLength * sw), height: rh }} />
        {sketch.notes.map(n => {
          const selected = selection.has(n.id), w = n.length * sw;
          return <div key={n.id} className={`pr-note${selected ? ' pr-note-selected' : ''}`} data-note-id={n.id} data-midi={n.midi} data-start={n.start} data-length={n.length}
            aria-selected={selected} title={`${midiLabel(n.midi)} · bar ${Math.floor(n.start / STEPS_PER_BAR) + 1} · ${n.length} step${n.length === 1 ? '' : 's'} — drag to move, drag the right edge to resize, double-click to delete`}
            style={{ left: n.start * sw, top: (HIGHEST - n.midi) * rh, width: w, height: rh }}>
            {w >= 30 && rh >= 14 && <span>{midiLabel(n.midi)}</span>}
          </div>;
        })}
        {marquee && <div className="pr-marquee" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />}
        {p.playStep !== null && <div className="pr-playhead" data-testid="piano-playhead" style={{ left: p.playStep * sw }} />}
      </div>
      <div className="pr-drum-labels">
        {DRUMS.map(d => <div key={d} className="pr-drum-label">{DRUM_LABELS[d]}</div>)}
      </div>
      <div className="pr-drums" role="group" aria-label="Drum steps">
        {DRUMS.map((d, row) => <div key={d} className="pr-drum-row">
          {Array.from({ length: steps }, (_, s) => {
            const on = sketch.drums[d].includes(s), cell = row * steps + s;
            return <button key={s} type="button" className={`pr-drum${on ? ' on' : ''}${s % 4 === 0 ? ' beat' : ''}${s % STEPS_PER_BAR === 0 ? ' bar' : ''}`}
              style={{ width: sw }} data-drum-cell={cell} tabIndex={cell === drumFocus ? 0 : -1} aria-pressed={on} aria-label={`${DRUM_LABELS[d]} step ${s + 1}`}
              onFocus={() => setDrumFocus(cell)} onKeyDown={e => drumKey(e, cell)} onClick={() => p.onCommit(toggleDrum(sketch, d, s))}>{on ? '●' : ''}</button>;
          })}
        </div>)}
      </div>
    </div>
  </div>;
}
