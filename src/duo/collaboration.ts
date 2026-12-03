import { Prec } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next';
import type { EditorCollaboration } from '../editor/types';
import type { DuoSession } from './session';

/** CodeMirror binding for a Duo session. Lives with Duo so Yjs stays out of the main editor bundle. */
export function duoCollaboration(session: DuoSession): EditorCollaboration {
  return { extensions: [yCollab(session.text, session.provider.awareness), Prec.highest(keymap.of(yUndoManagerKeymap))] };
}
