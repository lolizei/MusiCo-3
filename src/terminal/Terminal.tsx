import { DEFAULT_COMPANION } from './companion';
import type { CompanionOptions } from './companion';
import type { EngineAudioOutput } from '../engines/types';
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { TerminalLine } from './useTerminalLog';
import { TerminalAnimation } from './TerminalAnimation';
import type { TerminalAnimationId, AnimationSpeed } from './animations';
import { applyCompletion, commonPrefix, completeCommandLine, type CompletionData } from './commands';

export interface TerminalHandle {
  focus(): void;
  prepareCommand(command: string): void;
}

interface Props {
  size: 'compact' | 'normal' | 'double' | 'collapsed';
  height: number;
  onSize(size: 'compact' | 'normal' | 'double' | 'collapsed'): void;
  onHeight(height: number): void;
  compact?: boolean;
  compactCompanion?: boolean;
  leftCompanion?: TerminalAnimationId;
  leftAnimationSpeed?: AnimationSpeed;
  onExpand?(): void;
  animations?: boolean;
  companion?: CompanionOptions;
  getOutput?: () => EngineAudioOutput | null;
  audioControls?: ReactNode;
  playing: boolean;
  animation: TerminalAnimationId;
  animationSpeed: AnimationSpeed;
  lines: TerminalLine[];
  onCommand(line: string): void;
  /** Called on Tab, so project names are always current. */
  getCompletionData(): CompletionData;
  /** Shows extra completion candidates in the log. */
  onShowCandidates(candidates: string[]): void;
}

export const Terminal = forwardRef<TerminalHandle, Props>(function Terminal(props, ref) {
  const { lines, onCommand, getCompletionData, onShowCandidates } = props;
  const [input, setInput] = useState('');
  const terminalRef = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; height: number } | null>(null);
  const history = useRef<string[]>([]);
  const historyPos = useRef(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => { if (props.compact) {props.onExpand?.();requestAnimationFrame(()=>inputRef.current?.focus());} else inputRef.current?.focus(); },
    prepareCommand: command => { setInput(command); if(props.compact){props.onExpand?.();requestAnimationFrame(()=>inputRef.current?.focus());}else inputRef.current?.focus(); },
  }));

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // Reserve actual header/toolbar/footer space, including wrapped controls.
  // Keep all terminal content inside the current viewport instead of scrolling
  // the whole workspace below the desktop window.
  useLayoutEffect(() => {
    const terminal=terminalRef.current,root=terminal?.closest<HTMLElement>('.app');
    if(!terminal||!root||props.compact)return;
    const fixed=[...root.children].filter((node):node is HTMLElement=>node instanceof HTMLElement && (node.matches('.titlebar,.toolbar,.statusbar')));
    const fit=()=>{
      const css=getComputedStyle(root),padding=parseFloat(css.paddingTop)+parseFloat(css.paddingBottom),gaps=parseFloat(css.rowGap)*4;
      const remaining=root.clientHeight-padding-gaps-fixed.reduce((n,e)=>n+e.getBoundingClientRect().height,0);
      const editorMin=Math.min(160,Math.max(80,remaining-80));
      root.style.setProperty('--workspace-min-height',editorMin+'px');
      terminal.style.setProperty('--terminal-available',Math.max(70,remaining-editorMin)+'px');
    };
    const observer=new ResizeObserver(fit);observer.observe(root);fixed.forEach(e=>observer.observe(e));fit();
    return()=>{observer.disconnect();root.style.removeProperty('--workspace-min-height');};
  },[props.compact]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const line = input;
      if (line.trim()) history.current.push(line);
      historyPos.current = -1;
      setInput('');
      onCommand(line);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const candidates = completeCommandLine(input, getCompletionData());
      if (candidates.length === 1) {
        setInput(applyCompletion(input, candidates[0]));
      } else if (candidates.length > 1) {
        const prefix = commonPrefix(candidates);
        const current = /\s$/.test(input) ? '' : (input.match(/\S+$/)?.[0] ?? '');
        if (prefix.length > current.length) setInput(input.replace(/\S*$/, prefix));
        else onShowCandidates(candidates);
      }
    } else if (e.key === 'ArrowUp') {
      if (!history.current.length) return;
      e.preventDefault();
      historyPos.current = historyPos.current < 0 ? history.current.length - 1 : Math.max(0, historyPos.current - 1);
      setInput(history.current[historyPos.current]);
    } else if (e.key === 'ArrowDown') {
      if (historyPos.current < 0) return;
      e.preventDefault();
      historyPos.current += 1;
      if (historyPos.current >= history.current.length) {
        historyPos.current = -1;
        setInput('');
      } else {
        setInput(history.current[historyPos.current]);
      }
    }
  };

  const scale = props.size === 'double' ? 2 : 1;
  const resizeMin = 150 * scale, resizeMax = 500 * scale;
  const requestedHeight = props.height * scale;
  const visibleLines = props.compact ? lines.filter(line=>line.kind==='error'||line.kind==='warn') : lines;
  return (
    <section ref={terminalRef} className={`frame terminal${props.compact ? ' terminal-compact' : ' terminal-resizable'}`} data-size={props.size} style={{'--terminal-height': `${requestedHeight}px`} as CSSProperties} aria-label="Command terminal">
      {!props.compact && <>
        <div role="separator" aria-label="Terminal height" aria-orientation="horizontal" aria-valuemin={resizeMin} aria-valuemax={resizeMax} aria-valuenow={requestedHeight} tabIndex={0} className="terminal-divider"
          onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {e.preventDefault(); props.onHeight(Math.max(resizeMin, Math.min(resizeMax, requestedHeight + (e.key === 'ArrowUp' ? 20 : -20))));} }}
          onPointerDown={e => {drag.current={y:e.clientY,height:e.currentTarget.parentElement!.getBoundingClientRect().height};e.currentTarget.setPointerCapture(e.pointerId);}}
          onPointerMove={e => {if(drag.current) props.onHeight(Math.max(resizeMin, Math.min(resizeMax, drag.current.height + drag.current.y-e.clientY)));}}
          onPointerUp={() => {drag.current=null;}} onPointerCancel={() => {drag.current=null;}} />
        <div className="terminal-sizes" aria-label="Terminal size">
          {(['compact','normal','double','collapsed'] as const).map(size => <button className="tbtn" key={size} aria-label={size==='collapsed'?'Collapse':size==='compact'?'Compact':size==='double'?'2× terminal':'Normal'} aria-pressed={props.size===size} onClick={() => props.onSize(size)}>[{size==='collapsed'?'collapse':size==='double'?'2×':size}]</button>)}
        </div>
      </>}
      <h2 hidden={props.compact} className="frame-title">terminal</h2>
      {props.audioControls}
      {!props.compact && props.size==='collapsed' && <div className="terminal-error-summary" role="status">{lines.filter(l=>l.kind==='error'||l.kind==='warn').slice(-1).map(l=><span key={l.id}>{l.text}</span>)}</div>}
      <div className="terminal-body" hidden={props.compact && visibleLines.length===0 && !(props.compactCompanion && props.playing && (props.animation!=='off' || (props.leftCompanion ?? 'robot')!=='off'))}>
      {props.compact && props.compactCompanion && props.playing && <div className="editor-only-left-companion">
        <TerminalAnimation testId="editor-only-left-animation" selection={props.leftCompanion ?? 'robot'} speed={props.leftAnimationSpeed ?? props.animationSpeed} animations={props.animations} options={{...(props.companion ?? DEFAULT_COMPANION),placement:'left'}} getOutput={props.getOutput} playing={props.playing} />
      </div>}
      <div
        className="terminal-log"
        ref={logRef}
        role="log"
        tabIndex={0}
        aria-label="Terminal output"
        aria-live="polite"
        data-testid="terminal-log"
        onClick={() => inputRef.current?.focus()}
      >
        {visibleLines.map((l) => (
          <div key={l.id} className={`tline tline-${l.kind}`}>
            {l.text || '\u00a0'}
          </div>
        ))}
      </div>
      {(!props.compact || props.compactCompanion) && props.playing && <TerminalAnimation selection={props.animation} speed={props.animationSpeed} animations={props.animations} options={props.compact ? {...(props.companion ?? DEFAULT_COMPANION),placement:'right'} : props.companion} getOutput={props.getOutput} playing={props.playing} />}
      </div>
      <label hidden={props.compact} className="terminal-input">
        <span className="prompt" aria-hidden="true">
          beat@exe:~$
        </span>
        <span className="visually-hidden">Command</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoComplete="off"
          placeholder="type help and press enter"
          data-testid="terminal-input"
        />
      </label>
    </section>
  );
});
