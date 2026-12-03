import { AppSelect } from '../../ui/AppSelect';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { shortcutAction, shortcutLabel, type Shortcuts } from '../../settings/shortcuts';
import { Modal } from '../../ui/Modal';
import { CURVES, GENRES, RANGES, RATE_CHOICES, RECIPES, SOUNDS, bassEvents, curveExpression, curveValue, describeMath, generateMathCode, initialMath, mathValue, rateLabel, validateMath, type Curve, type SoundMath, type Target } from './model';
import { CurveEditor } from './CurveEditor';
import { SOUND_MATH_PREVIEW } from '../toolPreviews';
import './sound-math.css';


const TARGETS: { id: Target; label: string; help: string }[] = [
  { id: 'filter', label: 'Filter cutoff', help: 'how bright or muffled the bass sounds' },
  { id: 'volume', label: 'Bass volume', help: 'how loud each bass note is' },
  { id: 'pan', label: 'Stereo pan', help: 'where the bass sits between the speakers' },
];
const GRAPH = { left: 56, right: 512, top: 18, bottom: 150, bars: 4 };
const barWidth = (GRAPH.right - GRAPH.left) / GRAPH.bars;

const unitOf = (target: Target) => target === 'filter' ? 'Hz' : target === 'pan' ? '' : '';
function formatValue(target: Target, value: number): string {
  if (target === 'filter') return `${Math.round(value)} Hz`;
  if (target === 'pan') return value < 0.45 ? `${value.toFixed(2)} (left)` : value > 0.55 ? `${value.toFixed(2)} (right)` : `${value.toFixed(2)} (centre)`;
  return value.toFixed(3);
}
/** Filter sliders move on a log scale so equal steps sound equally far apart. */
function toSlider(target: Target, value: number): number {
  const [min, max] = RANGES[target];
  return target === 'filter' ? Math.round(Math.log(value / min) / Math.log(max / min) * 1000) : Math.round((value - min) / (max - min) * 1000);
}
function fromSlider(target: Target, position: number): number {
  const [min, max] = RANGES[target], t = position / 1000;
  return target === 'filter' ? Math.round(min * (max / min) ** t / 10) * 10 : Math.round((min + (max - min) * t) * 1000) / 1000;
}

function ShapeIcon({ curve, drawn }: { curve: Curve; drawn: number[] }) {
  const points = Array.from({ length: 33 }, (_, i) => `${2 + i * 1.5},${20 - curveValue(curve, i / 32, drawn) * 16}`).join(' ');
  return <svg viewBox="0 0 52 22" width="52" height="22" aria-hidden="true" className="sm-shape-icon"><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
}

export function SoundMathPanel({ onClose, onCreate, onPreview, onUpdatePreview, onStop, previewEnabled, previewing = false, getCyclePosition, shortcuts }: {
  onClose(): void; onCreate(code: string): void; onPreview(title: string, code: string): void; onUpdatePreview?(title: string, code: string): void; onStop(): void;
  previewEnabled: boolean; previewing?: boolean; getCyclePosition?(): number | null; shortcuts?: Shortcuts;
}) {
  const [config, setConfig] = useState(initialMath), [message, setMessage] = useState('');
  const [liveUpdate, setLiveUpdate] = useState(true);
  const [position, setPosition] = useState<number | null>(null);
  const change = (patch: Partial<SoundMath>) => { setConfig(c => validateMath({ ...c, ...patch })); setMessage(''); };
  const code = generateMathCode(config), [min, max] = RANGES[config.target];
  const genre = GENRES.find(g => g.id === config.genre)!;
  const explanation = describeMath(config);
  const scaleY = (value: number) => GRAPH.bottom - (value - min) / (max - min || 1) * (GRAPH.bottom - GRAPH.top);
  const curvePoints = Array.from({ length: 257 }, (_, i) => {
    const cycle = i / 64;
    return `${GRAPH.left + cycle * barWidth},${scaleY(mathValue(config, cycle))}`;
  }).join(' ');
  const events = bassEvents(genre.bass);
  const samples = Array.from({ length: GRAPH.bars }, (_, bar) => events.map(e => ({ cycle: bar + e.begin, end: bar + e.end, value: mathValue(config, bar + e.begin) }))).flat();

  // Edits reach a playing preview from this panel only; they never start playback.
  useEffect(() => {
    if (!previewing || !liveUpdate || !onUpdatePreview) return;
    const timer = window.setTimeout(() => onUpdatePreview(SOUND_MATH_PREVIEW, code), 250);
    return () => clearTimeout(timer);
  }, [code, previewing, liveUpdate, onUpdatePreview]);

  useEffect(() => {
    setPosition(null);
    if (!previewing || !getCyclePosition) return;
    let frame = 0, last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 33) return;
      last = now;
      setPosition(getCyclePosition());
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [previewing, getCyclePosition]);

  const play = () => { if (previewEnabled) onPreview(SOUND_MATH_PREVIEW, code); };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shortcuts) return;
    const action = shortcutAction(e.nativeEvent, shortcuts);
    if (action === 'run') { e.preventDefault(); play(); }
    else if (action === 'stop') { e.preventDefault(); onStop(); }
  };
  const loopCycle = position === null ? null : ((position % GRAPH.bars) + GRAPH.bars) % GRAPH.bars;
  const currentValue = position === null ? null : mathValue(config, position);
  const heardIndex = loopCycle === null ? -1 : samples.findIndex(s => loopCycle >= s.cycle && loopCycle < s.end);
  const runKey = shortcuts ? shortcutLabel(shortcuts.run) : '', stopKey = shortcuts ? shortcutLabel(shortcuts.stop) : '';
  const unit = unitOf(config.target);

  return <Modal title="♡ sound math" className="sound-math-dialog" onClose={onClose}>
    <div className="sound-math" onKeyDown={onKeyDown}>
      <p className="sm-intro">Pick a style, then let a curve move one part of its bass. The line is the formula; the dots are the values the bass notes actually play.</p>

      <div className="sm-transport" role="group" aria-label="Sound Math playback">
        <button className="tbtn tbtn-primary" disabled={!previewEnabled} onClick={play} title={runKey ? `Preview (${runKey})` : 'Preview'}>
          [{previewing ? '↻ RESTART PREVIEW' : '▶ PREVIEW'}]
        </button>
        <button className="tbtn tbtn-stop" onClick={onStop} title={stopKey ? `Stop (${stopKey})` : 'Stop'}>[■ STOP]</button>
        <label className="sm-live"><input type="checkbox" checked={liveUpdate} onChange={e => setLiveUpdate(e.target.checked)} /> hear changes while previewing</label>
        <p className="sm-status" role="status" data-testid="sound-math-status">
          {!previewEnabled ? 'Choose the Strudel engine to preview.'
            : previewing ? <>● previewing{loopCycle !== null && <> · bar {Math.floor(loopCycle) + 1}.{Math.floor((loopCycle % 1) * 4) + 1} · {TARGETS.find(t => t.id === config.target)!.label.toLowerCase()} {formatValue(config.target, currentValue!)}</>}</>
            : 'stopped · press PREVIEW to hear it (replaces whatever is playing)'}
        </p>
        {runKey && <p className="sm-keys hint">{runKey} preview · {stopKey} stop · Esc close (stops the preview)</p>}
      </div>

      <div className="sm-layout">
        <div className="sm-controls">
          <fieldset className="sm-group"><legend>1 · Style</legend>
            <div className="sm-row">
              <label>Style<AppSelect autoFocus label="Math style" value={config.genre} onValueChange={value => { const g = GENRES.find(g => g.id === value)!; change({ genre: g.id, bpm: g.bpm, sound: g.sound, shape: g.shape }); }}>{GENRES.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</AppSelect></label>
              <label>Tempo (BPM)<input aria-label="Math tempo" type="number" min={60} max={200} value={config.bpm} onChange={e => change({ bpm: Number(e.target.value) })} /></label>
            </div>
            <p className="hint">Original synth sketches (kick, snare, hat, bass), no samples or downloads.</p>
          </fieldset>

          <fieldset className="sm-group"><legend>2 · Try a recipe</legend>
            <div className="sm-recipes">
              {RECIPES.map(r => <button key={r.id} type="button" className="tbtn sm-recipe" onClick={() => { change(r.patch); setMessage(`${r.name}: ${r.hear}.`); }}>
                <span>{r.name}</span><small>{r.hear}</small>
              </button>)}
            </div>
          </fieldset>

          <fieldset className="sm-group"><legend>3 · Movement</legend>
            <div className="sm-shapes" role="group" aria-label="Math curve">
              {CURVES.map(c => <button key={c} type="button" className="tbtn sm-shape" aria-pressed={config.curve === c}
                onClick={() => change(c === 'draw' && config.curve !== 'draw' ? { curve: 'draw', drawn: config.drawn.map((_, i) => curveValue(config.curve, i / config.drawn.length, config.drawn)) } : { curve: c })}>
                <ShapeIcon curve={c} drawn={config.drawn} /><span>{c === 'draw' ? '✎ draw' : c}</span>
              </button>)}
            </div>
            <div className="sm-row">
              <label>Speed<AppSelect label="Math rate" value={config.rate} onValueChange={value => change({ rate: Number(value) })}>
                {[...new Set([...RATE_CHOICES, config.rate])].sort((a, b) => a - b).map(r => <option key={r} value={r}>{rateLabel(r)}</option>)}
              </AppSelect></label>
              <label>Controls<AppSelect label="Math target" value={config.target} onValueChange={value => { const target = value as Target; change({ target, low: RANGES[target][0], high: RANGES[target][1] }); }}>
                {TARGETS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
              </AppSelect></label>
            </div>
            <p className="hint">{TARGETS.find(t => t.id === config.target)!.label}: {TARGETS.find(t => t.id === config.target)!.help}.</p>
            <div className="sm-range">
              <label>Low <output>{formatValue(config.target, config.low)}</output>
                <input aria-label="Math low value" type="range" min={0} max={1000} value={toSlider(config.target, config.low)} onChange={e => change({ low: Math.min(fromSlider(config.target, Number(e.target.value)), config.high) })} /></label>
              <label>High <output>{formatValue(config.target, config.high)}</output>
                <input aria-label="Math high value" type="range" min={0} max={1000} value={toSlider(config.target, config.high)} onChange={e => change({ high: Math.max(fromSlider(config.target, Number(e.target.value)), config.low) })} /></label>
            </div>
            {config.target === 'volume' && <p className="hint">Volume movement replaces the Bass level slider. It is capped at 0.2; start with a comfortable master volume.</p>}
          </fieldset>

          <details className="sm-group sm-details"><summary>Sound design (deeper)</summary>
            <div className="sm-row">
              <label>Bass sound<AppSelect label="Bass sound" value={config.sound} onValueChange={value => change({ sound: value as SoundMath['sound'] })}>{SOUNDS.map(s => <option key={s}>{s}</option>)}</AppSelect></label>
              <label>Exact low<input aria-label="Math minimum" type="number" min={min} max={config.high} step={config.target === 'filter' ? 10 : 0.01} value={config.low} onChange={e => change({ low: Number(e.target.value) })} /></label>
              <label>Exact high<input aria-label="Math maximum" type="number" min={config.low} max={max} step={config.target === 'filter' ? 10 : 0.01} value={config.high} onChange={e => change({ high: Number(e.target.value) })} /></label>
            </div>
            <div className="sm-sliders">
              {([
                ['shape', 'Distortion', 0, 0.5, 0.01], ['gain', 'Bass level', 0, 0.2, 0.01],
                ['attack', 'Fade in (seconds)', 0.001, 0.5, 0.001], ['decay', 'Decay (seconds)', 0.01, 1, 0.01], ['release', 'Release (seconds)', 0.01, 1, 0.01],
              ] as const).map(([key, label, lo, hi, step]) => <label key={key}>{label}: {config[key]}<input aria-label={label} type="range" min={lo} max={hi} step={step} value={config[key]} onChange={e => change({ [key]: Number(e.target.value) })} /></label>)}
            </div>
          </details>
        </div>

        <div className="sm-visual">
          <svg className="sound-math-graph" viewBox="0 0 520 172" role="img" data-testid="sound-math-graph"
            aria-label={`${config.curve} curve, ${rateLabel(config.rate)}, over four bars, ${formatValue(config.target, config.low)} to ${formatValue(config.target, config.high)}. ${samples.length} bass notes read it.`}>
            <rect className="sm-plot" x={GRAPH.left} y={GRAPH.top} width={GRAPH.right - GRAPH.left} height={GRAPH.bottom - GRAPH.top} />
            {[0, 1, 2, 3].map(bar => <g key={bar}>
              {[1, 2, 3].map(beat => <line key={beat} className="sm-beat" x1={GRAPH.left + (bar + beat / 4) * barWidth} x2={GRAPH.left + (bar + beat / 4) * barWidth} y1={GRAPH.top} y2={GRAPH.bottom} />)}
              {bar > 0 && <line className="sm-bar" x1={GRAPH.left + bar * barWidth} x2={GRAPH.left + bar * barWidth} y1={GRAPH.top} y2={GRAPH.bottom} />}
              <text x={GRAPH.left + bar * barWidth + 4} y={GRAPH.bottom + 14}>bar {bar + 1}</text>
            </g>)}
            <text x={GRAPH.left - 4} y={GRAPH.top + 4} textAnchor="end">{config.target === 'filter' ? Math.round(max) : max}</text>
            <text x={GRAPH.left - 4} y={GRAPH.bottom} textAnchor="end">{config.target === 'filter' ? Math.round(min) : min}</text>
            <text x={GRAPH.left - 4} y={(GRAPH.top + GRAPH.bottom) / 2 + 4} textAnchor="end">{unit || config.target}</text>
            {samples.map((s, i) => <g key={i} className={`sm-sample${i === heardIndex ? ' sm-sample-now' : ''}`}>
              <line x1={GRAPH.left + s.cycle * barWidth} x2={GRAPH.left + s.cycle * barWidth} y1={GRAPH.bottom} y2={scaleY(s.value)} />
              <line className="sm-hold" x1={GRAPH.left + s.cycle * barWidth} x2={GRAPH.left + s.end * barWidth} y1={scaleY(s.value)} y2={scaleY(s.value)} />
              <circle cx={GRAPH.left + s.cycle * barWidth} cy={scaleY(s.value)} r={i === heardIndex ? 5 : 3} />
            </g>)}
            <polyline className="sm-curve" points={curvePoints} fill="none" />
            {loopCycle !== null && <g className="sm-playhead" data-testid="sound-math-playhead">
              <line x1={GRAPH.left + loopCycle * barWidth} x2={GRAPH.left + loopCycle * barWidth} y1={GRAPH.top - 6} y2={GRAPH.bottom} />
            </g>}
          </svg>
          <p className="sm-legend hint" aria-hidden="true"><span className="sm-key-curve">── formula</span> <span className="sm-key-dot">● value each bass note plays</span> <span className="sm-key-now">│ now</span></p>
          <p className="hint">Formula preview, not measured audio. Strudel reads this control at each bass note's start; it does not sweep a held note.</p>

          <div className="sm-explain" aria-live="polite">
            <p><strong>What it does:</strong> {explanation.movement}</p>
            <p><strong>What you hear:</strong> {explanation.hear}</p>
            <p className="hint">{explanation.notes}</p>
            {explanation.warning && <p className="sm-warning">{explanation.warning}</p>}
          </div>

          {config.curve === 'draw' && <CurveEditor points={config.drawn} onChange={drawn => change({ drawn })} />}
          {config.curve !== 'draw' && <button className="tbtn" onClick={() => change({ curve: 'draw', drawn: config.drawn.map((_, i) => curveValue(config.curve, i / config.drawn.length, config.drawn)) })}>[ Draw your own curve ]</button>}

          <details className="sm-group sm-details"><summary>Show the math and code</summary>
            <code className="sound-math-formula">{config.curve === 'draw' ? `Your 16-point curve → ${config.low} to ${config.high} ${unit}` : `y = ${config.low} + ${Math.round((config.high - config.low) * 1000) / 1000} × ${curveExpression(config.curve)}`}</code>
            <p className="hint">x = cycles × {config.rate} (one cycle is one bar). Every curve gives a number from 0 to 1, which is scaled to your low–high range.</p>
            <label>Generated code<textarea className="piano-code" aria-label="Math generated code" readOnly value={code} onFocus={e => e.target.select()} /></label>
          </details>
        </div>
      </div>

      <div className="dialog-actions">
        <button className="tbtn" onClick={async () => { try { await navigator.clipboard.writeText(code); setMessage('Copied ♡'); } catch { setMessage('Open “Show the math and code”, select the code and press Ctrl+C.'); } }}>[ Copy math code ]</button>
        <button className="tbtn tbtn-primary" onClick={() => onCreate(code)}>[ Create Strudel tab ]</button>
      </div>
      <p className="hint">Create Strudel tab opens this sound as editable code in a new tab and does not start music.</p>
      {message && <p role="status">{message}</p>}
    </div>
  </Modal>;
}
