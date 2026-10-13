import { useRef, type PointerEvent } from 'react';
import { DRAW_POINTS, drawSegment } from './model';

/** A periodic control curve, not an audio waveform. Sliders provide keyboard access. */
export function CurveEditor({ points, onChange }: { points: number[]; onChange(points: number[]): void }) {
  const previous = useRef<number | null>(null);
  const latest = useRef(points);
  latest.current = points;
  const paint = (e: PointerEvent<SVGSVGElement>, first = false) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width * 520;
    const y = (e.clientY - box.top) / box.height * 160;
    const index = Math.max(0, Math.min(DRAW_POINTS - 1, Math.round((x - 20) / 480 * DRAW_POINTS)));
    const next = drawSegment(latest.current, first ? index : previous.current ?? index, index, (130 - y) / 110);
    previous.current = index; latest.current = next; onChange(next);
  };
  return <div className="sound-math-draw">
    <p>Drag across this curve with your mouse or finger. It repeats and joins back to its first point. Use the point sliders below for keyboard editing.</p>
    <svg viewBox="0 0 520 160" preserveAspectRatio="none" className="sound-math-drawing" role="img" aria-label="Draw your repeating control curve"
      onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); paint(e, true); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) paint(e); }}
      onPointerUp={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); previous.current = null; }}
      onPointerCancel={() => { previous.current = null; }}>
      <path d="M20 20V130H500" stroke="currentColor" fill="none" />
      <polyline points={[...points, points[0]].map((p, i) => `${20 + i * 480 / DRAW_POINTS},${130 - p * 110}`).join(' ')} stroke="var(--accent)" strokeWidth="3" fill="none" />
      {points.map((p, i) => <circle key={i} cx={20 + i * 480 / DRAW_POINTS} cy={130 - p * 110} r="4" fill="var(--accent)" />)}
      <text x="20" y="152" fill="currentColor">start</text><text x="500" y="152" textAnchor="end" fill="currentColor">repeat</text>
    </svg>
    <details><summary>Edit individual curve points</summary><div className="sound-math-point-sliders">
      {points.map((p, i) => <label key={i}>Point {i + 1}<input type="range" aria-label={`Curve point ${i + 1}`} min="0" max="1" step="0.01" value={p} onChange={e => onChange(points.map((v, j) => j === i ? Number(e.target.value) : v))} /></label>)}
    </div></details>
  </div>;
}
