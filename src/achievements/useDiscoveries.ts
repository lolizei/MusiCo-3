import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyValueStore } from '../projects/store';
import { activeElapsed, discover, loadDiscoveries, saveDiscoveries, type DiscoveryEvent } from './model';

export function useDiscoveries(kv: KeyValueStore) {
  const [state, setState] = useState(() => loadDiscoveries(kv));
  const current = useRef(state);
  const [saved, setSaved] = useState(true);
  const [celebration, setCelebration] = useState<string | null>(null);
  const record = useCallback((event: DiscoveryEvent) => {
    const result = discover(current.current, event, Date.now());
    if (JSON.stringify(result.state) === JSON.stringify(current.current)) return;
    current.current = result.state;
    setState(result.state);
    setSaved(saveDiscoveries(kv, result.state));
    if (result.earned.length && result.state.celebrations) setCelebration(result.earned.at(-1)!);
  }, [kv]);
  const celebrations = (enabled: boolean) => {
    current.current = { ...current.current, celebrations: enabled };
    setState(current.current); setSaved(saveDiscoveries(kv, current.current));
    if (!enabled) setCelebration(null);
  };
  useEffect(() => {
    if (!celebration) return;
    const timer = window.setTimeout(() => setCelebration(null), 8000);
    return () => clearTimeout(timer);
  }, [celebration]);
  useEffect(() => {
    let last = performance.now(), input = Number.NEGATIVE_INFINITY;
    const resetClock = () => { last = performance.now(); };
    const activity = () => { input = performance.now(); };
    const tick = () => {
      const now = performance.now();
      const ms = activeElapsed(now - last, now - input, !document.hidden, document.hasFocus());
      last = now;
      if (ms) record({ type: 'active', ms });
    };
    window.addEventListener('keydown', activity, { passive: true });
    window.addEventListener('pointerdown', activity, { passive: true });
    window.addEventListener('pagehide', tick);
    document.addEventListener('visibilitychange', resetClock);
    window.addEventListener('focus', resetClock);
    window.addEventListener('blur', resetClock);
    const timer = window.setInterval(tick, 15_000);
    return () => {
      clearInterval(timer); window.removeEventListener('keydown', activity);
      window.removeEventListener('pointerdown', activity); window.removeEventListener('pagehide', tick);
      document.removeEventListener('visibilitychange', resetClock);
      window.removeEventListener('focus', resetClock); window.removeEventListener('blur', resetClock);
    };
  }, [record]);
  return { state, record, saved, celebrations, celebration, dismiss: () => setCelebration(null) };
}
