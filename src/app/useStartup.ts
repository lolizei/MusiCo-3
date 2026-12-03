import { useEffect, useRef } from 'react';
import { getEngineDescriptor } from '../engines/registry';
import { EXTENSION_ISSUES } from '../engines/loadExtensions';
import { PLUGIN_ISSUES, pluginHost } from '../plugins/host';
import { BOOT_BANNER } from '../ui/ascii';
import type { EditorRef, LiveRef, OpenDialog, Print } from './appTypes';

/** Boot banner, storage/extension warnings and the one-time draft recovery prompt. */
export function useStartup(live: LiveRef, editorRef: EditorRef, print: Print, openDialog: OpenDialog, storagePersistent: boolean) {
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return; // StrictMode runs effects twice in development
    booted.current = true;
    const session = live.current.session;
    print(BOOT_BANNER, 'art');
    print('SYSTEM BOOT COMPLETE...', 'info');
    print(`AUDIO ENGINE: ${getEngineDescriptor(session.project.engine)?.name.toUpperCase() ?? session.project.engine}`, 'info');
    print('press RUN to play · type help for commands', 'ok');
    for (const issue of EXTENSION_ISSUES) print(`Engine extension skipped (${issue.file}): ${issue.message}`, 'warn');
    for (const issue of PLUGIN_ISSUES.filter(i => !i.plugin.startsWith('source.engine.'))) print(`Plugin ${issue.plugin}: ${issue.message}`, 'warn');
    if (!storagePersistent) {
      print('browser storage is blocked, so saved projects will vanish on reload. use export to keep your work.', 'warn');
    }
    const draft = session.pendingDraft;
    if (draft) {
      openDialog({
        type: 'confirm',
        title: 'recover work?',
        message: `Found unsaved changes in ${session.recoveryCount} tab(s), including "${draft.name}". Restore all of them?`,
        confirmLabel: 'restore',
        cancelLabel: 'discard',
        onConfirm: () => {
          const restored = live.current.session.resolveDraft(true);
          // Compare with the tab that was active at boot, as before the split.
          if (restored && restored.id === session.activeId) editorRef.current?.setCode(restored.code);
          editorRef.current?.markError(null);
          editorRef.current?.focus();
          print(`restored unsaved work for ${draft.name}. press SAVE to save it`, 'ok');
        },
        onCancel: () => live.current.session.resolveDraft(false),
      });
    }
  }, [live, editorRef, print, openDialog, storagePersistent]);

  // Plugins withdrawn at runtime (e.g. a throwing view) are reported once each.
  useEffect(() => {
    let shown = PLUGIN_ISSUES.length;
    return pluginHost.subscribe(() => {
      for (const issue of PLUGIN_ISSUES.slice(shown)) print(`Plugin ${issue.plugin} was switched off: ${issue.message}`, 'warn');
      shown = PLUGIN_ISSUES.length;
    });
  }, [print]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!live.current.session.anyDirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [live]);
}
