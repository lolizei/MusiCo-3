/** A rejected Strudel sample promise is cached until reload. Never rerun code automatically. */
export function SampleRecovery({ onDismiss }: { onDismiss(): void }) {
  return <section className="sample-recovery" aria-label="Sound recovery" data-testid="sample-recovery">
    <p role="alert">A sample or sample list is unavailable. Check the sound name, source and connection; the host or audio file may have failed. Bundled synths and piano can still work offline.</p>
    <p>Failed downloads can stay cached until reload. Save your projects and export recordings first. Reload sound setup, then click Preview or RUN yourself to retry. Reload does not run your code.</p>
    <button className="tbtn" onClick={() => window.location.reload()}>[Reload sound setup]</button>
    <button className="tbtn" onClick={onDismiss}>[Dismiss sound notice]</button>
  </section>;
}
