import type { EngineDescriptor, MusicEngine } from './types';
import { GuardedEngine } from './extensions/GuardedEngine';
import { validateExtension } from './extensions/catalogue';
import { ContributionRegistry } from '../plugins/registry';
import { pluginHost, type PluginRecord } from '../plugins/host';
import coreEngines from '../plugins/builtin/core-engines';

export const DEFAULT_ENGINE_ID = 'strudel';
/** Engines from plugins/source extensions run behind GuardedEngine. */
export const EXTENSION_ENGINE_IDS = new Set<string>();

/** Live engine list (built-ins first). Engines are a plugin kind. */
export const ENGINES: EngineDescriptor[] = [];
export const engineRegistry = new ContributionRegistry<EngineDescriptor>('engine', engine => engine.id, ENGINES);

export function getEngineDescriptor(id: string): EngineDescriptor | undefined {
  return ENGINES.find((e) => e.id === id);
}

/**
 * One instance per engine for the whole page lifetime. Stored on globalThis so
 * React StrictMode double-mounts and Vite hot reloads can never create a second
 * audio engine (which would mean duplicate playback).
 */
const KEY = '__beatexeEngineInstances';
type InstanceMap = Map<string, MusicEngine>;
const instances = () => ((globalThis as unknown as Record<string, InstanceMap | undefined>)[KEY] ??= new Map());

export function getEngineInstance(descriptor: EngineDescriptor): MusicEngine | null {
  if (!descriptor.available || !descriptor.create) return null;
  const map = instances();
  let engine = map.get(descriptor.id);
  if (!engine) {
    try {
      const created = descriptor.create();
      engine = EXTENSION_ENGINE_IDS.has(descriptor.id) ? new GuardedEngine(created, descriptor.id) : created;
    } catch (error) {
      descriptor.available = false;
      descriptor.unavailableReason = `Engine could not start: ${error instanceof Error ? error.message : 'invalid adapter'}`;
      return null;
    }
    map.set(descriptor.id, engine);
  }
  return engine;
}

/** Silence an engine whose plugin is being withdrawn. The singleton is kept. */
export function stopEngineInstance(id: string): void {
  const engine = instances().get(id);
  if (!engine) return;
  try { engine.stop(); } catch { /* GuardedEngine and adapters report their own errors */ }
}

function prepareEngine(value: unknown, plugin?: Pick<PluginRecord, 'builtin'>): EngineDescriptor {
  const descriptor = validateExtension(value, []);
  if (!plugin?.builtin) EXTENSION_ENGINE_IDS.add(descriptor.id);
  return descriptor;
}

pluginHost.defineKind({ kind: 'engine', field: 'engines', registry: engineRegistry, prepare: prepareEngine, requires: ['audio-output'], withdraw: engine => stopEngineInstance(engine.id) });
pluginHost.install(coreEngines, { builtin: true });
