import { SNIPPET_CATEGORIES, type SnippetPackContribution } from '../plugin-api';
import { ContributionRegistry } from '../plugins/registry';
import { pluginHost } from '../plugins/host';

export interface TutorialStep {
  title: string;
  text: string[];
  /** Code to try for this step. Loaded as a new project "tutorial". */
  code?: string;
}

export interface Snippet {
  label: string;
  availability: 'offline' | 'download' | 'context';
  category: 'genres' | 'math' | 'drums' | 'bass' | 'melody' | 'chords' | 'effects' | 'random' | 'tempo' | 'patterns';
  info: string;
  code: string;
}

export function filterSnippets(snippets: readonly Snippet[], query: string, category = 'all'): Snippet[] {
  const search = query.trim().toLowerCase();
  return snippets.filter(snippet => (category === 'all' || snippet.category === category) &&
    `${snippet.label} ${snippet.info} ${snippet.code}`.toLowerCase().includes(search));
}

// Snippet/lesson packs are a plugin kind. The flattened lists below stay live
// so the guide, tests and progress code read them exactly as before.
/** Id of the built-in pack (musico.core-snippets). */
export const CORE_PACK_ID = 'core';
export const SNIPPET_PACKS: SnippetPackContribution[] = [];
export const snippetRegistry = new ContributionRegistry<SnippetPackContribution>('snippet pack', pack => pack.id, SNIPPET_PACKS);
export const SNIPPETS: Snippet[] = [];
export const TUTORIAL: TutorialStep[] = [];
/** Title of the pack each TUTORIAL entry came from (same index), for grouping in the guide. */
export const TUTORIAL_PACKS: string[] = [];
snippetRegistry.subscribe(() => {
  SNIPPETS.length = 0; TUTORIAL.length = 0; TUTORIAL_PACKS.length = 0;
  // The built-in pack always comes first, however late it was installed.
  const packs = [...SNIPPET_PACKS].sort((a, b) => Number(b.id === CORE_PACK_ID) - Number(a.id === CORE_PACK_ID));
  for (const pack of packs) {
    SNIPPETS.push(...pack.snippets); TUTORIAL.push(...pack.lessons ?? []);
    for (const _ of pack.lessons ?? []) TUTORIAL_PACKS.push(pack.title);
  }
});

/** Consecutive lessons of one pack: built-in lessons first, then each plugin pack. */
export function lessonGroups(): { pack: string; lessons: { index: number; title: string }[] }[] {
  const groups: { pack: string; lessons: { index: number; title: string }[] }[] = [];
  TUTORIAL.forEach((lesson, index) => {
    const pack = TUTORIAL_PACKS[index] ?? '';
    if (groups.at(-1)?.pack !== pack) groups.push({ pack, lessons: [] });
    groups.at(-1)!.lessons.push({ index, title: lesson.title });
  });
  return groups;
}

const AVAILABILITY = ['offline', 'download', 'context'];
export const MAX_PACK_SNIPPETS = 500, MAX_PACK_LESSONS = 100, MAX_PACK_CHARS = 2_000_000;
const text = (value: unknown, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
/** Packs are data: code is only previewed or inserted on explicit user action. */
export function validateSnippetPack(value: unknown): SnippetPackContribution {
  const pack = value as Partial<SnippetPackContribution> | null;
  if (!pack || typeof pack !== 'object') throw new Error('A snippet pack must be an object.');
  if (typeof pack.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(pack.id)) throw new Error('Pack id must be lowercase letters, digits or hyphens.');
  if (!text(pack.title, 80)) throw new Error('Pack title must be 1–80 characters.');
  if (typeof pack.engine !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(pack.engine)) throw new Error('Pack engine must be an engine id such as "strudel".');
  if (!Array.isArray(pack.snippets)) throw new Error('Pack snippets must be an array.');
  // Resource limits: a pack is shown in full in the guide and kept in memory.
  if (pack.snippets.length > MAX_PACK_SNIPPETS) throw new Error(`A pack can hold at most ${MAX_PACK_SNIPPETS} snippets.`);
  if ((pack.lessons?.length ?? 0) > MAX_PACK_LESSONS) throw new Error(`A pack can hold at most ${MAX_PACK_LESSONS} lessons.`);
  if (JSON.stringify(pack).length > MAX_PACK_CHARS) throw new Error(`A pack can be at most ${MAX_PACK_CHARS.toLocaleString('en')} characters in total.`);
  const labels = new Set(SNIPPETS.map(s => s.label));
  const snippets = pack.snippets.map((snippet, index) => {
    const s = snippet as Partial<Snippet> | null;
    if (!s || typeof s !== 'object' || !text(s.label, 80)) throw new Error(`snippet ${index}: label must be 1–80 characters.`);
    if (labels.has(s.label!)) throw new Error(`snippet "${s.label}": labels are identities and must be unique across all packs.`);
    labels.add(s.label!);
    if (!(SNIPPET_CATEGORIES as readonly unknown[]).includes(s.category)) throw new Error(`snippet "${s.label}": category must be one of ${SNIPPET_CATEGORIES.join(', ')}.`);
    if (!AVAILABILITY.includes(String(s.availability))) throw new Error(`snippet "${s.label}": declare availability (offline, download or context).`);
    if (!text(s.info, 2000) || !text(s.code, 100_000)) throw new Error(`snippet "${s.label}": info (≤2000) and code (≤100,000 characters) are required.`);
    return { label: s.label!, category: s.category!, availability: s.availability!, info: s.info!, code: s.code! };
  });
  const lessons = (pack.lessons ?? []).map((lesson, index) => {
    if (!lesson || typeof lesson !== 'object' || !text(lesson.title, 120) || !Array.isArray(lesson.text) || !lesson.text.every(line => typeof line === 'string' && line.length <= 2000)) throw new Error(`lesson ${index}: needs a title and text lines.`);
    if (lesson.code !== undefined && !text(lesson.code, 100_000)) throw new Error(`lesson "${lesson.title}": code must be text.`);
    return { title: lesson.title, text: [...lesson.text], ...(lesson.code !== undefined ? { code: lesson.code } : {}) };
  });
  if (!snippets.length && !lessons.length) throw new Error('A pack needs at least one snippet or lesson.');
  return { id: pack.id, title: pack.title!, engine: pack.engine, snippets, lessons };
}

pluginHost.defineKind({ kind: 'snippets', field: 'snippets', registry: snippetRegistry, prepare: validateSnippetPack });
