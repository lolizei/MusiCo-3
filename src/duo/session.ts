import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

export const DUO_PREFIX = 'musico-duo-v1:';
export function endpoint(value: string): string {
  const url = new URL(value);
  if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Use a relay address such as ws://127.0.0.1:1234 (no path or login).');
  if (url.protocol === 'ws:' && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('Remote relays require wss://. Plain ws:// is allowed only on this computer.');
  return url.origin;
}
export function invite(address: string, room: string): string { return DUO_PREFIX + btoa(JSON.stringify({ relay: endpoint(address), room })); }
export function parseInvite(value: string): {relay: string; room: string} {
  if (!value.startsWith(DUO_PREFIX) || value.length > 3000) throw new Error('Paste a MusiCo Duo invitation.');
  const data = JSON.parse(atob(value.slice(DUO_PREFIX.length)));
  if (typeof data?.room !== 'string' || !/^[a-f0-9]{64}$/.test(data.room)) throw new Error('Invalid Duo room key.');
  return { relay: endpoint(data.relay), room: data.room };
}
export const makeRoom = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
export function createDuo(value: string, initial: string | null, name: string, changed: () => void) {
  const {relay, room} = parseInvite(value);
  const doc = new Y.Doc();
  const text = doc.getText('composition');
  const key = 'musico.duo.recovery.' + value;
  let recoveryError = '';
  let recovered = false;
  let saved: string | null = null;
  try { saved = localStorage.getItem(key); }
  catch { recoveryError = 'Recovery storage is unavailable. Export a copy before leaving.'; }
  if (saved) {
    try { Y.applyUpdate(doc, Uint8Array.from(atob(saved), c => c.charCodeAt(0))); recovered = true; }
    catch { doc.destroy(); throw new Error('Damaged recovery was preserved. Do not replace it.'); }
  }
  if (!recovered && initial !== null) text.insert(0, initial);
  const persist = () => {
    try {
      const data = Y.encodeStateAsUpdate(doc);
      if (data.length > 1024 * 1024) throw new Error('Recovery exceeds 1 MiB');
      let binary = ''; for (const byte of data) binary += String.fromCharCode(byte);
      localStorage.setItem(key, btoa(binary));
      localStorage.setItem('musico.duo.last', value);
      recoveryError = '';
    } catch { recoveryError = 'Duo recovery could not be written. Export a copy now; do not close the app.'; }
    changed();
  };
  // No BroadcastChannel shortcut: each app must actually use the relay.
  const provider = new WebsocketProvider(relay, room, doc, {connect:false, disableBc:true, maxBackoffTime:5000});
  provider.awareness.setLocalStateField('user', {name:name.trim().slice(0,30) || 'Musician', color:initial !== null ? '#ff83bc' : '#64dcff', colorLight:initial !== null ? '#ff83bc33' : '#64dcff33'});
  let typingTimer: ReturnType<typeof setTimeout>;
  const edited = (_event: Y.YTextEvent, transaction: Y.Transaction) => {
    if (!transaction.local) return;
    provider.awareness.setLocalStateField('editing', true);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => provider.awareness.setLocalStateField('editing', false), 1200);
  };
  text.observe(edited);
  doc.on('update', persist);
  persist();
  return {doc, text, provider, invitation:value, get recoveryError() {return recoveryError;}, destroy() {clearTimeout(typingTimer);text.unobserve(edited);provider.destroy(); doc.off('update', persist); doc.destroy();}};
}
export type DuoSession = ReturnType<typeof createDuo>;
