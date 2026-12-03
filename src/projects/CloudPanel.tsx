import { AppSelect } from '../ui/AppSelect';
import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { downloadJson } from '../ui/download';
import { type SaveSnapshot } from './desktopStorage';
import { useDesktopSaveStatus } from './useDesktopSaveStatus';

export function CloudPanel({ onClose }: { onClose(): void }) {
  const status = useDesktopSaveStatus();
  const [copy, setCopy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [restart, setRestart] = useState(false);
  const apply = async (next: string) => {
    setBusy(true); setError('');
    try { await window.desktopApp!.saves.profile(next, copy); setRestart(true); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  return <Modal title="Save details & recovery" onClose={onClose}>
    <p>{status.pending ? `Saving ${status.pending} change(s)…` : status.error ? 'Files need attention. Export your work before closing.' : 'Desktop files saved.'}</p>
    {status.error && <p role="alert" className="error-text">{status.error}</p>}
    <p>Steam handles upload/download before launch and after exit when Auto-Cloud is configured and enabled. This app cannot verify Steam sync status.</p>
    <p>Saved song code, settings, snippets, sample-source metadata, piano sketches and Steam achievement retry data are included. Recordings, downloaded audio, native Sonic Pi paths and unsaved workspace recovery stay outside Cloud.</p>
    <p>Current profile: <strong>{status.snapshot?.account === 'steam' ? 'Your Steam account' : 'Local saves'}</strong></p>
    {!status.snapshot?.steam.available && <p role="alert">{status.snapshot?.steam.error}</p>}
    {status.snapshot?.steam.available && !status.snapshot.steam.enabled && <p role="alert">Steam Cloud is disabled for this account or app. Saves stay on this computer until Steam Cloud is enabled.</p>}
    {status.snapshot?.steam.available && <label><input type="checkbox" checked={copy} onChange={e => setCopy(e.target.checked)} />Copy local saves into an empty Cloud profile</label>}
    <p>Save your open projects first. A profile change takes effect after closing and reopening the app. Steam selects your account automatically. Existing saves from other accounts are kept separate.</p>
    {restart && <p role="status">Profile saved. Close and reopen MusiCo-3 to apply it; current work stays in the current profile until then.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="dialog-actions">
      <button className="tbtn" disabled={busy || status.pending > 0 || !status.snapshot?.steam.available} onClick={() => void apply('steam')}>[ Use Cloud profile ]</button>
      <button className="tbtn" disabled={busy || status.pending > 0} onClick={() => void apply('local')}>[ Use local profile ]</button>
    </div>
  </Modal>;
}

/** Resolve before mounting the app: automatic workspace writes must not erase alternatives. */
export function SaveConflicts({ snapshot, onResolved }: { snapshot: SaveSnapshot; onResolved(): void }) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const conflict = snapshot.conflicts[index];
  const resolve = async () => {
    setBusy(true);
    try {
      await window.desktopApp!.saves.write(conflict.key, conflict.choices[choice].value, true);
      if (index + 1 === snapshot.conflicts.length) onResolved();
      else { setIndex(index + 1); setChoice(0); }
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  };
  const download = () => {
    downloadJson(JSON.stringify(snapshot.conflicts, null, 2), 'musico-save-conflicts.json');
  };
  return <main className="frame" style={{ maxWidth: 900, margin: '2rem auto', padding: '1rem' }}>
    <h1>♡ keep your experiments</h1>
    <p>Two computers edited the same collection independently. Both versions were kept. Choose which collection to load; export all alternatives first if you want to combine their songs later. Nothing runs automatically.</p>
    <h2>{conflict.key} ({index + 1}/{snapshot.conflicts.length})</h2>
    <AppSelect label="Save version" value={choice} onValueChange={value => setChoice(Number(value))}>
      {conflict.choices.map((c, i) => <option key={i} value={i}>{new Date(c.time).toLocaleString()} · device {c.device}</option>)}
    </AppSelect>
    <textarea aria-label="Conflicting saved data" readOnly rows={15} value={conflict.choices[choice].value ?? '(Deleted on this computer)'} style={{ width: '100%' }} />
    <p>The selected version becomes a new revision. Other device files and local backups are preserved.</p>
    {error && <p role="alert">{error}</p>}
    <button className="tbtn" onClick={download}>[ Export all alternatives ]</button>
    <button className="tbtn" disabled={busy} onClick={() => void resolve()}>[ Use selected version ]</button>
  </main>;
}
