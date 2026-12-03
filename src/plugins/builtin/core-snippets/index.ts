import { definePlugin, type PluginManifest, type SnippetPackContribution } from '../../../plugin-api';
import { CORE_SNIPPETS, CORE_TUTORIAL } from '../../../tutorials/coreContent';
import { CORE_PACK_ID } from '../../../tutorials/snippetPacks';
import manifest from './plugin.json';

/** One pack: lesson order and snippet labels are progress identities; never reorder or rename. */
export const CORE_PACK: SnippetPackContribution = { id: CORE_PACK_ID, title: 'MusiCo guide', engine: 'strudel', snippets: CORE_SNIPPETS, lessons: CORE_TUTORIAL };

export default definePlugin({ manifest: manifest as PluginManifest, contributes: { snippets: [CORE_PACK] } });
