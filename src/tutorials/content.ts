import { pluginHost } from '../plugins/host';
import coreSnippets from '../plugins/builtin/core-snippets';

// The snippet kind is defined early (snippetPacks.ts) so plugins can add packs
// at boot; the large built-in pack loads with the guide, which imports this module.
export * from './snippetPacks';
if (!pluginHost.get(coreSnippets.manifest.id)) pluginHost.install(coreSnippets, { builtin: true });
