import {useEffect,useRef} from 'react';
import {TOOLBAR_ITEMS,TOOLBAR_GROUPS,type ToolbarItem} from '../settings/toolbar';
export interface ToolbarAction {id:ToolbarItem;label:string;title?:string;testId?:string;disabled?:boolean;run():void}
export function ToolbarExtras({actions,order=TOOLBAR_ITEMS,visible=TOOLBAR_ITEMS,more=[],onCustomize}:{actions:ToolbarAction[];order?:readonly ToolbarItem[];visible?:readonly ToolbarItem[];more?:readonly ToolbarItem[];onCustomize():void}) {
 const menu=useRef<HTMLDetailsElement>(null);
 const close=()=>{if(menu.current){menu.current.open=false;menu.current.querySelector('summary')?.focus();}};
 useEffect(()=>{const outside=(e:PointerEvent)=>{if(menu.current?.open&&!menu.current.contains(e.target as Node))menu.current.open=false;};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[]);
 const sorted=order.map(id=>actions.find(a=>a.id===id)).filter((a):a is ToolbarAction=>!!a);
 const button=(a:ToolbarAction,inMenu=false)=><button key={a.id} className="tbtn" disabled={a.disabled} title={a.title} data-testid={a.testId} onClick={()=>{if(inMenu)close();a.run();}}>{a.label}</button>;
 return <>{sorted.filter(a=>visible.includes(a.id)).map(a=>button(a))}<details ref={menu} className="toolbar-more" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();close();}}}><summary className="tbtn">[MORE ▾]</summary><div className="toolbar-more-content">{sorted.filter(a=>!visible.includes(a.id)&&more.includes(a.id)).map((a,index,items)=><div key={a.id}>{(index===0||TOOLBAR_GROUPS[items[index-1].id]!==TOOLBAR_GROUPS[a.id])&&<div className="toolbar-group-label">{TOOLBAR_GROUPS[a.id]}</div>}{button(a,true)}</div>)}<button className="tbtn" onClick={()=>{close();onCustomize();}}>[customize toolbar]</button></div></details></>;
}
