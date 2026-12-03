import { useEffect, useRef, useState } from 'react';
import type { EngineAudioOutput, EngineState } from '../engines/types';
import { OutputRecorder } from './Recorder';
import { peakLevel, volumeGain } from './wav';
import { exportFlac } from './flac';
import { OutputDevices } from './OutputDevices';
import { downloadBlob } from '../ui/download';

export function AudioControls({ getOutput, state, supported, showMeters = true, compact = false, volume, muted, boostDb=0, onBoost, onVolume, onMute, name, onRecorded, onExported, onRecordingChange }: {
  compact?: boolean; showMeters?: boolean; getOutput(): EngineAudioOutput | null; state: EngineState; supported: boolean;
  boostDb?: number; onBoost?(value:number):void;
  volume: number; muted: boolean; onVolume(value: number): void; onMute(): void; name: string;
  onRecordingChange?(active:boolean):void; onRecorded?(): void; onExported?(): void;
}) {
  const rewardCallbacks = useRef({ onRecorded, onExported });
  rewardCallbacks.current = { onRecorded, onExported };
  const [output, setOutput] = useState<EngineAudioOutput | null>(null);
  // Meters update ten times a second; write the DOM directly instead of a React commit per tick.
  const meterRefs = useRef<(HTMLMeterElement | null)[]>([]);
  const clipRef = useRef<HTMLSpanElement>(null);
  const showPeaks = (peaks: number[]) => {
    peaks.forEach((peak, index) => { const meter = meterRefs.current[index]; if (meter) meter.value = Math.min(1, peak); });
    const clip = clipRef.current, clipping = peaks.some(peak => peak >= 1);
    if (clip && clip.classList.contains('audio-clipping') !== clipping) {
      clip.className = clipping ? 'audio-clipping' : '';
      clip.textContent = clipping ? 'CLIP — lower boost, volume or layer gains' : 'output';
    }
  };
  const [recording, setRecording] = useState(false);
  useEffect(() => { onRecordingChange?.(recording); return () => onRecordingChange?.(false); }, [recording, onRecordingChange]);
  const [starting, setStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [wav, setWav] = useState<Blob | null>(null);
  const [recordedName, setRecordedName] = useState(name);
  const [error, setError] = useState('');
  const [replace, setReplace] = useState(false);
  const [encoding, setEncoding] = useState(false);
  const [exportInfo, setExportInfo] = useState('');
  const recorder = useRef<OutputRecorder | null>(null);
  const finish = async (instance = recorder.current) => {
    if (!instance) return;
    try { await instance.stop(); if (instance.hasRecording) { setWav(instance.wav()); rewardCallbacks.current.onRecorded?.(); } }
    catch (error) { setError(`Recording could not finish: ${error instanceof Error ? error.message : 'audio unavailable'}`); }
  };
  useEffect(() => {
    const next = getOutput();
    setOutput(previous => previous?.node === next?.node ? previous : next);
  }, [getOutput, state]);
  useEffect(() => {
    if (!output) return;
    const instance = new OutputRecorder(output, (duration, active, warning) => {
      setSeconds(duration); setRecording(active);
      if (warning) setError(warning);
      if (!active && instance.hasRecording) { setWav(instance.wav()); rewardCallbacks.current.onRecorded?.(); }
    });
    recorder.current = instance;
    return () => {
      recorder.current = null;
      void instance.stop().then(() => {
        if (instance.hasRecording) setWav(instance.wav());
        instance.dispose();
      });
    };
  }, [output]);
  useEffect(() => {
    if (!output) return;
    output.node.gain.cancelScheduledValues(output.context.currentTime);
    output.node.gain.setTargetAtTime(volumeGain(volume, muted, boostDb), output.context.currentTime, 0.01);
  }, [output, volume, muted, boostDb]);
  useEffect(() => {
    if (state !== 'playing') void finish();
  }, [state]);
  useEffect(() => {
    if (!showMeters || !output || state !== 'playing') { showPeaks([0, 0]); return; }
    const splitter = output.context.createChannelSplitter(2);
    const analysers = [output.context.createAnalyser(), output.context.createAnalyser()];
    const buffers = analysers.map(analyser => { analyser.fftSize = 2048; return new Float32Array(analyser.fftSize); });
    output.node.connect(splitter);
    analysers.forEach((analyser, channel) => splitter.connect(analyser, channel));
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      showPeaks(analysers.map((analyser, index) => { analyser.getFloatTimeDomainData(buffers[index]); return peakLevel(buffers[index]); }));
    }, 100);
    return () => { clearInterval(timer); try { output.node.disconnect(splitter); } catch { /* output reset */ } splitter.disconnect(); analysers.forEach(analyser => analyser.disconnect()); };
  }, [output, state, showMeters]);
  useEffect(() => {
    if (!recording && !wav) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [recording, wav]);
  const start = async () => {
    const instance = recorder.current;
    if (!instance || starting) return;
    setReplace(false); setStarting(true); setError('');
    try { await instance.start(); if (instance.recording) { setWav(null); setRecordedName(name); } }
    catch (error) { setError(`Recording unavailable: ${error instanceof Error ? error.message : 'audio worklet failed'}`); }
    finally { setStarting(false); }
  };
  const download = (file: Blob, extension: string, fileName = recordedName) => {
    downloadBlob(file, `${fileName.replace(/[^\w -]/g, '_') || 'my-song'}.${extension}`);
    rewardCallbacks.current.onExported?.();
  };
  const saveFlac = async () => {
    if (!wav || encoding) return;
    const take = wav, takeName = recordedName;
    setEncoding(true); setError(''); setExportInfo('');
    try {
      const file = await exportFlac(take);
      download(file, 'flac', takeName);
      const savings = Math.round((1 - file.size / take.size) * 100);
      setExportInfo(savings >= 0 ? `FLAC: ${savings}% smaller than WAV; identical recorded PCM samples.` : 'FLAC preserves the recorded PCM samples; this take is larger than WAV.');
    } catch (error) { setError(error instanceof Error ? error.message : 'FLAC export failed. Your WAV is still available.'); }
    finally { setEncoding(false); }
  };
  return <div hidden={compact && !recording && !wav && !error && !starting && !encoding} className="audio-controls" aria-label="Audio output controls">
    <label className="master-volume">Volume <input type="range" min={0} max={100} value={volume} disabled={!supported} aria-label="Master volume"
      onChange={event => onVolume(Number(event.target.value))} /> <output>{volume}%</output></label>
    {onBoost&&<label className="master-boost">Boost <input type="range" min={0} max={12} step={1} value={boostDb} disabled={!supported} aria-label="Master boost" onChange={e=>onBoost(Number(e.target.value))}/><output>+{boostDb} dB</output></label>}
    <button className="tbtn" disabled={!supported} aria-pressed={muted} onClick={onMute} data-testid="audio-mute">[{muted ? 'unmute' : 'mute'}]</button>
    {showMeters && output && <div className="output-meters" data-testid="output-meter" aria-label="Measured stereo output">
      {[0, 1].map(index => <meter key={index} ref={el => { meterRefs.current[index] = el; }} min={0} max={1} high={0.9} optimum={0.4} value={0} aria-label={index === 0 ? 'Left output level' : 'Right output level'} />)}
      <span ref={clipRef} className="">output</span>
    </div>}
    <button className="tbtn" disabled={!output || starting || (!recording && state !== 'playing')} onClick={() => recording ? void finish() : wav ? setReplace(true) : void start()} data-testid="audio-record">
      [{starting ? 'preparing…' : recording ? 'finish recording' : 'record WAV'}]
    </button>
    <button className="tbtn" disabled={!wav || recording || starting} onClick={() => { if (wav) download(wav, 'wav'); }} data-testid="audio-export">[export WAV]</button>
    <button className="tbtn" disabled={!wav || recording || starting || encoding} onClick={() => void saveFlac()} data-testid="audio-export-flac">[{encoding ? 'encoding FLAC…' : 'export FLAC'}]</button>
    {exportInfo && <span role="status">{exportInfo}</span>}
    <OutputDevices context={output?.context ?? null} />
    {(recording || wav) && <span data-testid="recording-duration">{recording ? 'REC ' : 'recorded '}{seconds.toFixed(1)}s / 300s</span>}
    {!supported && <span className="hint">This engine does not expose browser audio for volume/meter/recording.</span>}
    {supported && !output && <span className="hint">Audio controls connect when Strudel is ready.</span>}
    {replace && <div className="library-actions"><span>Export first if you want to keep this recording.</span><button className="tbtn" onClick={() => void start()}>Start new recording</button><button className="tbtn" onClick={() => setReplace(false)}>Keep recording</button></div>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
