# MusiCo:3 — quick project status

Updated 2026-10-13. MusiCo:3 / BEAT.EXE (provisional Steam name: code for music)
is an Electron/React/TypeScript live coding music studio powered by Strudel.
Current development version: **0.2.1**.

## Implemented

Code editor/autocomplete, project tabs/recovery/import/export, lessons/snippets,
piano roll/live note display, Sound Math, themes/ASCII companions, WAV/FLAC
recording/export, local Discoveries and desktop save/Cloud profile/conflict
handling. Sonic Pi is an optional experimental Windows-only bridge.

## Verified and uploaded

Native Mint development is repaired. Build/typecheck, 191 unit tests, browser/
audio smoke suites and two-minute endurance passed. Fresh Linux packages passed
current-source/archive checks, direct startup and 13 simulated Cloud checks.
The 0.2.1 Windows/Linux packages share all 58 application files and include
visible build IDs, source/dirty-state manifests, archive hashes and matching
source. Source snapshot IDs identify uncommitted changes in the uploaded build.

Steam Build **25913344** was uploaded to main App **5067350**, Windows depot
5067351 and Linux depot 5067352. No branch activation or public release was
performed. EULA drafts are updated in English/German, with unchanged AGPL text
and owner placeholders; they have not been published to Steam.

## Remaining owner/release work

- Listen through speakers/headphones, test physical output switching and WAV/FLAC playback.
- Test Linux Steam install/launch/update and Windows clean-machine installation.
- Verify real Windows → Linux → Windows Steam Cloud syncing and conflict handling.
- Review exact final-artifact antivirus findings and license/sample provenance.
- Complete publisher/contact/privacy placeholders and outstanding store artwork.
- Verify Coming Soon/Playtest status and activate the intended branch separately.

Automated signal measurements are not listening tests. Cloud automation simulates
file transfer and does not verify Steam syncing. Antivirus findings remain open.

See [release verification](docs/RELEASE_0.2.1.md),
[Mint migration](docs/MINT_MIGRATION.md),
[Cloud acceptance](docs/STEAM_CLOUD.md) and
[store/EULA drafts](steam/store-page/README.md).
