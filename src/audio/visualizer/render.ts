import { AsciiScenes } from './scenes';
import { VISUALIZER_MODES, type VisualizerMode } from '../playbackViews';
export type { VisualizerMode } from '../playbackViews';
export const MODES: VisualizerMode[] = [...VISUALIZER_MODES];

export const VISUALIZER_LABELS: Record<VisualizerMode,string> = { spectrum:'Spectrum', scope:'Scope', hacker:'Hacker', rain:'ASCII rain', pulse:'ASCII pulse', orbit:'Orbit scope', stars:'Starfield', tunnel:'ASCII tunnel', city:'ASCII city', donut:'ASCII donut', fire:'ASCII fire' };
export const ASCII_MODES: VisualizerMode[] = ['hacker','rain','pulse','tunnel','city','donut','fire'];

/** Reusable buffers. Only the final text string crosses the DOM boundary. */
export class AsciiRenderer {
  readonly levels = new Float32Array(160);
  readonly peaks = new Float32Array(160);
  private cells: string[] = [];
  private previous = 0;
  motion = 0;
  private rainPosition = 0;
  private scenes = new AsciiScenes();
  render(mode: VisualizerMode, frequency: Uint8Array, waveform: Uint8Array, sampleRate: number, columns: number, rows: number, time: number, ascii: boolean): string {
    const cols = Math.max(8, Math.min(160, columns)), height = Math.max(3, Math.min(24, rows));
    if (this.cells.length !== (cols + 1) * height) this.cells = new Array((cols + 1) * height);
    this.cells.fill(' ');
    for (let y = 0; y < height; y++) this.cells[y * (cols + 1) + cols] = '\n';
    const dt = Math.max(0, Math.min(.2, (time - this.previous) / 1000)); this.previous = time;
    const attack = 1 - Math.exp(-dt / .035), decay = 1 - Math.exp(-dt / .25);
    let bass = 0, energy = 0;
    const nyquist = sampleRate / 2;
    for (let x = 0; x < cols; x++) {
      const low = Math.floor(30 * Math.pow(Math.min(16000, nyquist) / 30, x / cols) / nyquist * frequency.length);
      const high = Math.max(low + 1, Math.ceil(30 * Math.pow(Math.min(16000, nyquist) / 30, (x + 1) / cols) / nyquist * frequency.length));
      let value = 0;
      for (let bin = low; bin < Math.min(high, frequency.length); bin++) value = Math.max(value, frequency[bin] / 255);
      this.levels[x] += (value - this.levels[x]) * (value > this.levels[x] ? attack : decay);
      this.peaks[x] = Math.max(this.levels[x], this.peaks[x] - dt * .22);
      energy += this.levels[x]; if (x < cols / 4) bass += this.levels[x];
      if (mode === 'spectrum') {
        const amount = this.levels[x] * (height - 1);
        for (let y = 0; y < height - 1; y++) {
          const fraction = Math.max(0, Math.min(1, amount - y));
          if (fraction > 0) this.cells[(height - 1 - y) * (cols + 1) + x] = (ascii ? '.:-=+*#%@' : '▁▂▃▄▅▆▇█')[Math.min(ascii ? 8 : 7, Math.floor(fraction * (ascii ? 8 : 7)))];
        }
        if (this.peaks[x] > .04) this.cells[(height - 1 - Math.round(this.peaks[x] * (height - 1))) * (cols + 1) + x] = ascii ? '-' : '─';
      }
    }
    energy /= cols; bass /= Math.max(1, Math.ceil(cols / 4));
    this.motion = (this.motion + dt * (.05 + energy * .2 + bass * .2)) % 1000;
    this.rainPosition = (this.rainPosition + dt * (2 + bass * 12)) % 1000;
    if ((mode === 'tunnel' || mode === 'city' || mode === 'donut' || mode === 'fire') && energy > .015) {
      this.scenes.draw(mode,this.cells,cols,height,bass,energy,this.motion,this.levels,this.peaks);
    } else if ((mode === 'rain' || mode === 'pulse') && energy > .015) {
      const glyphs = '01.:*#@';
      if (mode === 'rain') {
        for (let x = 0; x < cols; x += 2) {
          const head = Math.floor((this.rainPosition + x * 1.618) % (height + 6));
          const length = 2 + Math.floor(this.levels[x] * 5);
          for (let tail = 0; tail < length; tail++) {
            const y = head - tail;
            if (y >= 0 && y < height) this.cells[y * (cols + 1) + x] = tail === 0 ? '@' : glyphs[(x * 7 + head + tail) % (glyphs.length - 1)];
          }
        }
      } else {
        const radius = .3 + bass * .45 + Math.sin(time / 450) * energy * .08;
        for (let y = 0; y < height; y++) for (let x = 0; x < cols; x++) {
          const nx = (x / (cols - 1) - .5) * 2, ny = (y / (height - 1) - .5) * 2;
          const distance = Math.sqrt(nx * nx + ny * ny);
          if (Math.abs(distance - radius) < .08 + energy * .12) this.cells[y * (cols + 1) + x] = glyphs[Math.min(6, Math.floor(energy * 7 + Math.abs(Math.sin(time / 600 + x / 10))))];
          else if (distance < radius * .6 && (x + y) % 3 === 0) this.cells[y * (cols + 1) + x] = '.';
        }
      }
    } else if (mode === 'scope') {
      let lastY = Math.floor(height / 2);
      for (let x = 0; x < cols; x++) {
        const v = (waveform[Math.min(waveform.length - 1, Math.floor(x / cols * waveform.length))] - 128) / 128;
        const y = Math.max(0, Math.min(height - 1, Math.round((height - 1) / 2 - v * (height - 1) / 2)));
        for (let line = Math.min(lastY, y); line <= Math.max(lastY, y); line++) this.cells[line * (cols + 1) + x] = line === y ? '*' : '|';
        lastY = y;
      }
    } else if (mode === 'hacker' && energy > .015) {
      const glyphs = '.:+*#%@';
      const phase = time / 1000 * (1 + bass * 5);
      for (let y = 0; y < height; y++) for (let x = 0; x < cols; x++) {
        const nx = (x / cols - .5) * 3, ny = (y / height - .5) * 2;
        const radius = Math.sqrt(nx * nx + ny * ny);
        const wave = Math.sin(radius * 10 - phase * 4) * .5 + .5;
        const density = wave * energy * 2.5 + bass * Math.max(0, 1 - radius);
        if (density > .1) this.cells[y * (cols + 1) + x] = glyphs[Math.min(glyphs.length - 1, Math.floor(density * glyphs.length))];
      }
    } else if (energy < .015) {
      for (let x = 0; x < cols; x++) this.cells[Math.floor(height / 2) * (cols + 1) + x] = ascii ? '-' : '─';
    }
    return this.cells.join('');
  }
}
