# Current publication — 2 November 2026

All18achievements/13stats and four additive terminal icons are now published on
main5067350. Existing IDs/progress preserved. See [current release preparation](next/OFFICIAL_RELEASE_PREPARATION_2026-11-02.md)
and `steam/achievements/RELEASE-PUBLICATION-2026-11-02.json`.
Real installed-client acceptance is still outstanding; mocked6checks pass.
Older16/11/unpublished notes below are historical.

# Steam achievements

## Reworked release contract on 28 October 2026

Current source targets 18 achievements and 13 stats. Read-only Steamworks admin
inspection still lists the compatible legacy 16 and 11. The additive proposal,
validated thresholds/icons and exact remaining publication gate are documented in
[next/ACHIEVEMENT_CONTRACT_2026-10-28.md](next/ACHIEVEMENT_CONTRACT_2026-10-28.md).
The October 14 sections below are historical, not the current complete catalogue.

## October 14 compatibility audit — current status

The 13 playback views, 118 snippets (30 genre entries), 20 lessons, playback
feedback, welcome and Reduce motion do not require changing an existing reward.
The 16 API IDs, 11 stat IDs, thresholds and bounds remain unchanged. There is no
existing all-views/completed-all-lessons goal. Sounds remain a fixed nine-item
collection; white noise and imported sounds do not expand it.

Read-only inspection on 14 October found the configured Steamworks achievement
IDs/progress links and stat INT types/bounds matched the repo TSV/JSON catalogues.
Publish → View Diffs showed `stats` as a new unpublished section, alongside `ufs`,
`common` and `depots` changes. This is draft parity, not a published/runtime schema
or real unlock acceptance. Only the owner may publish reviewed metadata.

Snippets count distinct preview labels after two seconds; all 118 labels are
unique and at most 37 characters, below the 128-character limit and 256-entry cap.
Old labels and earned timestamps remain valid. Future label renames need aliases
or an explicit stable-ID migration; never discard legacy progress. MATH refers
to Sound Math previews, not the Math Music lesson/snippet category. PIANO refers
to creating and RUNning a piano-roll sketch, not opening Live piano.

Latest confirmed upload is **Build 25944864**, build ID
`0.2.1+5f6b0d0603a3.6b710d21c252`, containing the October 14 UI/genre update and
compatibility coverage for Windows/Linux. See PROJECT_HANDOVER.md for depot
manifest IDs and the receipt location. No new achievement/stat proposals were
selected. No definitions, Cloud configuration, branches or published metadata
were changed by this audit/upload. The owner subsequently authorized setting
Build 25944864 on default; Steamworks confirmed that separate branch activation.
Real installed-client acceptance is pending.

Focused checks: `tests/unit/achievementOctober.test.ts`,
`node tests/smoke/achievement-october.mjs` after build, and the existing isolated
native bridge suite. Real Steam unlocks/stat persistence still require installed
Windows/Linux client tests after owner-reviewed schema publication.

## Source behavior


The app now shows Steam achievement connection/status and retry in Settings.
Discoveries, local badge cards and celebration popups have been removed. The
legacy progress record remains internally for compatible saves and retries;
no existing saves or Steam achievements are reset. References below to the
Discoveries panel describe the earlier bridge validation, not the current UI.


Sixteen Steam achievements share the internal legacy progress catalog:
`desktop/achievement-definitions.json`. API names are identical to local badge
IDs. English names/descriptions and achieved/grayscale 256px JPEG icons have
been saved in the Steamworks draft for app 5067350. Definitions remained
unpublished at the last read-only inspection. The latest
confirmed upload, Build 25944864, includes the bridge, progress stats and October
14 UI update; upload did not publish the schema or activate a branch.

The sandboxed renderer can request synchronization, but cannot supply achievement
names to unlock. The main process waits for queued save writes, reads the current
Steam profile's saved Discoveries and revalidates the badge thresholds. Local
profiles, corruption and unresolved save conflicts do not submit rewards. A
changed Steam account also blocks submission. Existing earned progress in a
matching Steam/Cloud profile is backfilled on launch.

The pinned Steamworks binding calls SetAchievement and StoreStats. StoreStats is
retried even when an achievement was previously set locally. SDK errors are
shown in Settings; persisted legacy progress remains intact. Automatic retry runs every
30 seconds while an error remains, and Settings offers a retry button. Successful
API return means the client accepted a request, not proof of server receipt.
No achievements are cleared/reset by the app. Editing local saves is not an
anti-cheat boundary; the validation prevents arbitrary IPC unlock names and
accidental unearned stamps, not deliberate manipulation of valid local progress.

## Steamworks publication

1. Open [Achievements](https://partner.steamgames.com/apps/achievements/5067350).
   Check all 16 definitions against `steam/achievements/definitions.tsv`.
   Set By is Client and Hidden is off. All 16 achievements link to the 11
   INT counters in `desktop/stat-definitions.json`. Progress minima are zero;
   maxima match `statGoal` in the shared achievement catalog.
2. Both icon URLs for each row must match the supplied achieved/locked artwork.
   Original icon generator: `scripts/steam-achievement-icons.py` (Pillow and
   DejaVu Sans Mono Bold). No external image assets were used.
3. Open [Publish](https://partner.steamgames.com/apps/publishing/5067350), View
   Diffs and review all pending sections. Steamworks publishes app metadata
   together, including the previously prepared Cloud draft. The owner retained
   publication of Cloud settings; do not silently publish the combined changes.
4. Prepare for Publishing → Publish to Steam enables the approved metadata;
   it does not release the application. The bridge also requires a new build
   upload and installation on a reviewed branch; an upload alone does not update
   the installed app.
5. Validate a real unlock on an authorized test account through the Steam client
   on Windows and Linux. Only then enable the store Steam Achievements feature.
   Enable the store Stats feature only after real stat submission is verified.
   No leaderboards are configured.

## Historical bridge validation

Build/typecheck and 199 unit tests passed. Six isolated Electron bridge checks
cover a real theme-change event, persisted native validation, ignored arbitrary
ID arguments, rejected unearned stamps, visible SDK failure and restart retry.
Those SDK responses are mocked; no real user's achievements were granted/reset
by the tests. The real browser Discoveries suite passed 18 checks, including
audio-triggered sounds, recording/export, piano, snippets and layout.

Reproduce: `npm run build`, `npm test`, `node tests/smoke/steam-achievements.mjs`,
`node tests/smoke/discoveries.mjs`. Electron tests use unpackaged isolated profiles;
fixtures cannot replace the Steam client in a packaged app.

Manual acceptance: launch the new build through Steam; change a theme; verify
NEW_LOOK in the app and Steam client, then reopen/check from another client to
confirm server persistence. Repeat an already-earned badge without duplication.
Test disconnected Steam, retry, and another Steam account without copying the
first account's saves. Do not fake long active-time rewards or clear legitimate
account achievements to test. Long-duration thresholds are covered by unit tests.

References: [Valve achievement guide](https://partner.steamgames.com/doc/features/achievements/ach_guide),
[binding implementation](https://github.com/ceifa/steamworks.js/blob/main/src/api/achievement.rs).

## Progress-stat contract (historical verification notes below)

Eleven client-set INT stats are saved in Steamworks and linked to all sixteen
achievements. Defaults/minima are zero, Increment Only is on, Aggregated is off.
Eight action flags range from 0 to 1. DISCOVERY_SOUNDS ranges from 0 to 9;
DISCOVERY_SNIPPETS from 0 to 256; DISCOVERY_ACTIVE_SECONDS from 0 to 1000000.
Time thresholds are 3600, 36000 and 180000 seconds. Export tracks completion
of the existing first-export goal, not a count of every exported file.

The main process derives partial progress from the current profile's persisted
save. It reads existing Steam values and submits the higher value, then retries
StoreStats on failure. Active-time updates are requested at minute boundaries;
other progress changes request synchronization immediately. Arbitrary stat IDs,
negative/out-of-range values, account changes and save conflicts are rejected.
Errors use Settings retry feedback. Steam-accepted requests do
not prove server persistence. Definitions remained unpublished at the last
inspection; install the uploaded
Build 25944864 (now on default) after metadata review. No
leaderboard or ranking has been invented.

Manual acceptance after publication and build installation: trigger two distinct
starter sounds and confirm 2/3 in Steam, then trigger a third and confirm the
achievement; verify snippet progress and active seconds, restart, and confirm
values persist. Repeat from the same account on the other OS with fewer local
discoveries and confirm Steam values never decrease. SDK tests use mocks and
do not grant/reset real account achievements.

Progress-stat verification: build/typecheck, 201 unit tests and six isolated
Electron achievement regression checks passed. Native Steam responses were mocked;
real stat server persistence remains unverified.

## October 14 candidate verification

223 unit tests passed, including genre/legacy progress and the fixed schema
contract. The real-production October compatibility browser test passed. The
six isolated Electron achievement checks passed with mocked Steam responses;
14 Cloud checks passed with simulated file transfer. Real server unlocks, stat
persistence and cross-machine Steam transport were not tested.

All 30 genre audio tests, 176 beginner checks, eight Math Music lessons, thirteen
panel views, playback timing/dense/heap tests, guide motion, terminal feedback
and highlight fading also passed. No existing criteria or definitions were
changed and no new achievements/stats were added.
