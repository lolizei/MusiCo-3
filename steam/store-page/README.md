# Steam page pack — code for music

EULA drafts updated 2026-10-13 for 0.2.1 (Windows/Linux), Steam Build 25913344.
Other store copy below retains its earlier preparation status unless noted.
Target: Coming Soon with a public Community Hub and limited-signup Playtest.
Start with [coming-soon-and-beta.md](coming-soon-and-beta.md).
These are local drafts, not a published Steam page or approved legal documents.
Replace every `[[REPLACE]]` before submission. The product name remains provisional.

## Copy into Steamworks

| File | Destination |
| --- | --- |
| `short-description.en.txt`, `.de.txt` | Description → short description, corresponding language |
| `about.en.txt`, `.de.txt` | Description → About; Steam BBCode supplied |
| `setup.md` | Basic Info, requirements, features, survey, artwork and launch checklist |
| `faq.md` | Support/community FAQ; English and German answers |
| `license-notice.en.txt`, `.de.txt` | License information; see EULA guidance below |
| `EULA-with-AGPL.en.txt` | Optional third-party EULA field, after review and replacement |
| `EULA-introduction.de.txt` | German explanatory introduction without the full license |
| `EULA-introduction.en.txt` | MusiCo:3 terminal-themed explanatory introduction |
| `EULA-with-AGPL.de.txt` | German explanatory notice plus unchanged English AGPL |
| `privacy-draft.md` | Separate privacy page after completion and review |
| `coming-soon-and-beta.md` | Setup sequence and verification |
| `announcement.en.txt`, `.de.txt` | Community announcement after page publication |
| `beta-notice.en.txt`, `.de.txt` | Test expectations; informational, no NDA |
| `COPY-PASTE-PACK.txt` | Customer copy together; exclude owner notes when pasting |

English/German store descriptions do not imply a German interface. The app UI
currently uses English. Keep English as the supported interface language.

## EULA approach

The app is AGPL-3.0-or-later; Strudel retains its AGPL-3.0 terms. The prepared
EULA-field text is an informational license notice followed by the **unmodified**
repository LICENSE. It does not create a proprietary license, take ownership of
users' songs, or prohibit modification, redistribution or reverse engineering.
The German notice is explanatory; the full English AGPL remains authoritative.
If Steam allows you to omit an additional EULA, use the existing license and
included notices rather than inventing additional restrictions.

This draft does not settle compatibility with Valve's distribution agreement.
The currently published Steam EULA URL could not be retrieved during this update;
these files are replacements for review, not a verified edit of its live contents.
The app links no Steamworks SDK and uses no Steam DRM wrapper. Resolve distribution
rights with Valve/qualified license review before public release. Existing
security, clean-machine and listening acceptance items still apply. See
[the release plan](../../docs/STEAM_RELEASE.md).

## Sources checked

- [Coming Soon](https://partner.steamgames.com/doc/store/coming_soon).
- [Steam Playtest](https://partner.steamgames.com/doc/features/playtest).

- [Store descriptions](https://partner.steamgames.com/doc/store/page/description):
  plain short text; use the dedicated website fields for external links.
- [Store artwork](https://partner.steamgames.com/doc/store/assets/standard) and
  [library artwork](https://partner.steamgames.com/doc/store/assets/libraryassets).
- [Content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey):
  disclose shipped player-facing content made with AI assistance.
- [Open-source distribution](https://partner.steamgames.com/doc/sdk/uploading/distributing_opensource):
  Valve warns about SDK/copyleft compatibility; rights must be established.
- [AGPL](https://www.gnu.org/licenses/agpl-3.0.html): repository LICENSE sections
  2, 6, 10, 13, 15 and 16 underpin the license notice. The web copy could not be
  retrieved during this check; the complete local license was inspected.

No Steam settings, Playtest app, reviews or announcements were submitted.
The latest main-app upload is not a Playtest upload; branch activation is
unverified. Linux Steam acceptance remains unresolved.
No minimum-hardware benchmark was performed. Numerical system requirements in
setup.md are planning targets, not verified compatibility claims.

## 0.2.1 EULA draft update — 2026-10-13

English and German introductions now describe native desktop saves, optional
Steam Auto-Cloud profiles, manual conflict review, excluded recordings/caches,
build identification and development status. They distinguish implemented file
handling from unverified actual Steam synchronization. The full local LICENSE
is appended byte-for-byte; no license grant, royalty-free sample promise,
proprietary restriction or legal jurisdiction clause was added.

Complete publisher, contact, effective-date and privacy-link placeholders before
publication. Privacy and Steam distribution/licensing review remain open. These
are explanatory drafts, not a legal clearance or a change to Steamworks. They
were prepared after upload 25913344; that upload was not changed or replaced.

Reference checks: GNU AGPL sections 2, 7, 10, 13, 15 and 16 (local LICENSE),
[GNU license FAQ](https://www.gnu.org/licenses/gpl-faq.en.html), and
[Valve open-source distribution guidance](https://partner.steamgames.com/doc/sdk/uploading/distributing_opensource).
