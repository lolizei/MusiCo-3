# Playback visuals

## Use

Press RUN in a Strudel project. Sounding mini-notation tokens glow in the editor,
with dim shading across their source line. SETTINGS → Highlight sounding code
tokens turns this off independently of the visualizer. Editing clears stale
locations until the next successful RUN. STOP and failed evaluation also clear
marks, even if Strudel continues the previous pattern after an evaluation error.

The shared playback panel starts collapsed. Choose one of **13 views**: Spectrum,
Scope, Hacker, ASCII rain/pulse, Orbit scope, Starfield, ASCII tunnel/city/donut/fire,
Note timeline or Live piano. Only the selected view mounts. V cycles all 13 when
the display/panel is focused; input/select/button shortcuts retain normal behavior.
Settings saves panel visibility. All views use the theme; no ASCII-only switch.

Tokens flash and fade over their scheduled duration, with gain/velocity affecting
brightness. Theme colors distinguish inferred kick/snare/hat/bass/synth families;
active gutters pulse and an underline shows event progress. Unknown sound IDs
fall back to synth; classification is based on metadata, not audio analysis.
The highlight toggle disables the entire token/line/gutter feature.

## Architecture

`StrudelEngine` wraps the single @strudel/web REPL pattern with a non-dominant
onTrigger callback, preserving audio and existing user triggers. It reads hap
context locations from real scheduled events. The installed web bundle uses
`{start, end}` objects; tuple offsets are supported too. The absolute target
argument supplies audio onset, and whole-arc cycle duration divided by cps gives
end time. Audio output timestamps compensate output latency where available;
AudioContext.currentTime is the fallback. Each evaluation has an independent
revision and bounded token buffer, so obsolete callbacks cannot restore marks.

`src/editor/playback/highlighting.ts` adapts the StateEffect/StateField and
Decoration approach of Strudel's published
[CodeMirror highlighting module](https://unpkg.com/@strudel/codemirror@1.3.0/highlight.mjs).
It pools active mark records and updates decorations once per frame only when
the quantized range/intensity/progress state changes. It checks source
identity per revision, and deliberately invalidates edits instead of remapping
an unevaluated document. Markers use existing theme variables. Animation frames
choose active tokens against the audio clock, not scheduler query time.

`src/audio/visualizer` contains an independent reusable grid renderer and React
canvas panel. Superdough's named analysers are pattern sends rather than a
connected master analyser; this panel therefore taps the existing final
`destinationGain` with one AnalyserNode, fftSize 2048. It never reconnects the
audible route or changes gains. Analysis and drawing happen in requestAnimationFrame
at a capped 30 fps and pause drawing in background tabs. Typed arrays, bin levels,
peaks and grid storage are reused. Spectrum bins are logarithmic with attack and
release smoothing and slow peak decay. Scope draws the normalized waveform; hacker mode
uses bass/overall energy to drive a pulsing radial density pattern. Silence draws
a flat line. ResizeObserver, font loading and theme changes recompute font metrics,
grid size and canvas backing scale. Cleanup removes listeners and the tap.

## Verification (Linux Chromium, 14 October 2026)

Run `npm run test:playback-visuals` and `npm test`.

The real Strudel browser test covers nested synth tokens and the exact pattern
`s("bd sd [hh hh] sd")`, using deterministic local WAV fixtures for drum downloads.
It checks source edits, replacement evaluation, STOP, failed evaluation, the
highlight toggle, eleven visualizer modes during audio, all-view V cycling, ASCII fallback,
resizing, hide/show, and browser errors. No engine mocks are used. An output probe
measures actual final-output samples; the fixtures do not establish production
sample-server availability or perceived sound quality.

Measured highlight onset delays in the final run stayed below 20 ms against the audio output clock.
The eleven audio modes each drew about 30 frames/second. A 300-iteration text-update
benchmark measured approximately 0.038 ms/update for pre versus 0.020 ms for
canvas; canvas was selected. Actual final output stayed nonzero with no clipped
samples observed. These are browser measurements on this machine, not a guarantee
for every GPU, audio device, Bluetooth path or desktop platform. Listening for
clicks/glitches and perceived sync on real speakers/headphones is still needed.
Windows/Electron runtime acceptance and Steam upload are outside this change.

## Steam-only achievement UI

Discoveries, local badge lists and celebration popups were removed. Steam
achievement status/errors and retry are in Settings. The existing progress save
format/key is retained for compatibility and offline retries; this cache is not
a separate user-facing rewards system. No existing saves or Steam unlocks are
deleted. The toolbar sanitizer removes obsolete Discoveries entries.

Current UI checks: `node tests/smoke/playback-panel.mjs` and
`node tests/smoke/steam-achievements.mjs` (the latter mocks SDK responses).
The legacy discoveries smoke entry redirects to the replacement panel check.

## Earlier visualizer additions

Playback now includes ASCII rain (frequency-driven character trails), ASCII pulse
(a bass-driven character ring), Orbit scope (waveform around a circle) and Starfield
(an energy-driven particle field). Together with Spectrum, Scope and Hacker these formed the earlier seven audio
modes, alongside Note timeline and Live piano. V now cycles those modes plus the four new scenes and both note views. Rain/particle movement integrates speed
over time, so changes in volume do not jump their animation phase. All use the
same existing analyser and 30 fps UI loop; no dependencies were added.

## Tunnel, city, donut and fire

`scenes.ts` draws into the reusable character grid. Tunnel integrates energy/bass
into travel speed; City mirrors logarithmic bins around the center and retains
slow-falling peaks; Donut uses a reusable depth buffer for its rotating projected
surface; Fire propagates smoothed energy through two reused heat buffers. All use
the existing 30 fps analyser loop. Silence settles to a flat line and idle prompt.

The optional 2.4-second welcome is skippable and does not replay on RUN. Brief
RUN/STOP/evaluation-error confirmations are decorative; terminal errors/status
remain authoritative. Settings → Reduce motion is saved and combines with the
OS preference. It suppresses welcome/feedback and calms idle/guide decorations;
essential audio displays continue responding to sound.

## Current test scope

`npm test`, `npm run test:playback-visuals` and
`node tests/smoke/playback-panel.mjs` cover the editor and all 13 panel views.
`node tests/smoke/highlight-fade.mjs` checks changing intensity/foreground contrast,
progress, gutter feedback, zero-gain suppression and low/high-note families.
`npm run test:guide-motion` checks the three teaching illustrations, persisted and
OS motion preferences, single visible frames and 320px layout.
`npm run test:terminal-feedback` checks welcome dismissal and RUN/STOP/error/idle.

The dense profile uses eight layers, 32 events per cycle and 2 cps for 12 seconds;
it measures frame gaps and visible mark count. Repeated RUN/STOP checks compare
retained JS heap after explicit test-only GC outside the timing window. These
are finite regression checks, not proof against every leak or hardware dropout.
No visualization drawing runs inside audio callbacks. Typed arrays and mark/grid
buffers are reused; text strings and decoration transactions still allocate.

Final local profile: highlight onset measurements stayed below 20 ms; dense editor
frames had a 16.7 ms p95 and 16.8 ms maximum, with at most 16 visible token marks.
Stopped-run retained heap samples were 10,645,144 / 10,865,676 / 10,938,304 /
11,093,708 bytes after explicit GC. The ~0.45 MB difference passed the 4 MiB
regression threshold; three repeats cannot prove long-session leak freedom.
All eleven modes advanced at approximately 30 fps. Hardware perception remains
unverified. These values describe this Mint/Chromium run, not universal budgets.
