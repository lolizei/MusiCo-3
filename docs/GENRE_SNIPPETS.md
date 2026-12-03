# Original offline genre snippets

The library has **118 snippets**, including **30 genre lessons**. Open HELP →
snippets → category **genres**, or search a genre name. Preview uses the existing
engine and replaces playback without changing editor code; RUN returns to your
editor. Simple teaches the foundation, medium combines layers, technique isolates
one useful pattern or sound-design idea. Each snippet includes tempo and a comment.

| Genre | Simple | Medium | Technique |
| --- | --- | --- | --- |
| Brazilian phonk | Syncopated low pulse | Metallic hook groove | Two-bar hook answer |
| Hardstyle | Kick and offbeat bass | Minor lead anthem | Gated chord lift |
| Dubstep | Halftime sub pocket | Stepped wobble groove | FM growl answer |
| Reggaeton | Dembow skeleton | Piano over dembow | Answer behind the beat |
| Gabber | Fast distorted march | Industrial stomp | End-of-phrase kick fill |
| Darksynth | Shadow arpeggio | Night-drive layers | Two-saw unease |
| Techno | Four-beat machine | Filter-step warehouse | Three against eight |
| Drum & bass | Two-step break | Reese under the break | Quiet ghost notes |
| Hard bounce | Offbeat donk | Bounce and hook | Last-offbeat turnaround |
| Drift phonk | Metal bell loop | Bell and distorted sub | Chromatic bell return |

All 30 use built-in oscillators/noise or the bundled Salamander piano. No sample
server is required. These are original teaching sketches of genre traits, not
copies of particular songs, commercial drum machines or the reference videos.
A sine pulse approximates a kick; FM gives metallic bell/donk starting points.
Listen and refine them; automated output measurement is not a musical verdict.

Cutoff patterns are sampled on note starts; they are not continuous held-note
sweeps. `.late(0.125)` shifts by an eighth-cycle, not seconds. Keep JavaScript
string separators single-quoted in generated code: Strudel transforms double
quotes into mini-notation, so `.join(' ')` is correct.

## Maintain and verify

Each genre has a module in `src/tutorials/genres/`; `index.ts` collects them.
`shared.ts` generates explanatory headers and repeated quiet percussion layers.
`content.ts` includes them in the existing snippet search/insertion/preview flow.
The type-only import in shared.ts must remain type-only to avoid a runtime cycle.

Run `npm run test:genres` for all 30, or `npm run test:genres -- dubstep` for one.
The real production editor and bundled Strudel evaluate every code block with
external sample downloads blocked. Each runs six seconds. After warm-up, a probe
measures current final-output samples and checks nonzero output/no full-scale
samples. It also checks renderer errors and the genre category. Reports go to
`/tmp/musico-genres-<genre-or-all>.json`. Profiles are isolated from user saves.

Run `npm test` for all ten genres, three distinct difficulty levels each, readable
comments and the unchanged known-function checks. Use `npm run test:beginner`
and `npm run test:math-music` for the surrounding guide. Listening, perceived
balance and packaged-app acceptance remain manual.
