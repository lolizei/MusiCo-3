import { AppSelect } from './AppSelect';
import { ToolbarExtras } from './ToolbarExtras';
import { toolbarButtonLabel, TOOLBAR_DETAILS, type ToolbarItem } from '../settings/toolbar';
import { useEffect, useRef } from 'react';
import { useCursorPosition } from '../editor/cursorStore';
import type { EngineState } from '../engines/types';
import type { EngineDescriptor } from '../engines/types';
import { ENGINES } from '../engines/registry';
import { PLAY_FRAMES } from './ascii';
import { shortcutLabel, type Shortcuts } from '../settings/shortcuts';

interface TitleBarProps {
  projectName: string;
  dirty: boolean;
  persisted: boolean;
  engineId: string;
  beginnerMode: boolean;
  onEngineChange(id: string): void;
  onToggleMode(): void;
}

export function TitleBar(p: TitleBarProps) {
  return (
    <header className="titlebar">
      <h1 className="logo" aria-label="BEAT.EXE">
        ♡ BEAT.EXE
      </h1>
      <p className="project-name" data-testid="project-name" title={p.persisted ? 'saved project' : 'not saved yet'}>
        <span aria-hidden="true">┤ </span>
        {p.projectName}.beat
        {p.dirty && (
          <span className="dirty" title="unsaved changes" data-testid="dirty-marker">
            {' '}
            ●
          </span>
        )}
        {!p.persisted && !p.dirty && <span className="muted"> (not saved)</span>}
        <span aria-hidden="true"> ├</span>
      </p>
      <div className="title-controls">
        <label className="engine-select" title="Music engine for this project">
          <span>engine</span>
          <AppSelect label="Music engine" value={p.engineId} onValueChange={value => p.onEngineChange(value)} testId="engine-select">
            {ENGINES.map((e) => (
              <option key={e.id} value={e.id} disabled={!e.available}>
                {e.name}
                {e.available ? '' : ' (not available yet)'}
              </option>
            ))}
          </AppSelect>
        </label>
        <button
          className="tbtn"
          onClick={p.onToggleMode}
          aria-pressed={p.beginnerMode}
          title="Beginner mode shows the guide, snippets and longer error explanations"
          data-testid="mode-toggle"
        >
          [{p.beginnerMode ? '♡ beginner' : '» advanced'}]
        </button>
      </div>
    </header>
  );
}

interface ToolbarProps {
  onDuo(): void;
  /** Pointer or keyboard focus reached DUO: fetch its code before the click. */
  onDuoIntent?(): void;
  editorOnly?: boolean;
  onToggleEditorOnly?(): void;
  toolbarOrder?: ToolbarItem[];
  toolbarVisible?: ToolbarItem[];
  toolbarMore?: ToolbarItem[];
  canRun: boolean;
  playing: boolean;
  disabledReason?: string;
  onRun(): void;
  onStop(): void;
  onRestart(): void;
  onSave(): void;
  onOpen(): void;
  onNew(): void;
  onExamples(): void;
  onHelp(): void;
  onPalette(): void;
  onSettings(): void;
  onCopy(): void;
  onPianoRoll(): void;
  onSoundMath(): void;
  onSamples(): void;
  onPlugins(): void;
  samplesEnabled: boolean;
  shortcuts: Shortcuts;
  liveUpdate: boolean;
}

export function Toolbar(p: ToolbarProps) {
  const key = (action: keyof Shortcuts) => shortcutLabel(p.shortcuts[action]);
  const runTitle = p.canRun ? `${p.playing ? p.liveUpdate ? 'Update the music without stopping' : 'Replace the music (brief gap)' : 'Play your code'} (${key('run')})` : p.disabledReason;
  return (
    <nav className="toolbar" aria-label="Main actions">
      <button className="tbtn tbtn-primary" onClick={p.onRun} disabled={!p.canRun} title={runTitle} data-testid="btn-run">
        [▶ {p.playing ? 'UPDATE' : 'RUN'}]
      </button>
      <button className="tbtn tbtn-stop" onClick={p.onStop} disabled={!p.canRun || !p.playing} title={`Stop music (${key('stop')})`} data-testid="btn-stop">
        [■ STOP]
      </button>
      {!p.editorOnly && <button className="tbtn" onClick={p.onRestart} disabled={!p.canRun} title="Stop, then play from the start" data-testid="btn-restart">
        [↻ RESTART]
      </button>}
      <span className="toolbar-gap" aria-hidden="true" />
      <button className="tbtn" onClick={p.onSave} title={`Save project (${key('save')})`} data-testid="btn-save">
        [♡ SAVE]
      </button>
      <button className="tbtn" onClick={p.onOpen} title={`Open a saved project (${key('open')})`} data-testid="btn-open">
        [OPEN]
      </button>
      <button className="tbtn" onClick={p.onNew} title={`New project tab (${key('newProject')})`} data-testid="btn-new">
        [NEW]
      </button>
      <button className="tbtn" aria-pressed={!!p.editorOnly} onClick={p.onToggleEditorOnly} data-testid="btn-editor-only">[editor only: {p.editorOnly ? 'on' : 'off'}]</button>
      {!p.editorOnly && <button className="tbtn" onClick={p.onDuo} onPointerEnter={p.onDuoIntent} onFocus={p.onDuoIntent} data-testid="btn-duo">[DUO]</button>}
      <ToolbarExtras order={p.toolbarOrder} visible={p.toolbarVisible} more={p.toolbarMore} onCustomize={p.onSettings} actions={[
        {id:'examples',label:toolbarButtonLabel('examples'),testId:'btn-examples',title:TOOLBAR_DETAILS.examples,run:p.onExamples},
        {id:'commands',label:toolbarButtonLabel('commands'),testId:'btn-palette',title:`Command palette (${key('openPalette')})`,run:p.onPalette},
        {id:'settings',label:toolbarButtonLabel('settings'),testId:'btn-settings',title:`Customize (${key('settings')})`,run:p.onSettings},
        {id:'copy',label:toolbarButtonLabel('copy'),testId:'btn-copy',title:TOOLBAR_DETAILS.copy,run:p.onCopy},
        {id:'piano',label:toolbarButtonLabel('piano'),testId:'btn-pianoroll',title:TOOLBAR_DETAILS.piano,run:p.onPianoRoll},
        {id:'math',label:toolbarButtonLabel('math'),testId:'btn-sound-math',title:TOOLBAR_DETAILS.math,run:p.onSoundMath},
        {id:'samples',label:toolbarButtonLabel('samples'),testId:'btn-samples',disabled:!p.samplesEnabled,run:p.onSamples},
        {id:'plugins',label:toolbarButtonLabel('plugins'),testId:'btn-plugins',title:TOOLBAR_DETAILS.plugins,run:p.onPlugins},
        {id:'help',label:toolbarButtonLabel('help'),title:`Help (${key('help')})`,run:p.onHelp},
      ]} />
    </nav>
  );
}

interface StatusBarProps {
  descriptor?: EngineDescriptor;
  state: EngineState;
  animations: boolean;
  storagePersistent: boolean;
}

const STATE_LABEL: Record<EngineState, string> = {
  offline: 'offline',
  loading: 'loading…',
  ready: 'ready ♡',
  playing: 'playing',
  blocked: 'stopped: sound unavailable',
  error: 'error',
};

/** Decorative playing glyph; updates its own text node instead of re-rendering React. */
function PlaySpinner({ animations }: { animations: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !animations) return;
    let frame = 0;
    const id = window.setInterval(() => { frame = (frame + 1) % PLAY_FRAMES.length; el.textContent = ` ${PLAY_FRAMES[frame]}`; }, 180);
    return () => window.clearInterval(id);
  }, [animations]);
  return <span aria-hidden="true" ref={ref}> {animations ? PLAY_FRAMES[0] : '♪'}</span>;
}

function CursorReadout() {
  const cursor = useCursorPosition();
  return <span className="status-right">Ln {cursor.line}, Col {cursor.column}</span>;
}

export function StatusBar(p: StatusBarProps) {
  const playing = p.state === 'playing';

  return (
    <footer className="statusbar">
      <span>ENGINE: {p.descriptor?.name.toUpperCase() ?? 'NONE'}</span>
      <span className={`state state-${p.state}`} data-testid="engine-state">
        STATUS: {STATE_LABEL[p.state]}
        {playing && <PlaySpinner key={String(p.animations)} animations={p.animations} />}
      </span>
      {!p.storagePersistent && <span className="state-error">storage blocked: export to keep your work</span>}
      <CursorReadout />
    </footer>
  );
}
