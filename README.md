# MusiCo:3 | Code for Music

A desktop live-coding music studio for Windows and Linux, powered by Strudel. Write a beat, press RUN, and change it while it plays. MusiCo:3 is independent and is not affiliated with or endorsed by the Strudel project.

## Reworked Steam version

This source update corresponds to Steam main build **26512254**, application version **0.2.1**, including the ZDJ achievement update. [STEAM_BUILD.json](STEAM_BUILD.json) records the original build identity, depot manifests and application-file hashes. It is the latest build verified in this project's Steam publication records and the locally installed Steam main application; a fresh Steamworks check requires sign-in.

- **Live coding:** Strudel editor, autocomplete, project tabs, live pattern edits and playing-code highlights, including editor-only mode.
- **Piano Roll:** seven octaves, up to eight bars, draw/move/resize notes, box selection, snap, zoom, loop preview and editable code generation.
- **Sound Math:** recipes, curve controls, note-value dots, live preview/playhead and code generation.
- **Plugin Manager:** bundled themes, views, companions and music packs, settings and optional auto-start. Enabling contributions never starts sound.
- **Customization:** retro terminal themes, color/font settings, keyboard shortcuts, ASCII companions and visualizations.
- **Learn and save:** lessons, categorized snippets, local projects and library import/export.
- **Recording:** stereo PCM16 WAV and lossless FLAC export.
- **Steam:** 19 achievements and 14 stats in the main configuration, including a hidden track-naming achievement. Cloud integration has a defined supported scope; real cross-machine acceptance is separate from simulated tests. Playtest rewards and Cloud are disabled by design.

## Run from source

Requires Node.js 22.12 or newer and npm. A keyboard/mouse and a working audio output are recommended.

```bash
npm ci
npm run dev
```

For the native desktop application:

```bash
npm run desktop
```

Developer defaults intentionally disable Steam writes and use the separate Next profile. To prepare the Steam main variant, run `node scripts/prepare-release-source.mjs main` and build the generated source checkout. It embeds the main AppID and identity. Ordinary development should use the SDK-disabled default.

```bash
npm test
npm run build
```

The original update passed 363 unit tests, 17 isolated browser checks and a native SDK-disabled Linux save/restart check. Actual installed-Steam achievement delivery, Windows execution and a real Windows/Linux Cloud round trip were not established by those checks. See [testing](docs/TESTING.md), [desktop packaging](docs/DESKTOP.md), [Cloud](docs/STEAM_CLOUD.md) and [plugin guide](docs/next/PLUGINS_BEGINNER.md).

## Downloads and source identity

[Steam](https://store.steampowered.com/app/5067350/) · [GitHub releases](https://github.com/lolizei/MusiCo-3/releases)

Download the reworked Windows/Linux packages from [v0.2.1-steam.26512254](https://github.com/lolizei/MusiCo-3/releases/tag/v0.2.1-steam.26512254). Their application files match Steam build 26512254; only the embedded source ZIP was replaced with the reviewed public source. Check SHA256SUMS.txt and PROVENANCE.json on the release. Source builds produce a new Git/build identity and are not claimed to be byte-identical to the existing Steam packages. No main-app release, pricing or availability change is made by this GitHub update. Discord presence remains optional, off by default, and deferred for launch; it is not required for music creation.

## Licensing

Application source: **AGPL-3.0-or-later**. Preserve matching source and third-party notices when distributing builds. Bundled piano samples have [separate credits and licensing](docs/SAMPLE_LICENSES.md); rights to externally downloaded samples still apply to exports. [Recording/export licensing](docs/AUDIO_EXPORT_LICENSES.md).
