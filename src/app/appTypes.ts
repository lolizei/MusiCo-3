import type { MutableRefObject, RefObject } from 'react';
import type { CodeEditorHandle } from '../editor/CodeEditor';
import type { ProjectSession } from '../projects/useProjectSession';
import type { Settings } from '../settings/settings';
import type { LineKind } from '../terminal/commands';
import type { DialogSpec } from '../ui/Dialog';

/** Latest session/settings for callbacks that must not go stale between renders. */
export interface LiveState { session: ProjectSession; settings: Settings }
export type LiveRef = MutableRefObject<LiveState>;
export type Print = (text: string, kind?: LineKind) => void;
export type EditorRef = RefObject<CodeEditorHandle | null>;
export type OpenDialog = (spec: DialogSpec) => void;

/** Panels that cover the workspace. Only one is open at a time. */
export type Overlay = 'duo' | 'palette' | 'settings' | 'piano' | 'soundMath' | 'samples' | 'cloud' | 'plugins';

/** Current editor text: the live editor if mounted, else the session's latest copy. */
export const currentCode = (editorRef: EditorRef, live: LiveRef) => editorRef.current?.getCode() ?? live.current.session.code;
