import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './desktop-select.css';
export interface SelectItem { value: string; label: string; group?: string; disabled?: boolean }
/** Desktop menus are rendered in the app, avoiding native popup/window-manager failures.
 * Browser builds retain their platform select and mobile accessibility behavior. */
export function DesktopSelect({ label, value, items, onChange, disabled = false, testId, id:elementId, autoFocus }: { label:string; value:string; items:SelectItem[]; onChange(value:string):void; disabled?:boolean; testId?:string; id?:string; autoFocus?:boolean }) {
  const id=useId(), trigger=useRef<HTMLButtonElement>(null), menu=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false),[active,setActive]=useState(0);
  const [position,setPosition]=useState({left:0,top:0,width:0,maxHeight:240});
  const typeahead=useRef({text:'',time:0});
  const selected=items.findIndex(item=>item.value===value);
  const close=(focus=false)=>{setOpen(false);if(focus)trigger.current?.focus();};
  const show=()=>{if(disabled)return;setActive(Math.max(0,selected));setOpen(true);};
  const choose=(index:number)=>{const item=items[index];if(!item||item.disabled)return;close(true);onChange(item.value);};
  useLayoutEffect(()=>{
    if(!open)return;
    const place=()=>{
      const r=trigger.current?.getBoundingClientRect();if(!r)return;
      const width=Math.min(Math.max(r.width,240),window.innerWidth-16);
      const below=window.innerHeight-r.bottom-8,above=r.top-8;
      const down=below>=Math.min(240,above);
      const maxHeight=Math.max(40,Math.min(320,down?below:above));
      setPosition({left:Math.max(8,Math.min(r.left,window.innerWidth-width-8)),top:down?r.bottom+4:Math.max(8,r.top-maxHeight-4),width,maxHeight});
    };
    place();window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
    return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};
  },[open]);
  useEffect(()=>{
    if(!open)return;
    const outside=(e:PointerEvent)=>{const n=e.target as Node;if(!trigger.current?.contains(n)&&!menu.current?.contains(n))close();};
    document.addEventListener('pointerdown',outside,true);
    const blur=()=>close();window.addEventListener('blur',blur);
    return()=>{document.removeEventListener('pointerdown',outside,true);window.removeEventListener('blur',blur);};
  },[open]);
  useEffect(()=>{const list=menu.current,item=list?.querySelector<HTMLElement>(`[data-index="${active}"]`);if(open&&list&&item){const top=item.offsetTop,bottom=top+item.offsetHeight;if(top<list.scrollTop)list.scrollTop=top;else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;}},[active,open]);
  useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
  // If a plugin withdraws its selected option, keep active-descendant valid.
  useEffect(()=>{if(open&&active>=items.length)setActive(Math.max(0,items.length-1));},[items.length,active,open]);
  if(!window.desktopApp)return <select id={elementId} data-autofocus={autoFocus||undefined} disabled={disabled} data-testid={testId} aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{items.map((item,index)=>{const option=(entry:SelectItem,i:number)=><option key={i} value={entry.value} disabled={entry.disabled}>{entry.label}</option>;if(!item.group)return option(item,index);if(items[index-1]?.group===item.group)return null;let end=index+1;while(end<items.length&&items[end].group===item.group)end++;return <optgroup key={index} label={item.group}>{items.slice(index,end).map((entry,i)=>option(entry,index+i))}</optgroup>;})}</select>;
  return <>
    <button ref={trigger} id={elementId} data-autofocus={autoFocus||undefined} disabled={disabled} data-testid={testId} type="button" className="desktop-select" role="combobox" aria-label={label} aria-expanded={open} aria-haspopup="listbox" aria-controls={open?id:undefined} aria-activedescendant={open?`${id}-${active}`:undefined}
      onBlur={()=>close()} onClick={()=>open?close():show()} onKeyDown={e=>{
        if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close(true);return;}
        if(e.key==='Tab'){close();return;}
        if(e.key==='Enter'||e.key===' '){e.preventDefault();if(open)choose(active);else show();return;}
        if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
          e.preventDefault();if(!open){show();return;}
          let next=e.key==='Home'?0:e.key==='End'?items.length-1:active+(e.key==='ArrowDown'?1:-1);
          const step=e.key==='ArrowUp'||e.key==='End'?-1:1;
          while(next>=0&&next<items.length&&items[next].disabled)next+=step;
          if(next>=0&&next<items.length)setActive(next);return;
        }
        if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
          e.preventDefault();const now=Date.now();const text=(now-typeahead.current.time<700?typeahead.current.text:'')+e.key.toLowerCase();
          typeahead.current={text,time:now};const next=items.findIndex(item=>!item.disabled&&item.label.toLowerCase().startsWith(text));
          if(!open)setOpen(true);if(next>=0)setActive(next);
        }
      }}>{items[selected]?.label??'Choose…'} <span aria-hidden="true">▾</span></button>
    {open&&createPortal(<div ref={menu} id={id} className="desktop-select-menu" role="listbox" aria-label={label} style={position}>
      {items.map((item,index)=><div key={index}>
        {item.group&&item.group!==items[index-1]?.group&&<div className="desktop-select-group">{item.group}</div>}
        <button type="button" role="option" tabIndex={-1} id={`${id}-${index}`} data-index={index} aria-selected={index===selected} disabled={item.disabled} className={active===index?'is-active':''} onPointerMove={()=>setActive(index)} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(index)}>{item.label}</button>
      </div>)}
    </div>,document.body)}
  </>;
}
