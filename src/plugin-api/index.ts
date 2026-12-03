/**
 * MusiCo:3 plugin API — the only module a plugin may import from the app.
 *
 * STABLE (semver-governed by PLUGIN_API_VERSION): everything exported here.
 * INTERNAL: everything under src/ outside src/plugin-api/. Plugins that import
 * app internals are not covered by compatibility promises.
 *
 * Plugins are trusted source compiled into the build. There is no downloader,
 * URL loader or runtime installer; see docs/next/PLUGIN_API.md.
 */
import type { EngineDescriptor } from '../engines/types';

export type {
  EngineAudioOutput, EngineCapabilities, EngineDescriptor, EngineDiagnostic, EngineListener, EngineState, LogLevel, MusicEngine, RunResult,
} from '../engines/types';

/**
 * MAJOR.MINOR. A plugin built for 1.x runs on any host 1.y with y >= x.
 * 1.1 adds plugin settings, `context.settings` and the manifest's `experimental` flag.
 */
export const PLUGIN_API_VERSION = '1.1';

/** What a plugin can contribute. One plugin may contribute several kinds. */
export const PLUGIN_KINDS = ['engine', 'theme', 'snippets', 'view', 'companion', 'command'] as const;
export type PluginKind = typeof PLUGIN_KINDS[number];

/**
 * Declared capabilities. The host refuses contributions that need a capability
 * the manifest does not declare, and only hands matching helpers to plugins.
 *  - audio-output:   produces sound (engines).
 *  - audio-analysis: reads the master output analyser data (views).
 *  - editor-read:    reads the current editor text (commands).
 *  - network:        contributed code may fetch remote resources (engines,
 *                    snippets that load samples). Informational; shown to users.
 */
export const PLUGIN_CAPABILITIES = ['audio-output', 'audio-analysis', 'editor-read', 'network'] as const;
export type PluginCapability = typeof PLUGIN_CAPABILITIES[number];

/** Contents of a plugin's plugin.json, validated at build time and again at install. */
export interface PluginManifest {
  /** Reverse-DNS style, lowercase, e.g. "io.github.someone.cool-theme". */
  id: string;
  name: string;
  /** Semantic version of the plugin itself, e.g. "1.2.0". */
  version: string;
  /** Plugin API version the plugin was written against, "MAJOR.MINOR". */
  apiVersion: string;
  kinds: PluginKind[];
  capabilities: PluginCapability[];
  author: string;
  /** SPDX expression. Distributed builds stay AGPL-3.0-or-later as a whole. */
  license: string;
  description?: string;
  /** 1.1: experimental plugins are installed switched off until the user turns them on. */
  experimental?: boolean;
}

// ---- contribution shapes -------------------------------------------------------

/** Ten #RRGGBB colors, applied as CSS variables. Data only, never CSS or scripts. */
export interface ThemeColors {
  bg: string; bgRaised: string; fg: string; fgMuted: string; accent: string;
  highlight: string; error: string; warn: string; border: string; selection: string;
}
export interface ThemeContribution { id: string; name: string; colors: ThemeColors }

export type SnippetAvailability = 'offline' | 'download' | 'context';
/** Categories shown in the snippet filter. */
export const SNIPPET_CATEGORIES = ['genres', 'math', 'drums', 'bass', 'melody', 'chords', 'effects', 'random', 'tempo', 'patterns'] as const;
export type SnippetCategory = typeof SNIPPET_CATEGORIES[number];
export interface SnippetContribution {
  /** Also used as the snippet's identity for progress; never rename once shipped. */
  label: string;
  category: SnippetCategory;
  /** Declare honestly: offline (bundled synth/piano), download (remote samples) or context. */
  availability: SnippetAvailability;
  info: string;
  /** Music code. Previewed or inserted only on explicit user action; never auto-run. */
  code: string;
}
export interface LessonContribution { title: string; text: string[]; code?: string }
export interface SnippetPackContribution {
  id: string;
  title: string;
  /** Engine these snippets are written for. Built-in Strudel packs use "strudel". */
  engine: string;
  snippets: SnippetContribution[];
  lessons?: LessonContribution[];
}

/** Read-only audio data for one frame of an ASCII playback view. */
export interface ViewFrame {
  /** Byte FFT magnitudes (0–255) from the master output, low to high frequency. */
  frequency: Uint8Array;
  /** Byte waveform (128 = silence). */
  waveform: Uint8Array;
  columns: number;
  rows: number;
  /** Milliseconds, monotonic. */
  time: number;
  playing: boolean;
}
export interface ViewContribution {
  id: string;
  label: string;
  /**
   * Return exactly `rows` lines of at most `columns` characters, joined by "\n".
   * Called at most 30 times a second; must not allocate per frame where avoidable.
   */
  render(frame: ViewFrame): string;
}

/** Four same-size ASCII frames shown beside the terminal during playback. */
export interface CompanionContribution { id: string; name: string; frames: [string, string, string, string] }

export type TerminalLineKind = 'out' | 'ok' | 'info' | 'warn' | 'error';
/** What a terminal command may do. Helpers appear only for declared capabilities. */
export interface CommandApi {
  print(text: string, kind?: TerminalLineKind): void;
  /** Present only with the "editor-read" capability. */
  editorText?: () => string;
}
export interface CommandContribution {
  name: string;
  aliases?: string[];
  usage: string;
  summary: string;
  run(args: string[], api: CommandApi): void;
}

export interface PluginContributions {
  engines?: EngineDescriptor[];
  themes?: ThemeContribution[];
  snippets?: SnippetPackContribution[];
  views?: ViewContribution[];
  companions?: CompanionContribution[];
  commands?: CommandContribution[];
}

// ---- lifecycle -----------------------------------------------------------------

// ---- settings (API 1.1) --------------------------------------------------------

/** A user-adjustable plugin setting. Values are validated against this spec and persisted. */
export type PluginSettingSpec =
  | { type: 'toggle'; label: string; default: boolean; help?: string }
  | { type: 'choice'; label: string; options: { value: string; label: string }[]; default: string; help?: string }
  | { type: 'range'; label: string; min: number; max: number; step: number; default: number; help?: string };
export type PluginSettingValue = boolean | string | number;
export type PluginSettingsSchema = Record<string, PluginSettingSpec>;

export interface PluginSettings {
  /** Current value (the default until the user changes it). */
  get<T extends PluginSettingValue = PluginSettingValue>(key: string): T;
  /** All current values. */
  values(): Record<string, PluginSettingValue>;
  /** Called after the user changes a value or resets them. Returns an unsubscribe function. */
  onChange(listener: (values: Record<string, PluginSettingValue>) => void): () => void;
}

export interface PluginContext {
  readonly pluginId: string;
  log(level: 'info' | 'warn' | 'error', message: string): void;
  /** Register cleanup that always runs on deactivate/dispose, even after errors. */
  onDispose(cleanup: () => void): void;
  /** 1.1: this plugin's settings (empty if it declares none). Listeners are removed on deactivate. */
  readonly settings: PluginSettings;
}

/**
 * Order: init → (contributions registered) → activate … deactivate →
 * (contributions withdrawn, contributed engines stopped) → dispose.
 * A throwing hook deactivates and disposes that plugin only.
 */
export interface PluginLifecycle {
  init?(context: PluginContext): void;
  activate?(context: PluginContext): void;
  deactivate?(context: PluginContext): void;
  dispose?(context: PluginContext): void;
}

/**
 * A plugin can be switched off and on again in the same session (1.1). Each
 * activation gets a fresh context; keep per-activation state in `activate`
 * (not module scope) and release it in `deactivate` or `onDispose`.
 */
export interface PluginDefinition extends PluginLifecycle {
  manifest: PluginManifest;
  contributes: PluginContributions;
  /** 1.1: optional user settings, shown in Settings → Plugins. Requires apiVersion "1.1". */
  settings?: PluginSettingsSchema;
}

/** Identity helper that gives plugin authors type checking. */
export function definePlugin(definition: PluginDefinition): PluginDefinition {
  return definition;
}
