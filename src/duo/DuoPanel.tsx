import { useEffect, useMemo, useRef, useState } from 'react';
import { downloadBlob } from '../ui/download';
import { CodeEditor } from '../editor/CodeEditor';
import { Modal } from '../ui/Modal';
import { createDuo, endpoint, invite, makeRoom, parseInvite, type DuoSession } from './session';
import { duoCollaboration } from './collaboration';
import type { RunResult } from '../engines/types';
import './duo.css';

export function DuoPanel({onPresenceChange,initialCode,onClose,onRun,onStop,onSave,canRun,volume,muted,onVolume,onMute}: {
  onPresenceChange?(active:boolean):void; initialCode:string; onClose():void; onRun(code:string):Promise<RunResult>; onStop():void;
  onSave(code:string):Promise<string>; canRun:boolean;
  volume:number; muted:boolean; onVolume(value:number):void; onMute():void;
}) {
  const [name,setName]=useState('Musician');
  const [relay,setRelay]=useState('ws://127.0.0.1:1234');
  const [invitation,setInvitation]=useState('');
  const [active,setActive]=useState<DuoSession|null>(null);

  const collaboration=useMemo(()=>active?duoCollaboration(active):undefined,[active]);
  const activeRef=useRef(active);activeRef.current=active;
  const [status,setStatus]=useState('Not connected');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [,refresh]=useState(0);
  const [leaving,setLeaving]=useState(false);
  const leaveRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(leaving)leaveRef.current?.focus();},[leaving]);
  const [reviewed,setReviewed]=useState(false);
  const reviewedCode=useRef<string|null>(null);
  const [lastInvite]=useState(()=>{try{return localStorage.getItem('musico.duo.last')??'';}catch{return '';}});
  useEffect(()=>()=>{activeRef.current?.destroy();onStop();},[]);
  useEffect(()=>{
    if(!active)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return()=>window.removeEventListener('beforeunload',warn);
  },[active]);
  useEffect(()=>{
    if(!active)return;
    const p=active.provider;
    const update=()=>{
      const ids=[...p.awareness.getStates()].filter(([,s])=>s.user).map(([id])=>id).sort((a,b)=>a-b);
      onPresenceChange?.(p.wsconnected && ids.length > 1);
      const color=ids.indexOf(active.doc.clientID)===0?'#ff83bc':'#64dcff';
      const user=p.awareness.getLocalState()?.user;
      if(user && user.color!==color)p.awareness.setLocalStateField('user',{...user,color,colorLight:color+'33'});
      refresh(n=>n+1);
    };
    const connection=({status:value}:{status:string})=>{
      setStatus(value==='connected'?'Connected · synchronizing':value==='connecting'?'Connecting / reconnecting':'Disconnected · edits retained locally');
      if(value!=='connected')setReviewed(false);
      update();
    };
    const synced=(ok:boolean)=>{if(ok)setStatus('Connected · document synchronized');};
    const closed=()=>setStatus('Session rejected or room full · export your copy, then leave or retry');
    p.on('status',connection);p.on('sync',synced);p.on('closed',closed);p.awareness.on('change',update);
    p.connect();return()=>{onPresenceChange?.(false);p.off('status',connection);p.off('sync',synced);p.off('closed',closed);p.awareness.off('change',update);};
  },[active]);
  const start=(value:string,code:string|null)=>{
    try {parseInvite(value);const s=createDuo(value,code,name,()=>refresh(n=>n+1));setActive(s);setInvitation(value);setMessage('');setReviewed(false);}
    catch {setMessage('Could not start Duo. Check the invitation and relay address. Your original composition is unchanged.');}
  };
  const run=async()=>{
    if(!active || reviewedCode.current!==active.text.toString()) {setReviewed(false);return;}setBusy(true);
    try {const result=await onRun(active.text.toString());setMessage(result.ok?'Playback started locally. Your friend must review and press RUN on their device.':result.error.message);}
    catch {setMessage('Playback failed on this device.');}finally{setBusy(false);}
  };
  const save=async()=>{
    if(!active)return;setBusy(true);
    // Pin a snapshot before the asynchronous disk write; later edits are not in this copy.
    const code=active.text.toString();
    try {const saved=await onSave(code);setMessage(`Saved local snapshot as ${saved}.beat. Later edits need another save. Steam sync status is not verified here.`);}
    catch {setMessage('Could not confirm the disk save. Export a copy now and check Settings save status.');}
    finally{setBusy(false);}
  };
  const exportCopy=()=>{
    if(!active)return;
    const code=active.text.toString();
    const blob=new Blob([JSON.stringify({formatVersion:1,name:'duo-beat',engine:'strudel',code},null,2)],{type:'application/json'});
    downloadBlob(blob,'duo-beat.beat.json');
    setMessage('Snapshot exported. Keep the file before leaving if recovery storage is blocked.');
  };
  const requestClose=()=>{if(active)setLeaving(true);else onClose();};
  const participants=active?[...active.provider.awareness.getStates()].filter(([,s])=>s.user):[];
  return <Modal title="Duo · shared composition" onClose={requestClose}>
    <div className="duo" data-testid="duo-panel">
      <p>Only editor text and participant cursors are shared. RUN, STOP, volume and saving affect <strong>this device only</strong>. Remote edits never run automatically. No synchronized transport or shared audio.</p>
      {!active ? <>
        <p>Local preview: start <code>npm run duo:relay</code>. Copy the invitation to your friend. Internet sessions need your own trusted WSS relay; no hosted service or Steam invitation is configured. Anyone with the invitation can edit. Names are self-chosen, not verified accounts.</p>
        <label>Your name <input aria-label="Duo name" maxLength={30} value={name} onChange={e=>setName(e.target.value)} /></label>
        <label>Relay <input aria-label="Duo relay" value={relay} onChange={e=>setRelay(e.target.value)} /></label>
        <button className="tbtn" data-testid="duo-create" onClick={()=>{try{start(invite(endpoint(relay),makeRoom()),initialCode);}catch{setMessage('Use ws://127.0.0.1:1234 locally, or a trusted wss:// relay with no path.');}}}>[ Create session from a copy of my editor ]</button>
        <label>Invitation <textarea aria-label="Duo invitation" value={invitation} onChange={e=>setInvitation(e.target.value)} /></label>
        <button className="tbtn" data-testid="duo-join" onClick={()=>start(invitation.trim(),null)}>[ Join in separate workspace ]</button>
        {lastInvite && <button className="tbtn" onClick={()=>start(lastInvite,null)}>[ Resume last Duo recovery ]</button>}
      </> : <>
        <div className="duo-presence"><p role="status" data-testid="duo-status">{status}</p>
        <div className="duo-people" aria-label="Duo participants">{participants.map(([id,state])=><span key={id} style={{borderColor:state.user.color=== '#ff83bc'?'#ff83bc':'#64dcff'}}>{String(state.user.name).slice(0,30)} {id===active.doc.clientID?'(you)':''} {state.editing?'· editing':''}</span>)}</div></div>
        <details><summary>Private invitation · share only with your friend</summary><label>Invitation <input aria-label="Duo invitation to share" readOnly value={active.invitation} onFocus={e=>e.target.select()} /></label>
        <button className="tbtn" onClick={()=>{void navigator.clipboard.writeText(active.invitation).then(()=>setMessage('Invitation copied.'),()=>setMessage('Clipboard unavailable. Select the invitation and copy it manually.'));}}>[ Copy invitation ]</button></details>
        <div className="duo-actions"><button className="tbtn" data-testid="duo-disconnect" onClick={()=>{active.provider.disconnect();setStatus('Disconnected · edits retained locally');}}>[ Disconnect ]</button>
        <button className="tbtn" data-testid="duo-reconnect" onClick={()=>active.provider.connect()}>[ Reconnect ]</button></div>
        <p>Opening Duo preserved your original editor and saves. A save below always creates a new local project. Recovery is device-local, not Steam Cloud; keep an exported copy. The relay is volatile.</p>
        {active.recoveryError && <p role="alert">{active.recoveryError}</p>}
        <div className="duo-editor"><CodeEditor key={active.invitation} initialCode={active.text.toString()} collaboration={collaboration} onChange={()=>{setReviewed(false);refresh(n=>n+1);}} onRun={()=>{}} onStop={()=>{}} inlineControls={false} inlineVisuals={false} playbackHighlighting={false} /></div>
        <label><input type="checkbox" checked={reviewed} onChange={e=>{reviewedCode.current=e.target.checked?active.text.toString():null;setReviewed(e.target.checked);}} /> I reviewed this code and trust it to run locally (shared code can make network requests).</label>
        <div className="duo-actions"><button className="tbtn" disabled={!canRun||!reviewed||busy} onClick={()=>void run()}>[ RUN locally ]</button>
        <button className="tbtn" onClick={onStop}>[ STOP locally ]</button></div>
        <label>Local master volume <input aria-label="Duo local volume" type="range" min="0" max="100" value={volume} onChange={e=>onVolume(Number(e.target.value))} /> {volume}%</label>
        <button className="tbtn" aria-pressed={muted} onClick={onMute}>[ {muted?'Unmute':'Mute'} locally ]</button>
        <div className="duo-actions"><button className="tbtn" data-testid="duo-save" disabled={busy} onClick={()=>void save()}>[ Save new local copy ]</button>
        <button className="tbtn" onClick={exportCopy}>[ Export snapshot ]</button>
        <button className="tbtn" onClick={()=>setLeaving(true)}>[ Leave session ]</button></div>
        {leaving && <div role="alert" tabIndex={-1} ref={leaveRef}><p>Leaving disconnects this device. Your original composition stays unchanged. Save/export the latest shared text first; recovery may be unavailable. Your friend can keep editing.</p><button className="tbtn" onClick={()=>{active.destroy();activeRef.current=null;onStop();onClose();}}>[ Leave and keep original editor ]</button><button className="tbtn" onClick={()=>setLeaving(false)}>[ Stay in Duo ]</button></div>}
      </>}
      {message && <p role="status" data-testid="duo-message">{message}</p>}
    </div>
  </Modal>;
}
