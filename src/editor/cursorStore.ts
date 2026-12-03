import { useSyncExternalStore } from 'react';

/** Editor cursor position for the status bar, outside React state so moving
 * the cursor re-renders only the component that shows it. */
export interface CursorPosition { line: number; column: number }

let position: CursorPosition = { line: 1, column: 1 };
const listeners = new Set<() => void>();

export function setCursorPosition(line: number, column: number): void {
  if (position.line === line && position.column === column) return;
  position = { line, column };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => position;

export const useCursorPosition = (): CursorPosition => useSyncExternalStore(subscribe, snapshot, snapshot);
