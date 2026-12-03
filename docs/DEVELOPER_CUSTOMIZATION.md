# Customizing MusiCo-3 / BEAT.EXE

Current source guide, 17 October 2026. Read PROJECT_HANDOVER.md and
CUSTOM_WORKSPACE.md first. These instructions do not deploy or package anything.

## Two different kinds of customization

**End users** can change themes, fonts, companions, toolbar order/visibility,
workspace presets and inline-view preferences in Settings. Projects and personal
snippets are editable music code; RUN or explicit Preview evaluates music. Theme
JSON is validated color data. Companion settings are enumerations, not scripts.
Profile settings, projects and personal snippets are included in the existing
Cloud snapshot format, but real Steam sync is still awaiting owner acceptance.

**Developers** edit trusted application source and rebuild. There is no downloaded
plugin loader, animation script evaluator, URL installer or user-facing engine
installation command. Importing a project or snippet must not silently install an
engine or run music. Trusted source extensions execute with renderer privileges;
they are not isolated plugins. Native APIs remain separately guarded/reviewed.
Do not extend preload or add dependencies without owner approval.

## Themes and terminal styling

Files/interfaces: `src/themes/themes.ts` (`Theme`, `ThemeColors`, `THEMES`,
`applyTheme`), `themeFiles.ts` (validation/import/export),
`src/styles/global.css`, `src/editor/CodeEditor.tsx` (CodeMirror theme).

End users: Settings → theme customization/export/import. Only all ten #RRGGBB
colors are accepted; imported CSS/JS/URLs are not supported. No rebuild needed.
For a trusted built-in variant, add this after the THEMES array declaration:

```ts
THEMES.push({
  ...THEMES[0], id: 'quiet-mint', name: 'Quiet mint',
  colors: { ...THEMES[0].colors, accent: '#86E5B7', highlight: '#B4E3D0' },
});
```

Rebuild required for source/CSS edits. Keep IDs stable. Use CSS variables `--bg`,
`--bg-raised`, `--fg`, `--fg-muted`, `--accent`, `--highlight`, `--error`, `--warn`,
`--border`, `--selection`; do not hard-code unreadable text over every theme.
Theme changes must not recreate audio, move editor focus or mutate the song.
Components owning observers/listeners must remove them on unmount.
Tests: theme/settings unit tests, build/full unit suite,
`tests/smoke/customization.mjs`, `real.mjs`; manually check contrast and motion.

## ASCII companion presets

Files/interfaces: `src/terminal/animations.ts` (`TERMINAL_ANIMATIONS`,
`TerminalAnimationId`, `ANIMATION_SPEEDS`), `companion.ts` (`CompanionOptions`,
`sanitizeCompanion`), `TerminalAnimation.tsx`, `Terminal.tsx`, SettingsPanel.

End users choose the existing presets/speed and bounded options; no rebuild.
Developers can add one four-frame object to TERMINAL_ANIMATIONS, before `as const`:

```ts
{ id: 'tiny-cursor', name: 'Tiny cursor', frames: [
  '[ . ]', '[ : ]', '[ . ]', '[   ]',
] },
```

The inferred ID union and Settings list update automatically. Keep four short,
same-size frames: the CSS timeline assumes four positions. Off uses no frames.
Palette transformations are trusted fixed replacements. Use theme color choices;
no user JS/CSS. Static frame strings own no resources. Reactive companions own
one analyser, typed array, visibility observer and RAF; keep buffer allocation
outside drawing, cap work at 30 fps and disconnect ONLY their own master tap.
Never disconnect the audible destination or record microphone input. Respect
Animations off and both application/OS reduced motion. Errors stay outside audio.
Rebuild required for presets/logic. Tests: companion/settings units,
`companion-customization.mjs`, `terminal-animations.mjs`, `worklets.mjs`.
Actual listening/low-end performance remain manual.

## Snippets and custom melodies

Files/interfaces: `src/tutorials/content.ts` (`Snippet`, `SNIPPETS`, `TutorialStep`,
`TUTORIAL`), `genres/`, `mathMusic.ts`; personal library in `src/tutorials/library.ts` and `PersonalLibrary.tsx`.
End users use the library tab to save/import/export their own melodies; no rebuild.
A minimal offline music example for an editable project/personal snippet:

```js
note("c3 eb3 g3 bb3").s("triangle").gain(0.12)
```

A trusted built-in snippet object in SNIPPETS looks like:

```ts
{ label: 'gentle minor demo', category: 'melody', availability: 'offline',
  info: 'Four minor-chord tones using a built-in synth.',
  code: 'note("c3 eb3 g3 bb3").s("triangle").gain(0.12)' },
```

Source additions require rebuild. Register a new item in the existing array (or
its genre/math module), not a second snippet registry. Do not rename existing
labels: current progress compatibility uses some labels as identifiers. This
workspace task deliberately changes no shipped snippets or reward criteria.
Mark downloads honestly; contextual effects depend on their user's sound.
No snippet should alter native files, install plugins or auto-run on import.
Use normal single-quoted JS separators such as `.join(' ')`; double quotes may
be transformed to mini-notation by Strudel. Previews share/replace the one music
engine, so avoid extra schedulers and cleanly STOP. Reuse bundled synths/piano for
offline tests. Test the actual transpiled output, not only JavaScript syntax.
Tests: build/units, `library.mjs`, `extensions.mjs` (library/import and engine
coverage), `beginner.mjs`, `genre-snippets.mjs`, `math-music.mjs` as relevant.
Inspect licensing/provenance and listening levels before distribution.

## Playback views and inline editor widgets

Files/interfaces: `src/audio/playbackViews.ts` (stable IDs and sanitizer),
`visualizer/render.ts` (`AsciiRenderer`, labels/ASCII mode list), `draw.ts`
(graphic drawing), `scenes.ts`, `AsciiVisualizer.tsx`, `PlaybackPanel.tsx`.
`notes`/`piano` are separate note views; do not treat them as FFT render modes.

End users choose an existing view in Playback or press V in its focused display.
Settings persists the ID and section visibility. No rebuild needed.
For a minimal trusted ASCII view, add `'center-dot'` to VISUALIZER_MODES, add a
label in VISUALIZER_LABELS and include it in ASCII_MODES. Inside AsciiRenderer's
render method, after its existing energy calculation and before other mode
branches, add:

```ts
if (mode === 'center-dot') {
  this.cells[Math.floor(height / 2) * (cols + 1) + Math.floor(cols / 2)] = energy > .02 ? '*' : '.';
  return this.cells.join('');
}
```

This uses actual FFT-derived energy, not inferred beat timing. The existing
Playback menu derives its options/cycling from the ID registry. Rebuild required.
Do not rename shipped IDs. Test validation of unknown IDs, selection/reload, V,
resize, idle state, hidden/unmounted cleanup, and audio preservation. Reuse typed
arrays/scene buffers and the existing AudioContext/master tap. Own/cancel RAFs,
ResizeObserver/font/theme listeners and analyser connections. The main Playback
view's hidden-document RAF checks skip drawing; section hiding unmounts it.
Avoid per-character DOM and work inside audio callbacks.
Tests: build/units, `playback-panel.mjs`, `playback-view-settings.mjs`,
`playback-visuals.mjs`, `live-piano.mjs`, `recording.mjs` as relevant.

Inline widgets are a separate feature in `src/editor/inline/`: runtime cells and
strict source reconciliation, the installed Strudel transpiler's widget metadata,
CodeMirror inline decorations for sliders and a StateField for block visuals.
The engine exposes optional read-only runtime/analyser getters internally, not
native IPC. There is no generic user-widget registry. Only slider, _scope and
_pianoroll are implemented. Consult CUSTOM_WORKSPACE.md for live timing,
source/undo limitations, compact expansion, buffer bounds and voice-tail cleanup.
Neither creating DOM nor expanding a view evaluates code. Unrelated edits, RUN,
STOP, failed evaluations and project switches invalidate location-based resources.
Tests: `inline-sliders.mjs`, `inline-visuals.mjs`, focused inline unit tests.

## Music engine source extensions

Files/interfaces: `src/engines/types.ts` (`MusicEngine`, `EngineDescriptor`,
`EngineCapabilities`), `registry.ts` (singleton instances), `loadExtensions.ts`
(Vite glob), `extensions/catalogue.ts` (metadata validation), `GuardedEngine.ts`
(serialization/cancellation containment). See ENGINE_EXTENSIONS.md for details.

Source-only example: create `src/engines/extensions/tone-demo.engine.ts` with the
following complete module. It accepts only a numeric frequency, does not evaluate
JavaScript, and borrows the existing Strudel/Superdough AudioContext rather than
creating another context. It demonstrates a small alternative adapter, not new
Strudel syntax. The example is documented, **not installed in this checkout**.

```ts engine-example
import type { EngineDescriptor, MusicEngine, EngineListener, EngineState, RunResult, EngineAudioOutput } from '../types';
class ToneDemo implements MusicEngine {
  readonly id = 'tone-demo';
  private listener: EngineListener | null = null;
  private state: EngineState = 'offline';
  private output: EngineAudioOutput | null = null;
  private voice: OscillatorNode | null = null;
  private generation = 0;
  setListener(listener: EngineListener | null) { this.listener = listener; listener?.state(this.state); }
  private status(state: EngineState) { this.state = state; this.listener?.state(state); }
  getState() { return this.state; }
  isPlaying() { return this.voice !== null; }
  getAudioOutput() { return this.output; }
  async init() {
    if (this.output) return;
    const { getAudioContext } = await import('@strudel/web');
    if (this.output) return;
    const context = getAudioContext();
    const node = context.createGain(); node.gain.value = 0.1; node.connect(context.destination);
    this.output = { context, node }; this.status('ready');
  }
  async run(code: string): Promise<RunResult> {
    const hz = Number(code.trim());
    if (!Number.isFinite(hz) || hz < 40 || hz > 2000) return { ok: false, error: { message: 'Enter a frequency between 40 and 2000 Hz.' } };
    const generation = ++this.generation;
    try {
      await this.init(); const output = this.output!; await output.context.resume();
      if (generation !== this.generation) return { ok: false, error: { message: 'Stopped before playback started.' } };
      this.release(); this.voice = output.context.createOscillator();
      this.voice.frequency.value = hz; this.voice.connect(output.node); this.voice.start();
      this.status('playing'); return { ok: true };
    } catch {
      this.release(); this.status('error'); return { ok: false, error: { message: 'Tone output unavailable.' } };
    }
  }
  private release() { if (this.voice) { try { this.voice.stop(); } catch { /* already stopped */ } this.voice.disconnect(); this.voice = null; } }
  stop() { this.generation++; this.release(); this.status(this.output ? 'ready' : 'offline'); }
}
export default {
  id: 'tone-demo', name: 'Tone demo', description: 'A fixed synth tone: enter 40–2000 Hz.',
  language: 'javascript', starterCode: '220', available: true,
  capabilities: { run: true, stop: true, liveUpdate: false, visualization: true },
  create: () => new ToneDemo(),
} satisfies EngineDescriptor;
```

The glob discovers this filename at rebuild; do not manually edit the built-in
registry for source extensions. A unique lowercase ID and explicit boolean
run/stop/liveUpdate/visualization declarations are mandatory. Mark unavailable
engines honestly, with a reason and disabled capabilities. The example's
visualization is real audio output for master meter/recording; it does not expose
Strudel note snapshots, token locations or inline-widget APIs. The built-in
Strudel-only Playback panel is intentionally not automatically enabled for a new
engine. To support further UI, add a reviewed typed interface and real data,
rather than pretending FFT data is notes. Extension guards currently forward the
existing output/note methods, not Strudel's new inline-runtime methods.

Keep init idempotent and silent; detach listeners on null; STOP must cancel late
initialization/evaluation and release voices. Own output gains stay connected for
the lifetime of the page singleton; disconnect voices on STOP, and dispose all
owned listeners/processes when adding a future explicit engine-disposal lifecycle.
Do not close the shared AudioContext. A wrapper cannot fix a backend whose STOP
fails to silence. Handle runtime errors through EngineListener without leaking
private source into diagnostics. Never expose arbitrary native API names.

Tests: focused adapter/registry/guard units, build/full units,
`tests/smoke/extensions.mjs`; add real-output, STOP-during-init/run, repeated RUN,
engine-switch, unavailable-backend and save/reload coverage for each new adapter.
The documentation unit test typechecks this module virtually, and checks its basic
RUN/STOP/invalid-input lifecycle with a fake Web Audio host. It does not prove
hardware sound quality or that a future backend is safe.
`tests/smoke/customization-guide.mjs` also runs this documented module directly in
an isolated real browser (without registering it), measuring output and STOP. Packaging/releasing a
new engine requires separate distribution/license review and authorization.

## Settings, compatibility and verification

Toolbar placement uses stable IDs with separate toolbarVisible/toolbarMore lists.
Unchecked actions are hidden, and More placement is opt-in. Keep the unconditional
More → customize toolbar recovery route. Editor-only token highlighting uses the
independent strictly boolean editorOnlyExtras.highlighting setting.

Use small typed registries and pure sanitizers. Extend existing Settings/profile
persistence; never add executable preferences. Defaults must migrate old/unknown
values safely. New settings must not mark the song dirty, affect native identity
or grant rewards. Existing snippet labels, legacy progress keys and Steam API IDs
remain compatibility contracts. No new schema, achievement, leaderboard or plugin
framework was introduced here.

Each feature stage ran build/units and its relevant isolated browser/audio tests.
See CUSTOM_WORKSPACE.md for actual counts/results. Run tests with temporary
profiles only. Simulated Cloud transfer, mocked Steam SDK calls and measured
browser audio cannot establish real two-machine sync, server persistence,
physical output switching, perceived timing or glitch-free listening. Those still
need the owner's Windows/Linux hardware and Steam account. No upload, repackaging,
Steamworks/branch change or public publication is authorized by this guide.
