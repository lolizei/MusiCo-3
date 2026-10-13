import { useState } from 'react';
import { Modal } from '../../ui/Modal';
import { CURVES, GENRES, RANGES, SOUNDS, curveExpression, curveValue, generateMathCode, initialMath, mathValue, validateMath, type SoundMath, type Target } from './model';
import { CurveEditor } from './CurveEditor';

export function SoundMathPanel({ onClose, onCreate, onPreview, onStop, previewEnabled }: {
  onClose(): void; onCreate(code: string): void; onPreview(title: string, code: string): void; onStop(): void; previewEnabled: boolean;
}) {
  const [config, setConfig] = useState(initialMath), [message, setMessage] = useState('');
  const change = (patch: Partial<SoundMath>) => { setConfig(c => validateMath({ ...c, ...patch })); setMessage(''); };
  const code = generateMathCode(config), [min, max] = RANGES[config.target];
  const unit = config.target === 'filter' ? 'Hz' : config.target === 'pan' ? 'left → right' : 'gain';
  const points = Array.from({ length: 257 }, (_, i) => {
    const cycle = i / 64, value = mathValue(config, cycle);
    return `${20 + cycle * 120},${130 - (value - min) / (max - min) * 110}`;
  }).join(' ');
  return <Modal title="♡ sound math & styles" onClose={onClose}>
    <p>Choose an original genre sketch, then shape its bass with a formula. These starters use built-in synths; they are editable starting points for your music.</p>
    <div className="piano-controls">
      <label>Style<select aria-label="Math style" value={config.genre} onChange={e => { const genre = GENRES.find(g => g.id === e.target.value)!; change({ genre: genre.id, bpm: genre.bpm, sound: genre.sound, shape: genre.shape }); }}>{GENRES.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
      <label>Tempo (BPM)<input aria-label="Math tempo" type="number" min={60} max={200} value={config.bpm} onChange={e => change({ bpm: Number(e.target.value) })} /></label>
      <label>Formula shape<select aria-label="Math curve" value={config.curve} onChange={e => change({ curve: e.target.value as SoundMath['curve'] })}>{CURVES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Repeats per bar<input aria-label="Math rate" type="number" min={0.25} max={8} step={0.25} value={config.rate} onChange={e => change({ rate: Number(e.target.value) })} /></label>
      <label>Control<select aria-label="Math target" value={config.target} onChange={e => { const target = e.target.value as Target; change({ target, low: RANGES[target][0], high: RANGES[target][1] }); }}><option value="filter">Filter cutoff (Hz)</option><option value="volume">Bass volume</option><option value="pan">Bass stereo pan</option></select></label>
      <label>Minimum<input aria-label="Math minimum" type="number" min={min} max={config.high} step={config.target === 'filter' ? 10 : 0.01} value={config.low} onChange={e => change({ low: Number(e.target.value) })} /></label>
      <label>Maximum<input aria-label="Math maximum" type="number" min={config.low} max={max} step={config.target === 'filter' ? 10 : 0.01} value={config.high} onChange={e => change({ high: Number(e.target.value) })} /></label>
    </div>
    <fieldset><legend>Make the bass your own</legend><div className="piano-controls">
      <label>Bass sound<select aria-label="Bass sound" value={config.sound} onChange={e => change({ sound: e.target.value as SoundMath['sound'] })}>{SOUNDS.map(s => <option key={s}>{s}</option>)}</select></label>
      {([
        ['shape', 'Distortion', 0, 0.5, 0.01], ['gain', 'Bass level', 0, 0.2, 0.01],
        ['attack', 'Fade in (seconds)', 0.001, 0.5, 0.001], ['decay', 'Decay (seconds)', 0.01, 1, 0.01], ['release', 'Release (seconds)', 0.01, 1, 0.01],
      ] as const).map(([key, label, lo, hi, step]) => <label key={key}>{label}: {config[key]}<input aria-label={label} type="range" min={lo} max={hi} step={step} value={config[key]} onChange={e => change({ [key]: Number(e.target.value) })} /></label>)}
    </div></fieldset>
    {config.target === 'volume' && <p className="hint">Bass volume math uses Minimum/Maximum in place of the Bass level slider.</p>}
    <button className="tbtn" onClick={() => change({ curve: 'draw', drawn: config.curve === 'draw' ? config.drawn : config.drawn.map((_, i) => curveValue(config.curve, i / config.drawn.length)) })}>[ Draw your own curve ]</button>
    {config.curve === 'draw' && <CurveEditor points={config.drawn} onChange={drawn => change({ drawn })} />}
    <svg className="sound-math-graph" viewBox="0 0 520 165" role="img" aria-label={`${config.curve} formula preview over four bars, ${config.low} to ${config.high} ${unit}`}>
      <path d="M20 20V130H500" fill="none" stroke="currentColor" />
      {[1, 2, 3, 4].map(bar => <g key={bar}><path d={`M${20 + bar * 120} 20V130`} stroke="currentColor" opacity="0.2" /><text x={20 + bar * 120} y={150} textAnchor="end" fill="currentColor">{bar} bar</text></g>)}
      <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="2" />
      <text x={25} y={16} fill="currentColor">{max} {unit}</text>
    </svg>
    <p className="hint">Formula preview, not measured audio. Strudel samples this control at each bass note's start; it does not continuously sweep a held note. x = cycles × {config.rate}.</p>
    <code className="sound-math-formula">{config.curve === 'draw' ? `Your 16-point curve → ${config.low} to ${config.high} ${unit}` : `y = ${config.low} + ${config.high - config.low} × ${curveExpression(config.curve)}`}</code>
    <p className="hint">Changes update the code. Press Preview style again to hear them; creating or saving a tab keeps your sound in its code.</p>
    <p>Try sine for rounded movement, square for alternating values, or decay for exponential pulses. Volume is capped at 0.2; start with a comfortable master volume.</p>
    <label>Generated code<textarea className="piano-code" aria-label="Math generated code" readOnly value={code} onFocus={e => e.target.select()} /></label>
    <div className="dialog-actions">
      <button className="tbtn" disabled={!previewEnabled} onClick={() => onPreview('sound math', code)}>[ Preview style ]</button>
      <button className="tbtn" onClick={onStop}>[ Stop preview/music ]</button>
      <button className="tbtn" onClick={async () => { try { await navigator.clipboard.writeText(code); setMessage('Copied ♡'); } catch { setMessage('Select the generated code and press Ctrl+C to copy.'); } }}>[ Copy math code ]</button>
      <button className="tbtn tbtn-primary" onClick={() => onCreate(code)}>[ Create Strudel tab ]</button>
    </div>
    {!previewEnabled && <p>Choose the Strudel engine to preview. Creating a tab does not start music.</p>}
    {message && <p role="status">{message}</p>}
  </Modal>;
}
