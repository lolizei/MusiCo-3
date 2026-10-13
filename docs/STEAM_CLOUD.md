# Desktop saves and Steam Auto-Cloud

Implemented file persistence; Steam transport is not yet configured or verified.
No Steamworks SDK is linked. Valve supports Auto-Cloud for applications that
do not integrate its storage API: [official Cloud documentation](https://partner.steamgames.com/doc/features/cloud).

## In the app

Desktop builds have a CLOUD button. The original local profile migrates existing
Chromium saves into native JSON files and leaves the original browser storage
untouched. Browsers continue using browser storage.

Enter your public 17-digit SteamID64 in CLOUD, optionally copy your local saves
into an empty Cloud profile, then close and reopen the app. Use the same ID on
both PCs. This is an explicit profile selection, not authentication; the app
does not obtain your Steam identity from an SDK. Do not enter a login/password.
Use the profile belonging to the Steam account launching the app. Switching
accounts does not automatically copy another account's music. To return to old
local saves, choose Use local profile and restart.

Synced collections: saved projects/code, settings including custom theme/fonts/
shortcuts, personal snippets, sample-source metadata, Discoveries and piano-roll
sketches. Workspace tabs/unsaved recovery, Sonic Pi installation/consent data,
audio caches and exported WAV/FLAC files are excluded. Installed fonts must also
exist on the destination computer. Unknown fonts use normal fallbacks.

File writes run asynchronously in the main process and replace files atomically.
Save errors appear in the app; export open work before closing if a write fails.
The Cloud panel reports disk status, not whether Steam completed a sync.

## Steamworks configuration (App 5067350)

After testing the build, open Application → Steam Cloud:

- Byte quota per user: `268435456` (256 MiB).
- Number of files allowed per user: `64`.
- Enable developers-only support while validating, where applicable.
- Shared Cloud App ID: `0`. Do not share with the unreleased Playtest yet.

Use one root and a Linux override, not independent OS roots. Independent roots
partition the data instead of synchronising it across platforms.

| Root field | Value |
| --- | --- |
| Root | `WinAppDataRoaming` |
| Subdirectory | `MusiCo-3/cloud/users/{64BitSteamID}` |
| Pattern | `sync-*.json` |
| OS | All OSes |
| Recursive | No |

| Override field | Value |
| --- | --- |
| Original root | `WinAppDataRoaming` |
| OS | Linux |
| New root | `LinuxHome` |
| Add/Replace Path | `.config/MusiCo-3/cloud/users/{64BitSteamID}` |
| Replace Path | Yes |

Windows files live below `%APPDATA%/MusiCo-3`; default Linux files live below
`~/.config/MusiCo-3`. Custom `XDG_CONFIG_HOME` needs a corresponding path rule;
the default override does not cover it. Do not sync the entire Chromium profile,
local-state, cloud-device.json, cloud-profile.json or save-backups.

Save and publish the Cloud configuration. This publishes application metadata,
not the store release. Upload a build containing this implementation before
testing. The Playtest App 5399950 requires its own configuration and build;
main-app Cloud readiness does not establish Playtest readiness.

## Conflicts and limits

Each computer has a persistent random device ID outside Cloud and writes one
`sync-DEVICE.json` file. Causal revision vectors distinguish later edits from
independent edits without relying on clock accuracy. Deletions are retained as
tombstones, so an old file does not resurrect a deleted collection.

Independent edits to the same collection open a review screen before the app
loads. Inspect both JSON versions, export all alternatives, then choose which
collection to use. There is no automatic song-by-song merge: import individual
projects from the exported alternatives if needed. The choice becomes a new
revision acknowledging both sides. Other device files and the previous local
file backup remain available. Do not edit on two computers simultaneously.

Backups are local and not a replacement for manual project exports. Steam may
also display its own conflict dialog; preserve local work before choosing an
older Cloud copy. File transport can replace files before the app launches;
the app cannot override the Steam client's choice or guarantee recovery of every
externally replaced version.

Limits: 2 MiB per collection value, 16 MiB per device file, at most 64 device
files. Corrupt files are preserved and block writes in the affected store rather
than being silently replaced. Repair/remove them only after making backups.

## Verification

Current verification (2026-10-13): build/typecheck, 191 unit tests, browser/audio
smoke suites and 13 native Linux Cloud checks passed on Mint 22.3. The Cloud
runner resolves the installed Electron executable on either OS. It simulates
file transfer between isolated profiles and verifies migration, persistence
and conflict handling; it does not contact Steam. A fresh Linux package includes
the current Cloud modules and starts directly. See [MINT_MIGRATION.md](MINT_MIGRATION.md).

Current source version is 0.2.1 with build identification. This implementation was uploaded with Windows and Linux in Steam Build
25913344 on 2026-10-13, without branch activation. Actual Steam Cloud transport,
Cloud configuration/activation and Windows↔Linux round-trip acceptance remain
unverified. No Cloud settings were changed during the Mint work.

Historical verification before Mint migration: 191 unit tests, 13 packaged
Windows Cloud checks and 16 desktop checks were recorded for the 0.2.0 candidates
in `release/cloud-test` and `release/cloud-test-linux`. The Linux runtime was
untested in that earlier record; subsequent direct startup and native Linux
checks are documented above.

`npm test` covers causal ordering with skewed clocks, edit/delete conflicts,
resolution, tombstones, allowlisted keys, malformed/oversized data, backups,
queued writes and corruption preservation. `npm run test:cloud` launches two
isolated Electron profiles and simulates file transfer; it does not contact
Steam or modify the owner's profile. Optional packaged invocation:
`node tests/smoke/cloud.mjs release/cloud-test/win-unpacked/MusiCo-3.exe`.

Manual Steam acceptance:

1. Use the matching SteamID64 profile and save a song, theme and personal snippet.
2. Close normally; wait until Steam reports Cloud up to date.
3. Launch through Steam on the second PC with the same account/profile; verify
   code, settings and snippet. RUN and listen separately.
4. Edit/save on PC B, close and sync, then verify the return transfer on PC A.
5. Delete a saved project and verify it stays deleted after round-trip sync.
6. Test offline independent edits on both PCs; keep/export conflict alternatives.
7. Repeat Windows↔Linux. Check custom sample access and font fallbacks.
8. Disable Steam Cloud and verify local saves still work. Check a different Steam
   account does not receive the first account's profile.

Steam console `testappcloudpaths 5067350` can check configured paths. See Valve's
documentation for developer-only testing and Cloud diagnostic logging. Actual
Steam upload/download, account isolation in the client and Linux Steam runtime
acceptance remain unverified until this checklist passes.
