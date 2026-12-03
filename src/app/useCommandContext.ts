import { useCallback, useRef, useState, type RefObject } from 'react';
import type { useDiscoveries } from '../achievements/useDiscoveries';
import { ENGINES, getEngineDescriptor } from '../engines/registry';
import { EXAMPLES } from '../projects/examples';
import type { ProjectStore } from '../projects/store';
import { applySettingFromText, type Settings } from '../settings/settings';
import { shortcutLabel } from '../settings/shortcuts';
import { executeCommand, type CommandContext, type CompletionData } from '../terminal/commands';
import { availableThemes } from '../themes/themeFiles';
import { currentCode, type EditorRef, type LiveRef, type Overlay, type Print } from './appTypes';
import type { ProjectActions } from './useProjectActions';

interface CommandDeps {
  store: ProjectStore;
  live: LiveRef;
  editorRef: EditorRef;
  fileInputRef: RefObject<HTMLInputElement | null>;
  print: Print;
  clear: () => void;
  playback: { run(): Promise<void>; stop(): void; restart(): Promise<void> };
  projects: ProjectActions;
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  replaceSettings: (next: Settings) => void;
  setPanelOpen: (open: boolean) => void;
  setTutorialStep: (step: number) => void;
  openOverlay: (overlay: Overlay) => void;
  discoveries: ReturnType<typeof useDiscoveries>;
}

/**
 * The terminal/palette command context. Rebuilt on each render into a stable ref,
 * so commands always see current settings without re-registering anything.
 */
export function useCommandContext(d: CommandDeps) {
  const { store, live, editorRef, fileInputRef, print, clear, playback, projects, settings, updateSettings, replaceSettings, setPanelOpen, setTutorialStep, openOverlay, discoveries } = d;
  const [copyFallback, setCopyFallback] = useState<string | null>(null);

  const copyCode = useCallback(async () => {
    const code = currentCode(editorRef, live);
    try { await navigator.clipboard.writeText(code); print('editor code copied ♡', 'ok'); }
    catch { setCopyFallback(code); print('clipboard unavailable: select the code and press Ctrl+C', 'warn'); }
  }, [print, editorRef, live]);

  const ctxRef = useRef<CommandContext>(null as unknown as CommandContext);
  const session = live.current.session;
  ctxRef.current = {
    print,
    clear,
    run: () => void playback.run(),
    stop: playback.stop,
    restart: () => void playback.restart(),
    newProject: projects.newProject,
    save: projects.save,
    saveAs: projects.saveAs,
    rename: projects.rename,
    open: (q) => {
      if (!q) return projects.showProjectPicker();
      const p = store.resolve(q);
      if (!p) return print(`no project "${q}". type projects to see the list`, 'warn');
      projects.openProject(p.id);
    },
    remove: (q) => {
      if (!q) return print('usage: delete <number or name>', 'warn');
      const p = store.resolve(q);
      if (!p) return print(`no project "${q}"`, 'warn');
      projects.confirmDelete(p.id);
    },
    listProjects: () =>
      store.list().map((p) => ({
        name: p.name,
        updatedAt: p.updatedAt,
        current: session.persisted && p.id === session.project.id,
      })),
    exportProject: projects.exportProject,
    importProject: () => fileInputRef.current?.click(),
    listExamples: () => EXAMPLES.map((e) => ({ id: e.id, title: e.title, level: e.level })),
    loadExample: projects.loadExample,
    engineInfo: () => ({
      current: session.project.engine,
      engines: ENGINES.map((e) => ({ id: e.id, name: e.name, available: e.available, note: e.unavailableReason })),
    }),
    setEngine: (id) => {
      const desc = getEngineDescriptor(id);
      if (!desc) return print(`unknown engine "${id}"`, 'warn');
      if (!desc.available) return print(`${desc.name}: ${desc.unavailableReason}`, 'warn');
      if (desc.id === session.project.engine) return print(`${desc.name} is already the engine for this project`, 'info');
      projects.switchProject(() => live.current.session.loadCode(`${desc.id}-song`, desc.starterCode ?? '', desc.id),
        () => `new ${desc.name} project. ${desc.id === 'sonic-pi' ? 'RUN connects to your separate Sonic Pi 5.0.0 installation.' : 'press RUN to play ♡'}`);
    },
    listThemes: () => availableThemes(settings.customTheme).map((t) => ({ id: t.id, name: t.name, current: t.id === settings.themeId })),
    set: (key, value) => {
      const r = applySettingFromText(settings, key, value);
      if (!r.ok) return print(r.error, 'warn');
      replaceSettings(r.settings);
      if (key.toLowerCase() === 'mode') setPanelOpen(r.settings.beginnerMode);
      print(r.message, 'ok');
    },
    describeSettings: () => [
      `theme       ${settings.themeId}`,
      `fontsize    ${settings.fontSize}`,
      `mode        ${settings.beginnerMode ? 'beginner' : 'advanced'}`,
      `crt         ${settings.crtEffects ? 'on' : 'off'}`,
      `animations  ${settings.animations ? 'on' : 'off'}`,
      `startup     ${settings.startupAnimation ? 'on' : 'off'} (next launch)`,
      `mascot      ${settings.terminalAnimation} (during playback)`,
      `mascotspeed  ${settings.terminalAnimationSpeed}`,
    ],
    tutorial: () => {
      discoveries.record({ type: 'guide' });
      updateSettings({ beginnerMode: true });
      setPanelOpen(true);
      setTutorialStep(0);
      print('tutorial opened on the right. follow the steps ♡', 'ok');
    },
    help: () => {
      discoveries.record({ type: 'guide' });
      print('commands:', 'info');
      print(`keys: ${shortcutLabel(settings.shortcuts.run)} run · ${shortcutLabel(settings.shortcuts.stop)} stop · ${shortcutLabel(settings.shortcuts.save)} save`, 'info');
    },
    customize: () => openOverlay('settings'),
    copyCode: () => void copyCode(),
    pianoRoll: () => openOverlay('piano'),
    pluginManager: () => openOverlay('plugins'),
    sampleManager: () => {
      if (live.current.session.project.engine !== 'strudel') { print('Sample sources are available for Strudel projects.', 'info'); return; }
      openOverlay('samples');
    },
    quit: () => {
      if (!window.desktopApp) { print('quit is available in the desktop app. Save or export, then close this browser tab.', 'info'); return; }
      void window.desktopApp.quit().catch(() => print('Could not close the app. Use the window close button.', 'error'));
    },
    editorText: () => currentCode(editorRef, live),
  };

  const runCommand = useCallback((line: string) => executeCommand(line, ctxRef.current), []);

  const getCompletionData = useCallback(
    (): CompletionData => ({
      themes: availableThemes(settings.customTheme).map((t) => t.id),
      examples: EXAMPLES.map((e) => e.id),
      projects: store.list().map((p) => p.name),
      engines: ENGINES.map((e) => e.id),
    }),
    [store, settings.customTheme],
  );

  /** Header engine selector: same as `engine <id>` without echoing a terminal command. */
  const setEngine = useCallback((id: string) => ctxRef.current.setEngine(id), []);

  return { runCommand, setEngine, getCompletionData, copyCode, copyFallback, closeCopyFallback: () => setCopyFallback(null) };
}
