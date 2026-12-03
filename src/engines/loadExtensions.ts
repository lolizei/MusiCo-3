import { ENGINES } from './registry';
import { loadExtensionModules, type ExtensionModule, type ExtensionIssue } from './extensions/catalogue';
import { pluginHost } from '../plugins/host';
import { PLUGIN_API_VERSION } from '../plugin-api';

export const EXTENSION_ISSUES: ExtensionIssue[] = [];
const modules = import.meta.glob<ExtensionModule>('./extensions/*.engine.ts');

/**
 * Documented source-extension route (docs/ENGINE_EXTENSIONS.md): each
 * *.engine.ts descriptor is installed as a one-engine plugin, so it gets the
 * same registry, guard and isolation as other plugins.
 */
export async function loadEngineExtensions(): Promise<void> {
  const accepted: typeof ENGINES = [...ENGINES];
  EXTENSION_ISSUES.push(...await loadExtensionModules(accepted, modules));
  for (const descriptor of accepted.slice(ENGINES.length)) {
    const installed = pluginHost.install({
      manifest: {
        id: `source.engine.${descriptor.id}`, name: descriptor.name.slice(0, 60), version: '1.0.0', apiVersion: PLUGIN_API_VERSION,
        kinds: ['engine'], capabilities: ['audio-output'], author: 'source extension', license: 'AGPL-3.0-or-later',
      },
      contributes: { engines: [descriptor] },
    });
    if (!installed) EXTENSION_ISSUES.push({ file: `${descriptor.id}.engine.ts`, message: pluginHost.issues.at(-1)?.message ?? 'Extension could not be installed.' });
  }
}
