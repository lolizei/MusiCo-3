import './kinds';
import type { PluginDefinition } from '../plugin-api';
import { pluginHost } from './host';

/**
 * Trusted plugins compiled into this build: one folder per plugin under
 * src/plugins/installed/, each with plugin.json and an index.ts that
 * default-exports definePlugin(...). Nothing is downloaded or evaluated
 * from data at runtime.
 */
const modules = import.meta.glob<{ default: PluginDefinition }>('./installed/*/index.ts');

export async function loadPlugins(): Promise<void> {
  for (const [file, load] of Object.entries(modules).sort(([a], [b]) => a.localeCompare(b))) {
    const folder = file.split('/').at(-2) ?? file;
    try {
      const module = await load();
      pluginHost.install(module.default);
    } catch (error) {
      pluginHost.issues.push({ plugin: folder, message: `could not load: ${error instanceof Error ? error.message : String(error)}` });
    }
  }
}
