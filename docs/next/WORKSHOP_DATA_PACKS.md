# Proposal: Steam Workshop data packs (future phase 1) — design only

Status: **design proposal, not implementation approval.** There is no folder
loader, downloader or Workshop code in MusiCo:3 Next, Steam stays off, and none
of the limits below exist in code yet unless marked "(exists today)". Code
plugins (views, commands, engines) and reactive companions are deferred.

## 1. Scope

Phase 1 would carry only content the app **parses as data and never executes
as plugin code**:

| Pack content | Consumed as | Executes anything? |
| --- | --- | --- |
| Theme | a name and ten `#RRGGBB` strings | no |
| ASCII companion | a name and four bounded text frames | no |
| Snippet / lesson pack | labels, categories, explanations and **music code stored as text** | Not on install, subscription, update, display or insertion: inserting puts text into the editor and runs nothing. The text is Strudel JavaScript; it runs only when the user presses Preview or RUN, with the renderer's normal abilities (e.g. network requests the CSP allows). Running it requires trust, like code copied from a website. |

## 2. Package format (proposed)

```text
<workshop item directory>/
  musico-pack.json   # manifest
  content.json       # data
  LICENSE.txt        # required
  preview.png        # optional Workshop thumbnail; never read by the app
```

Any other file is ignored and never opened.

`musico-pack.json` (all fields required unless marked optional):

```json
{
  "format": "musico-pack",
  "formatVersion": 1,
  "slug": "night-owl",
  "name": "Night Owl",
  "version": "1.0.0",
  "kinds": ["theme"],
  "author": "Display name (not verified)",
  "license": "CC-BY-4.0",
  "attribution": "optional, credits shown beside the name"
}
```

The pack's identity is **not** taken from the manifest: it is the Steam
Workshop item id plus the publisher's Steam id, as reported by the Steam
client. `slug`, `name`, `author` and `version` are author-controlled display
data and are never used for trust or identity decisions.

## 3. Parsing, schemas and limits (proposed)

### Byte, depth and count limits

| Limit | Value |
| --- | --- |
| `musico-pack.json` size | ≤ 16 KiB of UTF-8 |
| `content.json` size | ≤ 2 MiB of UTF-8 (checked on the byte length before parsing) |
| `LICENSE.txt` size | ≤ 64 KiB of UTF-8 |
| Encoding | valid UTF-8 only; a BOM is rejected; NUL and other control characters rejected except `\n` in frames/code/lesson text |
| JSON nesting depth | ≤ 8 (checked by a depth-limited parse, before building objects) |
| Themes per pack | ≤ 20 |
| Companions per pack | ≤ 20 |
| Snippets per pack | ≤ 500 · lessons ≤ 100 · total characters ≤ 2,000,000 (exists today for compiled-in packs) |
| Per string | name ≤ 60 chars, label ≤ 80, info ≤ 2,000, snippet/lesson code ≤ 100,000 chars and ≤ 256 KiB UTF-8 |
| **Aggregate across all installed packs** | ≤ 50 packs enabled at once, ≤ 20 MiB total `content.json` bytes, ≤ 5,000 snippets total; a pack that would exceed a limit is not enabled and the manager says why |

Character limits count UTF-16 code units as JavaScript strings do today; byte
limits count encoded UTF-8 bytes. Both apply.

### Strict schemas

- Every object has a fixed set of allowed keys; any unknown key rejects the
  whole pack (no "ignore unknown" for Workshop content).
- Values must have the exact JSON type of the schema; numbers must be finite;
  arrays have the count limits above.
- Keys `__proto__`, `constructor` and `prototype` are rejected wherever they
  appear. Parsed objects are copied field by field into fresh objects
  (created with `Object.create(null)` during validation), so no prototype can
  be modified and nothing from the input survives except validated values.
- No value can be a function (JSON cannot express one; the validator also
  never evaluates strings).

### Kind schemas (reusing today's validators)

- Theme: `validateThemeContribution` (exists today): id, name, ten colors.
- Companion: `validateCompanionContribution` (exists today): exactly four
  frames, same line count, ≤ 12 lines × 40 characters.
- Snippet pack: `validateSnippetPack` (exists today), plus the byte limits above.

### Contribution IDs are scoped to the pack

Inside the app, every contribution id is namespaced by the item identity:
`ws.<itemId>.<localId>` (e.g. a theme `night-owl` becomes
`ws.3141592653.night-owl`). Snippet labels stay display text: two packs may
both have a snippet labelled "slow bass" and both are shown, with their pack
name. Saved references (selected theme, favorites, snippet-trust records) use
the scoped id, so unrelated packs never collide and a pack can never replace a
built-in or local plugin. Today's compiled-in snippet labels remain unique
progress identities and are not changed.

## 4. Reading files safely (proposed)

- Only the main process reads Workshop files. It gets the item's install
  directory from the Steam client for a subscribed item id; the renderer never
  supplies a path.
- **One new, narrow IPC operation** (to be reviewed under the desktop
  boundary rules): `workshop:readPack(itemId)`, where `itemId` must be one of
  the currently subscribed ids. It returns validated JSON or an error message,
  never file contents of the renderer's choosing.
- Containment: the directory is resolved with `realpath`; each of the three
  allowed file names is opened relative to it with `O_NOFOLLOW` (no symlink
  followed); after opening, `fstat` must show a regular file on the same
  device inside the resolved directory; the size limit is checked on the open
  handle; the file is read once from that handle. Directory symlinks and
  hard-linked files outside the item are rejected.
- Replacement and races: the main process reads all three files, validates
  them together and only then publishes the result. If the Steam client is
  updating the item (or any file changes size/mtime between `fstat` and the
  end of the read), the read is discarded and retried later; partial content
  is never used.
- Nothing is ever written into the item directory.

## 5. Snippet trust, tied to the exact content

- A pack's snippets are listed with "from Workshop: <pack name> · publisher
  <Steam name>" and can be read in full before anything else.
- Review is **per pack**: the first Preview or RUN of any snippet from a pack
  shows a one-time notice ("These snippets are code. They run only when you
  press Preview or RUN. Read them first.") with the pack's snippet list.
  Inserting a snippet into the editor never needs approval because it runs
  nothing; RUN of the editor is the user's own explicit action, as today.
- The approval record is keyed by **item id + publisher id + SHA-256 of the
  validated `content.json` bytes**. Any change to the content — an update,
  however its version string is labelled — changes the digest and requires a
  new approval. The author-controlled `version` is shown, never trusted.
- Approval does not sandbox anything; it records that the user chose to run
  that exact content.

## 6. Compatibility and versions (proposed rules)

- `formatVersion` is an integer. The app accepts the format versions it
  implements (phase 1 would implement `1`); anything else is shown as
  "needs a newer MusiCo:3" and not loaded. No guessing, no partial loads.
- Minor, additive changes to the format would add optional fields under a new
  `formatVersion`; the app keeps reading older versions it supports.
- There is no app-version requirement field yet. If one is ever added, it
  would refer to a released version number defined at that time; none is
  committed by this proposal (the earlier draft's `minApp: "0.3.0"` was an
  example, not a release commitment, and is removed).

## 7. Updates and removal

- Update: when the Steam client delivers new files, the new version is read
  and validated as a whole. If it passes, it replaces the old one (new digest,
  so snippet trust must be given again). **If it fails, the pack is switched
  off and the manager shows why** — there is no automatic rollback, because
  Steam replaces the files in place. Rollback would require keeping a
  validated local last-known-good copy (an explicit, separate design decision
  with its own storage limits); this proposal does not include one.
- Unsubscribe/removal: contributions are withdrawn like a switched-off
  plugin; a selected theme or companion falls back on screen (already the
  behaviour for plugin contributions today); favorites and settings that point
  to the scoped id are kept but ignored, so re-subscribing restores them.
- Songs: code copied into a project (by Insert or by the user) is saved in the
  project and survives pack removal. **Anything the code refers to outside the
  project — external sample maps, sample files, remote resources — is still
  required** and may stop working if it is unavailable; removing a pack does
  not remove such references, and keeping a pack does not guarantee them.

## 8. Attribution and licensing (open for owner/legal review)

The manager would show `license` and `attribution`; uploading would require
the author to confirm the right to share under that license. Still open and
**not decided here**: the AGPL relation of community snippet code, licensing
of samples referenced by snippets, moderation/takedown, publisher
verification, and the Steam Workshop agreement terms (DOCUMENTATION Q8). No
answers are assumed.

## 9. Deliberately not in phase 1

- Code plugins (views, commands, engines): need execution isolation, a message
  API, permission enforcement and review. Signing would identify a publisher;
  it would not sandbox code.
- Reactive companions (needs a companion API redesign first).
- Folder loading outside Steam, URL installs, a marketplace, automatic
  rollback.
