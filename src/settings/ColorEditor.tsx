import { useEffect, useId, useState } from 'react';

const SWATCHES = ['#000000','#181818','#383838','#777777','#B8B8B8','#FFFFFF','#F0A09A','#FFEBA0','#A0D8A0','#9AC5FF','#C7ABFF','#FFAAD5'];
/** No OS dialog: works inside Electron even when native popup windows fail. */
export function ColorEditor({label,color,onChange,onClose}:{label:string;color:string;onChange(color:string):void;onClose():void}) {
  const [hex,setHex] = useState(color);
  const hint = useId();
  useEffect(()=>setHex(color),[color]);
  const valid = /^#[0-9a-f]{6}$/i.test(hex);
  const update = (value:string) => { setHex(value); onChange(value); };
  return <div className="theme-color-editor" role="group" aria-label={`${label} color editor`} onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}
  }}>
    <strong>{label}</strong>
    <div className="theme-color-swatches" role="group" aria-label="Color swatches">{SWATCHES.map(value=><button type="button" key={value} style={{background:value}} aria-label={`Use ${value}`} aria-pressed={color.toUpperCase()===value} onClick={()=>update(value)}/>)}</div>
    <label>Hex color <input aria-label={`${label} hex color`} aria-describedby={hint} aria-invalid={!valid} value={hex} maxLength={7} spellCheck={false} onChange={e=>{const value=e.target.value;setHex(value);if(/^#[0-9a-f]{6}$/i.test(value))onChange(value.toUpperCase());}} /></label>
    <p id={hint}>{valid?'Use #RRGGBB, or adjust the red, green and blue sliders.':'Enter # followed by six hexadecimal digits. Your last valid color is kept.'}</p>
    {['Red','Green','Blue'].map((channel,index)=>{
      const value=parseInt(color.slice(1+index*2,3+index*2),16);
      return <label key={channel}>{channel}<input type="range" min={0} max={255} value={value} aria-label={`${label} ${channel.toLowerCase()}`} onChange={e=>{
        const next=color.slice(0,1+index*2)+Number(e.target.value).toString(16).padStart(2,'0')+color.slice(3+index*2);update(next.toUpperCase());
      }}/><output>{value}</output></label>;
    })}
    <button type="button" className="tbtn" onClick={onClose}>Close color editor</button>
  </div>;
}
