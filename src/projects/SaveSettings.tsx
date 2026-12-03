import {useDesktopSaveStatus} from './useDesktopSaveStatus';
/** Local write acknowledgement is never presented as a Steam upload acknowledgement. */
export function SaveSettings({onDetails}:{onDetails():void}){
 const status=useDesktopSaveStatus();
 if(!window.desktopApp?.saves)return null;
 const snapshot=status.snapshot;
 return <fieldset className="settings-group"><legend>Automatic Steam saves</legend>
  <p role="status">{status.error?'Save failed — export your work before closing.':status.pending?'Saving on this device…':'Saved on this device.'}</p>
  <p>Settings save automatically. Save your projects to include their code. Steam handles Cloud upload and download at launch and exit when enabled; no CLOUD button is needed.</p>
  {snapshot?.account==='steam'?<p>Using your Steam save profile automatically.</p>:<p role="alert">Using local saves. Launch through Steam, or recover an older local profile using Save details & recovery. Local files are not uploaded automatically.</p>}
  {snapshot?.steam.available&&!snapshot.steam.enabled&&<p role="alert">Steam Cloud is disabled for this account or app. Your files remain on this device.</p>}
  <p>This status confirms local saves, not completion of Steam Cloud synchronization. Check the Steam client for Cloud errors before switching computers.</p>
  <button className="tbtn" onClick={onDetails}>[ Save details & recovery ]</button>
 </fieldset>;
}
