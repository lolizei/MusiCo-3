import { ContributionRegistry } from '../plugins/registry';
import { pluginHost, type PluginRecord } from '../plugins/host';
import coreCompanions from '../plugins/builtin/core-companions';

/** Trusted decorative frame registry; optional motion responds to measured output. */
export interface CompanionItem { id: string; name: string; frames: readonly string[] }
export const TERMINAL_ANIMATIONS: CompanionItem[] = [];
export const companionRegistry = new ContributionRegistry<CompanionItem>('companion', item => item.id, TERMINAL_ANIMATIONS);

const MAX_FRAME_LINES = 12, MAX_FRAME_WIDTH = 40;
/** Plugin companions: four same-size frames of plain text, bounded so they fit beside the terminal. */
export function validateCompanionContribution(value: unknown, plugin?: Pick<PluginRecord, 'builtin'>): CompanionItem {
  const item = value as Partial<CompanionItem> | null;
  if (!item || typeof item !== 'object') throw new Error('A companion must be an object.');
  if (typeof item.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(item.id)) throw new Error('Companion id must be lowercase letters, digits or hyphens.');
  if (typeof item.name !== 'string' || !item.name.trim() || item.name.length > 60) throw new Error('Companion name must be 1–60 characters.');
  if (!Array.isArray(item.frames)) throw new Error('Companion frames must be an array.');
  const builtinSpecial = plugin?.builtin && item.frames.length === 0;
  if (!builtinSpecial) {
    if (item.frames.length !== 4) throw new Error('Companions need exactly four frames.');
    const sizes = item.frames.map(frame => {
      if (typeof frame !== 'string' || /[\u0000-\u0009\u000b-\u001f]/.test(frame)) throw new Error('Frames must be plain text.');
      const lines = frame.split('\n');
      if (lines.length > MAX_FRAME_LINES || lines.some(line => line.length > MAX_FRAME_WIDTH)) throw new Error(`Frames are limited to ${MAX_FRAME_LINES} lines of ${MAX_FRAME_WIDTH} characters.`);
      return lines.length;
    });
    if (new Set(sizes).size !== 1) throw new Error('All four frames need the same number of lines.');
  }
  return { id: item.id, name: item.name.trim(), frames: [...item.frames] };
}

pluginHost.defineKind({ kind: 'companion', field: 'companions', registry: companionRegistry, prepare: validateCompanionContribution });
pluginHost.install(coreCompanions, { builtin: true });

/** Persisted companion id; validated against the registry at load. */
export type TerminalAnimationId = string;
export const ANIMATION_SPEEDS = { slow: 3.2, normal: 1.6, fast: 0.8 } as const;
export type AnimationSpeed = keyof typeof ANIMATION_SPEEDS;
export function isTerminalAnimation(value: unknown): value is TerminalAnimationId {
  return TERMINAL_ANIMATIONS.some(animation => animation.id === value);
}
export function isAnimationSpeed(value: unknown): value is AnimationSpeed {
  return typeof value === 'string' && Object.hasOwn(ANIMATION_SPEEDS, value);
}
