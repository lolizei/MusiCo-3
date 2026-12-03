import { isTerminalAnimation,isAnimationSpeed,type AnimationSpeed,type TerminalAnimationId } from '../terminal/animations';
import {sanitizePlaybackView,type PlaybackView} from '../audio/playbackViews';
/** Optional additions to the minimal layout, independent of the normal layout. */
export interface EditorOnlyExtras {playback:boolean;view:PlaybackView;inlineVisuals:boolean;companion:boolean;highlighting:boolean|null;leftCompanion:TerminalAnimationId;leftSpeed:AnimationSpeed|'inherit'}
export const DEFAULT_EDITOR_ONLY_EXTRAS:EditorOnlyExtras={playback:false,view:'spectrum',inlineVisuals:false,companion:false,highlighting:null,leftCompanion:'robot',leftSpeed:'inherit'};
export function sanitizeEditorOnlyExtras(input:unknown):EditorOnlyExtras {
 const value=(input && typeof input==='object'?input:{}) as Partial<Record<keyof EditorOnlyExtras,unknown>>;
 return {playback:value.playback===true,view:sanitizePlaybackView(value.view),inlineVisuals:value.inlineVisuals===true,companion:value.companion===true,highlighting:typeof value.highlighting==='boolean'?value.highlighting:null,leftCompanion:isTerminalAnimation(value.leftCompanion)?value.leftCompanion:'robot',leftSpeed:isAnimationSpeed(value.leftSpeed)?value.leftSpeed:'inherit'};
}
