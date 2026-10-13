export const LEARNING_REFERENCE = [
  { title: 'Cycle, bar and BPM', text: 'These starters count four beats per cycle. setcpm(120/4) gives 120 BPM under that convention. Four equal events land on beats; eight events include the spaces between beats.' },
  { title: 'Spaces, brackets and commas', text: '"c4 e4" plays two events in order. "[c4 e4] g4" puts two quick events in the first half and G in the second. "[c4,e4,g4]" is a chord. "<[c4 e4] [g4 c5]>" changes phrase each bar.' },
  { title: 'Rest, repeat and weight', text: '~ is silence. *4 repeats an item four times. @2 gives an item two timing shares. Weight is relative to other items; it does not mean two seconds.' },
  { title: 'Layer or effect?', text: 'A $: line is a playable layer. A snippet beginning with a dot belongs at the end of a pattern. Insert adds code; Preview uses a demo without editing your song. RUN returns to the editor code.' },
  { title: 'Synth, piano or sample?', text: 'sine, triangle, square, sawtooth and noise are generated here. The included piano works offline. bd/sd/hh/cp normally fetch drum samples on first use; a bank name needs its sample map loaded.' },
  { title: 'Envelope: attack, decay, sustain, release', text: 'Attack fades in; decay falls toward the held sustain level; release fades out. Attack/decay/release are seconds, sustain is a level. For short plucks try low attack, short decay, sustain(0) and a short release.' },
  { title: 'Filter and distortion', text: 'lpf keeps lower frequencies; hpf removes lower frequencies. shape adds distortion. A darker filter is not a substitute for lowering gain. Build a sound quietly and watch the final output meter.' },
  { title: 'Math and mouse sound design', text: 'SOUND MATH can vary cutoff, volume or pan and draw a repeating curve. The graph previews the control formula, not measured audio. Values are sampled at each bass onset. If all notes sound alike, reduce the curve repeats: notes may land on the same position each time.' },
  { title: 'Mixing without clipping', text: 'Each extra note or layer adds to the output. Lower per-layer gain when the meter shows CLIP. Make room by using rests, fewer chord voices, quieter hats and separated bass/kick hits. Master volume does not repair distortion already created inside a layer.' },
  { title: 'Sound not found', text: 'Check the exact sound name and whether its source is loaded. Open SAMPLES to add a source you have permission to use. RolandTR808 is not bundled. Try a built-in synth to separate a sample problem from a pattern problem.' },
  { title: 'No sound or preview stopped', text: 'Check mute, master volume, output device and the terminal error. Press RUN from the keyboard or a button to permit audio. STOP cancels playback. Failed downloads need a reachable source; keyboard shortcuts can be changed in SETTINGS.' },
  { title: 'Save versus audio export', text: 'Save/project JSON keeps code you can edit again. Record, finish, then export WAV or FLAC to share audio. Recordings capture app output, not your microphone, and are not restored after closing. Export the take before quitting.' },
  { title: 'Sharing and sample credits', text: 'COPY CODE shares music code; it does not include downloaded audio files. Add source loaders and credits when needed. Check sample terms before distributing sounds or recordings. Personal library JSON shares snippets; it cannot install an engine.' },
];

export function searchReference<T extends { title: string; text: string }>(items: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  return items.filter(item => `${item.title} ${item.text}`.toLowerCase().includes(q));
}
