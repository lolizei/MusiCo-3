/**
 * BEAT.EXE application commands. These are NOT shell commands: nothing here
 * runs a shell. Desktop quit only requests normal window closure. Each command calls into a CommandContext
 * that the app provides, which keeps this module pure and testable.
 */
import { closestName } from '../engines/explain';
import { SETTING_KEYS } from '../settings/settings';
import { TERMINAL_ANIMATIONS, ANIMATION_SPEEDS } from './animations';
import type { CommandApi, CommandContribution } from '../plugin-api';
import { ContributionRegistry } from '../plugins/registry';
import { pluginHost, type PluginRecord } from '../plugins/host';
import { coreCommandsPlugin } from '../plugins/builtin/core-commands';

export type LineKind = 'out' | 'ok' | 'info' | 'warn' | 'error' | 'echo' | 'art';

export interface CommandContext {
  print(text: string, kind?: LineKind): void;
  clear(): void;
  run(): void;
  stop(): void;
  restart(): void;
  newProject(name?: string): void;
  save(): void;
  saveAs(name?: string): void;
  rename(name?: string): void;
  open(query?: string): void;
  remove(query?: string): void;
  listProjects(): { name: string; updatedAt: number; current: boolean }[];
  exportProject(): void;
  importProject(): void;
  listExamples(): { id: string; title: string; level: number }[];
  loadExample(query?: string): void;
  engineInfo(): { current: string; engines: { id: string; name: string; available: boolean; note?: string }[] };
  setEngine(id: string): void;
  listThemes(): { id: string; name: string; current: boolean }[];
  set(key: string, value: string): void;
  describeSettings(): string[];
  tutorial(): void;
  help(): void;
  customize(): void;
  copyCode(): void;
  pianoRoll(): void;
  pluginManager(): void;
  sampleManager(): void;
  quit(): void;
  /** Current editor text, for plugin commands with the editor-read capability. */
  editorText?(): string;
}

export interface CommandDef {
  name: string;
  aliases?: string[];
  usage: string;
  summary: string;
  run(args: string[], ctx: CommandContext): void;
  /** Plugin that contributed it; absent for built-ins. */
  plugin?: string;
}

const rest = (args: string[]) => (args.length ? args.join(' ') : undefined);

const CORE_COMMANDS: CommandDef[] = [
  { name: 'quit', aliases: ['exit'], usage: 'quit (or exit)', summary: 'close the desktop app (warns about unsaved work)', run: (_a, c) => c.quit() },
  { name: 'samples', aliases: ['sounds'], usage: 'samples', summary: 'manage and share Strudel sample sources', run: (_a, c) => c.sampleManager() },
  { name: 'customize', usage: 'customize', summary: 'open appearance and keyboard settings', run: (_a, c) => c.customize() },
  { name: 'help', aliases: ['?', 'cmd'], usage: 'help (or cmd)', summary: 'list commands and shortcuts', run: (_a, c) => printHelp(c) },
  { name: 'copy', aliases: ['copycode'], usage: 'copy', summary: 'copy the current editor code', run: (_a, c) => c.copyCode() },
  { name: 'pianoroll', aliases: ['roll'], usage: 'pianoroll', summary: 'build notes and drums in a visual Strudel sketch', run: (_a, c) => c.pianoRoll() },
  { name: 'pluginmanager', aliases: ['pm'], usage: 'pluginmanager (or pm)', summary: 'open the Plugin Manager tab; opening it switches nothing on', run: (_a, c) => c.pluginManager() },
  { name: 'clear', aliases: ['cls'], usage: 'clear', summary: 'clear this terminal', run: (_a, c) => c.clear() },
  { name: 'play', aliases: ['run'], usage: 'play', summary: 'run the code in the editor', run: (_a, c) => c.run() },
  { name: 'stop', aliases: ['hush'], usage: 'stop', summary: 'stop all sound', run: (_a, c) => c.stop() },
  { name: 'restart', usage: 'restart', summary: 'stop, then run from the start', run: (_a, c) => c.restart() },
  { name: 'new', usage: 'new [name]', summary: 'start a new project', run: (a, c) => c.newProject(rest(a)) },
  { name: 'save', usage: 'save', summary: 'save the current project', run: (_a, c) => c.save() },
  { name: 'saveas', usage: 'saveas [name]', summary: 'save a copy under a new name', run: (a, c) => c.saveAs(rest(a)) },
  { name: 'rename', usage: 'rename [name]', summary: 'rename the current project', run: (a, c) => c.rename(rest(a)) },
  {
    name: 'projects',
    aliases: ['ls'],
    usage: 'projects',
    summary: 'list saved projects',
    run: (_a, c) => {
      const list = c.listProjects();
      if (!list.length) {
        c.print('no saved projects yet. press ctrl+s to save this one ♡', 'info');
        return;
      }
      list.forEach((p, i) =>
        c.print(`${String(i + 1).padStart(2)}  ${p.current ? '▸' : ' '} ${p.name}   ${new Date(p.updatedAt).toLocaleString()}`),
      );
      c.print('open one with: open <number or name>', 'info');
    },
  },
  { name: 'open', usage: 'open [number|name]', summary: 'open a saved project', run: (a, c) => c.open(rest(a)) },
  { name: 'delete', aliases: ['rm'], usage: 'delete <number|name>', summary: 'delete a saved project (asks first)', run: (a, c) => c.remove(rest(a)) },
  { name: 'export', usage: 'export', summary: 'download editable project JSON (not recorded WAV/FLAC audio)', run: (_a, c) => c.exportProject() },
  { name: 'import', usage: 'import', summary: 'load a project file from your computer', run: (_a, c) => c.importProject() },
  {
    name: 'examples',
    usage: 'examples',
    summary: 'list example projects',
    run: (_a, c) => {
      c.listExamples().forEach((e, i) => c.print(`${String(i + 1).padStart(2)}  ${'♪'.repeat(e.level).padEnd(3)} ${e.id.padEnd(12)} ${e.title}`));
      c.print('load one with: load <number or id>', 'info');
    },
  },
  { name: 'load', usage: 'load [number|id]', summary: 'load an example project', run: (a, c) => c.loadExample(rest(a)) },
  {
    name: 'engine',
    usage: 'engine [id]',
    summary: 'show or switch the music engine',
    run: (a, c) => {
      if (a[0]) return c.setEngine(a[0]);
      const info = c.engineInfo();
      for (const e of info.engines) {
        const mark = e.id === info.current ? '▸' : ' ';
        c.print(`${mark} ${e.id.padEnd(10)} ${e.name}${e.available ? '' : '  (not available)'}`, e.available ? 'out' : 'warn');
        if (!e.available && e.note) c.print(`    ${e.note}`, 'info');
      }
    },
  },
  {
    name: 'theme',
    usage: 'theme [id]',
    summary: 'show or change the color theme',
    run: (a, c) => {
      if (a[0]) return c.set('theme', a[0]);
      c.listThemes().forEach((t) => c.print(`${t.current ? '▸' : ' '} ${t.id.padEnd(10)} ${t.name}`));
    },
  },
  {
    name: 'settings',
    usage: 'settings',
    summary: 'show current settings',
    run: (_a, c) => {
      c.describeSettings().forEach((l) => c.print(l));
      c.print('change one with: set <setting> <value>', 'info');
    },
  },
  {
    name: 'set',
    usage: 'set <setting> <value>',
    summary: 'change appearance (theme, mascot, mascotspeed, animations) and other settings',
    run: (a, c) => {
      if (a.length < 2) return c.print('usage: set <setting> <value>   e.g. set fontsize 18', 'warn');
      c.set(a[0], a.slice(1).join(' '));
    },
  },
  { name: 'tutorial', usage: 'tutorial', summary: 'start the beginner tutorial', run: (_a, c) => c.tutorial() },
  {
    name: 'plugins',
    usage: 'plugins [id]',
    summary: 'list installed plugins, or show one (switch them in the Plugin Manager)',
    run: (a, c) => {
      const records = pluginHost.list();
      if (a[0]) {
        const r = records.find(p => p.manifest.id === a[0] || p.manifest.name.toLowerCase() === rest(a)!.toLowerCase());
        if (!r) return c.print(`no plugin "${rest(a)}". type plugins to see the list`, 'warn');
        c.print(`${r.manifest.name}  ${r.manifest.id}  v${r.manifest.version}  (${r.state}${r.builtin ? ', built-in' : ''}${r.manifest.experimental ? ', experimental' : ''})`);
        if (r.manifest.description) c.print(`  ${r.manifest.description}`, 'info');
        for (const [field, ids] of Object.entries(r.contributes)) c.print(`  ${field}: ${ids!.join(', ')}`);
        if (r.error) c.print(`  last error: ${r.error}`, 'error');
        return;
      }
      for (const r of records) c.print(`${r.state === 'active' ? ' on ' : r.state === 'failed' ? 'ERR ' : 'off '} ${r.manifest.id.padEnd(40)} ${r.manifest.name}`, r.state === 'failed' ? 'error' : r.state === 'active' ? 'out' : 'info');
      c.print('details: plugins <id>   ·   switch on/off: PLUGIN MANAGER (pluginmanager) or SETTINGS → Plugins', 'info');
    },
  },
];

/** Live command list (built-ins first); a plugin kind like themes or views. */
export const COMMANDS: CommandDef[] = [];
export const commandRegistry = new ContributionRegistry<CommandDef>('command', command => command.name, COMMANDS);
const BY_NAME = new Map<string, CommandDef>();
commandRegistry.subscribe(() => {
  BY_NAME.clear();
  for (const cmd of COMMANDS) {
    BY_NAME.set(cmd.name, cmd);
    cmd.aliases?.forEach((a) => BY_NAME.set(a, cmd));
  }
});

const WORD = /^[a-z][a-z0-9-]{0,23}$/;
const line = (value: unknown, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value);
/**
 * Plugin commands get a narrow CommandApi (print, and editor text only with
 * the editor-read capability), never the app's internal command context.
 */
export function validateCommandContribution(value: unknown, plugin?: Pick<PluginRecord, 'builtin' | 'manifest'>): CommandDef {
  const command = value as Partial<CommandContribution> | null;
  if (!command || typeof command !== 'object') throw new Error('A command must be an object.');
  const names = [command.name, ...(command.aliases ?? [])];
  // Built-ins keep historic aliases such as "?".
  if (!plugin?.builtin) for (const name of names) if (typeof name !== 'string' || !WORD.test(name)) throw new Error('Command names and aliases are lowercase words (letters, digits, hyphens), at most 24 characters.');
  for (const name of names) if (BY_NAME.has(name as string)) throw new Error(`Command "${name}" already exists.`);
  if (!line(command.usage, 60) || !line(command.summary, 120)) throw new Error('Commands need a usage (≤60) and summary (≤120 characters).');
  if (typeof command.run !== 'function') throw new Error('Commands need run(args, api).');
  if (plugin?.builtin) return command as unknown as CommandDef;
  const pluginId = plugin?.manifest.id ?? 'plugin', run = command.run, readsEditor = plugin?.manifest.capabilities.includes('editor-read') === true;
  return {
    name: command.name!, aliases: command.aliases ? [...command.aliases] : undefined, usage: command.usage!, summary: command.summary!, plugin: pluginId,
    run: (args, ctx) => {
      const api: CommandApi = { print: (text, kind) => ctx.print(String(text).slice(0, 2000), kind ?? 'out') };
      if (readsEditor) api.editorText = () => ctx.editorText?.() ?? '';
      try { run([...args], api); }
      catch (error) {
        ctx.print(`${command.name} failed (plugin ${pluginId}): ${error instanceof Error ? error.message : String(error)}`, 'error');
        pluginHost.issues.push({ plugin: pluginId, message: `command ${command.name} threw` });
      }
    },
  };
}

pluginHost.defineKind({ kind: 'command', field: 'commands', registry: commandRegistry, prepare: validateCommandContribution });
pluginHost.install(coreCommandsPlugin(CORE_COMMANDS), { builtin: true });

function printHelp(c: CommandContext): void {
  c.help();
  for (const cmd of COMMANDS) c.print(`  ${cmd.usage.padEnd(24)} ${cmd.summary}`);
  c.print('');
  c.print('Use SETTINGS or customize to view and change your keyboard shortcuts.', 'info');
}

/** Splits a command line into words; "double quotes" keep spaces together. */
export function parseCommandLine(line: string): { name: string; args: string[] } {
  const tokens: string[] = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) tokens.push(m[1] ?? m[2]);
  const [name = '', ...args] = tokens;
  return { name: name.toLowerCase(), args };
}

export function executeCommand(line: string, ctx: CommandContext): void {
  const trimmed = line.trim();
  if (!trimmed) return;
  ctx.print(`> ${trimmed}`, 'echo');
  const { name, args } = parseCommandLine(trimmed);
  const cmd = BY_NAME.get(name);
  if (!cmd) {
    const guess = closestName(name, [...BY_NAME.keys()]);
    if (looksLikeMusicCode(trimmed)) {
      ctx.print('that looks like music code. Type it in the editor above, then press RUN ♡', 'warn');
    } else {
      ctx.print(`unknown command "${name}".${guess ? ` did you mean "${guess}"?` : ''} type help for the list.`, 'warn');
    }
    return;
  }
  try {
    cmd.run(args, ctx);
  } catch (err) {
    ctx.print(`${name} failed: ${(err as Error).message}`, 'error');
  }
}

function looksLikeMusicCode(line: string): boolean {
  return /^\$:|^(s|note|n|sound|stack|setcpm|setcps)\(/.test(line);
}

export interface CompletionData {
  themes: string[];
  examples: string[];
  projects: string[];
  engines: string[];
}

/** Tab completion. Returns all candidates for the word under the cursor (end of line). */
export function completeCommandLine(input: string, data: CompletionData): string[] {
  const endsWithSpace = /\s$/.test(input);
  const { name, args } = parseCommandLine(input);
  if (!endsWithSpace && args.length === 0) {
    return COMMANDS.flatMap(c => [c.name, ...(c.aliases ?? [])]).filter(n => n.startsWith(name)).sort();
  }
  const partial = endsWithSpace ? '' : (args[args.length - 1] ?? '').toLowerCase();
  const argIndex = endsWithSpace ? args.length : args.length - 1;
  if (name === 'set' && argIndex === 1) {
    const values = args[0] === 'mascot' ? TERMINAL_ANIMATIONS.map(item => item.id)
      : args[0] === 'mascotspeed' ? Object.keys(ANIMATION_SPEEDS) : [];
    return values.filter(value => value.startsWith(partial));
  }
  if (argIndex !== 0) return [];
  const pool: Record<string, string[]> = {
    theme: data.themes,
    load: data.examples,
    open: data.projects,
    delete: data.projects,
    rm: data.projects,
    engine: data.engines,
    set: [...SETTING_KEYS],
  };
  return (pool[name] ?? []).filter((x) => x.toLowerCase().startsWith(partial));
}

/** Applies a single completion to the input line. */
export function applyCompletion(input: string, completion: string): string {
  const quoted = /\s/.test(completion) ? `"${completion}"` : completion;
  if (/\s$/.test(input) || !input.trim()) return input + quoted + ' ';
  return input.replace(/\S+$/, quoted) + ' ';
}

/** Longest shared prefix, used when several completions match. */
export function commonPrefix(items: string[]): string {
  if (!items.length) return '';
  let prefix = items[0];
  for (const item of items) while (!item.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix;
}
