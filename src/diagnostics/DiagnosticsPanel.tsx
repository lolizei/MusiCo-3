import { useState } from 'react';
import type { useSteamAchievements } from '../achievements/useSteamAchievements';
import { saveStatus } from '../projects/desktopStorage';
import { formatDiagnostics } from './report';

export function DiagnosticsPanel({ engine, steam }: { engine: string; steam?: ReturnType<typeof useSteamAchievements> }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const copy = async () => {
    setBusy(true); setMessage('');
    try {
      let metadata;
      try { metadata = await window.desktopApp?.diagnostics(); } catch { /* unknown, never copy native errors */ }
      const report = formatDiagnostics({ metadata, desktop: !!window.desktopApp, engine, save: saveStatus(), achievements: steam });
      await navigator.clipboard.writeText(report);
      setMessage('Diagnostics copied. No code, file contents, identifiers or paths are included.');
    } catch { setMessage('Clipboard unavailable. Nothing was copied; allow clipboard access and try again.'); }
    finally { setBusy(false); }
  };
  return <fieldset className="settings-group"><legend>Diagnostics</legend>
    <p>Copy build, system and status information plus recent error categories. No personal data or file contents. Nothing is uploaded. Steam upload/download status remains unknown.</p>
    <button className="tbtn" disabled={busy} onClick={() => void copy()}>[Copy diagnostics]</button>
    <p role="status" data-testid="diagnostics-result">{message}</p>
  </fieldset>;
}
