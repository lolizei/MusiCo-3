# Example plugins — Song starter kit and Practice Lab

Local branch `example-plugins` (from `next` at `2261b2a`), worktree
`musico3-next-plugins`. Experimental; both plugins are **off by default**.
Separate from the frozen candidate (`eb8f9fa`/`f9d38b2`/`2261b2a`) and from
any Steam work: Steam stays off, nothing was pushed, uploaded or published,
the original repository was only read, and every test used throwaway browser
contexts or temporary desktop profiles with synthetic music.

**Tested code: `98bc84e`.** The commit that adds this report changes only
`docs/`.

## 1. What was chosen, and the problem each solves

| Plugin | Problem | Why this one |
| --- | --- | --- |
| **Song starter kit** (upgrade of the existing *Beginner music toolkit*) | A new user faces an empty editor and does not know what a complete loop looks like or what to change first. | Strongest fit for the current API: snippet/lesson packs are data, the guide already has [try it] with the unsaved-work prompt, and the snippet browser already previews and inserts. The existing toolkit covered single ideas (8 snippets, 1 lesson) but no complete starters, so it was improved instead of adding a competing plugin. |
| **Practice Lab** (new) | Learners copy code without learning the underlying skill (pulse, syncopation, roots, progressions). | Also data only. Lessons give example/task/hint; the next lesson gives the answer; Preview gives guided comparison without touching the user's attempt. |
| Mix Check | Clipping/level mistakes in playback and export. | **Deferred.** The plugin view API only sees 8-bit, mono-downmixed bytes while a view is selected; accurate peak/RMS/balance would need a host change. See [MIX_CHECK_API_PROPOSAL.md](MIX_CHECK_API_PROPOSAL.md). |
| Arrangement Recipes | — | **Deferred.** The natural tools (`arrange`, `mask`) are not in the app's documented Strudel function list, and the brief asks not to rely on undocumented scheduling. |

## 2. Implemented, reused, deferred

**Song starter kit** (`src/plugins/installed/experimental-beginner-toolkit/`,
version 0.2.0, same plugin id, the eight `toolkit:` labels unchanged so
favorites and discoveries still match):

- 5 complete, original starters as guide lessons, each with tempo in the
  title, a short explanation, labelled `// DRUMS`, `// BASS`, `// CHORDS`,
  `// MELODY` layers, one concrete "Change one idea" with what it will sound
  like, and where to find its blocks: ambient 70, house 124, hip-hop 88, drum
  and bass 174, melodic sketch 96 BPM. Plus an overview lesson.
- 30 `starter:` snippets: drums/bass/chords/melody blocks for every starter
  and 1–2 variations each. Every block is one statement, so clicking it adds
  it to the open song in place (multi-sound drum blocks use one `stack(...)`).
- Sounds: built-in synths, white noise and the bundled piano only. Nothing
  needs a download (asserted by a unit test and by running offline).

**Practice Lab** (`src/plugins/installed/experimental-practice-lab/`):
an overview plus 4 exercises (pulse, rests and syncopation, bass root notes,
chord progression), each an exercise lesson (example, `Task:`, `Hint:`) and an
answer lesson (`Answer:`, `Self-check:`, a pointer back to the user's own
music), and 4 `practice answer:` snippets. No grading: the app cannot judge
music reliably, so the plugin says so and uses comparison by ear.

**Host change (small):** `src/tutorials/snippetPacks.ts` and
`BeginnerPanel.tsx`.

- The lesson menu groups plugin lessons under their pack title (built-in
  lessons stay first and ungrouped, so nothing changes with plugins off).
- Bug fixed: the guide read `TUTORIAL[step]` without a bound. Switching a
  lesson pack off while one of its lessons was open would index past the end
  of the list (`current.title` of `undefined`). It now shows the last
  remaining lesson. Covered by the browser test.

**Reused as-is:** the plugin host, registries and validation (limits: 500
snippets, 100 lessons, 2,000,000 characters per pack), the manager's details
and on/off switch, [try it] with the unsaved-changes prompt, snippet
insert/Preview/favorites, discoveries (previewing a plugin snippet counts like
any snippet), the output meter for CLIP.

**Deferred:** Mix Check (API proposal), Arrangement Recipes, lazy loading of
switched-off packs (see performance), a Practice Lab progress tracker (would
need new storage; the existing guide has none per lesson).

## 3. Demonstration (exact steps)

1. `npm run dev`, open the app. **SETTINGS → Plugins**, expand *Song starter
   kit*: it says what it adds, where to find it, "Plugin code: none". Press
   **[turn on]**, then Escape.
   ![details](screenshots/example-plugins/song-starter-plugin-details-cmd.png)
2. **HELP → guide → Choose a lesson** → group *Song starter kit* →
   *Song starter: house (124 BPM)*. Press **[try it]**; with unsaved changes
   you get "keep editing / discard changes". Nothing plays.
   ![guide](screenshots/example-plugins/song-starter-guide-cmd-1280.png)
3. Press **RUN**. Follow "Change one idea": `lpf(450)` → `lpf(1200)` in the
   BASS line, RUN, listen, change back.
   ![playing](screenshots/example-plugins/song-starter-house-playing-cmd-1280.png)
4. **snippets**, search `starter:` → **[♫ preview]** a block, or click it to
   add it to your song (Ctrl+Z removes it).
   ![snippets](screenshots/example-plugins/song-starter-snippets-cmd-1280.png)
5. Turn on *Practice Lab* → *Practice 1: feel the pulse* → [try it] → do the
   task → **[next ›]** for the answer; in snippets search `practice answer`
   and Preview it to compare while your attempt stays in the editor.
   ![practice](screenshots/example-plugins/practice-lab-exercise-cmd-1280.png)
6. **SAVE** under your own name, or record and export WAV/FLAC as usual.

Other themes and narrow windows use the existing app styling (no new CSS):
[Amber CRT 1280](screenshots/example-plugins/song-starter-guide-amber-1280.png),
[Amber CRT 390 px](screenshots/example-plugins/song-starter-guide-amber-390.png).
Classic CMD is the default theme and appears in the other screenshots.

## 4. Tests and evidence (on `98bc84e`)

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm test` | **332 pass, 1 skipped, 0 fail** (333; was 327 on `eb8f9fa`; the skip is the known Playtest identity test) |
| New unit tests (`tests/unit/experimentalPlugins.test.ts`) | off by default, data only; counts and order; original labels kept; lesson groups; 5 starters with tempo, 4 blocks, one change, no samples, quiet gains; all code parses and uses only documented Strudel functions; every block inserts in place; Practice Lab structure (task/hint → answer/self-check; answer snippets equal the answer lines); both packs together with 3 off/on cycles; the beginner guide's example pack validates |
| New browser suite `tests/smoke/example-plugins.mjs` | **pass, 71 checks** (log prints 72 lines with PASS incl. the summary). Real Strudel, all `https` blocked: every starter, block, exercise and answer is audible with **0 clipped samples** (48 measurements, sample peaks 0.004–0.095 of full scale, [levels.json](data/example-plugins/levels.json)); unsaved prompt; no autoplay on [try it]/insert; Ctrl+Z; pack off while music plays keeps playing; guide fallback; 3 off/on cycles; keyboard lesson selection; 360/390 px no horizontal overflow; no page errors |
| Full smoke matrix (56 suites incl. the new one) | **55 pass, 1 fail** (`cloud`, the known Steam-profile coverage gap with Steam off). [matrix.txt](data/example-plugins/matrix.txt) |
| — plugin-manager / plugin-lifecycle / beginner | pass, 20 / 13 / 176 checks |
| Save/load from the original (`roundtrip.mjs`) | pass, 12/12 |
| Next → original → Next (`plugin-roundtrip.mjs`) | pass, 10/10 |
| Desktop, temp profiles (`desktop-check.mjs`) | pass, 16/16 |
| Stale editor text (`stale-code.mjs`) | pass, 15/15 |
| Original repository fingerprint before/after | identical, and identical to [ORIGINAL_FINGERPRINT_FINAL.txt](ORIGINAL_FINGERPRINT_FINAL.txt) ([after](data/example-plugins/original-fingerprint-after.txt)) |

**How the matrix ran.** Another thread was using the same fixed test ports,
so suites ran inside a private network namespace (`unshare -rn`, own
loopback) to avoid clashes. That also blocks internet, so 9 suites that load
remote samples (`real`, `piano`, `worklets`, `discoveries`, `audio`,
`note-preview`, `startup`, `beginner`, `cloud`) failed there for that reason
and were rerun with normal networking when no other test ports were in use:
8 passed, `cloud` stopped at the known check 4.

**Lifecycle.** Both plugins are data only: they create no analysers,
listeners, intervals or animation loops, so there is nothing of theirs to
orphan; withdrawal is the host's (already verified) registry removal. Repeated
off/on leaves exactly one copy of every lesson and snippet (unit and browser).
"Retry" applies to failed plugins; a data-only pack cannot fail after install.
Switching a pack off never stops playback (browser). Saved projects and
unrelated settings are untouched (roundtrips); the `plugins` settings field
stays absent until a choice is made (browser).

**Performance** (`measure.mjs startup`, 3 alternating rounds × 3 runs, n = 9
each, same machine, `https` blocked):

| | `2261b2a` (before) | `98bc84e` | Difference |
| --- | --- | --- | --- |
| Cold engine ready, median [min–max] | 157.1 [146.8–169.2] ms | 158.3 [148.8–171.0] ms | +1.2 ms, ranges overlap |
| Warm engine ready | 130.6 [126.6–134.7] ms | 131.7 [125.4–135.1] ms | +1.1 ms, ranges overlap |
| JS requested before engine ready | 1,591.1 kB | 1,615.1 kB | **+24.0 kB** |
| JS heap after load | 7.1 MB | 7.2 MB | +0.1 MB |

The +24 kB is the two packs' text. Like all plugins, switched-off ones are
still fetched at startup so the manager can list them. Lazy-loading
experimental packs would remove that cost; it needs a loader change and is
left as a follow-up.

## 5. Still needs a human

- **Listening.** Tests prove each pattern is audible, offline and below
  full scale. They do not prove it sounds good, that the genres are
  recognizable, or that each "Change one idea" is clearly audible. Please
  listen to all five starters and the four exercises on speakers and
  headphones, at your normal volume.
- **Answers and wording.** Check the music theory statements (roots,
  progression, syncopation) and whether a beginner understands the texts.
- **Devices.** Windows, low-end hardware and real touch/narrow screens; the
  desktop check ran on this Linux machine only.
- **Long sessions.** The starters were each played for about 6 seconds in
  tests, not for minutes.

## 6. Guide for beginners and a new-plugin example

[PLUGINS_BEGINNER.md](PLUGINS_BEGINNER.md) now has "Try the example plugins
first" and "Example: make your own lesson pack" (the example is checked by a
unit test). [PLUGIN_API.md](PLUGIN_API.md) documents lesson grouping and links
these examples.

## Suggested owner trial (no claims about growth)

These plugins are a hypothesis: that they help beginners finish and share
something sooner. To test it cheaply, give 2–3 people who have not used
MusiCo a fresh profile and one task: "make a loop you like, change one thing
on purpose, then save or export it". Half start with the plugins on, half
off. Note per person: minutes to first sound, whether they can say what their
change did, whether they saved/exported, and how often they asked for help.
Five people is not evidence of user growth; it only shows whether the
starters remove the first blockers.

## Candidate

See [CANDIDATE_EXAMPLE_PLUGINS.md](CANDIDATE_EXAMPLE_PLUGINS.md) for the new
local candidate built from this branch (separate from the frozen candidate
in [CANDIDATE.md](CANDIDATE.md)). The old line in
[OWNER_TEST_CHECKLIST.md](OWNER_TEST_CHECKLIST.md) about the 8-snippet
toolkit describes the frozen candidate and was left unchanged.
