# Customize MusiCo-3

Current source guide, updated 17 October 2026. Installed builds may predate these
features; compare the visible build ID with your package manifest.
For trusted source extensions see [DEVELOPER_CUSTOMIZATION.md](DEVELOPER_CUSTOMIZATION.md).

## Inside the app

PIANO ROLL opens a separate saved one-bar sketch. Choose tempo, octave, synth
and note length, then toggle melody/chord cells and kick/snare/hi-hat/clap steps.
Create Strudel tab opens generated code in a new tab; RUN starts playback.
The sketch is independent of subsequent editor changes. COPY CODE (or `copy`)
copies the current editor text; `cmd` lists the app commands. These terminal
commands do not access the Windows shell. Scrollbars follow the current theme;
the terminal hides its scrollbar while retaining wheel and keyboard scrolling.


Click SETTINGS, use Ctrl/Cmd+, or type customize in the terminal. Change theme,
editor text size, beginner explanations, CRT effects and animations. Settings
apply immediately and persist in your profile; a warning appears if storage
is blocked/full. The animation setting and reduced-motion preference control
our CSS guide cat.

Under Terminal companion, choose a registered preset, including cat, bunny,
robot, stars, garden, quiet or None. Size, placement, palette and theme color are
configurable. Optional audio-energy movement is a visual effect, not a calibrated
meter. Animation off/reduced motion stops reactivity. Companions follow playback
and disappear on STOP.

Workspace presets (Beginner, Focus, Performance) change layout without changing
music, volume or themes. Editor-only mode preserves the normal layout; its optional
Playback, highlights, inline visuals and two companions have separate settings.
Inline scopes/piano rolls begin collapsed and only show their expression, while
Playback shows master analysis, Note Timeline or Live Piano. Piano Roll composes
notes; it is not the live display. Inline sliders change explicit source values
without RUN; arbitrary edits invalidate controls until the next RUN.

Toolbar actions can be on the toolbar, in More, or hidden. Hidden actions do not
reappear in More. More retains ordering and explains Learn/Create/Workspace;
customization remains reachable. Playback's palette toggle acts on the current
layout. Reset layout restores defaults without touching saved music.

Choose one of seven presets: Midnight Terminal, Matrix Green, Amber CRT,
Vaporwave Dreams, Sakura Terminal, Cyberpunk Pink or Classic CMD. Expand
Customize colors / share a theme to change all ten colors. Edits create a
separate custom palette, preserving built-in presets. Export theme JSON shares
that palette; Import theme JSON validates format version, name and every
#RRGGBB color. Invalid or oversized files leave your appearance intact.
Low-contrast text combinations show a readability hint.

Keyboard shortcuts: click Change beside an action and press your chosen keys.
Use Ctrl/Cmd or Alt plus a key, or a function key. Escape cancels recording.
Conflicts and reserved browser/system/editor shortcuts are rejected. Clear
unwanted bindings except Stop, or Reset keyboard shortcuts to restore defaults.
Toolbar tooltips and HELP reflect your current RUN/STOP bindings. Source code
comments may show default shortcuts. Search/replace, completion and undo/redo
keep CodeMirror's native shortcuts.

Terminal examples:

    theme amber
    theme vaporwave
    theme sakura
    theme cyberpunk
    theme cmd
    set fontsize 18
    set crt off
    set animations off
    set mascot robot
    set mascotspeed slow
    set mascot off
    set mode advanced
    customize

## Your melody & snippet library

Open HELP → library. Name a starter and paste code, or Copy from editor, then
Save starter. It stays in this profile and is separate from project saves.
Search your starters; Load opens a project tab through the usual draft check,
and Insert adds code to your current song with an undo step. Only RUN plays.
You can save both melodies and effect fragments; choose Insert for fragments
that need the current pattern. The form uses the selected project's engine.

Export library downloads `my-music-library.json` for sharing/backup. Import
validates the format and merges new content without overwriting starters.
Exact duplicates are skipped; colliding IDs are renamed. Up to 100 starters
and 2 MB per library are allowed, with at most 100,000 characters per starter.
Other-engine entries stay stored but only appear when that engine is selected.
Unsupported engines remain unavailable. Deletion asks for a second click and
does not change open project code. A storage warning means export is needed
before closing; unreadable stored libraries are preserved rather than overwritten.

Toggle the learning panel through the command palette or Settings; HELP/F1
reopens it. The header has no × button. This does not
change beginner error explanations. Settings → Workspace also controls panel
visibility. The beginner/advanced mode action intentionally changes both the
explanation mode and its suggested panel visibility.

## Developer engine extensions

Follow [ENGINE_EXTENSIONS.md](ENGINE_EXTENSIONS.md) to implement a trusted
MusicEngine adapter. Place its default descriptor in a `*.engine.ts` file
under `src/engines/extensions`, then rebuild. Engines are discoverable in the
selector and palette, with separate starters/libraries. Available adapters
must implement real playback and STOP; incomplete adapters remain disabled.
Imported library JSON adds song code and never installs an engine.

## Project tabs and recovery

NEW opens another tab; OPEN and IMPORT keep your current drafts. Opening a saved
project that is already open selects its existing draft. Save As opens a saved
copy while retaining original edits. Each tab has independent text, dirty state,
cursor and undo/redo history during the session. Undo history and cursor position
are not persisted across application restarts.

Click tabs or use Alt+Left/Right. Keyboard focus on the tab bar supports Left,
Right, Home and End. Switching stops playback and does not automatically run
another tab. Use RUN on the selected tab. One engine plays at a time.

SAVE saves the selected project. Closing a dirty or never-saved tab asks before
losing it; cancelling retains the work. Clean tabs reopen after restart. If
any tab has edits, recovery offers all drafts together. Discard recovery reverts
all tabs to their last saved/loaded code. Draft storage is best effort; export
songs regularly if storage is limited. Project deletion removes the saved copy;
open editor text is retained as an unsaved tab. The workspace supports up to
100 open tabs with a clear message before exceeding that limit.

Use export/import to share .beat.json songs. Ctrl+F opens search/replace,
Ctrl+Z undoes, Ctrl+Shift+Z redoes and a dot opens Strudel method completion.

## Customize the application source

The terminal's Volume and Mute controls persist. RUN, then Record WAV to capture
Strudel's final stereo output at the selected volume. Finish recording or STOP,
then Export WAV. A take is limited to five minutes and survives project changes
until replaced or the app closes. Export before closing; it is held in memory.
This records the app's music, not your microphone or other Windows programs.
Sonic Pi native audio is not connected to these controls. CLIP means you should
lower the music's layer gains; the meter is a short-window peak indicator.

Matching source archives include the dependency lockfile and build scripts.
Relevant modules: src/themes/, src/settings/, src/projects/, src/tutorials/,
src/editor/ and src/styles/global.css. Original importable compositions live
under songs/. Rebuild source changes with npm run desktop:build. Editing an
exported song changes the song; editing app source and rebuilding changes the
program. New defaults do not overwrite existing preferences.

Preserve singleton/serialized engine behavior, AGPL licensing and dependency
notices when sharing builds. See STEAM_RELEASE.md for the planned free release
and the Steamworks SDK licensing question.

Enable Welcome animation on next launch in SETTINGS, or use set startup on. It is off by default. Skip, any key, or a click outside the welcome continues immediately without consuming editor/RUN input. Reduced motion and animations off bypass it.

## Add and share your own sample sources

Use SAMPLES (or terminal samples / sounds) in a Strudel project. You can add
HTTPS or GitHub sample maps without rebuilding the app. Insert the loader above
your song and share the whole code with credits. See [SAMPLES.md](SAMPLES.md)
and [SAMPLE_LICENSES.md](SAMPLE_LICENSES.md). Engine adapters still require a
trusted developer integration and rebuild; sample sources do not install engines.

## Optional startup logo

Enable **Welcome animation on next launch (skippable)** in Settings. The
**MusiCo:3 startup animation** group chooses scrambled characters or quiet reveal,
duration and logo glow. It follows your theme colors, is silent, and shows a
decorative welcome progress bar rather than engine loading progress. Any key or
click skips it; the Skip button also works. Animation off, Reduce motion and
editor-only mode bypass it. Existing on/off choices are preserved. Options apply
on next launch; this source change does not update installed Steam builds.

The startup logo also adapts the `:3` → `;3` double wink and sweeping colors from
the owner's privacy.html artwork. **Startup logo wink** toggles the face effect;
**Startup colors** selects current theme, amber/cream or ink blue/violet. These
are local render options in the existing profile settings, not privacy-page
content or website scripts. Reduced motion/animations off still bypass startup.

## MusiCo website mascot

Choose **MusiCo website mascot** under Settings → Terminal companion → ASCII
animation. The main website's headphone-cat starts the sequence; all supplied
ear/eye/mouth/cheek/accessory parts are available to the automatic look generator.
It blinks, bobs and scrambles into a new appearance about every 20 seconds at
Normal speed. Existing speed/size/color/palette and audio-reactivity settings
apply. Motion off/reduced motion uses a still frame. None hides it.
It is also available as the bottom-left editor-only companion. The appearance
selection persists; the temporary generated look restarts on mount.

Editor-only companions reserve their full footer height, including the taller
website mascot. **Left animation speed** under the editor-only options controls
only the bottom-left companion; **Follow main speed** preserves previous behavior.
Slow/normal/fast overrides persist without changing the main companion's speed.

## Louder playback / master boost

The audio toolbar has **Boost**, from 0 to +12 dB, separate from Volume. Settings
also has **Master boost**, including when the toolbar is hidden in editor-only
mode. 0 dB preserves the previous output level; +6 dB is about twice the signal
amplitude, not a claim of twice the perceived loudness. Boost affects playback
and future WAV/FLAC recordings through the existing master gain; it does not
modify code or recordings already captured. Mute still silences the output.
If the output meter reports CLIP, reduce boost, volume or layer gains. This is
a gain control, not a limiter or automatic loudness normalization.
