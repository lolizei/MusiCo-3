import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURVES, GENRES, RANGES, drawSegment, normalizeDrawn, curveExpression, curveValue, generateMathCode, initialMath, mathValue, validateMath, type Target } from '../../src/editor/soundMath/model';

test('drawn curves loop, interpolate and match their generated signal at all positions', () => {
  const points = normalizeDrawn([0, 1, 0.2, 0.8, NaN, Infinity, -5, 10]);
  assert.equal(points.length, 16); assert.equal(points[4], 0.5); assert.equal(points[6], 0); assert.equal(points[7], 1);
  const callback = new Function('x', `return ${curveExpression('draw', points)}`) as (x: number) => number;
  for (let x = -1; x < 4; x += 0.013) {
    const v = curveValue('draw', x, points);
    assert.ok(v >= 0 && v <= 1); assert.ok(Math.abs(callback(x) - v) < 1e-10);
  }
  assert.equal(curveValue('draw', 0, points), curveValue('draw', 1, points));
  assert.equal(curveValue('draw', 1 / 32, points), 0.5);
  const filled = drawSegment(Array(16).fill(0), 0, 4, 1);
  assert.deepEqual(filled.slice(0, 5), [0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual(drawSegment(filled, 4, 0, 0).slice(0, 5), filled.slice(0, 5));
});

test('sound controls are bounded and included in portable generated music code', () => {
  const c = validateMath({ ...initialMath(), curve: 'draw', sound: 'bad' as never, shape: Infinity, attack: -3, decay: 40, release: NaN, gain: 20 });
  assert.equal(c.sound, 'sawtooth'); assert.equal(c.gain, 0.2); assert.equal(c.decay, 1); assert.equal(c.attack, 0.001);
  const code = generateMathCode({ ...c, sound: 'triangle', shape: 0.31, gain: 0.08 });
  assert.ok(code.includes('.s("triangle").attack(0.001).decay(1)'));
  assert.ok(code.includes('.shape(0.31).lpf(1200).gain(0.08)'));
  assert.ok(code.includes('const p = [') && !code.includes('bad'));
});

test('math models stay in bounded musical ranges even with malformed values', () => {
  for (const target of Object.keys(RANGES) as Target[]) {
    const c = validateMath({ ...initialMath(), target, bpm: Infinity, rate: NaN, low: -100, high: Infinity });
    assert.equal(c.bpm, 60); assert.equal(c.rate, 0.25);
    const [min, max] = RANGES[target];
    for (const curve of CURVES) for (let x = 0; x < 4; x += 0.01) {
      const y = mathValue({ ...c, high: max, curve }, x);
      assert.ok(Number.isFinite(y) && y >= min - 1e-12 && y <= max + 1e-12);
    }
  }
});
test('curve boundaries, periodicity and exponential envelopes are explicit', () => {
  assert.equal(curveValue('sine', 0), 0); assert.equal(curveValue('sine', 0.5), 1);
  assert.equal(curveValue('square', 0.499), 0); assert.equal(curveValue('square', 0.5), 1);
  assert.equal(curveValue('triangle', 0.5), 1); assert.equal(curveValue('decay', 0), 1);
  assert.ok(curveValue('decay', 0.9) < 0.001);
  for (const curve of CURVES) assert.ok(Math.abs(curveValue(curve, 0.25) - curveValue(curve, 1.25)) < 1e-10);
});
test('graph and generated callbacks agree rather than substituting decorative data', () => {
  for (const curve of CURVES) {
    // Test the fixed generated expression; no user input is evaluated by the app.
    const callback = new Function('x', `return ${curveExpression(curve)}`) as (x: number) => number;
    for (let x = 0; x <= 4; x += 0.0625) assert.ok(Math.abs(callback(x) - curveValue(curve, x)) < 1e-10);
  }
});
test('all ten genre starters generate one bounded offline Strudel stack', () => {
  assert.equal(GENRES.length, 10);
  for (const g of GENRES) {
    const code = generateMathCode({ ...initialMath(), genre: g.id, bpm: g.bpm });
    assert.ok(code.includes(`setcpm(${g.bpm}/4)`));
    assert.equal(code.match(/stack\(/g)?.length, 1);
    assert.ok(!/samples\(|https:|Roland/.test(code));
    assert.ok(code.includes('signal(t =>'));
  }
  const code = generateMathCode({ ...initialMath(), genre: 'bad"code', curve: 'bad' as never, target: '__proto__' as never });
  assert.ok(!code.includes('bad"code') && !code.includes('__proto__'));
});
test('bass events mirror the styles\' sequences, so graph dots sit where notes read the curve', async () => {
  const { bassEvents } = await import('../../src/editor/soundMath/model');
  assert.deepEqual(bassEvents('c2 ~ eb2 ~').map(e => e.begin), [0, 0.5]);
  assert.deepEqual(bassEvents('c2*4').map(e => [e.begin, e.end]), [[0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1]]);
  for (const g of GENRES) {
    const events = bassEvents(g.bass);
    assert.ok(events.length > 0 && events.every(e => e.begin >= 0 && e.end <= 1 && e.end > e.begin), g.id);
  }
});
test('explanations describe the real range and warn when the curve outruns the notes', async () => {
  const { describeMath, RECIPES, RATE_CHOICES, rateLabel } = await import('../../src/editor/soundMath/model');
  const d = describeMath({ ...initialMath(), genre: 'darksynth', curve: 'sine', rate: 2, target: 'filter', low: 150, high: 1800 });
  assert.match(d.movement, /150 Hz/); assert.match(d.movement, /1800 Hz/); assert.match(d.hear, /wobble/i); assert.equal(d.warning, undefined);
  assert.ok(describeMath({ ...initialMath(), genre: 'reggaeton', rate: 8 }).warning);
  assert.match(describeMath({ ...initialMath(), genre: 'dubstep', curve: 'square', rate: 8, target: 'volume', low: 0, high: 0.14 }).warning ?? '', /same point/);
  for (const r of RECIPES) {
    const c = validateMath({ ...initialMath(), ...r.patch });
    // Every recipe must be audible in every style: notes may not all land on one point of the curve.
    for (const g of GENRES) assert.ok(!describeMath({ ...c, genre: g.id }).warning?.includes('same point'), `${r.id} in ${g.id}`);
    assert.deepEqual({ curve: c.curve, rate: c.rate, target: c.target, low: c.low, high: c.high }, r.patch, r.id);
  }
  for (const r of RATE_CHOICES) assert.ok(Number.isInteger(r * 4), 'every speed fits the 4-bar graph');
  assert.equal(rateLabel(0.25), 'once every 4 bars'); assert.equal(rateLabel(3), '3 times per bar');
});
