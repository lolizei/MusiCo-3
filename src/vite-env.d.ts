/// <reference types="vite/client" />

interface Window { desktopApp?: { discord?: {status():Promise<import('./discord/types').PresenceStatus>;enable(value:boolean):Promise<import('./discord/types').PresenceStatus>;activity(value:import('./discord/types').Activity):Promise<void>;onStatus(listener:(status:import('./discord/types').PresenceStatus)=>void):()=>void}; onVisibility?(listener: (visible: boolean) => void): () => void; diagnostics(): Promise<{ build: string; os: string }>; quit(): Promise<boolean>; saves: import('./projects/desktopStorage').DesktopSaves; achievements: { sync(): Promise<import('../desktop/achievement-sync.mjs').AchievementResult> } } }

// @strudel/web 1.3.0 ships no .d.ts files. This subset is checked against
// web.mjs, core/repl.mjs and the bundled superdough exports; see docs/STRUDEL_API.md.
declare module '@strudel/web' {
  export interface StrudelOptions {
    afterEval?: (result: { meta?: { widgets?: unknown } }) => void;
    prebake?: () => Promise<void>;
    onEvalError?: (error: unknown) => void;
    editPattern?: (pattern: unknown) => unknown;
  }
  export interface InlinePattern {
    withValue(map: (value: Record<string, unknown>) => Record<string, unknown>): InlinePattern;
    onTrigger(callback: (hap: unknown, now: number, cps: number, target: number) => void, dominant?: boolean): InlinePattern;
    _scope?: (id: string) => InlinePattern;
    _pianoroll?: (id: string) => InlinePattern;
  }
  export const Pattern: { prototype: InlinePattern };
  export function registerWidgetType(type: string): void;
  export const analysers: Record<string, AnalyserNode>;
  export const analysersData: Record<string, Float32Array>;
  export function evalScope(...modules: object[]): Promise<unknown>;
  export function signal(read: () => number): unknown;
  export function initStrudel(options?: StrudelOptions): Promise<unknown>;
  export function evaluate(code: string, autoplay?: boolean): Promise<unknown>;
  export function hush(): void;
  export function samples(source: string, baseUrl?: string): Promise<void>;
  export function getAudioContext(): AudioContext;
  export function initAudio(): Promise<void>;
  export function loadWorklets(): Promise<void>;
  // Re-exported from superdough/index.mjs → superdough.mjs, controller.output
  // from superdoughoutput.mjs. This package ships no declarations.
  export function getSuperdoughAudioController(): { output: { destinationGain: GainNode | null } };
}
