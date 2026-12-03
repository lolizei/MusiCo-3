import { useCallback } from 'react';
import { recordDiagnosticError } from '../diagnostics/report';
import { isResourceFailure } from '../engines/diagnostics';
import { explainError } from '../engines/explain';
import { STRUDEL_NAMES } from '../engines/strudel/functions';
import type { EngineDiagnostic } from '../engines/types';
import type { EditorRef, LiveRef, Print } from './appTypes';

/** Explains engine errors in the terminal (friendly in beginner mode) and marks the line. */
export function useErrorReporter(print: Print, live: LiveRef, editorRef: EditorRef, onSampleIssue: () => void) {
  return useCallback(
    (diag: EngineDiagnostic, whilePlaying = false) => {
      if (diag.kind === 'resource' || diag.kind === 'sound' || isResourceFailure(diag.message)) onSampleIssue();
      recordDiagnosticError(diag.message);
      const ex = live.current.session.project.engine === 'sonic-pi'
        ? { headline: `Sonic Pi error${diag.line ? ` on line ${diag.line}` : ''}`, line: diag.line, technical: diag.message, details: ['Check the Ruby code and the Sonic Pi connection.'] }
        : explainError(diag, STRUDEL_NAMES);
      if (live.current.settings.beginnerMode) {
        print(whilePlaying ? 'ERROR WHILE PLAYING :(' : 'ERROR DETECTED :(', 'error');
        print(ex.headline, 'error');
        ex.details.forEach((d) => print(`  ${d}`, 'warn'));
        print(`  technical: ${ex.technical}`, 'info');
        print('  need help? open HELP ♡', 'info');
      } else {
        print(`error${ex.line ? ` (line ${ex.line})` : ''}: ${ex.technical}`, 'error');
      }
      if (ex.line) editorRef.current?.markError(ex.line);
    },
    [print, live, editorRef, onSampleIssue],
  );
}
