import { useEffect, useRef } from 'react';
import type { EngineAudioOutput, EngineState } from '../../engines/types';
import {useReducedMotion} from '../../settings/useReducedMotion';
import { drawAudio } from './draw';
import { AsciiRenderer, ASCII_MODES, type VisualizerMode } from './render';
import { viewRegistry } from '../playbackViews';
import { pluginHost } from '../../plugins/host';

export function AsciiVisualizer({getOutput, state, mode}: {
 getOutput(): EngineAudioOutput | null; state: EngineState; mode: string;
}) {
 const reduced=useReducedMotion();
 const host = useRef<HTMLDivElement>(null), text = useRef<HTMLCanvasElement>(null);
 const modeRef = useRef(mode); modeRef.current = mode;
 useEffect(() => {
  if (!host.current || !text.current) return;
  const canvas = text.current, container = host.current;
  const renderer = new AsciiRenderer();
  const frequency = new Uint8Array(1024), waveform = new Uint8Array(2048), preciseWave = new Float32Array(2048); waveform.fill(128);
  let columns = 64, rows = 8, raf = 0, last = -Infinity, lineHeight = 16, cellWidth = 8;
  const painter = canvas.getContext('2d');
  if (!painter) return;
  let output: EngineAudioOutput | null = null, analyser: AnalyserNode | null = null;
  const measure = () => {
   const style = getComputedStyle(canvas);
   const ratio = Math.min(2, window.devicePixelRatio || 1);
   canvas.width = Math.round(container.clientWidth * ratio); canvas.height = Math.round(container.clientHeight * ratio);
   painter.setTransform(ratio, 0, 0, ratio, 0, 0);
   painter.font = style.font; painter.fillStyle = style.color; painter.textBaseline = 'top';
   lineHeight = parseFloat(style.lineHeight) || 16;
   cellWidth=Math.max(1,painter.measureText('M').width);
   columns = Math.max(8, Math.floor(container.clientWidth / cellWidth));
   rows = Math.max(3, Math.floor(container.clientHeight / lineHeight));
  };
  const observer = new ResizeObserver(measure); observer.observe(container); measure();
  void document.fonts.ready.then(measure);
  document.fonts.addEventListener('loadingdone', measure);
  const themeObserver = new MutationObserver(measure); themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
  const disconnect = () => { if (output && analyser) { try { output.node.disconnect(analyser); } catch { /* graph was reset */ } analyser.disconnect(); } output = null; analyser = null; };
  const tick = (now: number) => {
   raf = requestAnimationFrame(tick);
   if (document.hidden || now - last < 1000 / 30) return;
   last = Number.isFinite(last) ? now - ((now - last) % (1000 / 30)) : now;
   const next = getOutput();
   if (next?.node !== output?.node) {
    disconnect();
    if (next) { output = next; analyser = next.context.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = .25; next.node.connect(analyser); }
   }
   frequency.fill(0); waveform.fill(128); preciseWave.fill(0);
   if (analyser && output?.context.state === 'running') { analyser.getByteFrequencyData(frequency); analyser.getByteTimeDomainData(waveform); analyser.getFloatTimeDomainData(preciseWave); }
   const view = viewRegistry.get(modeRef.current);
   if (view?.renderer === 'plugin') {
     // Plugin views get read-only data; a throwing view withdraws only its plugin.
     let text = '';
     const cols = Math.min(columns, 160), visibleRows = Math.min(rows, 24);
     try { text = String(view.render!({ frequency, waveform, columns: cols, rows: visibleRows, time: now, playing: state === 'playing' })); }
     catch (error) { if (view.plugin) pluginHost.fail(view.plugin, error); }
     canvas.textContent = text;
     painter.clearRect(0, 0, container.clientWidth, container.clientHeight);
     const lines = text.split('\n', visibleRows);
     const x = Math.max(0, (container.clientWidth - cols * cellWidth) / 2);
     lines.forEach((line, y) => painter.fillText(line.slice(0, cols), x, y * lineHeight));
     canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1);
     return;
   }
   const mode = modeRef.current as VisualizerMode;
   const frame = renderer.render(mode,frequency,waveform,output?.context.sampleRate ?? 48000,columns,rows,now,false);
   // One fallback text node, no character elements or layout on each frame.
   canvas.textContent = frame;
   painter.clearRect(0, 0, container.clientWidth, container.clientHeight);
   if (ASCII_MODES.includes(mode)) {
     const x = Math.max(0,(container.clientWidth-Math.min(columns,160)*cellWidth)/2);
     const stride=Math.min(columns,160)+1;
     for(let y=0;y<Math.min(rows,24);y++)painter.fillText(frame.slice(y*stride,y*stride+stride-1),x,y*lineHeight);
   } else drawAudio(painter,mode,renderer,preciseWave,columns,container.clientWidth,container.clientHeight);
   canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1);
  };
  raf = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(raf); observer.disconnect(); themeObserver.disconnect(); document.fonts.removeEventListener('loadingdone', measure); disconnect(); };
 },[getOutput,state]);
 return <section className="ascii-visualizer" aria-label="Audio visualizer" data-testid="audio-visualizer">
  <div ref={host} className="ascii-visualizer-screen" tabIndex={0} aria-label="Audio visualizer display; press V to cycle modes">{state!=='playing'&&<span className={`visualizer-idle${reduced?' visualizer-idle-still':''}`} data-testid="visualizer-idle">[ {state==='ready'?'READY // RUN YOUR CODE':state.toUpperCase()} ]</span>}<canvas ref={text} aria-hidden="true" data-testid="visualizer-text" /></div>
 </section>;
}
