import { definePlugin, type EngineAudioOutput, type EngineListener, type EngineState, type MusicEngine, type PluginManifest, type RunResult } from '@musico/plugin-api';
import manifest from './plugin.json';

/**
 * The documented tone-demo adapter (docs/DEVELOPER_CUSTOMIZATION.md) as a
 * plugin. It borrows the existing AudioContext; it never creates a scheduler.
 */
export class ToneEngine implements MusicEngine {
  readonly id = 'tone-demo';
  private listener: EngineListener | null = null;
  private state: EngineState = 'offline';
  private output: EngineAudioOutput | null = null;
  private voice: OscillatorNode | null = null;
  private generation = 0;
  constructor(private readonly context: () => Promise<AudioContext> = async () => (await import('@strudel/web')).getAudioContext()) {}
  setListener(listener: EngineListener | null) { this.listener = listener; listener?.state(this.state); }
  private status(state: EngineState) { this.state = state; this.listener?.state(state); }
  getState() { return this.state; }
  isPlaying() { return this.voice !== null; }
  getAudioOutput() { return this.output; }
  async init() {
    if (this.output) return;
    const context = await this.context();
    if (this.output) return;
    const node = context.createGain(); node.gain.value = 0.1; node.connect(context.destination);
    this.output = { context, node }; this.status('ready');
  }
  async run(code: string): Promise<RunResult> {
    const hz = Number(code.trim());
    if (!Number.isFinite(hz) || hz < 40 || hz > 2000) return { ok: false, error: { message: 'Enter a frequency between 40 and 2000 Hz.' } };
    const generation = ++this.generation;
    try {
      await this.init(); const output = this.output!; await output.context.resume();
      if (generation !== this.generation) return { ok: false, error: { message: 'Stopped before playback started.' } };
      this.release(); this.voice = output.context.createOscillator();
      this.voice.frequency.value = hz; this.voice.connect(output.node); this.voice.start();
      this.status('playing'); return { ok: true };
    } catch {
      this.release(); this.status('error'); return { ok: false, error: { message: 'Tone output unavailable.' } };
    }
  }
  private release() { if (this.voice) { try { this.voice.stop(); } catch { /* already stopped */ } this.voice.disconnect(); this.voice = null; } }
  stop() { this.generation++; this.release(); this.status(this.output ? 'ready' : 'offline'); }
}

export default definePlugin({
  manifest: manifest as PluginManifest,
  contributes: {
    engines: [{
      id: 'tone-demo', name: 'Tone demo', description: 'A fixed synth tone: enter 40–2000 Hz.',
      language: 'javascript', starterCode: '220', available: true,
      capabilities: { run: true, stop: true, liveUpdate: false, visualization: true },
      create: () => new ToneEngine(),
    }],
  },
});
