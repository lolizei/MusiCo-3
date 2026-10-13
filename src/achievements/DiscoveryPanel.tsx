import { Modal } from '../ui/Modal';
import { BADGES, STARTER_SOUNDS, type Discoveries } from './model';

export function DiscoveryPanel({ state, persistent, onClose, onCelebrations }: {
  state: Discoveries; persistent: boolean; onClose(): void; onCelebrations(enabled: boolean): void;
}) {
  return <Modal title="♡ discoveries" onClose={onClose}>
    <p>Little rewards for following your curiosity. Every tool and sound is already yours. No streaks, deadlines or locked features.</p>
    <p className="hint">Saved on this device/profile. Steam achievements are not connected in this build.</p>
    {!persistent && <p role="alert">Progress cannot be saved reliably in this session.</p>}
    <label><input type="checkbox" checked={state.celebrations} onChange={e => onCelebrations(e.target.checked)} /> Show quiet badge celebrations</label>
    <p className="hint">Starter sounds: {STARTER_SOUNDS.join(', ')}. Imported sounds do not change this collection. Active time pauses when hidden, unfocused, idle for two minutes, or asleep.</p>
    <div className="discovery-grid">
      {BADGES.map(badge => {
        const earned = state.unlocked[badge.id] !== undefined;
        const value = Math.min(badge.goal, badge.value(state));
        return <article key={badge.id} className={`discovery-card ${earned ? 'earned' : ''}`} data-testid={`badge-${badge.id}`}>
          <h3><span aria-hidden="true">{badge.icon}</span> {badge.title}</h3>
          <p>{badge.description}</p>
          <progress max={badge.goal} value={value} aria-label={`${badge.title} progress`} />
          <p className="hint">{earned ? `Discovered · ${new Date(state.unlocked[badge.id]).toLocaleDateString()}` : badge.id.startsWith('HOURS_') ? `${(value / 3_600_000).toFixed(1)} / ${badge.goal / 3_600_000} hours` : `${value} / ${badge.goal}`}</p>
        </article>;
      })}
    </div>
  </Modal>;
}

export function DiscoveryCelebration({ id, onDismiss }: { id: string | null; onDismiss(): void }) {
  const badge = BADGES.find(b => b.id === id);
  if (!badge) return null;
  return <div className="discovery-toast" data-testid="discovery-toast">
    <div role="status"><strong>{badge.icon} Discovered: {badge.title}</strong><p>{badge.encouragement}</p></div>
    <button className="tbtn" aria-label="Dismiss discovery" onClick={onDismiss}>[×]</button>
  </div>;
}
