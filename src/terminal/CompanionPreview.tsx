import {useEffect,useState} from 'react';
import {TerminalAnimation} from './TerminalAnimation';
import {useReducedMotion} from '../settings/useReducedMotion';
/** Optional cosmetic greeting only. No persistence, awards, sound or network. */
export function CompanionPreview(props:Parameters<typeof TerminalAnimation>[0]){
 const [hello,setHello]=useState(false);const reduced=useReducedMotion();
 useEffect(()=>{setHello(false);},[props.selection]);
 useEffect(()=>{if(!hello)return;const timer=setTimeout(()=>setHello(false),1200);return()=>clearTimeout(timer);},[hello]);
 return <>
  <TerminalAnimation {...props} hello={hello&&!reduced}/>
  {props.selection==='musico'&&<><button type="button" className="tbtn" disabled={hello} onClick={()=>setHello(true)}>Say hello</button><span role="status" data-testid="mascot-hello-status">{hello?(reduced||!props.animations?':3 hello, human!':'A little wink. :3'):''}</span></>}
 </>;
}
