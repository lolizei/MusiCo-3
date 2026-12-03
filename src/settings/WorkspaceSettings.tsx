import { AppSelect } from '../ui/AppSelect';
import { TERMINAL_ANIMATIONS,ANIMATION_SPEEDS,isAnimationSpeed,isTerminalAnimation } from '../terminal/animations';
import {PLAYBACK_VIEW_ITEMS} from '../audio/playbackViews';
import {DEFAULT_EDITOR_ONLY_EXTRAS,type EditorOnlyExtras} from './editorOnly';
import {WORKSPACE_PRESETS,workspacePreset} from './workspace';
import type {Settings} from './settings';
export function WorkspaceSettings({settings,onUpdate}:{settings:Settings;onUpdate(patch:Partial<Settings>):void}) {
 const extras=(patch:Partial<EditorOnlyExtras>)=>onUpdate({editorOnlyExtras:{...settings.editorOnlyExtras,...patch}});
 return <fieldset className="settings-group"><legend>Workspace layout</legend>
 <div role="group" aria-label="Terminal size preference"><p>Terminal size</p>{(['compact','normal','double','collapsed'] as const).map(size=><button key={size} className="tbtn" aria-pressed={settings.terminalSize===size} onClick={()=>onUpdate({terminalSize:size})}>{size==='double'?'2× terminal':size==='compact'?'Compact':size==='collapsed'?'Collapse':'Normal'}</button>)}<p>2× doubles the normal terminal height where space allows. Small windows keep room for the editor; drag the divider for finer adjustment.</p></div>
 <p>Presets change visibility and toolbar order only. Music, volume, themes and saved projects stay as they are. Errors and recovery remain visible.</p>
 <label><input type="checkbox" checked={settings.editorOnly} onChange={e=>onUpdate({editorOnly:e.target.checked})} /> Text editor only mode</label>
 <p>Temporarily hides optional panels and inline controls. Live code highlights follow your normal editor setting unless changed below. Turn it off to restore your layout. Errors and active recordings remain available.</p>
 <fieldset className="editor-only-options"><legend>Optional visuals in editor-only mode</legend>
 <p>Extra panels are off by default. These choices apply only to editor-only mode and preserve your normal layout.</p>
 <label><input type="checkbox" checked={settings.editorOnlyExtras.highlighting ?? settings.playbackHighlighting} onChange={e=>extras({highlighting:e.target.checked})} /> Show live code highlights in editor-only mode</label>
 <p>Highlights the sounding tokens and their lines. This does not change or re-run your code. {settings.editorOnlyExtras.highlighting === null ? "Following the normal editor setting." : "Using your editor-only choice."}</p>
 <button className="tbtn" onClick={()=>extras({highlighting:null})}>[Follow normal editor highlights]</button>
 <label><input type="checkbox" checked={settings.editorOnlyExtras.playback} onChange={e=>extras({playback:e.target.checked})} /> Show Playback in editor-only mode</label>
 <label>Editor-only Playback view <AppSelect label="Editor-only Playback view" disabled={!settings.editorOnlyExtras.playback} value={settings.editorOnlyExtras.view} onValueChange={value=>extras({view:value as EditorOnlyExtras['view']})}>{PLAYBACK_VIEW_ITEMS.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</AppSelect></label>
 <label><input type="checkbox" checked={settings.editorOnlyExtras.inlineVisuals} onChange={e=>extras({inlineVisuals:e.target.checked})} /> Allow inline scopes & piano rolls in editor-only mode (RUN after enabling)</label>
 <label><input type="checkbox" checked={settings.editorOnlyExtras.companion} onChange={e=>extras({companion:e.target.checked})} /> Show ASCII companion in editor-only mode</label>
 <label>Bottom-left companion <AppSelect label="Editor-only bottom-left companion" disabled={!settings.editorOnlyExtras.companion} value={settings.editorOnlyExtras.leftCompanion} onValueChange={value=>{if(isTerminalAnimation(value))extras({leftCompanion:value});}}>{TERMINAL_ANIMATIONS.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</AppSelect></label>
 <label>Left animation speed <AppSelect label="Editor-only left animation speed" disabled={!settings.editorOnlyExtras.companion} value={settings.editorOnlyExtras.leftSpeed} onValueChange={value=>extras({leftSpeed:isAnimationSpeed(value)?value:'inherit'})}><option value="inherit">Follow main speed</option>{Object.keys(ANIMATION_SPEEDS).map(speed=><option key={speed} value={speed}>{speed}</option>)}</AppSelect></label>
 <p>Shows your main companion on the right and a second companion at the bottom left. Both follow your size, palette, color and motion settings. Choose None to hide either preset.</p>
 <button className="tbtn" onClick={()=>onUpdate({editorOnlyExtras:{...DEFAULT_EDITOR_ONLY_EXTRAS,highlighting:false}})}>[Remove all editor-only visuals]</button>
 </fieldset>
 <div className="workspace-presets">{WORKSPACE_PRESETS.map(name=><button key={name} className="tbtn" onClick={()=>onUpdate(workspacePreset(name))}>[{name} layout]</button>)}</div>
 {(['companion','playback','meters'] as const).map(key=><label key={key}><input type="checkbox" checked={settings.workspace[key]} onChange={e=>onUpdate({workspace:{...settings.workspace,[key]:e.target.checked}})} /> {key==='companion'?'Show ASCII companion':key==='playback'?'Show Playback section':'Show audio meters'}</label>)}
 <label><input type="checkbox" checked={settings.guideOpen} onChange={e=>onUpdate({guideOpen:e.target.checked})} /> Show learning panel</label>
 <p>Closing the learning panel does not turn off beginner error explanations. HELP opens it again.</p>
 <p>Hiding the Playback section suspends its drawing. Choose toolbar or More placement below; unchecked actions stay hidden. Settings and Playback visibility are also in the command palette.</p>
 <button className="tbtn" onClick={()=>onUpdate({...workspacePreset('Beginner'),editorOnlyExtras:{...DEFAULT_EDITOR_ONLY_EXTRAS}})}>[Reset layout to defaults]</button>
 </fieldset>;
}
