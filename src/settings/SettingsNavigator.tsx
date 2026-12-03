import { useState, useRef, type ReactNode } from 'react';
export interface SettingsSection {id:string;label:string;keywords:string;content:ReactNode}
export function SettingsNavigator({sections}:{sections:SettingsSection[]}) {
 const content=useRef<HTMLDivElement>(null);
 const [query,setQuery]=useState('');const [active,setActive]=useState(sections[0]?.id);
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const visible=sections.filter(s=>terms.every(t=>(s.label+' '+s.keywords).toLowerCase().includes(t)));
 return <>
 <label className="settings-search">Find a setting<input type="search" placeholder="Theme, audio, shortcuts, saves…" value={query} onChange={e=>setQuery(e.target.value)} /></label>
 <div className="settings-browser">
 <nav aria-label="Settings sections" className="settings-navigation">{visible.map(section=><button type="button" className="tbtn" key={section.id} aria-current={active===section.id?'location':undefined} onClick={()=>{setActive(section.id);const target=document.getElementById('settings-section-'+section.id);const scroller=content.current;if(target&&scroller)scroller.scrollTop+=target.getBoundingClientRect().top-scroller.getBoundingClientRect().top;}}>{section.label}</button>)}</nav>
 <div className="settings-content" ref={content}>
 {sections.map(section=><section className="settings-section" key={section.id} id={'settings-section-'+section.id} aria-labelledby={'settings-heading-'+section.id} hidden={!visible.includes(section)}><h3 id={'settings-heading-'+section.id}>{section.label}</h3>{section.content}</section>)}
 {visible.length===0&&<p role="status">No matching settings. Try “theme”, “audio”, “layout” or “save”.</p>}
 </div>
 </div>
 </>;
}
