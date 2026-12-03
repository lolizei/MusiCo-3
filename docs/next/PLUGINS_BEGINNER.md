# Make your first MusiCo:3 plugin (about 5 minutes)

You don't need to know how the app works inside. A plugin is one folder with
two files. The app finds it when it is built.

## 1. Create it

```bash
npm run plugins:new -- theme night-owl --author "Your Name"
# or: snippets, companion, view, command, engine
```

This makes `src/plugins/installed/night-owl/` with:

- `plugin.json` — the label on the box: id, name, version, what kind it is.
- `index.ts` — the contents: your theme colors, snippets or companion frames.

## 2. Edit it

**A theme** — change the ten `#RRGGBB` colors. `bg` is the background, `fg`
the text, `fgMuted` secondary text, `accent` buttons and titles. If a color is
too dim to read, the app brightens it a little on screen (your file is not
changed).

**A snippet pack** — add lines like:

```ts
{ label: 'night-owl: slow bass', category: 'bass', availability: 'offline',
  info: 'One sentence that explains what it does.',
  code: '$: note("c2 ~ g1 ~").s("sine").gain(0.12)' },
```

`label` is the snippet's identity: keep it unique and don't rename it later.
`availability` is `offline` (built-in synths/piano), `download` (needs remote
samples) or `context` (a chain like `.room(0.3)` that goes after a sound).
Categories: genres, math, drums, bass, melody, chords, effects, random, tempo,
patterns.

**An ASCII companion** — four frames of plain text, each the same number of
lines (`\n` starts a new line), at most 12 lines × 40 characters.

## 3. Check and run it

```bash
npm run plugins:check   # explains any mistake in plugin.json
npm run dev             # open http://localhost:5183
```

Open **SETTINGS → Plugins**. Your plugin is listed there; switch it off and on,
read what it adds, and see any error in plain words. In the terminal,
`plugins` lists all plugins and `plugins local.night-owl` shows yours.

## 4. Remove it

Delete the folder. Nothing else in the app refers to it.

## Try the example plugins first

Two experimental plugins show what a good snippet/lesson pack looks like.
They start **switched off**. Turn them on in **SETTINGS → Plugins**.

- **Song starter kit** — five complete loops (ambient, house, hip-hop, drum
  and bass, melodic sketch). Open **HELP → guide → Choose a lesson** and pick
  one from the *Song starter kit* group. Press **[try it]** to open it (you are
  asked first if your song has unsaved changes), then **RUN**. Each lesson
  names one change to try, such as making the bass brighter. In **snippets**,
  search `starter:` for the drums, bass, chords and melody blocks: click one to
  add it to your own song, or press **[♫ preview]** to hear it first.
- **Practice Lab** — four short exercises: the pulse, rests and syncopation,
  bass root notes, and a chord progression. Each one has a task and a hint;
  the next lesson has the answer and what to listen for. The app does not
  grade your music. To compare your attempt with the answer, search
  `practice answer` in snippets and press **[♫ preview]**: your code stays in
  the editor, and RUN plays your version again.

Both work offline (built-in synths and the bundled piano) and only for the
Strudel engine. Nothing plays until you press RUN or Preview.

## Example: make your own lesson pack

Say you want to share a drum lesson with a friend:

```bash
npm run plugins:new -- snippets my-drum-lesson --author "Your Name"
```

Open `src/plugins/installed/my-drum-lesson/index.ts` and replace the pack
with your own idea. Keep each snippet to **one** `$:` line so it can be added
to a song in place, and keep gains low (0.1 or less):

```ts
{
  id: 'my-drum-lesson', title: 'My drum lesson', engine: 'strudel',
  snippets: [
    { label: 'my-drum-lesson: offbeat hat', category: 'drums', availability: 'offline',
      info: 'A short noise hat between the beats.',
      code: '$: n("~ 0 ~ 0 ~ 0 ~ 0").s("white").hpf(7000).decay(0.05).sustain(0).gain(0.015)' },
  ],
  lessons: [{
    title: 'My drum lesson: kick and hat',
    text: [
      'The kick plays every beat; the hat plays between the kicks.',
      'Change one idea: change "~ 0 ~ 0 ~ 0 ~ 0" to "0*8" and RUN. Now the hat plays on every half beat.',
    ],
    code: 'setcpm(120/4)\n\n$: n("0*4").s("sine").freq(55).decay(0.13).sustain(0).gain(0.1)\n$: n("~ 0 ~ 0 ~ 0 ~ 0").s("white").hpf(7000).decay(0.05).sustain(0).gain(0.015)\n',
  }],
}
```

Then `npm run plugins:check` and `npm run dev`. Your lessons appear in their
own group, named after the pack title, at the end of **Choose a lesson**.
Tips that made the examples easier to use:

- Say the tempo and what each layer does. Label blocks with comments like
  `// DRUMS` so a beginner can mute one and hear the difference.
- Suggest **one** concrete change and what it will sound like.
- Use `offline` sounds where you can, and mark anything that needs samples as
  `download` honestly.
- Never rename a snippet `label` after sharing it: favorites refer to it.

## Good to know

- Themes, snippet packs and companions are **data only**: the plugin manager
  shows "Plugin code: none". Snippets are still music code — they run only
  when someone presses Preview or RUN. Views, commands and engines run plugin
  code inside the app with its full access — only add ones you trust.
- To give users options, add `settings` (see
  [PLUGIN_API.md](PLUGIN_API.md#plugin-settings-api-11)) — e.g. the Retro
  bars visualizer's intensity and character set.
- Working examples of every kind: [`examples/plugins/`](../../examples/plugins/)
  and the experimental plugins in `src/plugins/installed/experimental-*`.
