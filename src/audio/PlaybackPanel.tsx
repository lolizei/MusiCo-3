import { DesktopSelect } from '../ui/DesktopSelect';
import type {EngineAudioOutput,EngineState} from '../engines/types';
import {NoteView} from '../editor/piano/NoteView';
import type {PianoSnapshot} from '../editor/piano/events';
import type {LivePianoFrame} from '../editor/piano/live';
import {AsciiVisualizer} from './visualizer/AsciiVisualizer';
import {PLAYBACK_VIEW_ITEMS, PLAYBACK_VIEWS, sanitizePlaybackView, type PlaybackView} from './playbackViews';
export function PlaybackPanel({view,onView,getOutput,state,enabled,onEnabled,snapshot,label,getLiveFrame,playing,animations,favorites=[],onFavorite}: {favorites?:string[];onFavorite?(id:string):void;view:PlaybackView;onView(value:PlaybackView):void;getOutput():EngineAudioOutput|null;state:EngineState;enabled:boolean;onEnabled(value:boolean):void;snapshot:PianoSnapshot|null;label:string;getLiveFrame():LivePianoFrame|null;playing:boolean;animations:boolean}){
 return <section className="playback-panel" aria-label="Playback panel" tabIndex={enabled?0:-1} onKeyDown={event=>{if(event.key.toLowerCase()==='v'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!(event.target as HTMLElement).closest('input,select,textarea,button')){event.preventDefault();onView(PLAYBACK_VIEWS[(PLAYBACK_VIEWS.indexOf(view)+1)%PLAYBACK_VIEWS.length]);event.currentTarget.focus();}}}><div className="playback-panel-controls"><button className="tbtn" aria-expanded={enabled} onClick={()=>onEnabled(!enabled)}>[{enabled?'hide playback':'show playback'}]</button>{enabled&&<label>View <DesktopSelect label="Playback view" value={view} onChange={value=>onView(sanitizePlaybackView(value))} items={[
 ...favorites.flatMap(id=>PLAYBACK_VIEW_ITEMS.filter(item=>item.id===id).map(item=>({value:item.id,label:'★ '+item.label,group:'★ favorites'}))),
 ...PLAYBACK_VIEW_ITEMS.map(item=>({value:item.id,label:item.label,group:'all views'})),
 ]}/></label>}{enabled&&onFavorite&&<button className="tbtn" aria-pressed={favorites.includes(view)} aria-label={`${favorites.includes(view)?'Remove':'Add'} this view ${favorites.includes(view)?'from':'to'} favorites`} onClick={()=>onFavorite(view)}>[{favorites.includes(view)?'★':'☆'}]</button>}</div>
 {enabled&&(view==='notes'||view==='piano'?<NoteView mode={view} snapshot={snapshot} label={label} getLiveFrame={getLiveFrame} playing={playing} animations={animations}/>:<AsciiVisualizer getOutput={getOutput} state={state} mode={view}/>)}
 </section>;
}
