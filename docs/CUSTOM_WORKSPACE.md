# Custom live-coding workspace — source development, 17 October 2026

No packages or Steam configuration are changed by this work. Device listening,
real Steam Cloud transport and Steam reward acceptance remain separate owner tests.

## Inline sliders

Press RUN on `note("c2 eb2 g2").s("sawtooth").lpf(slider(800, 100, 4000))`.
A terminal-styled native range appears beside the initial numeric value. Tab to
it and use arrows/Home/End, or drag with mouse/touch. Optional fourth argument
sets step, e.g. `slider(800,100,4000,10)`. Settings can hide inline controls.
Showing controls never evaluates code. At most 64 sliders are displayed.

The installed web 1.3.0/transpiler 1.2.6 bundle already rewrites slider calls to
`sliderWithID` and emits source offsets. We provide that eval-scope function as
a Strudel `signal` reading an evaluation-local cell; no additional scheduler,
AudioContext, dependency or native API is used. Changes apply to future scheduler
queries, subject to existing lookahead. Already sounding long notes are not
retuned. This is event-level live control, not audio-rate modulation.

Moving a slider replaces its numeric literal in a normal isolated CodeMirror
history transaction. Save/export therefore contain the visible value; RUN and
reload reconstruct it from source. Undo/redo of just those literals also update
the live cells. Editor selection maps through the replacement, and keyboard focus
stays on the range while operating it. Arbitrary code edits invalidate the
controls until RUN; STOP, failed evaluation, setCode and project switches clear
them. Audio from an invalidated older pattern retains its last cell values.
Token highlights also stop after source changes until RUN to avoid stale offsets.

Only finite numeric initial literals with finite ascending numeric min/max and
in-range values have interactive controls. Computed values, negative AST unary
initial values, dynamic bounds and some nested uses can play but do not get a
control. The transpiler itself rejects some malformed slider calls. Unknown
engines do not expose this facility. Never parse/evaluate user expressions just
to build Settings or preview widgets.

Implementation: `src/editor/inline/runtime.ts` holds cells and strict source
reconciliation; `widgets.ts` renders CodeMirror ranges and preserves native
keyboard semantics; StrudelEngine installs metadata only after evaluation.

Checks: `npm run build`, `npm test`, `node tests/smoke/inline-sliders.mjs`,
`node tests/smoke/real.mjs`, `node tests/smoke/worklets.mjs`.

Stage 1 verified on Mint/Chromium: build, 235 unit tests, real slider acceptance
(including mouse/touch and scheduled cutoff values), 59 real-editor checks and
8 worklet checks passed. Screenshot: `/tmp/musico-inline-sliders.png` (temporary).
Hardware listening/latency and packaged device input remain manual.

## Inline scope and piano roll

Settings → Inline scope & piano roll is off by default. Enable it, then RUN:

```js
$: s("sine*4").freq(220).gain(.15)._scope()
$: note("c3 eb3 g3 bb3").s("triangle").gain(.1)._pianoroll()
```

These two underscore methods are registered explicitly against the installed
transpiler/Pattern API, not imported from the absent @strudel/codemirror package.
They support the no-options form shown here; upstream draw configuration objects,
other underscore visual methods and upstream draw backgrounds are not implemented.
At most eight inline visual calls are active. Keep the regular Playback panel for
master output, the four-cycle note snapshot and the larger live piano.

Scopes attach Superdough's `analyze` control only to the associated expression's
events. They show that expression's post-voice signal (including voice effects),
not master gain/mute, orbit processing or other expressions. Existing explicit
`analyze`/`fft` controls on that expression are overridden by this view. Piano rolls
show notes actually scheduled by that expression, in a rolling four-second window
(three seconds history, one second future). They are not a static future pattern
query, and audio-clock positions do not claim hardware display latency acceptance.

`inline/visuals.ts` owns bounded per-evaluation resources; `visualWidgets.ts`
uses a CodeMirror StateField for block decorations, canvas buffers and 30 fps
RAF loops. Intersection/document visibility pauses RAF. Widget destruction cancels
RAF, disconnects observers/listeners; invalidation removes owned analyser registry
entries and gates future analyser sends. Already sounding voice tails retain their
existing send until normal Superdough voice teardown. No master connection is
removed. Disable visuals to remove widgets/resources while music keeps playing;
re-enable and RUN to create them again. Source edits (including slider changes)
clear inline visuals until RUN; STOP/failure/project switch do likewise.

Checks: `node tests/smoke/inline-visuals.mjs` checks actual independent signals,
MIDI from the relevant expression, frame cap, hidden-document pause and lifecycle.
Use `inline-sliders.mjs`, `worklets.mjs` and `live-piano.mjs` for regressions.

Stage 2: build, 236 unit tests, both inline browser suites, 8 worklet and 16
live-piano checks passed on Mint. Listening and packaged OS behavior remain manual.

## Terminal companion customization

The existing four-frame CSS registry (`terminal/animations.ts`) now includes
Tiny garden and Quiet terminal, alongside the existing cat, robot, bunny and stars.
Off remains available. Companions stay outside the editor/log and disappear while
stopped. Configure size (small/normal/large), left/right placement, speed,
classic/dots/binary character palette, and theme/accent/muted color in Settings.
Values are enumerated and sanitized in `terminal/companion.ts`; no animation code,
CSS, files or URLs are accepted through settings. The existing profile settings key
is unchanged and the additive `companion` object defaults safely for old saves.

Optional audio reactivity reads the existing final output into one reusable 1024
sample buffer at at most 30 fps, smoothing RMS attack/release. It moves the small
companion by at most two pixels; brightness does not respond to loudness. This is
measured energy, not beat detection. The existing frame speed is decorative.
No analyser/RAF is created for preview, Off, stopped, non-reactive, animations-off
or reduced-motion states. Visibility pauses work; unmount disconnects the owned
master tap and removes observers/listeners. Visual errors are caught separately
from the music path. New presets contain only four fixed trusted text frames.

Stage 3: build, 238 unit tests, companion customization, 21 existing terminal
animation checks and 8 worklet checks passed. Reactivity resumes after motion
is re-enabled during playback. Real listening and lower-end hardware remain manual.

## Clean editor and workspace presets

After owner visual feedback, inline graphs are **collapsed by default**: only a
small `▸ scope` / `▸ piano roll` button sits under its expression. Tab and Enter
expand it; the drawing occupies 72 CSS pixels. Collapse cancels its RAF. A scope
starts receiving analyser sends on subsequent scheduled events after expansion;
it cannot retroactively attach to an already sounding long note. The piano roll
retains its bounded recent scheduled-event history while collapsed, without
rendering. Opening a graph does not evaluate code. Expansion is temporary and
resets on RUN/edit/project change; it is not written into the song.

Settings → Workspace layout offers three layouts:

| Preset | Guide | Companion | Playback section | Meters | Inline controls / visuals | Token highlights |
| --- | --- | --- | --- | --- | --- | --- |
| Beginner (reset) | shown | shown | available, collapsed | shown | on / off | on |
| Focus | hidden | hidden | hidden | hidden | on / off | off |
| Performance | hidden | hidden | shown, expanded | shown | on / off | on |

The existing toolbar IDs/order are reused. Toolbar and More placements are now
explicit: unchecked buttons are hidden from both (see the update below).
Presets keep Settings visible; even with manual toolbar hiding, More → customize
and the command palette reach Settings. The palette also toggles the Playback
section. RUN/STOP/restart/save/open/new, project tabs/recovery, the terminal/error
log, save warnings and conflict dialogs are never hidden by these preferences.
Meters off disconnects only the owned meter analysers; recording, output choice,
master gain/mute and error messages remain mounted. Playback hiding unmounts its
views/taps. Companion hiding disposes its analyser/RAF. None of these stops audio
or changes saved code. Hidden meter peak/clipping measurements are unavailable.

`settings/workspace.ts` defines typed section IDs, defaults, presets and input
sanitization. New `workspace`/`companion` objects and `inlineControls`/`inlineVisuals`
booleans are additive fields in `beatexe.settings.v1`. Old profiles get safe
defaults, unknown fields/enumeration values are ignored; no storage migration,
new Cloud collection or device identity change is needed. Reset applies only
layout fields, not theme, fonts, volume, profile, song or reward progress.

Checks: `workspace-layout.mjs`, `toolbar.mjs`, `playback-panel.mjs`, all three
new feature suites, and `cloud.mjs` (simulated file copy, not Steam transport).

Stage 4: build, 240 unit tests, layout/toolbar/Playback checks, compact inline
views, slider and companion regressions, 14 recording checks, 18 simulated Cloud
checks and the existing October reward compatibility suite passed. Source reward
schemas and snippet labels/IDs were not changed. No real Steam transport or
hardware listening claim follows from these tests.

## Developer guide verification / final source status

See DEVELOPER_CUSTOMIZATION.md for typed registry examples for themes, companions,
snippets, Playback modes and engines. The documented engine is not installed;
a focused unit check typechecks it against the actual project and tests STOP
cancellation. An isolated browser executes that trusted example directly, measuring
real output, shared AudioContext, repeated RUN, invalid input and STOP silence.

Stage 5: build, 242 unit tests, guide-example browser test, 10 existing extension
checks and 46 customization checks passed. The existing Vite large-chunk advisory
remains; no dependencies or native bridge were added. All five stages are local
source work, in separate commits. No packages, Steam uploads, metadata or branches
were changed. Real listening/physical display latency, Windows packaged input,
lower-end hardware and real Steam Cloud/rewards remain unverified owner tests.

## Text editor only on/off

The always-visible toolbar button **editor only: on/off**, Settings → Workspace
layout → **Text editor only mode**, and the command palette toggle this additive
`editorOnly` boolean (default false). It persists through existing profile settings.
Unlike a preset, it temporarily overrides visibility without overwriting your
underlying toolbar/panel/decoration preferences. Off restores those preferences;
Reset layout or selecting a preset exits the mode too.

The minimal screen retains RUN/STOP, save/open/new, project tabs (including dirty
indicators), Settings, More, the mode-exit button and compact engine/cursor status.
It hides the title bar, guide, Playback, companions, meters, inline controls/graphs,
token highlights, decorative playback notices and the ordinary command terminal.
Terminal warnings/errors remain in a bounded scrolling area; recovery dialogs,
Cloud conflicts and save/sample failures keep their existing visible paths.
An active/finished recording or audio error keeps its controls available; the
recording/gain component stays mounted when idle controls are hidden, so switching
modes does not discard a take or change gain. Volume/output controls return in
normal mode. Using Help or focusing/preparing a terminal command explicitly exits
the minimal mode, so hidden command output is not silently discarded.

No song, engine, snippet, reward or Cloud transport changes occur. Inline graphs
cleared by the visibility override need RUN to recreate when returning; slider
values remain in source. Tests: build, 243 units, `editor-only.mjs` (keyboard,
restore/restart, real output, active recording, errors and 320px), plus layout,
toolbar and recording regressions. Listening remains unverified.

### Optional visuals in editor-only mode

Settings → Workspace layout → **Optional visuals in editor-only mode** can add:

- Playback, with its own view selection: all existing visualizers, Note timeline
  or Live piano. It opens expanded; Hide playback removes it from this layout.
- Inline scopes/piano rolls: enable, then RUN code containing `_scope()` or
  `_pianoroll()`. They still start collapsed and have the same expression/lifecycle
  limits described above. Merely enabling a setting never evaluates music.
- The ASCII companion, using the existing chosen preset and motion/reactivity
  preferences (None remains hidden).

All are off by default. **Remove all editor-only visuals** returns to the minimal
screen. These preferences use a separately sanitized `editorOnlyExtras` object
in the existing settings collection: `playback`, stable `view` ID,
`inlineVisuals`, `companion`. Normal Playback visibility/view, inline flags and
companion visibility are not overwritten. The choices survive mode switches and
restart. Reset layout clears the extras too. Unknown IDs default to Spectrum;
only true booleans enable extras in old/untrusted profile data.

Removing views unmounts their rendering/taps; inline and companion cleanup reuse
the existing lifecycle. Music, song data, reward logic and native APIs are unchanged.
Build and 244 unit tests pass; `editor-only-extras.mjs` verifies real output,
no automatic evaluation, view switching/removal/cleanup, preference independence,
source preservation, restart and 320px fit. Run the original editor-only,
Playback and inline-visual suites for regressions. Listening remains manual.

### Live code highlights in the minimal editor

The screenshot-style token glow, active line shading and gutter pulses can be
switched on separately under Optional visuals → **Show live code highlights in
editor-only mode**. This uses the existing real audio-clock hap renderer; it is
not another animation or evaluator. The `editorOnlyExtras.highlighting` boolean
defaults off, survives restart and does not change the normal editor's highlight
setting. On/off applies during playback without RUN; edited source still requires
RUN to validate locations. Build, 245 units and the real-engine
`editor-only-highlights.mjs` test passed (tokens/lines, live toggling, no reevaluation,
normal-setting independence and persistence).


### Explicit toolbar, More or hidden placement

Toolbar after NEW now has a main checkbox and a separate **in More** checkbox for
each action. Unchecking the main checkbox removes the action from both places.
Checking in More moves it there; unchecking that removes it too. These placements
are mutually exclusive and persist in `toolbarVisible` plus new `toolbarMore`.
Old profiles without toolbarMore get an empty list, so previously unchecked Help,
Samples etc. no longer reappear implicitly. Unknown IDs/duplicates are discarded;
toolbar placement wins over duplicate More entries. Order/IDs remain stable.

Focus/Performance presets explicitly place their remaining actions in More.
Editor-only mode moves enabled normal toolbar actions into More temporarily, but
never resurrects fully removed actions. More → customize toolbar is always present
as the recovery route to Settings. Command-palette functionality and the underlying
features remain available; this is presentation configuration, not feature deletion.
Reset toolbar restores all default toolbar buttons and clears More placement.

Build, 246 units and toolbar/layout/editor-only/highlight browser checks pass,
including Help/Samples removal, explicit More placement, restart, reset, keyboard
Escape, customization access and 320px fit. No audio/save/reward/native contracts
were changed and no package/Steam upload was made.

### Second bottom-left companion (editor-only)

With **Show ASCII companion in editor-only mode** enabled, playback now shows two
companions in the reserved footer area: the existing main preset on the right and
a second preset at bottom left. **Bottom-left companion** selects the second one
(default Tiny robot; None hides it). The validated `editorOnlyExtras.leftCompanion`
ID persists with profile settings. No new executable configuration is accepted.
Main placement is temporarily right in this layout; its normal placement preference
is unchanged and restored when leaving editor-only mode.

The same checkbox hides both. Both use the existing size/palette/color/speed,
Animations and reduced-motion preferences. Optional reactivity uses the existing
bounded per-instance analyser lifecycle; no extra scheduler or audible connection
is created. STOP removes both, and leaving editor-only mode removes the second.
Decorations never overlay editor text or cover save/conflict/error messages.
Build, 247 units, `editor-only-left-companion.mjs`, editor-only extras and companion
customization suites plus 21 existing terminal checks pass: geometry, normal-mode
isolation, None/off, live energy, reduced motion, no reevaluation, restart, errors
and 320px non-overlap. Hardware listening remains manual; no Steam/package changes.
