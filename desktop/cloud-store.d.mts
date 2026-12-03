export const SYNC_KEYS: string[];
export const LOCAL_KEYS: string[];
export const SKETCH_KEYS: string[];
export function validAccount(id: unknown): boolean;
export interface Entry { value: string | null; time: number; clock: Record<string, number> }
export interface Snapshot { version: 1; device: string; entries: Record<string, Entry> }
export interface Conflict { key: string; choices: (Entry & { device: string })[] }
export function parseSnapshot(text: string, keys: string[]): Snapshot;
export function mergeSnapshots(snapshots: Snapshot[], keys: string[]): { values: Record<string, string | null>; conflicts: Conflict[]; revisions: Record<string, Record<string, number>> };
export class SnapshotStore {
  constructor(directory: string, backupDirectory: string, device: string, keys?: string[]);
  load(): Promise<{ values: Record<string, string | null>; conflicts: Conflict[]; errors: string[] }>;
  write(key: string, value: string | null, resolve?: boolean): Promise<boolean>;
  queue: Promise<unknown>;
}
export function deviceIdentity(profile: string): Promise<string>;
