import { useEffect, useState } from 'react';
import { saveStatus, type SaveStatus } from './desktopStorage';

const EVENT = 'desktop-save-status';

/** Current native save queue status; re-renders only when the queue reports a change. */
export function useDesktopSaveStatus(): SaveStatus {
  const [status, setStatus] = useState(saveStatus);
  useEffect(() => {
    const update = () => setStatus(saveStatus());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return status;
}

/** Resolves once accepted native writes have been flushed, or rejects on failure/timeout. */
export function waitForDesktopSave(timeoutMs = 10_000): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const check = () => {
      const state = saveStatus();
      if (state.pending) return;
      window.removeEventListener(EVENT, check);
      clearTimeout(timeout);
      if (state.error) reject(new Error(state.error)); else resolve();
    };
    const timeout = setTimeout(() => {
      window.removeEventListener(EVENT, check);
      reject(new Error('Disk write is still pending; check Settings save status.'));
    }, timeoutMs);
    window.addEventListener(EVENT, check);
    check();
  });
}
