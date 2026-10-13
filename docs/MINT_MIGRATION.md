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
