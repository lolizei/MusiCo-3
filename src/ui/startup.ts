export const STARTUP_LOGO = [" __  __              _   ____            _____", "|  \\/  | _   _  ___ (_) / ___|  ___   _ |___ /", "| |\\/| || | | |/ __|| || |     / _ \\ (_)  |_ \\", "| |  | || |_| |\\__ \\| || |___ | (_) | _  ___) |", "|_|  |_| \\__,_||___/|_| \\____| \\___/ (_)|____/"];
export const STARTUP_EYE_COLUMNS = [37, 37, 37, 37, 37];
export interface StartupOptions { style:'scramble'|'reveal'; duration:number; glow:boolean; wink:boolean; palette:'theme'|'amber'|'ink' }
export const DEFAULT_STARTUP:StartupOptions={style:'scramble',duration:2400,glow:true,wink:true,palette:'theme'};
export function sanitizeStartup(input:unknown):StartupOptions {
 const s=(input&&typeof input==='object'?input:{}) as Partial<StartupOptions>;
 return {style:s.style==='reveal'?'reveal':'scramble',duration:typeof s.duration==='number'&&Number.isFinite(s.duration)?Math.max(1200,Math.min(5000,Math.round(s.duration))):2400,glow:typeof s.glow==='boolean'?s.glow:true,wink:typeof s.wink==='boolean'?s.wink:true,palette:s.palette==='amber'||s.palette==='ink'?s.palette:'theme'};
}
/** Deterministic decorative frames: not audio or engine-loading progress. */
export function startupFrame(progress:number,style:StartupOptions['style'],wink=false) {
 const p=Math.max(0,Math.min(1,progress));const noise='#%&@$*+=/\\|<>~^01';
 return STARTUP_LOGO.map((original,y)=>{
  const column=STARTUP_EYE_COLUMNS[y];
  const row=wink&&y===4?original.slice(0,column)+'|/ '+original.slice(column+3):original;
  return Array.from(row,(c,x)=>{
  const threshold=(x+y*2)/(Math.max(...STARTUP_LOGO.map(r=>r.length))+10);
  return c===' '||p>=threshold?c:style==='reveal'?' ':noise[(x*7+y*3+Math.floor(p*70))%noise.length];
 }).join('');}).join('\n');
}

/** Two short winks after the reveal, without additional timers. */
export function startupWink(elapsed:number,duration:number):boolean {
 const t=elapsed-duration*.62;return t>=0&&t<170||t>=310&&t<480;
}
