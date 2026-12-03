import { definePlugin, type CommandContribution, type PluginManifest } from '../../../plugin-api';
import manifest from './plugin.json';

/**
 * Built-in commands use the app's internal command context, so the command
 * module passes them in (the plugin cannot import it without a cycle).
 */
export function coreCommandsPlugin(commands: readonly object[]) {
  return definePlugin({ manifest: manifest as PluginManifest, contributes: { commands: commands as unknown as CommandContribution[] } });
}
