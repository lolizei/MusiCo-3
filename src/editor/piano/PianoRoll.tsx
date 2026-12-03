import { AppSelect } from '../../ui/AppSelect';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { KeyValueStore } from '../../projects/store';
import { shortcutAction, shortcutLabel, type Shortcuts } from '../../settings/shortcuts';
import { Modal } from '../../ui/Modal';
import type { PianoSnapshot } from './events';
import { SOUNDS } from './model';
import { NoteGrid, type Cursor, type Tool } from './NoteGrid';
import {
  BAR_CHOICES, deleteNotes, duplicateNotes, emptySketch, generateSketchCode, loadSketch, lostByBars, midiLabel, serializeSketch, setBars, SKETCH_KEY, sketchFromSnapshot, SNAPS, STEPS_PER_BAR,
  type Sketch, type SketchLink,
} from './sketch';
import { PIANO_ROLL_PREVIEW, type LinkedUpdate } from '../toolPreviews';
import './piano-roll.css';


const TIME_ZOOM = [10, 14, 18, 24, 32, 44, 60];
const PITCH_ZOOM = [12, 14, 16, 18, 22, 26, 32];
const SHORTCUTS: [string, string][] = [
  ['Click empty grid', 'add a note (drag right to make it longer)'],
  ['Drag a note', 'move it (time snaps to the grid; up/down changes pitch)'],
  ['Drag a note’s right edge', 'resize it'],
  ['Double-click / right-click a note', 'delete it'],
  ['Shift+click, or Select tool + drag', 'select several notes'],
  ['Arrow keys', 'move the cursor, or the selected notes (Shift: octave up/down)'],
  ['Shift+← / →', 'shorten / lengthen selected notes'],
  ['Enter', 'add a note at the cursor, or select the note there'],
  ['Delete / Backspace', 'delete selected notes'],
  ['Ctrl+A · Ctrl+D', 'select all · duplicate selection'],
  ['Ctrl+Z · Ctrl+Shift+Z', 'undo · redo'],
  ['Space', 'play / stop the loop'],
  ['1–5', 'snap: 1/16, 1/8, beat, 1/2, bar'],
  ['+ / − · [ / ]', 'zoom time · zoom pitch (also Ctrl+wheel, Ctrl+Shift+wheel)'],
  ['D · V', 'draw tool · select tool'],
  ['Esc', 'clear selection, then close (closing stops the loop)'],
];

export function PianoRoll({ kv, persistent, onClose, onCreate, onPreview, onUpdatePreview, onStop, previewEnabled = false, previewing = false, getCyclePosition, shortcuts, snapshot = null, snapshotLabel = '', linkedTabName, onUpdateLinked }: {
  kv: KeyValueStore; persistent: boolean; onClose(): void;
  /** Opens the code in a new tab; returns the new tab's project id. */
  onCreate(code: string): string | null | void;
  onPreview?(title: string, code: string): void; onUpdatePreview?(title: string, code: string): void; onStop?(): void;
  previewEnabled?: boolean; previewing?: boolean; getCyclePosition?(): number | null; shortcuts?: Shortcuts;
  snapshot?: PianoSnapshot | null; snapshotLabel?: string;
  linkedTabName?(projectId: string): string | null;
  onUpdateLinked?(link: SketchLink, code: string): LinkedUpdate;
}) {
  const [initial] = useState(() => loadSketch(kv));
  const [sketch, setSketch] = useState<Sketch>(initial.sketch);
  const [link, setLink] = useState<SketchLink | undefined>(initial.sketch.link);
  const [past, setPast] = useState<Sketch[]>([]), [future, setFuture] = useState<Sketch[]>([]);
  const [selection, setSelection] = useState<Set<number>>(new Set());
  const [tool, setTool] = useState<Tool>('draw');
  const [snapIndex, setSnapIndex] = useState(0), [noteLength, setNoteLength] = useState(4);
  const [timeZoom, setTimeZoom] = useState(3), [pitchZoom, setPitchZoom] = useState(3);
  const [cursor, setCursor] = useState<Cursor>({ midi: 60, step: 0 });
  const [message, setMessage] = useState(''), [storageError, setStorageError] = useState('');
  const [confirm, setConfirm] = useState<null | { kind: 'clear' } | { kind: 'bars'; bars: number; lost: number }>(null);
  const [help, setHelp] = useState(false), [liveUpdate, setLiveUpdate] = useState(true);
  const [playStep, setPlayStep] = useState<number | null>(null);
  const code = generateSketchCode(sketch);
  const snap = SNAPS[snapIndex].steps;

  // Save shortly after edits (drags change the sketch on every frame), and on close.
  const pendingSave = useRef<string | null>(null);
  const flush = useCallback(() => {
    if (pendingSave.current === null) return;
    const text = pendingSave.current;
    pendingSave.current = null;
    try { kv.setItem(SKETCH_KEY, text); setStorageError(''); }
    catch { setStorageError('Sketch storage is full or blocked. Create a tab and export it to keep your work.'); }
  }, [kv]);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (initial.blocked) return;
    pendingSave.current = serializeSketch({ ...sketch, link });
    const timer = window.setTimeout(flush, 250);
    return () => clearTimeout(timer);
  }, [sketch, link, initial.blocked, flush]);
  useEffect(() => () => flush(), [flush]);

  const live = (next: Sketch) => setSketch(next);
  const commit = (next: Sketch, base: Sketch = sketch) => {
    if (next === base) return;
    setPast(p => [...p.slice(-99), base]); setFuture([]); setSketch(next); setMessage('');
  };
  const undo = () => { const previous = past.at(-1); if (previous) { setFuture(f => [sketch, ...f]); setPast(p => p.slice(0, -1)); setSketch(previous); setSelection(new Set()); } };
  const redo = () => { const next = future[0]; if (next) { setPast(p => [...p, sketch]); setFuture(f => f.slice(1)); setSketch(next); setSelection(new Set()); } };
  const selected = sketch.notes.filter(n => selection.has(n.id)).map(n => n.id);

  const play = () => { if (previewEnabled && code) onPreview?.(PIANO_ROLL_PREVIEW, code); };
  const togglePlay = () => { if (previewing) onStop?.(); else play(); };

  // Edits reach a loop that this panel started; they never start playback.
  useEffect(() => {
    if (!previewing || !liveUpdate || !code || !onUpdatePreview) return;
    const timer = window.setTimeout(() => onUpdatePreview(PIANO_ROLL_PREVIEW, code), 200);
    return () => clearTimeout(timer);
  }, [code, previewing, liveUpdate, onUpdatePreview]);

  useEffect(() => {
    setPlayStep(null);
    if (!previewing || !getCyclePosition) return;
    let frame = 0, last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 33) return;
      last = now;
      const cycle = getCyclePosition();
      setPlayStep(cycle === null ? null : (((cycle % sketch.bars) + sketch.bars) % sketch.bars) * STEPS_PER_BAR);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [previewing, getCyclePosition, sketch.bars]);

  const zoom = (time: number, pitch: number) => {
    if (time) setTimeZoom(z => Math.max(0, Math.min(TIME_ZOOM.length - 1, z + time)));
    if (pitch) setPitchZoom(z => Math.max(0, Math.min(PITCH_ZOOM.length - 1, z + pitch)));
  };
  const changeBars = (bars: number) => {
    const lost = lostByBars(sketch, bars);
    if (lost) setConfirm({ kind: 'bars', bars, lost }); else commit(setBars(sketch, bars));
  };
  const importPlayback = () => {
    if (!snapshot) return;
    const result = sketchFromSnapshot(snapshot, sketch);
    if (!result) { setMessage('The last playback had no pitched notes to import. Drums and frequency-only sounds are not imported.'); return; }
    commit(result.sketch); setSelection(new Set());
    setMessage(`Imported ${result.sketch.notes.length} notes (${result.sketch.bars} bar${result.sketch.bars === 1 ? '' : 's'}) from “${snapshotLabel || 'last playback'}”.${result.skipped ? ` ${result.skipped} overlapping or out-of-range notes were left out.` : ''} Undo brings your previous sketch back.`);
  };
  const create = () => {
    if (!code) return;
    const id = onCreate(code);
    if (typeof id === 'string' && !initial.blocked) {
      const next = { projectId: id, code };
      setLink(next);
      pendingSave.current = serializeSketch({ ...sketch, link: next });
      flush();
    }
  };
  const linkedName = link ? linkedTabName?.(link.projectId) ?? null : null;
  const updateLinked = () => {
    if (!link || !code || !onUpdateLinked) return;
    const result = onUpdateLinked(link, code);
    if (result === 'updated') { setLink({ projectId: link.projectId, code }); setMessage(`Updated the “${linkedName}” tab. Your edits there can be undone with Ctrl+Z in the editor.`); }
    else if (result === 'missing') setMessage('That tab is closed. Create a new tab instead.');
    else setMessage(`“${linkedName}” was edited after the piano roll wrote it. To keep those edits safe it was not changed; create a new tab instead.`);
  };
  const panelKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shortcuts) return;
    const action = shortcutAction(e.nativeEvent, shortcuts);
    if (action === 'run') { e.preventDefault(); play(); }
    else if (action === 'stop') { e.preventDefault(); onStop?.(); }
  };
  const runKey = shortcuts ? shortcutLabel(shortcuts.run) : '', stopKey = shortcuts ? shortcutLabel(shortcuts.stop) : '';
  const playBar = playStep === null ? null : `${Math.floor(playStep / STEPS_PER_BAR) + 1}.${Math.floor((playStep % STEPS_PER_BAR) / 4) + 1}`;
  const selectedNotes = sketch.notes.filter(n => selection.has(n.id));

  return <Modal title="♡ piano roll" className="piano-roll-dialog" onClose={onClose}>
    <div className="piano-roll" onKeyDown={panelKey}>
      {(initial.blocked || !persistent || storageError) && <p role="alert">{initial.blocked ? 'The stored sketch could not be read. Its original data is preserved; this sketch is temporary.' : storageError || 'This sketch is temporary. Create a tab and export to keep it.'}</p>}
      {initial.migrated && <p className="hint">Your earlier one-octave sketch opened in the new editor. The old draft is kept unchanged.</p>}

      <div className="pr-transport" role="group" aria-label="Piano roll playback">
        <button className="tbtn tbtn-primary" disabled={!previewEnabled || !code} onClick={play} title={runKey ? `Play the loop (${runKey} or Space in the grid)` : 'Play the loop'}>[{previewing ? '↻ RESTART LOOP' : '▶ PLAY LOOP'}]</button>
        <button className="tbtn tbtn-stop" onClick={() => onStop?.()} title={stopKey ? `Stop (${stopKey})` : 'Stop'}>[■ STOP]</button>
        <label className="pr-check"><input type="checkbox" checked={liveUpdate} onChange={e => setLiveUpdate(e.target.checked)} /> hear edits while looping</label>
        <p className="pr-status" role="status" data-testid="piano-status">
          {!previewEnabled ? 'Choose the Strudel engine to play the loop.' : !code ? 'Add a note or drum hit to play.' : previewing ? `● looping ${sketch.bars} bar${sketch.bars === 1 ? '' : 's'} at ${sketch.bpm} BPM${playBar ? ` · bar ${playBar}` : ''}` : 'stopped · PLAY LOOP replaces whatever is playing'}
        </p>
      </div>

      <div className="pr-toolbar" role="toolbar" aria-label="Piano roll tools">
        <div className="pr-tools" role="group" aria-label="Tool">
          <button type="button" className="tbtn" aria-pressed={tool === 'draw'} onClick={() => setTool('draw')} title="Draw tool (D): click to add notes">[✎ draw]</button>
          <button type="button" className="tbtn" aria-pressed={tool === 'select'} onClick={() => setTool('select')} title="Select tool (V): drag a box to select">[⬚ select]</button>
        </div>
        <label>Snap<AppSelect label="Snap" value={snapIndex} onValueChange={value => setSnapIndex(Number(value))}>{SNAPS.map((s, i) => <option key={s.steps} value={i}>{s.label}</option>)}</AppSelect></label>
        <label>Note length<AppSelect label="Note length" value={noteLength} onValueChange={value => setNoteLength(Number(value))}>
          {[...new Set([1, 2, 4, 8, 16, noteLength])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n} step{n === 1 ? '' : 's'}{n === 4 ? ' (beat)' : n === 16 ? ' (bar)' : ''}</option>)}
        </AppSelect></label>
        <div className="pr-zoom" role="group" aria-label="Zoom">
          <span>time</span><button type="button" className="tbtn" aria-label="Zoom time out" onClick={() => zoom(-1, 0)}>[−]</button><button type="button" className="tbtn" aria-label="Zoom time in" onClick={() => zoom(1, 0)}>[+]</button>
          <span>pitch</span><button type="button" className="tbtn" aria-label="Zoom pitch out" onClick={() => zoom(0, -1)}>[−]</button><button type="button" className="tbtn" aria-label="Zoom pitch in" onClick={() => zoom(0, 1)}>[+]</button>
        </div>
        <div className="pr-edit" role="group" aria-label="Edit">
          <button type="button" className="tbtn" disabled={!past.length} onClick={undo}>[ Undo ]</button>
          <button type="button" className="tbtn" disabled={!future.length} onClick={redo}>[ Redo ]</button>
          <button type="button" className="tbtn" disabled={!selected.length} onClick={() => { const copy = duplicateNotes(sketch, selected); if (copy.ids.length) { commit(copy.sketch); setSelection(new Set(copy.ids)); } }}>[ Duplicate ]</button>
          <button type="button" className="tbtn" disabled={!selected.length} onClick={() => { commit(deleteNotes(sketch, selected)); setSelection(new Set()); }}>[ Delete ]</button>
          <button type="button" className="tbtn" aria-expanded={help} onClick={() => setHelp(!help)}>[? keys]</button>
        </div>
      </div>

      <div className="pr-settings">
        <label>Tempo (BPM)<AppSelect label="Piano tempo" value={sketch.bpm} onValueChange={value => commit({ ...sketch, bpm: Number(value) })}>{Array.from({ length: 161 }, (_, i) => <option key={i} value={i + 40}>{i + 40}</option>)}</AppSelect></label>
        <label>Sound<AppSelect label="Piano sound" value={sketch.sound} onValueChange={value => commit({ ...sketch, sound: value as Sketch['sound'] })}>{SOUNDS.map(s => <option key={s}>{s}</option>)}</AppSelect></label>
        <label>Length<AppSelect label="Sketch length" value={sketch.bars} onValueChange={value => changeBars(Number(value))}>{BAR_CHOICES.map(b => <option key={b} value={b}>{b} bar{b === 1 ? '' : 's'}</option>)}</AppSelect></label>
      </div>
      {confirm?.kind === 'bars' && <p role="alert" className="pr-confirm">Shortening to {confirm.bars} bar{confirm.bars === 1 ? '' : 's'} removes {confirm.lost} note{confirm.lost === 1 ? '' : 's'} or drum hit{confirm.lost === 1 ? '' : 's'} after that point.{' '}
        <button className="tbtn" onClick={() => { commit(setBars(sketch, confirm.bars)); setConfirm(null); }}>[ Shorten ]</button>{' '}
        <button className="tbtn" onClick={() => setConfirm(null)}>[ Keep length ]</button></p>}

      {help && <dl className="pr-help" aria-label="Piano roll shortcuts">{SHORTCUTS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}

      <NoteGrid sketch={sketch} selection={selection} onSelect={setSelection} onLive={live} onCommit={commit} tool={tool} snap={snap} noteLength={noteLength} onNoteLength={setNoteLength}
        stepWidth={TIME_ZOOM[timeZoom]} rowHeight={PITCH_ZOOM[pitchZoom]} onZoom={zoom} onSnap={setSnapIndex} playStep={playStep} cursor={cursor} onCursor={setCursor}
        onTogglePlay={togglePlay} onUndo={undo} onRedo={redo} onToggleHelp={() => setHelp(h => !h)} onTool={setTool} />
      <p className="pr-info hint" aria-live="polite" data-testid="piano-info">
        Cursor {midiLabel(cursor.midi)} · bar {Math.floor(cursor.step / STEPS_PER_BAR) + 1} beat {Math.floor((cursor.step % STEPS_PER_BAR) / 4) + 1} step {cursor.step % 4 + 1} · snap {SNAPS[snapIndex].label} · {sketch.notes.length} note{sketch.notes.length === 1 ? '' : 's'}
        {selectedNotes.length ? ` · ${selectedNotes.length} selected${selectedNotes.length === 1 ? ` (${midiLabel(selectedNotes[0].midi)}, ${selectedNotes[0].length} step${selectedNotes[0].length === 1 ? '' : 's'})` : ''}` : ''}
      </p>

      <div className="dialog-actions pr-actions">
        <button className="tbtn" disabled={!snapshot?.notes.length} onClick={importPlayback} title={snapshot?.notes.length ? `Bring in the notes of “${snapshotLabel}” (replaces this sketch; Undo restores it)` : 'RUN some music with notes first'}>[ Import last playback ]</button>
        {link && <button className="tbtn" disabled={!code || !linkedName || link.code === code} onClick={updateLinked}
          title={linkedName ? 'Replace that tab’s code with this sketch, only if you have not edited it there' : 'The tab this sketch created is closed'}>[ Update tab{linkedName ? ` “${linkedName}”` : ''} ]</button>}
        <button className="tbtn" disabled={!code} onClick={async () => { try { await navigator.clipboard.writeText(code); setMessage('Code copied ♡'); } catch { setMessage('Clipboard unavailable. Open “Generated Strudel code” and press Ctrl+C.'); } }}>[ Copy sketch code ]</button>
        <button className="tbtn" onClick={() => setConfirm({ kind: 'clear' })}>[ Clear sketch… ]</button>
        <button className="tbtn tbtn-primary" disabled={!code} onClick={create}>[ Create Strudel tab ]</button>
      </div>
      {confirm?.kind === 'clear' && <p role="alert" className="pr-confirm">Remove every note and drum hit? Undo can bring them back while this panel is open.{' '}
        <button className="tbtn" onClick={() => { commit({ ...emptySketch(), bpm: sketch.bpm, sound: sketch.sound, bars: sketch.bars }); setSelection(new Set()); setConfirm(null); }}>[ Confirm clear sketch ]</button>{' '}
        <button className="tbtn" onClick={() => setConfirm(null)}>[ Keep sketch ]</button></p>}
      <p className="hint">The sketch is saved on this device. Create and save a Strudel tab to include its code in your project saves; it does not read edits made in the code editor. Drum samples need internet on first use.</p>
      <details className="pr-code"><summary>Generated Strudel code</summary>
        <textarea className="piano-code" aria-label="Generated Strudel code" readOnly value={code} onFocus={e => e.target.select()} placeholder="Add a note or drum step to begin." />
      </details>
      {message && <p role="status">{message}</p>}
    </div>
  </Modal>;
}
