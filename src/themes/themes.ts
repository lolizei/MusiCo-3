import { ContributionRegistry } from '../plugins/registry';
import { pluginHost } from '../plugins/host';
import coreThemes from '../plugins/builtin/core-themes';
import { readableThemeColors } from './contrast';

// Themes are a plugin kind: built-ins arrive through musico.core-themes.
import type { ThemeColors, ThemeContribution } from '../plugin-api';

export type { ThemeColors } from '../plugin-api';
/** Built-in and plugin themes share the public contribution shape. */
export type Theme = ThemeContribution;

export const THEMES: Theme[] = [];
export const themeRegistry = new ContributionRegistry<Theme>('theme', theme => theme.id, THEMES);

const HEX = /^#[0-9a-f]{6}$/i;
const COLOR_KEYS: (keyof ThemeColors)[] = ['bg', 'bgRaised', 'fg', 'fgMuted', 'accent', 'highlight', 'error', 'warn', 'border', 'selection'];
/** Theme contributions are data: a stable id, a name and ten #RRGGBB colors. */
export function validateThemeContribution(value: unknown): Theme {
  const theme = value as Partial<Theme> | null;
  if (!theme || typeof theme !== 'object') throw new Error('A theme must be an object.');
  if (typeof theme.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(theme.id) || theme.id === 'custom') throw new Error('Theme id must be lowercase letters, digits or hyphens (and not "custom").');
  if (typeof theme.name !== 'string' || !theme.name.trim() || theme.name.length > 60) throw new Error('Theme name must be 1–60 characters.');
  if (!theme.colors || typeof theme.colors !== 'object') throw new Error('Theme needs ten colors.');
  const colors = {} as ThemeColors;
  for (const key of COLOR_KEYS) {
    const color = (theme.colors as unknown as Record<string, unknown>)[key];
    if (typeof color !== 'string' || !HEX.test(color)) throw new Error(`Theme color "${key}" must be #RRGGBB.`);
    colors[key] = color;
  }
  return { id: theme.id, name: theme.name.trim(), colors };
}

pluginHost.defineKind({ kind: 'theme', field: 'themes', registry: themeRegistry, prepare: validateThemeContribution });
pluginHost.install(coreThemes, { builtin: true });

export const DEFAULT_THEME_ID = 'cmd';

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES.find(t => t.id === DEFAULT_THEME_ID)!;
}

const VAR_NAMES: Record<keyof ThemeColors, string> = {
  bg: '--bg',
  bgRaised: '--bg-raised',
  fg: '--fg',
  fgMuted: '--fg-muted',
  accent: '--accent',
  highlight: '--highlight',
  error: '--error',
  warn: '--warn',
  border: '--border',
  selection: '--selection',
};

/** Writes theme colors as CSS custom properties; every component reads only these. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement, options: { crt?: boolean } = {}): void {
  for (const key of Object.keys(VAR_NAMES) as (keyof ThemeColors)[]) {
    root.style.setProperty(VAR_NAMES[key], theme.colors[key]);
  }
  // Painted text/control colors are nudged to WCAG minimums (also under the
  // CRT overlay when it is on); the saved theme is unchanged.
  const readable = readableThemeColors(theme.colors, options);
  for (const [name, value] of [['--fg', readable.fg], ['--fg-muted', readable.fgMuted], ['--accent', readable.accent], ['--highlight', readable.highlight], ['--error', readable.error], ['--warn', readable.warn], ['--border-ui', readable.borderUi], ['--focus', readable.focus]] as const) {
    root.style.setProperty(name, value);
  }
  root.dataset.theme = theme.id;
}
