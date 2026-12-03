import { useRef } from 'react';
import { availableThemes } from '../themes/themeFiles';
import type { Settings } from './settings';

/** In-window choices avoid platform popup/overlay failures in desktop builds. */
export function ThemePicker({settings,onUpdate}:{settings:Settings;onUpdate(patch:Partial<Settings>):void}) {
 const themes=availableThemes(settings.customTheme);const buttons=useRef<(HTMLButtonElement|null)[]>([]);
 return <div className="theme-picker" role="radiogroup" aria-label="Theme" data-testid="settings-theme">
 {themes.map((theme,index)=><button type="button" className="theme-choice" key={theme.id} role="radio" aria-checked={settings.themeId===theme.id} aria-label={theme.name}
  tabIndex={settings.themeId===theme.id?0:-1} ref={el=>{buttons.current[index]=el;}}
  onClick={()=>onUpdate({themeId:theme.id})} onKeyDown={e=>{
   const next=e.key==='Home'?0:e.key==='End'?themes.length-1:['ArrowRight','ArrowDown'].includes(e.key)?(index+1)%themes.length:['ArrowLeft','ArrowUp'].includes(e.key)?(index+themes.length-1)%themes.length:-1;
   if(next<0)return;e.preventDefault();onUpdate({themeId:themes[next].id});buttons.current[next]?.focus();
  }}>
   <span className="theme-colors-preview" aria-hidden="true">{[theme.colors.bg,theme.colors.fg,theme.colors.accent,theme.colors.highlight].map((color,i)=><i key={i} style={{background:color}} />)}</span>
   <span>{theme.name}</span><span className="theme-selected" aria-hidden="true">{settings.themeId===theme.id?'✓':''}</span>
 </button>)}
 </div>;
}
