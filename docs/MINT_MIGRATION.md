# Linux Mint migration verification — 2026-10-13

## Development environment

nvm 0.40.8 was installed for the user without sudo, following the
[official nvm instructions](https://github.com/nvm-sh/nvm). `nvm install 22`
and `nvm alias default 22` selected Node **22.23.3**, npm **10.9.9**.
A fresh interactive Bash shell confirmed both commands; `.bashrc` contains the
nvm initialization and completion lines. The repository root `.nvmrc` pins 22.

`npm ci` installed 399 packages from the existing, unchanged lockfile and
reported zero audit vulnerabilities at that time. This is not antivirus
clearance. Playwright Chromium installed without `--with-deps` or sudo, using
its Ubuntu 24.04 fallback for Mint. The pinned Electron npm package has no
postinstall download; `node node_modules/electron/install.js` installed the
official Linux runtime explicitly.

For another Linux setup:

```sh
nvm install
nvm use
npm ci
node node_modules/electron/install.js
npx playwright install chromium
npm run build
npm test
```

## Dependency preservation and audit

Before reinstalling, the scan found 398 package directories, no packages absent
from the lockfile, no symbolic/local links and no patch files. The entire old
dependency tree was preserved outside `node_modules` at
`.local-tools/migration-2026-10-13/node_modules-windows` (approximately 600 MB).
Comparison with clean same-version packages found only expected generated
Electron runtime files and platform-specific esbuild executables; no custom
source patches or manually added package files were identified.

The detailed comparison is
`.local-tools/migration-2026-10-13/dependency-scan.json`. Raw test logs live in
the same directory, which is ignored by Git. Keep this backup until satisfied
with the migration.

## Source verification

All checks below passed on Mint 22.3 with native Linux dependencies:

| Check | Result |
| --- | --- |
| TypeScript and Vite production build | Pass |
| Unit tests | 191 pass |
| Main browser smoke suite | 204 pass across eight suites |
| Audio levels / resource failures | 11 pass |
| WAV recording | 14 pass |
| Feedback: FLAC round-trip, fonts and output API | 18 pass |
| Live piano | 16 pass |
| Note preview | 10 call-count + 16 real-engine checks pass |
| Customization | 46 call-count + 46 real-engine checks pass |
| Beginner guide | 130 pass |
| Terminal animations | 21 pass |
| Sound Math | 22 pass |
| Visible two-minute endurance | 15 pass |
| Optional startup | 13 pass |
| Native Cloud save/migration/conflicts | 13 pass |

The initial `npm test` attempt hit sandbox `EPERM` while opening tsx's local
IPC socket. It passed outside that sandbox; this was an execution-environment
restriction. Browser tests likewise needed local servers and process access.
Vite's large-chunk warning remains advisory; the production build succeeded.

One test-harness bug was corrected with owner approval: Cloud tests hardcoded
Windows `electron.exe`. They now resolve the installed Electron executable via
the package, retaining explicit packaged-app path overrides. No application
logic bug was found in these runs.

These checks measure signals, inspect exports and simulate Cloud file transfer.
They do not verify audible output, physical device switching, actual Steam
syncing or Steam installation/launch. Existing antivirus findings remain open.

## Fresh Linux package

`npm run desktop:linux:share` succeeded. The previous complete `release/linux`
directory was preserved as `release/linux-before-mint-2026-10-13`; other existing
Windows and Linux builds were left in place. The fresh version is still 0.2.0.

Current output:

- `release/linux/MusiCo-3-0.2.0-linux-x64.tar.gz`
- `release/linux/MusiCo-3-0.2.0-linux-source.zip`
- `release/linux/PACKAGE.json` and `SHA256SUMS.txt`

Package content paths are now relative to the directory containing PACKAGE.json,
with forward slashes. Both consumers (the package checker and the Linux preview
preparation script) resolve against that directory, rather than the shell's
working directory. No preview preparation or Steam action was executed.
This uses Node's platform-native path resolution for Windows and Linux; Windows
execution has not been retested from Mint.

Static checks passed: all packaged desktop/Cloud files and production assets
match the current build, plus 36 archive checks covering actual x64 ELF files,
permissions, adjacent runtime files, embedded app identity, matching source ZIP,
current Cloud sources, lockfile, Node pin, piano assets and notices. One initial
ad hoc package.json equality check was too strict: Electron Builder deliberately
removes development fields. Runtime metadata fields match. A new library check
initially assumed libEGL/libGLESv2; it was corrected to the pinned runtime's
actual libvk_swiftshader/libvulkan files. Neither was an application defect.

The TAR was extracted into the ignored migration directory. Its executable
started directly with working directory `/tmp` and an isolated profile, reached
`beat://app/index.html` in the ready state, and displayed CLOUD. No playback or
Steam action was performed during this startup check. The screenshot and JSON
record are in `.local-tools/migration-2026-10-13/fresh-linux-startup.*`.
`runtimeTested: false` continues to mean complete runtime/audio acceptance is
pending; direct startup alone is verified here.

## Deferred work and owner checklist

Stopping after task 2 as requested. Approved task-3 plan: version 0.2.1, a visible
build ID in the app, and a manifest with source commit, dirty-state flag,
platform/architecture and archive SHA-256 hashes. It has not been applied.
Existing SHA256SUMS.txt is the older checksum mechanism, not that new manifest.
Task 4 (README/Linux/Cloud current-status and history cleanup) is also pending.

- [ ] Listening through speakers/headphones and physical output switching.
- [ ] WAV/FLAC export listening and playback in another player.
- [ ] Steam install/launch/update on Linux.
- [ ] Real Windows → Linux → Windows Steam Cloud syncing, including conflicts.
- [ ] Windows clean-machine installation/update and optional Sonic Pi checks.
- [ ] Exact final-artifact antivirus review; previous findings remain unresolved.
- [ ] License/provenance review; no licensing decisions were made here.
- [ ] Publisher/contact/privacy placeholders and remaining store artwork.
- [ ] Steamworks Coming Soon/Playtest status, branch uploads and activation.

No uploads, Steamworks settings, branch configuration, legal placeholders,
system packages or sudo commands were changed.
