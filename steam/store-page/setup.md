# Steamworks field guide — owner draft

Updated 2026-10-06. Publication route: **Coming Soon + limited-signup Playtest**;
see [coming-soon-and-beta.md](coming-soon-and-beta.md). Keep main App 5067350
unreleased. Main upload 25739262 does not configure or upload a Playtest child.

## Basic information

| Field | Value / action |
| --- | --- |
| App ID | 5067350 |
| Product name | code for music — confirm final spelling before artwork |
| Product type | Application / Software |
| Developer | [[REPLACE]] |
| Publisher | [[REPLACE]] |
| Intended price | Free; confirm the free-release package configuration |
| Primary category | Audio Production / Audio & Video Production, as available |
| Interface language | English; no complete German UI localization implemented |
| Full audio/subtitles | No voice-over/subtitles feature to claim |
| Website/source field | https://github.com/lolizei/MusiCo-3 |
| Support URL | [[REPLACE]] — possible choice: https://github.com/lolizei/MusiCo-3/issues |
| Support email | [[REPLACE]] |
| Privacy URL | [[REPLACE]] — host the completed privacy notice |
| Release date | [[REPLACE]] — after acceptance/review; do not invent a date |

Choose relevant tags from Steam's available list: Audio Production, Music,
Utilities, Education and Software Development where offered. Avoid irrelevant
gameplay tags just to reach more users. Free distribution does not make this a
multiplayer or rhythm game. A development prerelease is not automatically an
approved Steam Early Access product.

## Platform and feature checkboxes

Advertise Windows x64 after clean-machine and Steam install/update acceptance.
The native Linux depot exists but its Steam startup has an unresolved failure:
keep Linux as private testing until corrected and verified. Do not advertise
macOS, Steam Deck verification, controller support, VR, online multiplayer,
Steam Cloud, Workshop, achievements, trading cards or Steam SDK integration.
There is no built-in generative AI service or song-to-code transcription feature.
File export/import is not Steam Cloud or Workshop.

## System requirements — proposed targets, not certified minimums

The packaged app currently measures about 393 MB, excluding exported user audio
and optional external samples. A 1 GB storage entry allows room for source/notices
and initial downloads, not an unlimited recording library. No low-end hardware
benchmark has established minimum CPU/RAM or recommended specifications.
Test these targets before entering them as published requirements.

| Steam field | Minimum target to validate | Recommended target to validate |
| --- | --- | --- |
| 64-bit requirement | Yes, x86-64 Windows build | Yes |
| OS | Windows 10 64-bit; clean-machine acceptance pending | Windows 11 64-bit; clean-machine acceptance pending |
| Processor | Modern x86-64 dual-core CPU | Modern x86-64 quad-core CPU |
| Memory | 4 GB RAM | 8 GB RAM |
| Graphics | Integrated graphics supporting Chromium rendering | Integrated or dedicated GPU with current drivers |
| Storage | 1 GB available, plus projects/recordings/samples | 2 GB available, plus projects/recordings/samples |
| Sound | Working Windows audio output and driver | Headphones/speakers with a stable audio driver |
| Network | Needed for Steam installation/updates and initial external sample downloads | Broadband for external sample libraries |
| Additional notes | Keyboard/mouse recommended. Built-in synths/piano work offline. Sonic Pi is optional and separately installed. | Output-device selection depends on system support. Complex patterns require more resources. |

Do not add ASIO, exclusive WASAPI, bit-perfect output or a latency guarantee.
Electron's OS baseline is not proof this app passed tests on every supported OS.
[Electron platform support](https://github.com/electron/electron#platform-support).

## Content survey — owner must confirm inventory

Current app content has no intended violence, sexual content, gambling, purchases,
or mature narrative. The owner should review all shipped files before answering
the survey; do not invent official age ratings. Local user-imported music/code
does not establish the age rating of the bundled content.

AI assistance has been used to author project code and player-facing text,
snippets/examples and original demo compositions in this project. Review the
final depot inventory and answer the current survey honestly. A suitable draft
for **pre-generated content**, if all of it is included in the submitted build:

> AI tools assisted with beginner explanations, code snippets, interface text
> and original example music patterns included in the application. Examples
> are performed by the music engine. The app includes no AI model or service
> that generates new content during use. Users write or import their own code.
> The bundled piano samples come from a separately credited sample library.

Do not describe imported user code as live AI generation by the app. Do not
claim all art/music is human-created. Check any new capsule art/localizations
and add them to disclosure when appropriate. The draft is an inventory-based
answer, not a guarantee of rights clearance.
[Current content survey guidance](https://partner.steamgames.com/doc/gettingstarted/contentsurvey).

## Screenshots, capsules and trailer

Prepare these original assets; none is produced merely by writing this pack.
Use the final product name consistently. Follow the live Steamworks templates.

| Store asset | Current documented size |
| --- | --- |
| Header capsule | 920 × 430 |
| Small capsule | 462 × 174 |
| Main capsule | 1232 × 706 |
| Vertical capsule | 748 × 896 |
| Screenshots | At least five, 1920 × 1080 minimum, 16:9 |

Capsules should use original terminal/music art and the product title, without
promotional badges or extra slogans. Screenshots must show the real application.
Also prepare the library capsule, hero, transparent logo and app icons using
Valve's current library/community templates.
[Store asset rules/sizes](https://partner.steamgames.com/doc/store/assets/standard),
[library assets](https://partner.steamgames.com/doc/store/assets/libraryassets).

Suggested five captures: playing editor with live piano; beginner guide and
snippets; populated piano-roll sketch; project tabs/personal library; customized
theme with audio controls. Use your original patterns and current Windows build.
Avoid personal paths or private project names. Do not show mock functionality.

Suggested 40–50 second trailer:

1. 0–8s: start a short original piano pattern and show real output.
2. 8–18s: change a note/rhythm, RUN and show the live piano responding.
3. 18–28s: create notes in the piano roll and open their generated code.
4. 28–38s: preview a snippet, show tabs and switch theme.
5. 38–50s: record/export and end on the app title.

Use an actual capture and an original cleared composition. Do not use Minecraft
music, branding, commercial songs or uncleared samples as promotional material.

## Submission checks still needed

- Replace all identity/contact/date fields; use the dedicated link fields for
  URLs, not the short/About descriptions.
- Confirm rights, source availability and AGPL/Valve arrangement before public
  release. EULA text alone cannot resolve distribution compatibility.
- Resolve outstanding binary-security findings for the exact submitted artifact.
- Test Steam install/update, first RUN, recording, recovery and visible playback
  by ear on the intended supported Windows systems.
- Complete mandatory Steamworks ratings/surveys, store/build review and the
  existing release waiting periods using the actual fee/payment dates.
- Upload original artwork/screenshots. Review translated store previews.
- Keep the product unavailable until the owner chooses public release.

These checks belong to public submission, not another permission request for
writing drafts. The paid Direct fee is already reported paid; no second payment
is requested. Full release plan: [STEAM_RELEASE.md](../../docs/STEAM_RELEASE.md).
