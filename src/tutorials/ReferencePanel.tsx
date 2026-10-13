import { useState } from 'react';
import { STRUDEL_FUNCTIONS } from '../engines/strudel/functions';
import { LEARNING_REFERENCE, searchReference } from './referenceData';

export function ReferencePanel() {
  const [query, setQuery] = useState('');
  const topics = searchReference(LEARNING_REFERENCE, query);
  const functions = searchReference(STRUDEL_FUNCTIONS.map(f => ({ ...f, title: f.signature, text: f.info })), query);
  return <section>
    <label className="reference-search">Find a reference<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="chord, clipping, sample, decay…" /></label>
    <h3 className="step-title">Patterns, sound and troubleshooting</h3>
    <dl className="reference">{topics.map(t => <div className="ref-item" key={t.title}><dt>{t.title}</dt><dd>{t.text}</dd></div>)}</dl>
    <h3 className="step-title">Strudel functions</h3>
    <dl className="reference">{functions.map(f => <div className="ref-item" key={f.name}><dt><code>{f.signature}</code> <span className="hint">{f.kind === 'method' ? 'chain with a dot' : f.kind === 'signal' ? 'control signal' : 'call on its own'}</span></dt><dd>{f.info}</dd></div>)}</dl>
    {!topics.length && !functions.length && <p role="status">No matches. Try another word.</p>}
    <p className="hint">Official Strudel docs (opens in your browser): <a href="https://strudel.cc/learn/synths/" target="_blank" rel="noreferrer">synths</a> · <a href="https://strudel.cc/learn/mini-notation/" target="_blank" rel="noreferrer">notation</a> · <a href="https://strudel.cc/learn/effects/" target="_blank" rel="noreferrer">effects</a></p>
  </section>;
}
