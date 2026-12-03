import { MathMusicNotes } from './MathMusicNotes';
import { MELODY_STARTERS, NOTE_TABLE, melodyCode } from './musicData';

export function MusicReference({ onTryCode }: { onTryCode(title: string, code: string): void }) {
  return <section className="music-reference">
    <MathMusicNotes onTryCode={onTryCode} />
    <h3 className="step-title">Notes → your first melody ♡</h3>
    <p><code>note("c4 e4 g4")</code> plays pitches in order. Add <code>.s("triangle")</code> for a built-in synth; it needs no samples.</p>
    <table className="note-table">
      <caption>C major, from middle C</caption>
      <thead><tr><th scope="col">Note</th><th scope="col">MIDI</th><th scope="col">Degree*</th><th scope="col">Feel</th></tr></thead>
      <tbody>{NOTE_TABLE.map(row => <tr key={row.note}><th scope="row"><code>{row.note}</code></th><td>{row.midi}</td><td>{row.degree}</td><td>{row.hint}</td></tr>)}</tbody>
    </table>
    <p className="hint">*Degrees start at 0: <code>n("0 2 4").scale("C4:major")</code> gives C4, E4, G4.</p>
    <dl className="reference">
      <div className="ref-item"><dt>Higher / lower</dt><dd><code>c3</code> is lower than <code>c4</code>; <code>c5</code> is higher. The number is the octave.</dd></div>
      <div className="ref-item"><dt>Sharp / flat</dt><dd><code>c#4</code> raises C a semitone. <code>eb4</code> lowers E a semitone; <code>d#4</code> is the same pitch.</dd></div>
      <div className="ref-item"><dt>Rest / repeat</dt><dd><code>~</code> is a rest. <code>c4*2</code> repeats C twice. Notes inside <code>[c4 e4]</code> share one step.</dd></div>
      <div className="ref-item"><dt>Chord / melody</dt><dd><code>"c4 e4 g4"</code> plays one after another. <code>"[c4,e4,g4]"</code> plays them together.</dd></div>
      <div className="ref-item"><dt>Tempo</dt><dd><code>setcpm(90/4)</code> sets 90 BPM when you count four beats per cycle. Eight notes in that cycle give two notes per beat.</dd></div>
    </dl>
    <details className="note-lesson"><summary>Pick a scale: notes that belong together</summary>
      <p>Keep the bass and melody in the same key when starting. Rearrange these pitches or use numbered degrees with .scale(). Degree 0 is the root; these numbers are not MIDI note numbers.</p>
      <dl className="reference">
        <div className="ref-item"><dt>C major</dt><dd><code>c d e f g a b</code> · <code>n("0 2 4").scale("C4:major")</code> gives C, E and G.</dd></div>
        <div className="ref-item"><dt>C natural minor</dt><dd><code>c d eb f g ab bb</code> · <code>n("0 2 4").scale("C4:minor")</code> gives C, E-flat and G.</dd></div>
        <div className="ref-item"><dt>C major pentatonic</dt><dd><code>c d e g a</code> · <code>.scale("C4:pentatonic")</code> uses five notes. It is a useful small palette for improvising.</dd></div>
        <div className="ref-item"><dt>Octaves and MIDI</dt><dd>One octave is 12 semitones: C3 = 48, C4 = 60, C5 = 72. Bass often starts around octave 1–3, melody around 4–5; these are starting choices, not rules.</dd></div>
      </dl>
    </details>
    <details className="note-lesson"><summary>Build chords and a melody that fits</summary>
      <p>A triad uses root, third and fifth. C major is <code>[c4,e4,g4]</code>; C minor is <code>[c4,eb4,g4]</code>. Play the same pitches separately for an arpeggio.</p>
      <p>Start a melody with chord notes, then connect them with nearby scale notes. A phrase can ask a question, pause, then answer. Repeating one idea with a small change often works better than filling every step.</p>
      <p>Try C → G → A minor → F, or C minor → A-flat → F minor → G. The G major chord uses B natural; it adds a color outside C natural minor. Chord snippets spell out every pitch so you can edit them.</p>
    </details>
    <details className="note-lesson"><summary>Count beats, offbeats and held notes</summary>
      <p>With four beats per bar, <code>"c4 d4 e4 g4"</code> gives one note per beat. Eight items give eighth notes. <code>"~ c4 ~ c4 ~ c4 ~ c4"</code> puts notes between beats.</p>
      <p><code>"c4@2 e4 g4"</code> gives C half the bar, then E and G a quarter each. <code>"[c4 e4 g4] ~"</code> fits three notes into the first half and rests for the second.</p>
      <p>Timing and sound length are separate. <code>.legato(0.5)</code> shortens note gates; envelope and reverb tails may keep sounding after them.</p>
    </details>
    <h3 className="step-title melody-heading">Melody starters</h3>
    <p className="hint">Try loads a fresh project through the usual unsaved-changes check. Press RUN to listen. Replace triangle with piano to use the bundled offline piano.</p>
    {MELODY_STARTERS.map(melody => <article className="melody-card" key={melody.title}>
      <h4>{melody.title}</h4><p>{melody.info}</p><pre className="code-preview">{melody.notes}</pre>
      <button className="tbtn" onClick={() => onTryCode(melody.title, melodyCode(melody.notes))}>[try {melody.title.toLowerCase()}]</button>
    </article>)}
    <p className="hint">Start quietly. Adding many layers or chords can make the output louder.</p>
  </section>;
}

