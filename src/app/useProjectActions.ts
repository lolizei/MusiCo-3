import { useCallback, type MutableRefObject } from 'react';
import { isZdjTrack } from '../achievements/trackName';
import type { MusicMilestones } from '../achievements/musicMilestones';
import type { useDiscoveries } from '../achievements/useDiscoveries';
import type { useEngine } from '../engines/useEngine';
import { EXAMPLES, getExample } from '../projects/examples';
import { ProjectError, validateName, type Project, type ProjectStore } from '../projects/store';
import { tabDirty } from '../projects/tabs';
import { downloadJson } from '../ui/download';
import { currentCode, type EditorRef, type LiveRef, type OpenDialog, type Print } from './appTypes';

const MAX_IMPORT_BYTES = 1_000_000;

interface ProjectDeps {
  store: ProjectStore;
  live: LiveRef;
  editorRef: EditorRef;
  engine: ReturnType<typeof useEngine>;
  print: Print;
  openDialog: OpenDialog;
  discoveries: ReturnType<typeof useDiscoveries>;
  milestones: MusicMilestones;
  playedCode: MutableRefObject<string | null>;
}

/** Project and tab operations. Switching projects always stops playback first. */
export function useProjectActions(d: ProjectDeps) {
  const { store, live, editorRef, engine, print, openDialog, discoveries, milestones, playedCode } = d;

  const withErrors = useCallback(
    (fn: () => void) => {
      try {
        fn();
      } catch (err) {
        print(err instanceof ProjectError ? err.message : `unexpected error: ${(err as Error).message}`, 'error');
      }
    },
    [print],
  );

  const showInEditor = useCallback(() => {
    editorRef.current?.markError(null);
    editorRef.current?.focus();
  }, [editorRef]);

  /** Runs `action` right away, or after confirmation when there are unsaved changes. */
  const guardUnsaved = useCallback(
    (action: () => void) => {
      const s = live.current.session;
      if (!s.dirty) return action();
      openDialog({
        type: 'confirm',
        title: 'unsaved changes',
        message: `"${s.project.name}" has changes that are not saved. Continue and lose them?`,
        confirmLabel: 'discard changes',
        cancelLabel: 'keep editing',
        danger: true,
        onConfirm: action,
      });
    },
    [openDialog, live],
  );

  const switchProject = useCallback(
    (load: () => Project, message: (p: Project) => string, preserve = false) => {
      const apply = () =>
        withErrors(() => {
          engine.stop();
          const p = load();
          showInEditor();
          print(message(p), 'ok');
        });
      if (preserve) apply(); else guardUnsaved(apply);
    },
    [guardUnsaved, withErrors, engine, showInEditor, print],
  );

  const newProject = useCallback(
    (name?: string) => switchProject(() => live.current.session.newProject(name), (p) => `new tab: ${p.name}.beat`, true),
    [switchProject, live],
  );

  const askName = useCallback(
    (title: string, initial: string, confirmLabel: string, apply: (name: string) => void) =>
      openDialog({
        type: 'prompt',
        title,
        message: 'project name',
        initial,
        confirmLabel,
        onSubmit: (value) => {
          const err = validateName(value);
          if (err) return err;
          try {
            apply(value.trim());
            return null;
          } catch (e) {
            return (e as Error).message;
          }
        },
      }),
    [openDialog],
  );

  const recordSong = useCallback((code: string) => {
    if (code.trim() && playedCode.current === code) discoveries.record({ type: 'song' });
  }, [playedCode, discoveries]);

  const recordTrackName = useCallback((p: Project) => {
    if (isZdjTrack(p)) discoveries.record({ type: 'zdj' });
  }, [discoveries]);

  const save = useCallback(() => {
    const code = currentCode(editorRef, live);
    const s = live.current.session;
    if (!s.persisted) {
      askName('save project', store.uniqueName(s.project.name), 'save', (name) => {
        const p = s.save(code, name);
        milestones.saved(p);
        recordTrackName(p);
        recordSong(code);
        print(`saved ${p.name}.beat ♡`, 'ok');
      });
      return;
    }
    withErrors(() => {
      const p = s.save(code);
      milestones.saved(p);
      recordTrackName(p);
      recordSong(code);
      print(`saved ${p.name}.beat ♡`, 'ok');
    });
  }, [askName, store, withErrors, print, editorRef, live, milestones, recordSong, recordTrackName]);

  const saveAs = useCallback(
    (name?: string) => {
      const code = currentCode(editorRef, live);
      const apply = (n: string) => {
        engine.stop();
        const p = live.current.session.saveAs(n, code);
        recordTrackName(p);
        recordSong(code);
        print(`saved a copy as ${p.name}.beat ♡`, 'ok');
      };
      if (name) withErrors(() => apply(name));
      else askName('save as', store.uniqueName(`${live.current.session.project.name}-copy`), 'save copy', apply);
    },
    [askName, store, withErrors, print, engine, editorRef, live, recordSong, recordTrackName],
  );

  const rename = useCallback(
    (name?: string) => {
      const apply = (n: string) => {
        const p = live.current.session.rename(n);
        // Renaming an unsaved draft does not qualify. Read the persisted version.
        if (live.current.session.persisted) {
          const saved = store.get(p.id);
          if (saved) recordTrackName(saved);
        }
        print(`renamed to ${p.name}.beat`, 'ok');
      };
      if (name) withErrors(() => apply(name));
      else askName('rename project', live.current.session.project.name, 'rename', apply);
    },
    [askName, withErrors, print, live, store, recordTrackName],
  );

  const openProject = useCallback(
    (id: string) => {
      const s = live.current.session;
      if (s.persisted && s.project.id === id) {
        print(`${s.project.name}.beat is already open`, 'info');
        return;
      }
      switchProject(() => { const p = s.open(id); milestones.openedProject(p); return p; }, (p) => `opened ${p.name}.beat`, true);
    },
    [switchProject, print, live, milestones],
  );

  const selectTab = useCallback((id: string) => {
    if (id === live.current.session.activeId) return;
    withErrors(() => {
      engine.stop();
      const p = live.current.session.select(id);
      print(`switched to ${p.name}.beat. Press RUN to play.`, 'info');
    });
  }, [withErrors, engine, print, live]);

  const closeProjectTab = useCallback((id: string) => {
    const tab = live.current.session.tabs.find(t => t.project.id === id);
    if (!tab) return;
    const close = () => withErrors(() => {
      if (live.current.session.activeId === id) engine.stop();
      if (tab.persisted && !tabDirty(tab)) { const saved = store.get(id); if (saved) milestones.closedProject(saved); }
      live.current.session.close(id);
    });
    if (tabDirty(tab) || !tab.persisted) openDialog({
      type: 'confirm', title: 'close tab?', message: `Close "${tab.project.name}" and discard its unsaved work? Save or export first to keep it.`,
      confirmLabel: 'close and discard', cancelLabel: 'keep editing', danger: true, onConfirm: close,
    });
    else close();
  }, [withErrors, engine, openDialog, live, store, milestones]);

  const cycleTab = useCallback((direction: number) => {
    const s = live.current.session;
    const index = s.tabs.findIndex(t => t.project.id === s.activeId);
    selectTab(s.tabs[(index + direction + s.tabs.length) % s.tabs.length].project.id);
  }, [live, selectTab]);

  const confirmDelete = useCallback(
    (id: string) => {
      const p = store.get(id);
      if (!p) return print('that project no longer exists', 'warn');
      openDialog({
        type: 'confirm',
        title: 'delete project',
        message: `Delete "${p.name}" forever? This cannot be undone. Use export first if you want a backup.`,
        confirmLabel: 'delete forever',
        danger: true,
        onConfirm: () =>
          withErrors(() => {
            const wasOpen = live.current.session.remove(id);
            print(`deleted ${p.name}.beat`, 'ok');
            if (wasOpen) {
              engine.stop();
              const fresh = live.current.session.newProject();
              showInEditor();
              print(`that was the open project, so here is a new one: ${fresh.name}.beat`, 'info');
            }
          }),
      });
    },
    [store, openDialog, withErrors, print, engine, showInEditor, live],
  );

  const showProjectPicker = useCallback(() => {
    openDialog({
      type: 'picker',
      title: 'open project',
      empty: 'No saved projects yet. Press SAVE to save the one you are working on.',
      items: store.list().map((p) => ({ id: p.id, label: p.name, detail: new Date(p.updatedAt).toLocaleString() })),
      onSelect: openProject,
      deleteLabel: 'delete…',
      onDelete: confirmDelete,
    });
  }, [openDialog, store, openProject, confirmDelete]);

  const loadExample = useCallback(
    (query?: string) => {
      if (!query) {
        openDialog({
          type: 'picker',
          title: 'examples',
          empty: 'No examples available.',
          items: EXAMPLES.map((e) => ({ id: e.id, label: `${'♪'.repeat(e.level)} ${e.title}`, detail: e.description })),
          onSelect: (id) => loadExample(id),
        });
        return;
      }
      const ex = getExample(query);
      if (!ex) return print(`no example "${query}". type examples to see the list`, 'warn');
      switchProject(() => live.current.session.loadExample(ex), () => `loaded example: ${ex.title}. press RUN to hear it ♡`);
    },
    [openDialog, print, switchProject, live],
  );

  const tryCode = useCallback(
    (title: string, code: string) =>
      switchProject(() => live.current.session.loadCode(title, code, live.current.session.project.engine), () => 'loaded into the editor. press RUN to hear it ♡'),
    [switchProject, live],
  );

  /** Opens generated code in a new tab of the given engine, keeping existing tabs intact. */
  const openGenerated = useCallback(
    (name: string, code: string, engineId: string, message: string, onCreated?: (p: Project) => void) =>
      switchProject(() => { const p = live.current.session.newFromCode(name, code, engineId); onCreated?.(p); return p; }, () => message, true),
    [switchProject, live],
  );

  const exportProject = useCallback(() => {
    withErrors(() => {
      const s = live.current.session;
      const text = store.exportProject({ ...s.project, code: currentCode(editorRef, live) });
      const fileName = `${s.project.name.replace(/[^\w\-♡ ]+/g, '_')}.beat.json`;
      downloadJson(text, fileName);
      print(`exported ${fileName}`, 'ok');
    });
  }, [store, withErrors, print, editorRef, live]);

  const importFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (file.size > MAX_IMPORT_BYTES) return print('that file is too big to be a BEAT.EXE project', 'error');
      try {
        const text = await file.text();
        switchProject(() => live.current.session.importText(text), (p) => `imported ${p.name}.beat ♡`, true);
      } catch (err) { print(`Could not read that project file: ${err instanceof Error ? err.message : 'unknown error'}`, 'error'); }
    },
    [print, switchProject, live],
  );

  return {
    withErrors, guardUnsaved, switchProject, newProject, save, saveAs, rename, openProject, selectTab, closeProjectTab,
    cycleTab, confirmDelete, showProjectPicker, loadExample, tryCode, openGenerated, exportProject, importFile,
  };
}
export type ProjectActions = ReturnType<typeof useProjectActions>;
