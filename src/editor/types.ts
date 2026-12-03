export interface CodeEditorHandle {
  getCode(): string;
  /** Replaces the whole document and resets undo history. */
  setCode(code: string): void;
  /** Replaces the whole document as one undoable edit (Ctrl+Z brings the old text back). */
  replaceDocument(code: string): void;
  /** Undoable syntax-aware insertion; false asks the caller to open a separate tab. */
  insertSnippet(text: string): boolean;
  /** Inserts setup before the song without resetting undo history. */
  prependSnippet(text: string): void;
  focus(): void;
  /** Highlights a 1-based line as an error, or clears it with null. */
  markError(line: number | null): void;
}

/** Shared-editing binding supplied by Duo; it replaces the editor's own undo history. */
export interface EditorCollaboration { extensions: import('@codemirror/state').Extension[] }

export interface CodeEditorProps {
  collaboration?: EditorCollaboration;
  inlineVisuals?: boolean;
  getInlineAnalyser?: (id: string) => AnalyserNode | null;
  inlineControls?: boolean;
  getInlineRuntime?: () => import("./inline/runtime").InlineRuntime | null;
  playbackFrame?: () => import('./playback/timing').PlaybackFrame | null;
  playbackHighlighting?: boolean;
  initialCode: string;
  sessionId?: string;
  openSessionIds?: string[];
  language?: 'javascript' | 'ruby';
  onChange(code: string): void;
  onRun(): void;
  onStop(): void;
  onCursor?(line: number, column: number): void;
}
