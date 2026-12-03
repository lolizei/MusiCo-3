import {useEffect,useState} from 'react';
import type {Settings} from './settings';
export function InterfaceSettings({settings,onUpdate}:{settings:Settings;onUpdate(patch:Partial<Settings>):void}) {
 const [measured,setMeasured]=useState<number|null>(null);
 useEffect(()=>{const update=(event:Event)=>{const rate=(event as CustomEvent<{measured:number}>).detail?.measured;if(Number.isFinite(rate))setMeasured(rate);};window.addEventListener('musico-interface-rate',update);return()=>window.removeEventListener('musico-interface-rate',update);},[]);
 return <fieldset className="settings-group"><legend>Interface smoothness</legend>
 <p>The refresh target stays active while the window is visible, even when music is stopped. Hidden/minimized windows pause this refresh to save power.</p>
 <div className="settings-rate-choices" role="group" aria-label="UI refresh target">{([30,60,120] as const).map(rate=><button className="tbtn" key={rate} aria-pressed={settings.interfaceFps===rate} onClick={()=>{setMeasured(null);onUpdate({interfaceFps:rate});}}>{rate} FPS{rate===30?' · lower power':rate===60?' · smooth':''}</button>)}</div>
 <p role="status" data-testid="interface-rate">Target: {settings.interfaceFps} FPS · {measured===null?'Measuring…':`Measured UI refresh: ${measured}/s`}</p>
 <p>This measures app refresh callbacks, not the monitor/GPU frame rate. Display refresh, hardware and system load can limit the result. Music timing and audio quality are independent.</p>
 </fieldset>;
}
