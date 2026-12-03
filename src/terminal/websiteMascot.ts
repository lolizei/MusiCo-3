/** Artwork adapted from the owner-supplied mascott.html; no website audio/scripts. */
const W=27;
const pad=(s:string)=>(s+' '.repeat(W)).slice(0,W);
  export const WEBSITE_EARS = {
    cat:     ["     /\\             /\\     ", "    /  \\___________/  \\    "],
    bunny:   ["     ||             ||     ", "    (__)___________(__)    "],
    bear:    ["    .-.             .-.    ", "   (   )___________(   )   "],
    antenna: ["         o       o         ", "     ____\\_______/____     "],
    horns:   ["     ^               ^     ", "    /_\\_____________/_\\    "],
    round:   ["                           ", "     _________________     "],
    crown:   ["        _/\\_/\\_/\\_         ", "     ___|__________|___    "]
  };
  export const WEBSITE_EYES = {
    big:     [" .--. ", "/ o  \\", "\\    /", " '--' "],
    sparkle: [" .--. ", "/ *  \\", "\\    /", " '--' "],
    round:   ["      ", " (oo) ", "      ", "      "],
    dot:     ["      ", "  ()  ", "      ", "      "],
    happy:   ["      ", " /  \\ ", "      ", "      "],
    star:    ["      ", "  **  ", "      ", "      "],
    heart:   ["      ", "  <3  ", "      ", "      "],
    swirl:   ["      ", "  @   ", "      ", "      "],
    sleepy:  ["      ", " ---- ", "  ..  ", "      "],
    shades:  [" ____ ", "[####]", "      ", "      "]
  };
  const CLOSED = ["      ", " ---- ", "      ", "      "];




export const WEBSITE_MOUTHS=[' w ',' 3 ',' v ',' o ',' u ',' ~ ',' ^ ','ww '] as const;
export const WEBSITE_CHEEKS=['///','* *',' ~ ','   ','o o','^^^'] as const;
export const WEBSITE_EXTRAS=['headphones','bow','none','note'] as const;
export interface WebsiteForm {ears:keyof typeof WEBSITE_EARS;eyes:keyof typeof WEBSITE_EYES;mouth:string;cheeks:string;extra:typeof WEBSITE_EXTRAS[number]}
export const DEFAULT_WEBSITE_FORM:WebsiteForm={ears:'cat',eyes:'big',mouth:' w ',cheeks:'///',extra:'headphones'};
export function websiteForm(index:number):WebsiteForm {
 if(index===0)return {...DEFAULT_WEBSITE_FORM};
 let seed=index>>>0;
 const pick=<T,>(values:readonly T[]):T=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return values[Math.floor(seed/4294967296*values.length)];};
 return {ears:pick(Object.keys(WEBSITE_EARS) as (keyof typeof WEBSITE_EARS)[]),eyes:pick(Object.keys(WEBSITE_EYES) as (keyof typeof WEBSITE_EYES)[]),mouth:pick(WEBSITE_MOUTHS),cheeks:pick(WEBSITE_CHEEKS),extra:pick(WEBSITE_EXTRAS)};
}
export function websiteMascotFrame(closed:boolean,happy=false,form:WebsiteForm=DEFAULT_WEBSITE_FORM){
    const f={...form,...(happy?{eyes:'happy' as const,mouth:' 3 '}:{})};
    const g:string[] = [];
    g.push(pad(WEBSITE_EARS[f.ears][0]), pad(WEBSITE_EARS[f.ears][1]));
    let top = "   /                   \\   ";
    if (f.extra === "headphones") top = "   / .-~~~~~~~~~~~~~-. \\   ";
    if (f.extra === "bow")  top = "   /  >o<              \\   ";
    if (f.extra === "note") top = "   /               d   \\   ";
    g.push(top);
    const e = closed ? CLOSED : WEBSITE_EYES[f.eyes];
    for (let r = 0; r < 4; r++){
      const mid = r === 3 ? f.mouth : "   ";
      const inner = "  " + e[r] + mid + e[r] + "  ";
      let L = "   ", R = "   ";
      if (f.extra === "headphones"){ L = (r === 1 || r === 2) ? " [#" : "  ["; R = (r === 1 || r === 2) ? "#] " : "]  "; }
      g.push(L + "|" + inner + "|" + R);
    }
    const ch = f.cheeks;
    g.push("   |" + " " + ch + " ".repeat(11) + ch + " " + "|   ");
    g.push("   \\                   /   ");
    g.push(pad("    '-._____________.-'"));
    return g.map(pad).join("\n");
  }

/** Bounded left-to-right scramble morph; no eval, HTML or random state per tick. */
export function websiteMorph(from:string,to:string,elapsed:number):string {
 const noise='#%&*+=/\\|<>~^:;01';
 return Array.from(from,(a,i)=>{
  const b=to[i];if(a==='\n'||a===b)return b;
  const x=i%28,y=Math.floor(i/28),delay=x*22+y*30+(i*37%160);
  return elapsed<delay?a:elapsed<delay+240?noise[(i+Math.floor(elapsed/50))%noise.length]:b;
 }).join('');
}
export function websiteScene(elapsed:number):{text:string;look:number;morphing:boolean} {
 const look=Math.floor(Math.max(0,elapsed)/20000),phase=Math.max(0,elapsed)%20000;
 const form=websiteForm(look),target=websiteMascotFrame(false,false,form);
 if(look>0&&phase<1400)return {text:websiteMorph(websiteMascotFrame(false,false,websiteForm(look-1)),target,phase),look,morphing:true};
 const blink=phase%4200>=2500&&phase%4200<2640&&form.eyes!=='shades';
 return {text:websiteMascotFrame(blink,false,form),look,morphing:false};
}

/** One local wink using the bundled mascot, not website scripts. */
export function websiteMascotGreeting(){
 const lines=websiteMascotFrame(false,true).split('\n');
 for(let row=0;row<4;row++)lines[3+row]=lines[3+row].slice(0,6)+CLOSED[row].padEnd(6).slice(0,6)+lines[3+row].slice(12);
 return lines.join('\n');
}
