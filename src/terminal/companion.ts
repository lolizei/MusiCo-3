/** End-user configuration is data, never executable animation code. */
export const COMPANION_SIZES = ['small','normal','large'] as const;
export const COMPANION_PLACEMENTS = ['left','right'] as const;
export const COMPANION_PALETTES = ['classic','dots','binary'] as const;
export const COMPANION_COLORS = ['theme','accent','muted'] as const;
export interface CompanionOptions {
 size: typeof COMPANION_SIZES[number]; placement: typeof COMPANION_PLACEMENTS[number];
 palette: typeof COMPANION_PALETTES[number]; color: typeof COMPANION_COLORS[number]; reactive: boolean;
}
export const DEFAULT_COMPANION: CompanionOptions = {size:'normal',placement:'right',palette:'classic',color:'theme',reactive:false};
export function sanitizeCompanion(input: unknown): CompanionOptions {
 const s=(input && typeof input==='object' ? input : {}) as Partial<Record<keyof CompanionOptions,unknown>>;
 const pick=<T extends string>(values: readonly T[],value: unknown,fallback:T):T=>values.includes(value as T)?value as T:fallback;
 return {size:pick(COMPANION_SIZES,s.size,'normal'),placement:pick(COMPANION_PLACEMENTS,s.placement,'right'),palette:pick(COMPANION_PALETTES,s.palette,'classic'),color:pick(COMPANION_COLORS,s.color,'theme'),reactive:typeof s.reactive==='boolean'?s.reactive:false};
}
export function companionText(text:string,palette:CompanionOptions['palette']) {
 return palette==='dots'?text.replace(/[#*+]/g,'.'):palette==='binary'?text.replace(/[#*]/g,'1').replace(/[oO]/g,'0'):text;
}
export function smoothEnergy(previous:number,samples:Float32Array) {
 let sum=0;for(const sample of samples)sum+=sample*sample;
 const rms=Math.sqrt(sum/Math.max(1,samples.length));const target=Number.isFinite(rms)?Math.min(1,rms*5):0;
 return previous+(target-previous)*(target > previous ? 0.2 : 0.06);
}
