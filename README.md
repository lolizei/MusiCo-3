# MusiCo:3 | Code for Music

MusiCo:3 is a free desktop live-coding music studio for Windows and Linux, powered by Strudel. Write a pattern, press RUN, and change the music while it plays. MusiCo:3 is an independent project and is not affiliated with or endorsed by the Strudel project.

The full Steam release is Coming Soon and is not released yet. Available development builds are prereleases.

## Get the app

Download the Windows x64 ZIP from [GitHub Releases](https://github.com/lolizei/MusiCo-3/releases).
Extract the complete ZIP, then open `MusiCo-3/MusiCo-3.exe` inside the extracted
folder. No Node.js, browser or development server is required. Keep the app's
support files alongside the executable.

Desktop builds are development prereleases and unsigned. Antivirus review of
earlier artifacts remains unresolved; no clean scanner verdict is claimed for
this build. See [the security review](docs/SECURITY-REVIEW.md).

Native Linux x64 starts directly on Linux Mint 22.3. Production builds, source
tests and simulated Cloud file-transfer checks passed on 2026-10-13. Steam
launch, real Steam syncing and listening remain separate acceptance checks. See
[Linux installation and diagnostics](docs/LINUX.md). Steam Deck is unverified.

## Make your first beat

1. Open HELP ♡ and choose an example, or paste the pattern below into the editor.
2. Press RUN or **Ctrl+Enter** (**Cmd+Enter** on macOS browsers).
3. Change the notes and press RUN again to update playback.
4. Use STOP or **Ctrl+. / Cmd+.** to silence playback.
5. Save your project to keep editable code. Recording/export saves audio instead.

```js
setcpm(90 / 4)
note("c4 e4 g4 e4").s("piano").gain(0.3)
```

The bundled Salamander piano and built-in synths work offline. Drum samples
normally download on first use. The [sample guide](docs/SAMPLES.md) explains
additional sources and sharing code with sample loaders.

## Features

- Real CodeMirror editor with search/replace, undo/redo and Strudel completions.
- Multiple project tabs, unsaved-work recovery and project JSON import/export.
- Searchable command palette, customizable shortcuts and a beginner music guide.
- Reusable personal snippets, library import/export and snippet previews that
  preserve editor code and use the same playback engine.
- Piano-roll sketch editor for notes, chords and drums; evaluated note view and
  a compact animated piano following actual Strudel note events and instruments.
- Themes, validated theme JSON import/export, panel fonts, CRT effects and
  customizable ASCII companions. Motion preferences respect reduced motion.
- Master volume/mute, actual output meters, WAV recording/export and lossless
  FLAC export of the same stereo PCM16 recording. Compression varies by song.
- Session audio-output selection where supported; System default otherwise.
- User-managed sample source lists and developer engine adapters from source.
- Experimental Windows Sonic Pi bridge, requiring a separate Sonic Pi 5.0.0
  installation and consent to run trusted Ruby. Disabled in browsers and Linux.

The note animation observes evaluated/triggered notes; it does not transcribe
arbitrary audio. Previews replace current playback on the singleton engine.

Useful terminal commands: `cmd` or `help`, `play`, `stop`, `copy`, `pianoroll`,
`samples`, `customize`, and desktop-only `quit` / `exit`. Quit preserves normal
unsaved-project and recording warnings. Terminal commands are app actions.

## Current status — 0.2.1 development

Linux development dependencies were reinstalled natively after the Windows-to-Mint
migration. TypeScript/Vite build, 191 unit tests, the documented browser/audio
smoke suites and two-minute endurance checks passed on Mint 22.3 on 2026-10-13.
A fresh 0.2.0 Linux archive passed current-source/package checks and direct startup.
See [the verification record](docs/MINT_MIGRATION.md).

Builds now show a version/revision/source-snapshot ID in the native window title.
Platform manifests record the revision, dirty flag, snapshot/payload hashes and
SHA-256 archive hashes; see [build identification](docs/BUILD_IDENTIFICATION.md).
A dirty build includes existing uncommitted source changes, so the commit alone
is not its complete source identity. Matching source is included with each package.

Desktop Cloud save profiles, migration and conflict handling are implemented.
The 13 native Cloud checks simulate file transfer; they do not test Steam Cloud.
Speaker/headphone listening, physical output switching, actual Steam install/
launch and Windows↔Linux Steam syncing remain unverified. Windows clean-machine
acceptance, antivirus findings, release/license review and store preparation remain
open. No public-release or branch activation is implied by a build upload.

Upload confirmed on 2026-10-13: **Steam Build 25913344**, main App **5067350**.
Windows depot 5067351 manifest **8576173867105565698**; Linux depot 5067352
manifest **6524470382478142594**. Both contain the matching 0.2.1 app and source.
Both preview manifests, app hashes, source inclusion and Linux executable flags
passed before upload. Fresh SteamCMD completion logs confirm both depot uploads
and the combined build. No SetLive field or activation command was used; branch
activation and public release were not performed. Actual Steam installation,
launch and Steam Cloud syncing remain unverified.

## Build history — through 2026-10-06

The following records describe earlier local builds and uploads. Their pending
or untested statements refer to those artifacts and dates, not the current Mint
source-verification record. Steam server/branch status has not been rechecked.


Desktop save files and **CLOUD** profile setup are implemented for Steam
Auto-Cloud: songs/code, settings, snippets, sample-source metadata, piano-roll
sketches and Discoveries. Existing local saves migrate; independent collection
edits are kept for review, with export and explicit resolution. Recordings and
audio caches are excluded. Steamworks activation, Steam transport and
Windows/Linux round-trip acceptance remain unverified. See
[Cloud setup and testing](docs/STEAM_CLOUD.md). This change is not uploaded.
Local verification: strict build/typecheck, 191 unit tests, 13 packaged Windows
Cloud checks and 16 desktop checks, plus the browser smoke suites. Test Windows
build: `release/cloud-test/win-unpacked/MusiCo-3.exe`. Linux packaging is prepared;
runtime and actual Steam syncing still need acceptance testing.

Local **Discoveries** now reward experimentation with 16 badges: changing the
theme or ASCII companion, exploring HELP, saving and playing a song, recording
and exporting, piano-roll melodies, Sound Math, distinct starter sounds/snippets
and active exploration time. Open **♡ DISCOVERIES** to see progress or disable
quiet celebrations. Every tool remains available from the start; there are no
streaks or deadlines. Progress is saved per device/profile. These are local
badges, not Steam achievements; native Steam integration needs licensing review
because Strudel is AGPL. See [reward rules and verification](docs/ACHIEVEMENTS.md).
This source update has not been uploaded to Steam.

Steam media prepared locally in `release/steam-media`: six real 1080p app
screenshots and a 47.5-second trailer with an original hardbass demo and the
actual Strudel stereo output. Typing is scripted with pauses. Media decoding,
dimensions and output levels were checked. All six screenshots and the trailer
are now saved and visible in the Steamworks store BETA preview; listening remains
manual. Original capsule/library/icon artwork is prepared in
`release/steam-media/artwork`, with editable SVGs in `steam/store-page/artwork`.
Store capsules are saved; library artwork is at 4/5. A simpler text-free library
hero replaces one rejected by Steam's automated validation; re-upload is pending.
The remaining checklist and Valve's approval still block a public
Coming Soon page. The main app remains unreleased. Capture helpers are `scripts/steam-media.mjs` and
`scripts/steam-screenshots.mjs`.

Latest Linux build uploaded to Steam on 2026-10-06: **25756433**, Linux depot
5067352 manifest **4894062022338730671**. Includes the latest Windows feature
set (expanded guide, Sound Math, documentation links and Tab focus fixes); the
verified Windows manifest **6022883511532472894** is retained unchanged.
Strict build/typecheck, 173 unit tests, 59 real browser checks and 22 Linux
archive checks passed, plus packaged policy/worklet/piano checks and Steam
executable flags. Linux runtime/audio and the earlier Steam startup failure
remain unverified. Branch activation is pending Steamworks sign-in; this
upload does not release the store product or populate Playtest App 5399950.

Updated local Steam copy pack (2026-10-06): Coming Soon + limited-signup Playtest
setup, English/German descriptions, community announcements, beta notices and
a MusiCo:3-themed explanatory EULA with the unchanged AGPL appended. Identity
and privacy details remain `[[REPLACE]]` for owner completion/review. Nothing
was published and no Playtest child app was created. Start at
[the page pack](steam/store-page/README.md).

Tab follow-up: repeated Tab now indents and keeps editor focus when no
suggestion is open; Shift+Tab outdents. Escape then Tab intentionally exits the
editor for keyboard accessibility. Verified strict build/typecheck, 173 unit
tests, 59 real browser checks and 9 packaged autocomplete checks. Local app:
`release/tab-indent/win-unpacked/MusiCo-3.exe`. Included in Steam upload
**25739262** (2026-10-06); activation pending Steamworks browser sign-in.

Editor update: autocomplete supports ↑/↓ selection and Tab to insert the
selected suggestion. The older Steam build uses focus navigation when the list closes;
the local follow-up above changes that to indentation.
Verified strict build/typecheck, 173 unit tests and 57 real production browser
checks, plus 7 packaged Windows autocomplete checks, including global/method
completion and keyboard focus. Local Windows build:
`release/autocomplete/win-unpacked/MusiCo-3.exe`. Uploaded to Steam as
**25737921**, activation pending Steamworks sign-in. GitHub binaries are older.

HELP → reference's synths/notation/effects links now dispatch to
the default browser in the desktop app. Other external popups stay blocked.
Verified build/typecheck, 173 unit tests and 8 packaged documentation checks
with OS browser dispatch intercepted. Local app: `release/docs-links/win-unpacked/MusiCo-3.exe`.
Included in Steam upload 25736678; activation pending. GitHub binaries are older.

Beginner-help update: 12 lessons with a lesson picker, 10 melody starters,
80 searchable/previewable snippets, scale/chord/rhythm explanations and a
searchable reference with sound design and troubleshooting. New snippets include
offline percussion, FM bass/bells, hardbass, piano and chord progressions.
Included in Steam upload 25736678; activation pending. GitHub binaries are older.
Verified strict build/typecheck, 171 unit tests, 177 existing smoke checks and
130 beginner checks each in the production browser and packaged Windows app.
Current local test build: `release/docs-links/win-unpacked/MusiCo-3.exe`.
Listening remains manual; see the beginner checks in docs/TESTING.md.

Local addition: **SOUND MATH** opens ten original synth-based genre sketches
(Brazilian/drift phonk, hardstyle, dubstep, reggaeton, gabber, darksynth, techno,
drum & bass and hard bounce). Choose sine/triangle/saw/square/exponential decay,
rate and range to control bass cutoff, volume or pan. A formula graph explains
the control; it is not a measured waveform. Strudel samples it at bass-event
starts. Preview uses the existing engine; Create opens an editable new tab.
No external samples or new dependencies. Arbitrary typed formulas and exact
reproduction of reference audio are not implemented. Listening remains manual.
You can now draw a repeating 16-point control curve with mouse/touch or edit its
points with keyboard sliders. Bass waveform, distortion, level, attack, decay
and release are adjustable. Press Preview again to hear changes; generated code
retains the custom sound when saved as a project.
Verified strict build/typecheck, 161 unit tests, 177 existing smoke checks and
22 sound-math checks each in the real browser and packaged Windows app.
These additions are included in Steam Build **25736678**; branch activation
is pending Steamworks browser sign-in. GitHub binaries have not been updated.

The newest checked Windows build was uploaded to Steam on **2026-10-06** as
**Build 25739262**, including Tab indentation/focus retention, arrow autocomplete,
the expanded beginner guide, documentation-link
fix, SOUND MATH, mouse-drawn control curves and bass
sound design, plus the compact live piano, note view, snippet previews and
guarded quit/exit. The existing Linux depot was retained unchanged.
**Branch activation is pending verification**; this upload did not perform a
public store release. Details: [Steam build status](steam/README.md).

Verified for this source/build:

- Strict TypeScript checking and Vite production build.
- 173 unit tests; 177 production/call-counting smoke checks passed before the
  documentation-only desktop change, which has 8 additional packaged checks.
- 11 real-output/resource checks, including blocked sample downloads.
- 16 live-piano browser checks and 16 packaged Windows checks; 17 packaged
  note-view, preview and quit regressions.
- Actual offline piano output, chord/scale highlights, rests, STOP, live updates,
  preview behavior and motion preferences. Staged app hashes match the tested app.

Signal measurements are not listening verification. The initial audio checklist
was accepted on the owner's qualified listening report. New piano/preview
listening, physical output switching and Linux Steam acceptance remain manual.
See [testing instructions](docs/TESTING.md) and [changelog](CHANGELOG.md).

## Develop and customize

Requires **Node.js 22.12+** and npm.

```sh
npm ci
npm run dev
```

The development server uses localhost. For checks:

```sh
npm run typecheck
npm test
npx playwright install chromium
npm run test:smoke
npm run test:audio
npm run test:live-piano
npm run test:note-preview
```

`npm run build` creates the production web app. `npm run desktop:share` builds
the Windows ZIP with matching source and dependency licenses.
`npm run desktop:linux:share` creates the native Linux TAR.GZ (also requires
Python 3.10+). Steam preparation commands create preview-only staging; they do
not upload or activate a branch.

See [desktop packaging](docs/DESKTOP.md), [customization](docs/CUSTOMIZING.md),
[developer engine extensions](docs/ENGINE_EXTENSIONS.md),
[Strudel API audit](docs/STRUDEL_API.md) and [Steam preparation](docs/STEAM_RELEASE.md).
English/German store descriptions, EULA/license notices, privacy/support drafts
and submission guidance are in the [Steam page pack](steam/store-page/README.md).
Owner details use `[[REPLACE]]`; legal text and hardware requirements remain drafts.

## Project structure

| Directory | Purpose |
| --- | --- |
| `src/app` | App shell, palette and global shortcuts |
| `src/editor` | CodeMirror, piano-roll editor and note visuals |
| `src/engines` | Adapter interface, singleton registry, Strudel and extensions |
| `src/audio` | Output controls, recording and audio export |
| `src/projects` | Saved projects, tabs, examples and recovery |
| `src/samples` | User sample sources and sharing |
| `src/settings`, `src/themes` | Persisted customization and theme validation |
| `src/terminal`, `src/tutorials`, `src/ui` | Commands, guides and interface |
| `desktop`, `build`, `scripts` | Desktop integration, worklet bundling and packaging |
| `tests/unit`, `tests/smoke` | Pure logic, browser, audio and packaged-app checks |

## Limits and licenses

Drums need a reachable sample source on first use. RolandTR808 is not bundled:
its redistribution permission has not been established. Additional sample packs
have their own terms; shared code does not grant sample redistribution rights.
See [sample licenses](docs/SAMPLE_LICENSES.md) and
[audio-export library licenses](docs/AUDIO_EXPORT_LICENSES.md).

No arbitrary-song transcription or automatic beat reconstruction is implemented.
Developer engines require rebuilding the app; importing a library JSON does not
install executable adapters. Browser new-project uses Alt+N because Ctrl+N is
reserved by Chrome. Reliable Strudel tempo readback is unavailable.

The application is **AGPL-3.0-or-later**; Strudel is AGPL-3.0. Distributions must
include matching corresponding source and license notices. Sample assets retain
their separate licenses. No Steamworks SDK is linked; any future SDK integration
requires a compatibility review. See [LICENSE](LICENSE) and the
[Steam release checklist](docs/STEAM_RELEASE.md).
