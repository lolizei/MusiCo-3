// Test-only instrumentation for Heavy Music Lab: taps the same final Strudel
// output as audio-probe.mjs and adds RMS, DC offset, non-finite and near-clip
// counts. It measures the browser's live output buffer, not an exported file,
// and is not a loudness (LUFS) or hearing-safety measurement.
export const installHeavyMeter = () => {
  const fresh = () => ({ peak: 0, readings: 0, nonzero: 0, clipped: 0, near: 0, nonfinite: 0, sum: 0, squares: 0, firstPeak: 0, started: performance.now(), series: [], centroids: [] });
  window.__heavy = fresh();
  window.__heavyReset = () => { window.__heavy = fresh(); };
  const meters = [];
  const observed = new WeakSet();
  const originalConnect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(...args) {
    const result = originalConnect.apply(this, args);
    if (args[0] instanceof AudioDestinationNode && this.context instanceof AudioContext
      && this instanceof GainNode && this.gain.value > 0 && !observed.has(this)) {
      observed.add(this);
      const splitter = this.context.createChannelSplitter(2);
      originalConnect.call(this, splitter);
      for (let channel = 0; channel < 2; channel++) {
        const analyser = this.context.createAnalyser();
        analyser.fftSize = 2048;
        splitter.connect(analyser, channel);
        meters.push({ analyser, buffer: new Float32Array(analyser.fftSize), spectrum: new Float32Array(analyser.frequencyBinCount) });
      }
    }
    return result;
  };
  // 2048 samples ≈ 43 ms at 48 kHz; reading every 20 ms overlaps windows, so
  // counts are relative, but peaks and clipping are not missed.
  setInterval(() => {
    const m = window.__heavy;
    let tick = 0, count = 0;
    for (const { analyser, buffer } of meters) {
      analyser.getFloatTimeDomainData(buffer);
      for (const value of buffer) {
        m.readings++;
        if (!Number.isFinite(value)) { m.nonfinite++; continue; }
        const level = Math.abs(value);
        m.peak = Math.max(m.peak, level);
        if (performance.now() - m.started < 400) m.firstPeak = Math.max(m.firstPeak, level);
        m.sum += value; m.squares += value * value; tick += value * value; count++;
        if (level > 0.00001) m.nonzero++;
        if (level >= 0.89) m.near++;
        if (level >= 1) m.clipped++;
      }
    }
    // Short-term RMS every 20 ms, for checking that modulation really moves the level.
    if (count && m.series.length < 3000) m.series.push(Math.sqrt(tick / count));
    // Spectral centroid (Hz) of the left channel every 20 ms: brightness over time,
    // used to confirm that filter/FM modulation really changes the timbre.
    const left = meters[0];
    if (left && m.centroids.length < 3000) {
      left.analyser.getFloatFrequencyData(left.spectrum);
      let weighted = 0, total = 0;
      const hz = left.analyser.context.sampleRate / left.analyser.fftSize;
      for (let i = 1; i < left.spectrum.length; i++) { const mag = 10 ** (left.spectrum[i] / 20); weighted += mag * i * hz; total += mag; }
      if (total > 1e-4) m.centroids.push(weighted / total);
    }
  }, 20);
};
export const summarize = m => ({
  peak: +m.peak.toFixed(4),
  peakDb: +(20 * Math.log10(Math.max(m.peak, 1e-9))).toFixed(1),
  rmsDb: +(10 * Math.log10(Math.max(m.squares / Math.max(m.readings, 1), 1e-18))).toFixed(1),
  dc: +(m.sum / Math.max(m.readings, 1)).toFixed(5),
  nonzero: m.nonzero, near: m.near, clipped: m.clipped, nonfinite: m.nonfinite,
  movement: movement(m.series),
  brightnessMovement: movement(m.centroids),
  brightness: Math.round(m.centroids.reduce((a, b) => a + b, 0) / Math.max(m.centroids.length, 1)),
});
// Coefficient of variation of the 20 ms RMS series: 0 = steady level, higher =
// the level moves (LFOs, gating, rhythm). A rough indicator, not a modulation analysis.
export const movement = series => {
  const xs = series.filter(x => x > 0);
  if (xs.length < 10) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return +(sd / mean).toFixed(3);
};
