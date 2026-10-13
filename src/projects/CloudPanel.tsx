import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { saveStatus, type SaveSnapshot } from './desktopStorage';

export function CloudPanel({ onClose }: { onClose(): void }) {
  const [status, setStatus] = useState(saveStatus);
  const [account, setAccount] = useState(status.snapshot?.account === 'local' ? '' : status.snapshot?.account ?? '');
  const [copy, setCopy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [restart, setRestart] = useState(false);
  useEffect(() => {
    const update = () => setStatus(saveStatus());
    window.addEventListener('desktop-save-status', update);
    return () => window.removeEventListener('desktop-save-status', update);
  }, []);
  const apply = async (next: string) => {
    setBusy(true); setError('');
    try { await window.desktopApp!.saves.profile(next, copy); setRestart(true); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  return <Modal title="♡ desktop saves / Steam Cloud" onClose={onClose}>
    <p>{status.pending ? `Saving ${status.pending} change(s)…` : status.error ? 'Files need attention. Export your work before closing.' : 'Desktop files saved.'}</p>
    {status.error && <p role="alert" className="error-text">{status.error}</p>}
    <p>Steam handles upload/download before launch and after exit when Auto-Cloud is configured and enabled. This app cannot verify Steam sync status.</p>
    <p>Saved song code, settings, snippets, sample-source metadata, piano sketches and Discoveries are included. Recordings, downloaded audio, native Sonic Pi paths and unsaved workspace recovery stay outside Cloud.</p>
    <p>Current profile: <strong>{status.snapshot?.account ?? 'unavailable'}</strong></p>
    <p className="muted" style={{ overflowWrap: 'anywhere' }}>Save folder: {status.snapshot?.directory}</p>
    <label>Your SteamID64 (17 digits, public ID—not your login or password)
      <input data-testid="cloud-account" value={account} onChange={e => setAccount(e.target.value.trim())} maxLength={17} />
    </label>
    <p>Use the same ID on both PCs, belonging to the Steam account launching the app. Profiles are separate; the app does not authenticate ownership of this ID.</p>
    {status.snapshot?.account === 'local' && <label><input type="checkbox" checked={copy} onChange={e => setCopy(e.target.checked)} />Copy local saves into an empty Cloud profile</label>}
    <p>Save your open projects first. A profile change takes effect after closing and reopening the app. Steamworks must use the matching account path; setup is documented in docs/STEAM_CLOUD.md.</p>
    {restart && <p role="status">Profile saved. Close and reopen MusiCo-3 to apply it; current work stays in the current profile until then.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="dialog-actions">
      <button className="tbtn" disabled={busy || status.pending > 0 || !/^765\d{14}$/.test(account)} onClick={() => void apply(account)}>[ Use Cloud profile ]</button>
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
    const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot.conflicts, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'musico-save-conflicts.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <main className="frame" style={{ maxWidth: 900, margin: '2rem auto', padding: '1rem' }}>
    <h1>♡ keep your experiments</h1>
    <p>Two computers edited the same collection independently. Both versions were kept. Choose which collection to load; export all alternatives first if you want to combine their songs later. Nothing runs automatically.</p>
    <h2>{conflict.key} ({index + 1}/{snapshot.conflicts.length})</h2>
    <select aria-label="Save version" value={choice} onChange={e => setChoice(Number(e.target.value))}>
      {conflict.choices.map((c, i) => <option key={i} value={i}>{new Date(c.time).toLocaleString()} · device {c.device}</option>)}
    </select>
    <textarea aria-label="Conflicting saved data" readOnly rows={15} value={conflict.choices[choice].value ?? '(Deleted on this computer)'} style={{ width: '100%' }} />
    <p>The selected version becomes a new revision. Other device files and local backups are preserved.</p>
    {error && <p role="alert">{error}</p>}
    <button className="tbtn" onClick={download}>[ Export all alternatives ]</button>
    <button className="tbtn" disabled={busy} onClick={() => void resolve()}>[ Use selected version ]</button>
  </main>;
}
