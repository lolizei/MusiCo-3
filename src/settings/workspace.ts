import type { Settings } from './settings';
import { TOOLBAR_ITEMS } from './toolbar';
export interface WorkspaceVisibility { companion: boolean; playback: boolean; meters: boolean }
export const DEFAULT_WORKSPACE: WorkspaceVisibility = {companion:true,playback:true,meters:true};
export function sanitizeWorkspace(input:unknown):WorkspaceVisibility {
 const value=(input && typeof input==='object'?input:{}) as Partial<Record<keyof WorkspaceVisibility,unknown>>;
 const bool=(key:keyof WorkspaceVisibility)=>typeof value[key]==='boolean'?value[key] as boolean:DEFAULT_WORKSPACE[key];
 return {companion:bool('companion'),playback:bool('playback'),meters:bool('meters')};
}
export const WORKSPACE_PRESETS = ['Beginner','Focus','Performance'] as const;
export type WorkspacePreset = typeof WORKSPACE_PRESETS[number];
type LayoutPatch = Pick<Settings,'editorOnly'|'workspace'|'beginnerMode'|'guideOpen'|'audioVisualizer'|'inlineControls'|'inlineVisuals'|'playbackHighlighting'|'toolbarOrder'|'toolbarVisible'|'toolbarMore'>;
/** Layout only. Never changes theme, volume, song, snippets, identity or rewards. */
export function workspacePreset(name:WorkspacePreset):LayoutPatch {
 const common:LayoutPatch={editorOnly:false,workspace:{...DEFAULT_WORKSPACE},beginnerMode:true,guideOpen:true,audioVisualizer:false,inlineControls:true,inlineVisuals:false,playbackHighlighting:true,toolbarOrder:[...TOOLBAR_ITEMS],toolbarVisible:[...TOOLBAR_ITEMS],toolbarMore:[]};
 if(name==='Focus')return {...common,workspace:{companion:false,playback:false,meters:false},beginnerMode:false,guideOpen:false,playbackHighlighting:false,toolbarVisible:['settings'],toolbarMore:TOOLBAR_ITEMS.filter(id=>id!=='settings')};
 if(name==='Performance')return {...common,workspace:{companion:false,playback:true,meters:true},beginnerMode:false,guideOpen:false,audioVisualizer:true,toolbarVisible:['commands','settings','piano','samples'],toolbarMore:TOOLBAR_ITEMS.filter(id=>!['commands','settings','piano','samples'].includes(id))};
 return common;
}

/** The visible Playback section follows the active layout, not a hidden layout. */
export function playbackVisible(settings:Settings):boolean {
 return settings.editorOnly ? settings.editorOnlyExtras.playback : settings.workspace.playback;
}
export function togglePlayback(settings:Settings):Partial<Settings> {
 return settings.editorOnly
  ? {editorOnlyExtras:{...settings.editorOnlyExtras,playback:!playbackVisible(settings)}}
  : {workspace:{...settings.workspace,playback:!playbackVisible(settings)}};
}
