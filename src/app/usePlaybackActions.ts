import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { MusicMilestones } from '../achievements/musicMilestones';
import type { useDiscoveries } from '../achievements/useDiscoveries';
import { isResourceFailure } from '../engines/diagnostics';
import type { EngineDiagnostic } from '../engines/types';
import type { useEngine } from '../engines/useEngine';
import { shortcutLabel } from '../settings/shortcuts';
import { useSnippetPreview } from '../tutorials/useSnippetPreview';
import type { PlaybackNotice } from '../ui/PlaybackFeedback';
import { currentCode, type EditorRef, type LiveRef, type Print } from './appTypes';

type Engine = ReturnType<typeof useEngine>;
type Discoveries = ReturnType<typeof useDiscoveries>;
export type PreviewDiscovery = { type: 'snippet'; id: string } | { type: 'math' } | null;

interface PlaybackDeps {
  engine: Engine;
  live: LiveRef;
  editorRef: EditorRef;
  print: Print;
  printError: (diag: EngineDiagnostic, whilePlaying?: boolean) => void;
  discoveries: Discoveries;
  milestones: MusicMilestones;
  /** Last code that played successfully, and the last code made by the Piano Roll. */
  playedCode: MutableRefObject<string | null>;
  pianoCode: MutableRefObject<string | null>;
  onSampleIssue: (issue: boolean) => void;
}

/** RUN / STOP / RESTART and snippet previews. All share the one engine singleton. */
export function usePlaybackActions(d: PlaybackDeps) {
  const { engine, live, editorRef, print, printError, discoveries, milestones, playedCode, pianoCode, onSampleIssue } = d;
  const [noteLabel, setNoteLabel] = useState('');
  const [playbackNotice, setPlaybackNotice] = useState<PlaybackNotice | null>(null);
  const previewDiscovery = useRef<PreviewDiscovery>(null);

  const audition = useSnippetPreview(live.current.session.activeId, engine, (title, result) => {
    if (result.ok) { setNoteLabel(`preview: ${title}`); print(`♫ preview: ${title}. Editor unchanged; STOP silences it, RUN plays your song.`, 'ok'); }
    else {
      if (result.error.kind === 'resource' || result.error.kind === 'sound' || isResourceFailure(result.error.message)) onSampleIssue(true);
      // Preview errors belong to snippet code, not the editor's line numbers.
      print(`Preview failed: ${result.error.message}`, 'error');
    }
  });
  const cancelPreview = useRef(audition.cancel);
  cancelPreview.current = audition.cancel;

  useEffect(() => {
    const event = previewDiscovery.current;
    if (!event || !audition.title || engine.state !== 'playing') return;
    const timer = window.setTimeout(() => {
      if (engine.isPlaying()) discoveries.record(event);
    }, 2000);
    return () => clearTimeout(timer);
  }, [audition.title, audition.revision, engine.state, engine.isPlaying, discoveries.record]);

  const run = useCallback(async () => {
    if (!engine.available) {
      print(engine.descriptor?.unavailableReason ?? 'this engine is not available', 'warn');
      return;
    }
    const code = currentCode(editorRef, live);
    cancelPreview.current();
    const tabId = live.current.session.activeId;
    editorRef.current?.markError(null);
    const wasPlaying = engine.isPlaying();
    onSampleIssue(false);
    const ticket = milestones.beginRun(tabId, code);
    const res = await engine.run(code);
    if (res.ok) milestones.acceptRun(ticket, engine.getPlaybackFrame());
    else milestones.cancel();
    if (live.current.session.activeId !== tabId) return;
    setPlaybackNotice(previous => ({ kind: res.ok ? 'run' : 'error', serial: (previous?.serial ?? 0) + 1 }));
    if (res.ok) {
      if (code.trim()) {
        playedCode.current = code;
        if (live.current.session.persisted && live.current.session.project.code === code) discoveries.record({ type: 'song' });
        if (pianoCode.current === code) discoveries.record({ type: 'piano' });
      }
      setNoteLabel(live.current.session.project.name);
      print(wasPlaying ? engine.descriptor?.capabilities.liveUpdate
        ? '↻ updated: your changes are applied without restarting playback'
        : `↻ replaced the previous music (${shortcutLabel(live.current.settings.shortcuts.stop)} to stop)`
        : `▶ playing ♡  (${shortcutLabel(live.current.settings.shortcuts.stop)} to stop)`, 'ok');
    } else {
      printError(res.error);
      if (wasPlaying && engine.isPlaying()) print('the previous version keeps playing until you fix it or press stop', 'info');
    }
  }, [engine, print, printError, editorRef, live, milestones, discoveries, playedCode, pianoCode, onSampleIssue]);

  const stop = useCallback(() => {
    setPlaybackNotice(previous => ({ kind: 'stop', serial: (previous?.serial ?? 0) + 1 }));
    const wasPlaying = engine.isPlaying();
    cancelPreview.current();
    if (!wasPlaying) {
      engine.stop(); // harmless; also silences anything left over
      print('nothing is playing', 'info');
      return;
    }
    engine.stop();
    print('■ stopped', 'ok');
  }, [engine, print]);

  const restart = useCallback(async () => {
    engine.stop();
    await run();
  }, [engine, run]);

  const preview = useCallback((title: string, code: string, discovery: PreviewDiscovery) => {
    previewDiscovery.current = discovery;
    void audition.preview(title, code);
  }, [audition]);

  const updatePreview = useCallback((title: string, code: string) => { void audition.update(title, code); }, [audition]);

  return { run, stop, restart, preview, updatePreview, previewTitle: audition.title, noteLabel, playbackNotice };
}
