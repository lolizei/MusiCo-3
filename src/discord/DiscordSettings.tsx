import {useEffect,useRef,useState} from 'react';
import type {PresenceStatus} from './types';
export function DiscordSettings(){
  const bridge=window.desktopApp?.discord;
  const [status,setStatus]=useState<PresenceStatus>({enabled:false,status:'Disabled',explanation:''});
  const [error,setError]=useState('');
  const revision=useRef(0);
  useEffect(()=>{if(!bridge)return;let live=true;const off=bridge.onStatus(s=>{if(live){revision.current++;setStatus(s);}});const request=revision.current;void bridge.status().then(s=>{if(live&&revision.current===request)setStatus(s);}).catch(()=>{if(live&&revision.current===request)setError('Status unavailable.');});return()=>{live=false;revision.current++;off();};},[bridge]);
  if(!bridge)return null;
  return <fieldset className="settings-group"><legend>Discord Rich Presence</legend><label><input type="checkbox" checked={status.enabled} onChange={e=>{setError('');const request=++revision.current;void bridge.enable(e.target.checked).then(s=>{if(revision.current===request)setStatus(s);}).catch(()=>{if(revision.current===request)setError('Could not save this device setting.');});}}/> Share generic MusiCo activity on Discord</label><p role="status">{status.status}{status.explanation?` — ${status.explanation}`:''}</p><p>Off by default. Shares only generic activities, never project names, code or Duo invitations. This device setting is separate from Steam Cloud. Discord activity visibility controls still apply.</p>{error&&<p role="alert">{error}</p>}</fieldset>;
}
