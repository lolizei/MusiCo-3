> Historical local Discoveries design. Its badge UI was removed on 14 October 2026.
> For current Steam-only behavior see [STEAM_ACHIEVEMENTS.md](STEAM_ACHIEVEMENTS.md) and [PROJECT_HANDOVER.md](PROJECT_HANDOVER.md).

# Discoveries: rewards for experimenting

The ♡ DISCOVERIES toolbar button opens 16 local badges. No tool or sound is
locked. No streaks, deadlines, reward sounds or focus-stealing dialogs. Quiet
eight-second notifications can be disabled while keeping progress.

Rewards cover themes, ASCII companions, HELP, the first saved-and-successfully-
played nonempty project, finished recording, WAV/FLAC export, a generated and
successfully played piano-roll melody, Sound Math preview, 3/5/9 starter sounds,
5/20 distinct built-in snippet previews and 1/10/50 active hours.

Snippet previews must remain playing for two seconds. Repeating one snippet
does not count as a new discovery. Starter sounds are a fixed collection:
sine, triangle, square, sawtooth, piano, bd, sd, hh and cp. Counts come from
actual Strudel scheduler triggers, excluding zero-gain events; they are not
proof of audible output or listening. Imported sounds do not enlarge the goal.

Active time requires a visible, focused window and input within the last two
minutes. Background, idle and sleep gaps do not count. Progress is stored in
local profile storage, with validation and storage-failure feedback. It is not
reconstructed from earlier projects. By default it is local; desktop Cloud
profiles include Discoveries in the files prepared for Auto-Cloud. Actual Steam
sync is still unverified. Clearing the profile clears badges. The rewards add
no telemetry or network requests of their own.

## Verification

`npm test`: pure reducer, unique progress, thresholds, timestamps, corrupt
storage, persistence failures and active-time exclusions. `npm run
test:discoveries`: production-browser integration for real editor/Strudel,
appearance, guide, recording/export, previews, piano roll, persistence and
320px layout (18 checks passed). Existing smoke suites also pass. Listening and long-duration
runtime acceptance remain manual; badge counters are not listening tests.

## Steam achievements

These are local rewards. No Steam SDK or native unlock API was added, and the
Steam store should not claim Steam Achievements for this build.

Valve documents potential incompatibility between its proprietary SDK and
copyleft software in its [open-source distribution guidance](https://partner.steamgames.com/doc/sdk/uploading/distributing_opensource?l=english).
The app is AGPL-3.0-or-later and Strudel is AGPL-3.0. Native SDK integration
needs a compatibility review and any required permissions from relevant rights
holders; the app author cannot grant an exception for third-party Strudel code.
This is an unresolved integration question, not a finding that distributing
the current app on Steam is prohibited.
