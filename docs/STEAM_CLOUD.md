# Desktop saves and Steam Auto-Cloud

Automatic Steamworks account selection is implemented in the current source.
Steam transport is configured only as an unpublished draft and is not verified.
The main process uses pinned `steamworks.js` 0.4.0 to obtain the current user via
`localplayer.getSteamId()` (Steamworks GetSteamID); the renderer cannot choose an ID. Valve supports Auto-Cloud for applications that
do not integrate its storage API: [official Cloud documentation](https://partner.steamgames.com/doc/features/cloud).

## In the app

Desktop builds have a CLOUD button. The original local profile migrates existing
Chromium saves into native JSON files and leaves the original browser storage
untouched. Browsers continue using browser storage.

Launch through Steam. The current Steam account is selected automatically; no ID
is displayed or entered. Each account keeps its own save folder. An existing
explicit local-profile preference stays local until you choose Use Cloud profile.
Old manually selected account IDs are ignored; those files are preserved and only
the matching running Steam account can select its folder.

If Steam cannot initialize, the app opens local saves and shows a warning. It
never guesses an account from cached IDs. Offline mode with a running Steam client
may retain a valid identity; actual offline/client behavior needs acceptance.
If the client changes accounts or becomes unavailable while saving, Steam-profile
writes fail visibly rather than writing into the previous user's folder.

To import local data, choose local saves first, save/export open work, then select
Use Cloud profile and Copy local saves into an empty Cloud profile. A nonempty
Cloud profile is never overwritten by this operation; use individual project
exports/imports instead. Changes of profile require restart. No automatic copy
between accounts occurs.

Synced collections: saved projects/code, settings including custom theme/fonts/
shortcuts, personal snippets, sample-source metadata, Discoveries and legacy v1 piano-roll
sketches. Reworked v2 Piano Roll drafts stay on this device to preserve compatibility
with older Cloud readers; create and save a Strudel project tab to sync their code. Workspace tabs/unsaved recovery, Sonic Pi installation/consent data,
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
| New root | `LinuxXdgConfigHome` |
| Add/Replace Path | `MusiCo-3/cloud/users/{64BitSteamID}` |
| Replace Path | Yes |

Windows files live below `%APPDATA%/MusiCo-3`; default Linux files live below
`~/.config/MusiCo-3`. The LinuxXdgConfigHome override follows `XDG_CONFIG_HOME`; verify its actual
Steam-client resolution, including the default `~/.config`, during acceptance. Do not sync the entire Chromium profile,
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

1. Launch the new candidate through Steam and save a song, theme and personal snippet.
2. Close normally; wait until Steam reports Cloud up to date.
3. Launch through Steam on the second PC with the same Steam account; verify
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

## Automatic-account candidate — 13 October 2026

Build/typecheck and 194 unit tests passed. Fourteen source Electron Cloud checks
passed with isolated mocked Steam clients and simulated file transfer. The native
Linux binding also initialized against the running Steam client and obtained a
valid identity without changing saves. This is identity verification, not proof
of sync. The uploaded Steam Build 25913344 predates this account integration.
A new candidate must be uploaded/installed on both platforms before acceptance.
No branch activation, Cloud metadata publication or main-app release was done.
See [STEAM_CLOUD_PUBLISH.md](STEAM_CLOUD_PUBLISH.md) for owner publishing steps.
Full cross-machine acceptance and the requested richer sync feedback are pending.
