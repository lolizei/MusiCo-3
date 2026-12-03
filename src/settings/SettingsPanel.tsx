import { AppSelect } from '../ui/AppSelect';
import { DiscordSettings } from '../discord/DiscordSettings';
import './settings.css';
import { SaveSettings } from '../projects/SaveSettings';
import {CompanionPreview} from '../terminal/CompanionPreview';
import { WorkspaceSettings } from './WorkspaceSettings';
import { COMPANION_SIZES, COMPANION_PLACEMENTS, COMPANION_PALETTES, COMPANION_COLORS, sanitizeCompanion } from '../terminal/companion';
import { DiagnosticsPanel } from '../diagnostics/DiagnosticsPanel';
import { PluginManager } from '../plugins/PluginManager';
import '../plugins/plugin-manager.css';
import type { useSteamAchievements } from '../achievements/useSteamAchievements';
import { ToolbarSettings } from './ToolbarSettings';
import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { ThemePicker } from './ThemePicker';
import { SettingsNavigator } from './SettingsNavigator';
import { InterfaceSettings } from './InterfaceSettings';
import { ThemeCustomizer } from './ThemeCustomizer';
import { TERMINAL_ANIMATIONS, ANIMATION_SPEEDS, isTerminalAnimation, isAnimationSpeed } from '../terminal/animations';
import { FontSettings } from './FontSettings';
import { useReducedMotion } from './useReducedMotion';
import { FONT_SIZE_MAX, FONT_SIZE_MIN, type Settings } from './settings';
import { changeShortcut, DEFAULT_SHORTCUTS, SHORTCUT_ACTIONS, SHORTCUT_LABELS, shortcutFromEvent, shortcutLabel, type ShortcutAction } from './shortcuts';

export function SettingsPanel({ engine = 'unknown', steam, settings, settingsSaved, onSaveDetails, onUpdate, onClose }: { onSaveDetails?(): void; engine?: string; steam?: ReturnType<typeof useSteamAchievements>; settings: Settings; settingsSaved: boolean; onUpdate(patch: Partial<Settings>): void; onClose(): void }) {
  const [recording, setRecording] = useState<ShortcutAction | null>(null);
  const [error, setError] = useState('');
  const reducedMotion = useReducedMotion();
  const assign = (action: ShortcutAction, chord: string) => {
    const result = changeShortcut(settings.shortcuts, action, chord);
    if ('error' in result) { setError(result.error); return; }
    onUpdate({ shortcuts: result.shortcuts }); setRecording(null); setError('');
  };
  return <Modal title="Make it yours" className="settings-organized" onClose={onClose}>
    <p className="dialog-message">Make the studio comfortable. Changes save automatically.</p>
    {!settingsSaved && <p role="alert" className="settings-error">Storage is full or blocked. These settings apply now but could not be saved for next time.</p>}
    <SettingsNavigator sections={[
      {id:'appearance',label:'Appearance',keywords:'editor theme colors grey gray classic cmd midnight vaporwave sakura cyberpunk matrix amber custom fonts text size beginner guide friendly learning crt glow scanlines animation startup welcome reveal logo wink duration motion',content:<>
      <fieldset className="settings-group"><legend>Theme</legend><p>Choose a look directly—no popup menu. Classic CMD is the grey default.</p><ThemePicker settings={settings} onUpdate={onUpdate} /></fieldset>
      <fieldset className="settings-group"><legend>Text, learning & effects</legend>
      <label>Editor text size <input type="range" min={FONT_SIZE_MIN} max={FONT_SIZE_MAX} value={settings.fontSize}
        onChange={e => onUpdate({ fontSize: Number(e.target.value) })} /> <output>{settings.fontSize}px</output></label>
      <label><input type="checkbox" checked={settings.beginnerMode} onChange={e => onUpdate({ beginnerMode: e.target.checked })} /> Beginner guide & friendly explanations</label>
      <label><input type="checkbox" checked={settings.crtEffects} onChange={e => onUpdate({ crtEffects: e.target.checked })} /> CRT glow & scanlines</label>
      <label><input type="checkbox" checked={settings.animations} onChange={e => onUpdate({ animations: e.target.checked })} /> Animations (respects reduced motion)</label>
      <label><input type="checkbox" checked={settings.reduceMotion} onChange={e => onUpdate({ reduceMotion: e.target.checked })} /> Reduce motion (system preference is always respected)</label>
      <label><input type="checkbox" checked={settings.startupAnimation} onChange={e => onUpdate({ startupAnimation: e.target.checked })} /> Welcome animation on next launch (skippable)</label>
      <fieldset className="settings-group"><legend>MusiCo:3 startup animation</legend>
      <label>Logo reveal <AppSelect label="Startup reveal style" value={settings.startupOptions.style} onValueChange={value=>onUpdate({startupOptions:{...settings.startupOptions,style:value==='reveal'?'reveal':'scramble'}})}><option value="scramble">Scrambled characters</option><option value="reveal">Quiet reveal</option></AppSelect></label>
      <label>Startup duration <AppSelect label="Startup duration" value={settings.startupOptions.duration} onValueChange={value=>onUpdate({startupOptions:{...settings.startupOptions,duration:Number(value)}})}>{[1200,2400,4000,5000,...(![1200,2400,4000,5000].includes(settings.startupOptions.duration)?[settings.startupOptions.duration]:[])].map(ms=><option key={ms} value={ms}>{ms/1000} seconds</option>)}</AppSelect></label>
      <label><input type="checkbox" checked={settings.startupOptions.glow} onChange={e=>onUpdate({startupOptions:{...settings.startupOptions,glow:e.target.checked}})} /> Startup logo glow</label>
      <label><input type="checkbox" checked={settings.startupOptions.wink} onChange={e=>onUpdate({startupOptions:{...settings.startupOptions,wink:e.target.checked}})} /> Startup logo wink</label>
      <label>Startup colors <AppSelect label="Startup colors" value={settings.startupOptions.palette} onValueChange={value=>onUpdate({startupOptions:{...settings.startupOptions,palette:value==='amber'?'amber':value==='ink'?'ink':'theme'}})}><option value="theme">Current theme</option><option value="amber">Amber / cream</option><option value="ink">Ink blue / violet</option></AppSelect></label>
      <p>Colors sweep across the logo. Uses your theme colors by default. Decorative welcome only, not engine loading progress. Any key or click skips it; no music starts. Animations off and Reduce motion bypass it.</p>
      </fieldset>
      </fieldset>
    <FontSettings fonts={settings.fonts} onChange={fonts => onUpdate({ fonts })} />
    <ThemeCustomizer settings={settings} onUpdate={onUpdate} />
      </>},
      {id:'workspace',label:'Workspace',keywords:'layout toolbar more button position hide show editor only playback visualizer inline sliders highlights piano roll meters companion presets help learning',content:<>
    <WorkspaceSettings settings={settings} onUpdate={onUpdate} />
    <ToolbarSettings settings={settings} onUpdate={onUpdate} />
      <fieldset className="settings-group"><legend>Editor & playback visuals</legend>
      <label><input type="checkbox" checked={settings.inlineVisuals} onChange={e => onUpdate({ inlineVisuals: e.target.checked })} /> Inline scope & piano roll (RUN after enabling)</label>
      <label><input type="checkbox" checked={settings.inlineControls} onChange={e => onUpdate({ inlineControls: e.target.checked })} /> Inline live sliders (RUN to create)</label>
      <label><input type="checkbox" checked={settings.playbackHighlighting} onChange={e => onUpdate({ playbackHighlighting: e.target.checked })} /> Highlight sounding code tokens</label>
      <label><input type="checkbox" checked={settings.audioVisualizer} onChange={e => onUpdate({ audioVisualizer: e.target.checked })} /> Show playback panel</label>
      </fieldset>
      </>},
      {id:'performance',label:'Audio & performance',keywords:'discord rich presence privacy activity volume boost sound music gain output recording clipping clip fps frame rate refresh smoothness battery lower power 30 60 120',content:<>
        <DiscordSettings />
        <InterfaceSettings settings={settings} onUpdate={onUpdate} />
        <fieldset className="settings-group"><legend>Audio level</legend>
      <label>Master boost <input aria-label="Settings master boost" type="range" min={0} max={12} step={1} value={settings.masterBoostDb} onChange={e=>onUpdate({masterBoostDb:Number(e.target.value)})}/><output>+{settings.masterBoostDb} dB</output></label>
      <p>0 dB keeps the original level. Boost raises playback and future recordings; existing recordings stay unchanged. If the output meter says CLIP, reduce boost, volume or layer gains. Boost is also available here in editor-only mode.</p>
        </fieldset>
      </>},
      {id:'companions',label:'Companions',keywords:'mascot ascii cat musico animation speed size palette colors placement left right reactive preview',content:<>
    <fieldset className="settings-group"><legend>Terminal companion</legend>
      <p>A calm decoration while your song plays. Optional reactivity follows measured output energy, not individual note timing.</p>
      <label>ASCII animation <AppSelect label="ASCII animation" testId="settings-mascot" value={settings.terminalAnimation}
        onValueChange={value => { if (isTerminalAnimation(value)) onUpdate({ terminalAnimation: value }); }}>
        {TERMINAL_ANIMATIONS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </AppSelect></label>
      <label>Animation speed <AppSelect label="Animation speed" value={settings.terminalAnimationSpeed} disabled={settings.terminalAnimation === 'off'}
        onValueChange={value => { if (isAnimationSpeed(value)) onUpdate({ terminalAnimationSpeed: value }); }}>
        {Object.keys(ANIMATION_SPEEDS).map(speed => <option key={speed} value={speed}>{speed}</option>)}
      </AppSelect></label>
      {([['size',COMPANION_SIZES],['placement',COMPANION_PLACEMENTS],['palette',COMPANION_PALETTES],['color',COMPANION_COLORS]] as const).map(([key,values])=><label key={key}>Companion {key} <AppSelect label={`Companion ${key}`} value={settings.companion[key]} onValueChange={value=>onUpdate({companion:sanitizeCompanion({...settings.companion,[key]:value})})}>{values.map(value=><option key={value} value={value}>{value}</option>)}</AppSelect></label>)}
      <label><input type="checkbox" checked={settings.companion.reactive} onChange={e=>onUpdate({companion:{...settings.companion,reactive:e.target.checked}})} /> Companion audio reactivity (gentle movement)</label>
      <CompanionPreview animations={settings.animations && !settings.reduceMotion} options={settings.companion} selection={settings.terminalAnimation} speed={settings.terminalAnimationSpeed} preview />
      <p role="status" data-testid="animation-status">{settings.reduceMotion ? 'Reduce motion is enabled here, so companions stay still. Turn it off above to follow your system motion preference.' : reducedMotion ? 'Your system requests reduced motion, so companions stay still. To animate them, change your system motion preference.' : !settings.animations ? 'Animations are turned off above. Enable Animations to see the companion move.' : settings.terminalAnimation === 'off' ? 'Choose a companion to see its animation.' : 'Preview is animated. The terminal companion appears while music is playing.'}</p>
      {settings.terminalAnimation==='musico'&&<p>MusiCo website mascot cycles through all website ears, eyes, mouths, cheeks and accessories. It blinks and morphs into a new look about every 20 seconds at Normal speed. Speed, size, palette, color and motion controls apply.</p>}
      <p>Animations off or reduced motion keeps the companion still. Choose None to hide it.</p>
    </fieldset>
      </>},
      {id:'keyboard',label:'Keyboard',keywords:'shortcuts keys bindings run stop save settings change reset ctrl cmd alt',content:<>
    <fieldset className="settings-group"><legend>Keyboard shortcuts</legend>
      <p>Choose Change, then press your preferred keys. Use Ctrl or Cmd or Alt with a key, or a function key. Escape cancels recording. Editor search, copy/paste and undo stay available.</p>
      {SHORTCUT_ACTIONS.map(action => <div className="shortcut-row" key={action}>
        <span>{SHORTCUT_LABELS[action]}</span>
        <button className="tbtn shortcut-binding" data-testid={'shortcut-' + action}
          aria-label={'Change shortcut for ' + SHORTCUT_LABELS[action]} aria-pressed={recording === action}
          onClick={() => { setRecording(action); setError(''); }}
          onKeyDown={e => {
            if (recording !== action) return;
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setRecording(null); setError(''); return; }
            if (e.key === 'Tab' || ['Control', 'Meta', 'Shift', 'Alt'].includes(e.key)) return;
            e.preventDefault(); e.stopPropagation();
            const chord = shortcutFromEvent(e.nativeEvent);
            if (chord) assign(action, chord); else setError('That key combination is reserved or needs Ctrl/Cmd or Alt.');
          }}>
          {recording === action ? 'Press keys…' : shortcutLabel(settings.shortcuts[action]) + ' · Change'}
        </button>
        <button className="tbtn" aria-label={'Clear shortcut for ' + SHORTCUT_LABELS[action]} disabled={action === 'stop'}
          title={action === 'stop' ? 'Stop always keeps a keyboard shortcut. Use Change to assign another key.' : 'Remove this shortcut'} onClick={() => assign(action, '')}>Clear</button>
      </div>)}
      <p>Stop always keeps a shortcut so you can silence music quickly. Its Clear button is disabled; use Change instead.</p>
      <p role="status" className="settings-error">{error}</p>
      <button className="tbtn" onClick={() => { onUpdate({ shortcuts: { ...DEFAULT_SHORTCUTS } }); setRecording(null); setError(''); }}>Reset keyboard shortcuts</button>
    </fieldset>
      </>},
      {id:'saves',label:'Saves & Steam',keywords:'save storage recovery cloud account profile achievements unlock retry diagnostics build version copy errors disk',content:<>
    {steam && <fieldset className="settings-group"><legend>Steam achievements</legend><p role="status">{!steam.available ? 'Launch the desktop app through Steam to earn Steam achievements.' : steam.busy ? 'Sending achievement progress to Steam…' : 'Steam handles achievement unlocks and server synchronization.'}</p>{steam.error && <p role="alert">{steam.error}</p>}{steam.available && <button className="tbtn" disabled={steam.busy} onClick={steam.retry}>[retry Steam achievements]</button>}</fieldset>}
    {onSaveDetails && <SaveSettings onDetails={onSaveDetails} />}
    <DiagnosticsPanel engine={engine} steam={steam} />
      </>},
      {id:'plugins',label:'Plugins',keywords:'plugins extensions add-ons themes snippets views companions commands engines experimental enable disable errors workshop',content:<PluginManager settings={settings} onUpdate={onUpdate} />},
      {id:'advanced',label:'Advanced',keywords:'developer engines adapter source plugins extensions',content:<>
    <details className="settings-group"><summary>Add music engines (developers)</summary>
      <p>Additional engines are bundled from trusted source adapters when you rebuild the app. Add a *.engine.ts module in src/engines/extensions and follow docs/ENGINE_EXTENSIONS.md in the matching source archive.</p>
      <p>Unimplemented engines stay disabled. Library JSON imports add melodies and snippets, not executable engine plugins.</p>
    </details>
      </>},
    ]} />
  </Modal>;
}
