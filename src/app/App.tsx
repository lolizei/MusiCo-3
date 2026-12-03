import { selectActivity } from '../../desktop/discord-activity.mjs';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { MusicMilestones } from '../achievements/musicMilestones';
import { useDiscoveries } from '../achievements/useDiscoveries';
import { useMusicMilestones } from '../achievements/useMusicMilestones';
import { AudioControls } from '../audio/AudioControls';
import { PlaybackPanel } from '../audio/PlaybackPanel';
import { sanitizePlaybackView } from '../audio/playbackViews';
import { pluginHost } from '../plugins/host';
import { withPrefs } from '../plugins/preferences';
import { CodeEditor, type CodeEditorHandle } from '../editor/CodeEditor';
import { setCursorPosition } from '../editor/cursorStore';
import { recordDiagnosticError } from '../diagnostics/report';
import { isResourceFailure } from '../engines/diagnostics';
import { ENGINES } from '../engines/registry';
import { useEngine } from '../engines/useEngine';
import { useInterfaceFrames } from '../performance/useInterfaceFrames';
import { openBrowserStorage } from '../projects/browserStorage';
import { EXAMPLES } from '../projects/examples';
import { ProjectStore } from '../projects/store';
import { ProjectTabs } from '../projects/ProjectTabs';
import { useDesktopSaveStatus, waitForDesktopSave } from '../projects/useDesktopSaveStatus';
import { useProjectSession } from '../projects/useProjectSession';
import { SampleRecovery } from '../samples/SampleRecovery';
import { useSettings } from '../settings/useSettings';
import { playbackVisible, togglePlayback } from '../settings/workspace';
import { Terminal, type TerminalHandle } from '../terminal/Terminal';
import { useTerminalLog } from '../terminal/useTerminalLog';
import { availableThemes } from '../themes/themeFiles';
import { snippetPreviewCode } from '../tutorials/preview';
import { StatusBar, TitleBar, Toolbar } from '../ui/Chrome';
import { Dialog, type DialogSpec } from '../ui/Dialog';
import { Modal } from '../ui/Modal';
import { PlaybackFeedback } from '../ui/PlaybackFeedback';
import { StartupGreeting } from '../ui/StartupGreeting';
import type { LiveState, Overlay } from './appTypes';
import { buildPaletteEntries, type PaletteEntry } from './palette';
import { BeginnerPanel, CloudPanel, CommandPalette, DuoPanel, PianoRoll, PluginManagerPanel, preloadDuo, preloadPanels, SampleManager, SettingsPanel, SoundMathPanel } from './lazyPanels';
import { useCommandContext } from './useCommandContext';
import { useErrorReporter } from './useErrorReporter';
import { usePlaybackActions } from './usePlaybackActions';
import { useProjectActions } from './useProjectActions';
import { useShortcuts } from './useShortcuts';
import { useStartup } from './useStartup';
import { PIANO_ROLL_PREVIEW, SOUND_MATH_PREVIEW, type LinkedUpdate } from '../editor/toolPreviews';
import type { SketchLink } from '../editor/piano/sketch';

const OVERLAY_PANELS: Record<Overlay, { whenLoaded(open: () => void): void }> = {
  duo: DuoPanel, palette: CommandPalette, settings: SettingsPanel, piano: PianoRoll, soundMath: SoundMathPanel, samples: SampleManager, cloud: CloudPanel, plugins: PluginManagerPanel,
};

const subscribePlugins = (listener: () => void) => pluginHost.subscribe(listener);
const pluginVersion = () => pluginHost.version();

/**
 * Application shell: owns the long-lived state (storage, settings, session,
 * engine) and composes focused hooks for playback, projects and commands.
 * Behaviour, messages and saved formats are unchanged from the original App.
 */
export default function App() {
  // ---- core state ---------------------------------------------------------------
  const storage = useMemo(() => openBrowserStorage(), []);
  const store = useMemo(() => new ProjectStore(storage.kv), [storage]);
  const { settings, update: updateSettings, replace: replaceSettings, settingsSaved } = useSettings(storage.kv);
  const interfaceFrameRef = useInterfaceFrames(settings.interfaceFps);
  const term = useTerminalLog();
  const session = useProjectSession(store);
  const discoveries = useDiscoveries(storage.kv);
  const milestones = useRef(new MusicMilestones()).current;
  const desktopSave = useDesktopSaveStatus();
  // Re-render when a plugin is withdrawn so its views/themes/commands disappear.
  useSyncExternalStore(subscribePlugins, pluginVersion);
  const playedCode = useRef<string | null>(null);
  const pianoCode = useRef<string | null>(null);

  const previousAppearance = useRef({ theme: settings.themeId, companion: settings.terminalAnimation });
  useEffect(() => {
    if (previousAppearance.current.theme !== settings.themeId) discoveries.record({ type: 'theme' });
    if (previousAppearance.current.companion !== settings.terminalAnimation && settings.terminalAnimation !== 'off') discoveries.record({ type: 'companion' });
    previousAppearance.current = { theme: settings.themeId, companion: settings.terminalAnimation };
  }, [settings.themeId, settings.terminalAnimation, discoveries.record]);

  const editorRef = useRef<CodeEditorHandle>(null);
  const terminalRef = useRef<TerminalHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dialog, setDialog] = useState<{ key: number; spec: DialogSpec } | null>(null);
  const dialogCounter = useRef(0);
  const openDialog = useCallback((spec: DialogSpec) => setDialog({ key: ++dialogCounter.current, spec }), []);
  const [overlay, setOverlayNow] = useState<Overlay | null>(null);
  const closeOverlay = useCallback(() => setOverlayNow(null), []);
  // Open a panel as soon as its chunk is available (immediately once preloaded).
  const setOverlay = useCallback((next: Overlay) => OVERLAY_PANELS[next].whenLoaded(() => setOverlayNow(next)), []);
  const [sampleIssue, setSampleIssue] = useState(false);
  const flagSampleIssue = useCallback(() => setSampleIssue(true), []);
  const panelOpen = settings.guideOpen && !settings.editorOnly;
  const setPanelOpen = useCallback((open: boolean) => updateSettings({ guideOpen: open, ...(open ? { editorOnly: false } : {}) }), [updateSettings]);
  const [tutorialStep, setTutorialStep] = useState(0);

  // Latest values for callbacks that must not go stale.
  const live = useRef<LiveState>({ session, settings });
  live.current = { session, settings };
  const { print, clear } = term;

  // ---- engine, errors and playback ------------------------------------------------
  const printError = useErrorReporter(print, live, editorRef, flagSampleIssue);
  const engine = useEngine(session.project.engine, {
    soundTriggered: id => discoveries.record({ type: 'sound', id }),
    log: (level, message) => { if (isResourceFailure(message)) setSampleIssue(true); if (level === 'error') recordDiagnosticError(message); print(message, level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'info'); },
    runtimeError: (d) => { milestones.cancel(); printError(d, true); },
  });
  useMusicMilestones(milestones, {
    getAudioOutput: engine.getAudioOutput, getPlaybackFrame: engine.getPlaybackFrame, isPlaying: engine.isPlaying,
    current: () => ({ id: live.current.session.activeId, code: editorRef.current?.getCode() ?? live.current.session.code }),
    stored: id => store.get(id) ?? null, persistent: storage.persistent, record: type => discoveries.record({ type }),
  });
  const playback = usePlaybackActions({ engine, live, editorRef, print, printError, discoveries, milestones, playedCode, pianoCode, onSampleIssue: setSampleIssue });
  const { run, stop, restart } = playback;
  const [presenceWriting,setPresenceWriting] = useState(false);
  const [presenceDuo,setPresenceDuo] = useState(false);
  const writingTimer=useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(()=>()=>{if(writingTimer.current)clearTimeout(writingTimer.current);},[]);
  const markWriting=()=>{setPresenceWriting(true);if(writingTimer.current)clearTimeout(writingTimer.current);writingTimer.current=setTimeout(()=>setPresenceWriting(false),30000);};
  const [presenceRecording, setPresenceRecording] = useState(false);
  const presenceActivity = selectActivity({recording:presenceRecording,playing:engine.state==='playing',duo:presenceDuo,panel:overlay,writing:presenceWriting});
  useEffect(() => { void window.desktopApp?.discord?.activity(presenceActivity).catch(() => {}); }, [presenceActivity]);

  // ---- projects and commands --------------------------------------------------------
  const projects = useProjectActions({ store, live, editorRef, engine, print, openDialog, discoveries, milestones, playedCode });
  const commands = useCommandContext({
    store, live, editorRef, fileInputRef, print, clear, playback, projects, settings, updateSettings, replaceSettings,
    setPanelOpen, setTutorialStep, openOverlay: setOverlay, discoveries,
  });
  const { runCommand } = commands;

  const showHelp = useCallback(() => {
    discoveries.record({ type: 'guide' });
    setPanelOpen(true);
    runCommand('help');
  }, [discoveries.record, setPanelOpen, runCommand]);

  // ---- startup ----------------------------------------------------------------------
  useStartup(live, editorRef, print, openDialog, storage.persistent);
  // Small panels load once the engine is ready (or after 3 s if it never is).
  useEffect(() => { if (engine.state === 'ready' || engine.state === 'playing') preloadPanels(); }, [engine.state]);
  useEffect(() => { const timer = setTimeout(preloadPanels, 3000); return () => clearTimeout(timer); }, []);

  useShortcuts(
    {
      run: () => void run(),
      stop,
      save: projects.save,
      saveAs: () => projects.saveAs(),
      open: projects.showProjectPicker,
      newProject: () => projects.newProject(),
      openPalette: () => setOverlay('palette'),
      help: showHelp,
      settings: () => setOverlay('settings'),
      nextTab: () => projects.cycleTab(1),
      previousTab: () => projects.cycleTab(-1),
    },
    overlay === null && !dialog && commands.copyFallback === null,
    settings.shortcuts,
  );

  const playing = engine.state === 'playing';
  const canRun = engine.available && (engine.state !== 'error' || session.project.engine === 'sonic-pi') && !!engine.descriptor?.capabilities.run;

  const paletteEntries = overlay === 'palette' ? buildPaletteEntries({
    themes: availableThemes(settings.customTheme), examples: EXAMPLES, projects: store.list(), engines: ENGINES, canRun, playing,
  }) : [];

  const selectPaletteEntry = (entry: PaletteEntry) => {
    if (entry.disabledReason) return;
    const target = entry.target;
    if (target.kind === 'project') {
      if (target.operation === 'open') projects.openProject(target.id);
      else projects.confirmDelete(target.id);
    } else if (target.kind === 'command') {
      if (target.prepare) terminalRef.current?.prepareCommand(`${target.command} `);
      else { if (settings.editorOnly) updateSettings({ editorOnly: false }); editorRef.current?.focus(); runCommand(target.command); }
    } else if (target.action === 'focus-terminal') terminalRef.current?.focus();
    else if (target.action === 'help') { editorRef.current?.focus(); showHelp(); }
    else if (target.action === 'toggle-editor-only') { updateSettings({ editorOnly: !settings.editorOnly }); editorRef.current?.focus(); }
    else if (target.action === 'toggle-playback') { updateSettings(togglePlayback(settings)); editorRef.current?.focus(); }
    else if (target.action === 'toggle-help') { setPanelOpen(!panelOpen); editorRef.current?.focus(); }
    else if (target.action === 'settings') setOverlay('settings');
    else {
      const next = !settings.beginnerMode;
      updateSettings({ beginnerMode: next }); setPanelOpen(next); editorRef.current?.focus();
    }
  };

  const saveDuoCopy = async (code: string) => {
    const name = store.uniqueName('duo-beat');
    const copy = store.create({ name, engine: 'strudel', code });
    store.save(copy);
    if (window.desktopApp) await waitForDesktopSave();
    else if (!storage.persistent) throw new Error('Storage unavailable. Export a copy instead.');
    return name;
  };

  const favorites = settings.plugins?.favorites ?? { views: [], snippets: [] };
  const toggleFavorite = (kind: 'views' | 'snippets', id: string) => {
    const current = favorites[kind];
    const next = current.includes(id) ? current.filter(x => x !== id) : [...current, id];
    updateSettings({ plugins: withPrefs(settings.plugins, { favorites: { ...favorites, [kind]: next } }) });
  };

  const editorOnly = settings.editorOnly;
  const extras = settings.editorOnlyExtras;

  // Piano Roll and Sound Math loops belong to their panel: closing it stops them.
  const toolPreviewEnabled = session.project.engine === 'strudel' && engine.available;
  const toolPreviewing = (title: string) => playing && playback.previewTitle === title;
  const closeTool = () => {
    if (playback.previewTitle === PIANO_ROLL_PREVIEW || playback.previewTitle === SOUND_MATH_PREVIEW) stop();
    closeOverlay();
  };
  /** Rewrites the tab the Piano Roll created, only while its code is still what the roll wrote. */
  const updateLinkedTab = (link: SketchLink, code: string): LinkedUpdate => {
    const tab = session.tabs.find(t => t.project.id === link.projectId);
    if (!tab) return 'missing';
    const active = tab.project.id === session.activeId;
    const current = active ? editorRef.current?.getCode() ?? session.code : tab.code;
    if (current !== link.code) return 'edited';
    if (code.includes('note(')) pianoCode.current = code;
    if (active) editorRef.current?.replaceDocument(code);
    else { session.replaceCode(tab.project.id, code); projects.selectTab(tab.project.id); }
    print(`piano roll updated ${tab.project.name}.beat. Press RUN to hear it ♡`, 'ok');
    return 'updated';
  };

  return (
    <div className={`app${editorOnly ? ' editor-only' : ''}`}>
      <StartupGreeting options={settings.startupOptions} enabled={settings.startupAnimation && !editorOnly} animations={settings.animations && !settings.reduceMotion} />
      {!editorOnly && <TitleBar
        projectName={session.project.name}
        dirty={session.dirty}
        persisted={session.persisted}
        engineId={session.project.engine}
        beginnerMode={settings.beginnerMode}
        onEngineChange={commands.setEngine}
        onToggleMode={() => {
          const next = !settings.beginnerMode;
          updateSettings({ beginnerMode: next });
          setPanelOpen(next);
          print(next ? 'beginner mode on: guide, snippets and friendly errors ♡' : 'advanced mode on: short errors, no side panel', 'ok');
        }}
      />}
      <Toolbar
        onDuo={() => { stop(); setOverlay('duo'); }}
        onDuoIntent={preloadDuo}
        editorOnly={editorOnly}
        onToggleEditorOnly={() => updateSettings({ editorOnly: !editorOnly })}
        toolbarOrder={settings.toolbarOrder}
        toolbarVisible={editorOnly ? ['settings'] : settings.toolbarVisible}
        toolbarMore={editorOnly ? [...new Set([...settings.toolbarVisible, ...settings.toolbarMore])].filter(id => id !== 'settings') : settings.toolbarMore}
        canRun={canRun}
        playing={playing}
        disabledReason={engine.state === 'error' ? 'The audio engine failed to start. Reload the page to retry.' : engine.descriptor?.unavailableReason}
        onRun={() => void run()}
        onStop={stop}
        onRestart={() => void restart()}
        onSave={projects.save}
        onOpen={projects.showProjectPicker}
        onNew={() => projects.newProject()}
        onExamples={() => projects.loadExample()}
        onHelp={showHelp}
        onPalette={() => setOverlay('palette')}
        onSettings={() => setOverlay('settings')}
        onCopy={() => void commands.copyCode()}
        onPianoRoll={() => setOverlay('piano')}
        onSoundMath={() => setOverlay('soundMath')}
        onSamples={() => setOverlay('samples')}
        onPlugins={() => setOverlay('plugins')}
        samplesEnabled={session.project.engine === 'strudel'}
        shortcuts={settings.shortcuts}
        liveUpdate={!!engine.descriptor?.capabilities.liveUpdate}
      />
      <main className={`workspace ${panelOpen ? 'with-panel' : ''}`}>
        <section className="frame editor-frame" aria-label="Code editor" id="music-editor-panel" role="tabpanel" aria-labelledby={'tab-' + session.activeId}>
          <h2 className="frame-title">project: {session.project.name}.beat</h2>
          <ProjectTabs tabs={session.tabs} activeId={session.activeId} onSelect={projects.selectTab} onClose={projects.closeProjectTab} onNew={() => projects.newProject()} />
          {!session.recoveryAvailable && <p className="settings-error" role="alert">Draft storage is full or blocked. Export your work to keep it safe.</p>}
          <PlaybackFeedback notice={editorOnly ? null : playback.playbackNotice} animations={settings.animations && !settings.reduceMotion} />
          <CodeEditor
            getInlineRuntime={engine.getInlineRuntime}
            getInlineAnalyser={engine.getInlineAnalyser}
            inlineVisuals={editorOnly ? extras.inlineVisuals : settings.inlineVisuals}
            inlineControls={settings.inlineControls && !editorOnly}
            playbackFrame={engine.getPlaybackFrame}
            playbackHighlighting={editorOnly ? (extras.highlighting ?? settings.playbackHighlighting) : settings.playbackHighlighting}
            ref={editorRef}
            initialCode={session.code}
            sessionId={session.activeId}
            openSessionIds={session.tabs.map(t => t.project.id)}
            language={engine.descriptor?.language}
            onChange={code=>{session.setCode(code);markWriting();}}
            onRun={() => void run()}
            onStop={stop}
            onCursor={setCursorPosition}
          />
          {session.project.engine === 'strudel' && playbackVisible(settings) && <PlaybackPanel
            view={sanitizePlaybackView(editorOnly ? extras.view : settings.playbackView)}
            onView={playbackView => updateSettings(editorOnly ? { editorOnlyExtras: { ...extras, view: playbackView } } : { playbackView })}
            getOutput={engine.getAudioOutput}
            state={engine.state}
            enabled={editorOnly || settings.audioVisualizer}
            onEnabled={audioVisualizer => updateSettings(editorOnly ? { editorOnlyExtras: { ...extras, playback: audioVisualizer } } : { audioVisualizer })}
            snapshot={engine.getPianoSnapshot()}
            label={playback.noteLabel}
            getLiveFrame={engine.getLivePianoFrame}
            playing={playing}
            animations={settings.animations}
            favorites={favorites.views}
            onFavorite={id => toggleFavorite('views', id)}
          />}
        </section>
        {panelOpen && (<Suspense fallback={<aside className="frame side-panel" aria-label="Beginner help" aria-busy="true" />}>
          <BeginnerPanel
            key={session.project.engine}
            kv={storage.kv}
            persistent={storage.persistent}
            getCode={() => editorRef.current?.getCode() ?? live.current.session.code}
            playing={playing}
            engineId={session.project.engine}
            shortcuts={settings.shortcuts}
            step={tutorialStep}
            onStepChange={step => { setTutorialStep(step); discoveries.record({ type: 'guide' }); }}
            onTryCode={projects.tryCode}
            onInsert={(code, title) => {
              if (editorRef.current?.insertSnippet(code)) return;
              const engineId = live.current.session.project.engine;
              const content = engineId === 'strudel' ? snippetPreviewCode(code) : code;
              projects.openGenerated(title ?? 'snippet', content, engineId, 'Snippet opened in a separate tab to keep your existing code safe. Press RUN to play.');
            }}
            previewTitle={engine.state === 'blocked' || engine.state === 'error' ? null : playback.previewTitle}
            onPreview={(title, code, builtinId) => playback.preview(title, snippetPreviewCode(code), builtinId ? { type: 'snippet', id: builtinId } : null)}
            onStopPreview={stop}
            favorites={favorites.snippets}
            onFavorite={label => toggleFavorite('snippets', label)}
          />
        </Suspense>)}
      </main>
      <Terminal
        size={settings.terminalSize}
        height={settings.terminalHeight}
        onSize={terminalSize => updateSettings({ terminalSize })}
        onHeight={terminalHeight => updateSettings({ terminalHeight: settings.terminalSize === 'double' ? Math.round(terminalHeight / 2) : terminalHeight, terminalSize: settings.terminalSize === 'double' ? 'double' : 'normal' })}
        compact={editorOnly}
        compactCompanion={editorOnly && extras.companion}
        leftCompanion={extras.leftCompanion}
        leftAnimationSpeed={extras.leftSpeed === 'inherit' ? settings.terminalAnimationSpeed : extras.leftSpeed}
        onExpand={() => updateSettings({ editorOnly: false })}
        ref={terminalRef}
        audioControls={<AudioControls compact={editorOnly} showMeters={settings.workspace.meters && !editorOnly} getOutput={engine.getAudioOutput} state={engine.state} supported={!!engine.descriptor?.capabilities.visualization}
          volume={settings.masterVolume} muted={settings.masterMuted} boostDb={settings.masterBoostDb} onBoost={masterBoostDb => updateSettings({ masterBoostDb })} onVolume={masterVolume => updateSettings({ masterVolume })}
          onMute={() => updateSettings({ masterMuted: !settings.masterMuted })} name={session.project.name}
          onRecordingChange={setPresenceRecording} onRecorded={() => discoveries.record({ type: 'recording' })} onExported={() => discoveries.record({ type: 'export' })} />}
        playing={playing}
        animation={(editorOnly ? extras.companion : settings.workspace.companion) ? settings.terminalAnimation : 'off'}
        animationSpeed={settings.terminalAnimationSpeed}
        animations={settings.animations}
        companion={settings.companion}
        getOutput={engine.getAudioOutput}
        lines={term.lines}
        onCommand={runCommand}
        getCompletionData={commands.getCompletionData}
        onShowCandidates={(c) => print(c.join('   '), 'info')}
      />
      <canvas ref={interfaceFrameRef} width={1} height={1} className="interface-frame-pulse" aria-hidden="true" />
      <StatusBar
        descriptor={engine.descriptor}
        state={engine.state}
        animations={settings.animations}
        storagePersistent={storage.persistent}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.beat.json,application/json"
        hidden
        data-testid="import-input"
        onChange={(e) => {
          void projects.importFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {settings.crtEffects && <div className="crt-overlay" aria-hidden="true" />}
      {sampleIssue && <SampleRecovery onDismiss={() => setSampleIssue(false)} />}
      {desktopSave.error && <div role="alert" className="desktop-save-warning">Desktop save failed. Your edits are still open; export them before closing. <button className="tbtn" onClick={() => setOverlay('cloud')}>[ Details ]</button></div>}
      {/* Same stacking order as the original: dialogs sit above Settings, below tools. */}
      <Suspense fallback={null}>
        {overlay === 'cloud' && <CloudPanel onClose={closeOverlay} />}
        {overlay === 'plugins' && <PluginManagerPanel settings={settings} onUpdate={updateSettings} onClose={closeOverlay} />}
        {overlay === 'palette' && <CommandPalette entries={paletteEntries} onClose={closeOverlay} onSelect={selectPaletteEntry} />}
        {overlay === 'duo' && <DuoPanel onPresenceChange={setPresenceDuo} initialCode={session.project.engine === 'strudel' ? editorRef.current?.getCode() ?? session.code : ''}
          onClose={() => { engine.stop(); closeOverlay(); }} onRun={code => engine.run(code)} onStop={engine.stop}
          volume={settings.masterVolume} muted={settings.masterMuted} onVolume={masterVolume => updateSettings({ masterVolume })} onMute={() => updateSettings({ masterMuted: !settings.masterMuted })}
          canRun={session.project.engine === 'strudel' && engine.available} onSave={saveDuoCopy} />}
        {overlay === 'settings' && <SettingsPanel onSaveDetails={() => setOverlay('cloud')} engine={engine.state} steam={discoveries.steam} settings={settings} settingsSaved={settingsSaved && storage.persistent} onClose={closeOverlay} onUpdate={patch => {
          updateSettings(patch);
          if (patch.beginnerMode !== undefined) setPanelOpen(patch.beginnerMode);
        }} />}
      </Suspense>
      {dialog && <Dialog key={dialog.key} spec={dialog.spec} onClose={() => setDialog(null)} />}
      <Suspense fallback={null}>
        {overlay === 'piano' && <PianoRoll kv={storage.kv} persistent={storage.persistent} onClose={closeTool} shortcuts={settings.shortcuts}
          previewEnabled={toolPreviewEnabled} previewing={toolPreviewing(PIANO_ROLL_PREVIEW)} getCyclePosition={engine.getCyclePosition}
          onPreview={(title, code) => playback.preview(title, code, null)} onUpdatePreview={playback.updatePreview} onStop={stop}
          snapshot={engine.getPianoSnapshot()} snapshotLabel={playback.noteLabel} linkedTabName={id => session.tabs.find(t => t.project.id === id)?.project.name ?? null}
          onUpdateLinked={updateLinkedTab} onCreate={code => {
            let created: string | null = null;
            if (code.includes('note(')) pianoCode.current = code;
            projects.openGenerated('piano-roll', code, 'strudel', 'piano sketch opened in a new Strudel tab. Press RUN to play ♡', p => { created = p.id; });
            closeTool();
            return created;
          }} />}
        {overlay === 'soundMath' && <SoundMathPanel onClose={closeTool} previewEnabled={toolPreviewEnabled} shortcuts={settings.shortcuts}
          previewing={toolPreviewing(SOUND_MATH_PREVIEW)} getCyclePosition={engine.getCyclePosition} onUpdatePreview={playback.updatePreview}
          onPreview={(title, code) => playback.preview(title, code, { type: 'math' })} onStop={stop} onCreate={code => {
            projects.openGenerated('sound-math', code, 'strudel', 'sound math opened in a new Strudel tab. Press RUN to play ♡', p => milestones.mathProject(p));
            closeTool();
          }} />}
        {overlay === 'samples' && <SampleManager kv={storage.kv} persistent={storage.persistent} onClose={closeOverlay} onInsert={code => {
          editorRef.current?.prependSnippet(code);
          closeOverlay();
          print('sample loader added above your song. Review the source, then RUN; COPY CODE includes it.', 'info');
        }} onCreate={(name, code) => {
          projects.openGenerated(name.slice(0, 60), code, 'strudel', 'sample demo opened in a new Strudel tab. Press RUN to play ♡');
          closeOverlay();
        }} />}
      </Suspense>
      {commands.copyFallback !== null && <Modal title="copy editor code" onClose={commands.closeCopyFallback}>
        <p>Select the code below and press Ctrl+C to copy it.</p>
        <textarea className="piano-code" aria-label="Code to copy" readOnly value={commands.copyFallback} onFocus={e => e.target.select()} />
      </Modal>}
    </div>
  );
}
