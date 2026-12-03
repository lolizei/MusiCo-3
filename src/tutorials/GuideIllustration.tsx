const SCENES = {
 beat:{caption:'Four equal steps share one cycle. This is a teaching animation, not live playback.',frames:['[bd] sd  hh  sd',' bd [sd] hh  sd',' bd  sd [hh] sd',' bd  sd  hh [sd]']},
 cycle:{caption:'After step 4 the cycle wraps to step 1; layers share the same cycle.',frames:['     1 <\n  4  +  2\n     3','     1\n  4  +  2 <\n     3','     1\n  4  +  2\n     3 <','     1\n> 4  +  2\n     3']},
 pitch:{caption:'Higher steps mean higher notes. Read C → E → G → E; the next cycle returns to C.',frames:['        G4\n    E4\n> C4','        G4\n  > E4\n  C4','      > G4\n    E4\n  C4','        G4\n  > E4\n  C4']},
} as const;
export function GuideIllustration({kind}:{kind:keyof typeof SCENES}) {
 const scene=SCENES[kind];
 return <figure className="guide-illustration" data-testid="guide-illustration" aria-label={scene.caption}><div className="teaching-frames" aria-hidden="true">{scene.frames.map((frame,index)=><pre className={`teaching-frame teaching-frame-${index}`} style={{animationDelay:`${-(4-index)%4}s`}} key={index}>{frame}</pre>)}</div><figcaption>{scene.caption}</figcaption></figure>;
}
