import { useCallback, useEffect, useRef, useState } from 'react';
import type { Discoveries } from './model';

export function useSteamAchievements(state: Discoveries) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(0);
  const current = useRef(state);
  current.current = state;
  const signature = JSON.stringify([Object.keys(state.unlocked).sort(), state.flags, state.sounds, state.snippets, Math.floor(state.activeMs / 60_000)]);
  const active = useRef(false);
  const sync = useCallback(async () => {
    const api = window.desktopApp?.achievements;
    if (!api || active.current) return;
    active.current = true; setBusy(true);
    try {
      const result = await api.sync();
      setAccepted(result.accepted.length);
      setError(result.error ?? (Object.keys(current.current.unlocked).some(id => !result.accepted.includes(id)) ? 'Progress has not reached Steam yet. Check local save errors and retry.' : null));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { active.current = false; setBusy(false); }
  }, []);
  useEffect(() => { void sync(); }, [signature, sync]);
  useEffect(() => {
    if (!error || !window.desktopApp?.achievements) return;
    const timer = window.setInterval(() => { void sync(); }, 30_000);
    return () => clearInterval(timer);
  }, [error, sync]);
  return { available: !!window.desktopApp?.achievements, busy, error, accepted, retry: () => { void sync(); } };
}
