import type { ThemeColors } from '../plugin-api';

const luminance = (color: string) => {
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};

/** WCAG 2.x contrast ratio of two #RRGGBB colors. */
export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Contrast where a translucent black layer (the CRT scanlines/vignette) covers
 * both colors: their linear luminance is scaled by `light` (1 = no overlay).
 */
export function contrastUnder(foreground: string, background: string, light: number): number {
  const a = luminance(foreground) * light, b = luminance(background) * light;
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const mix = (from: string, to: string, amount: number) => '#' + [1, 3, 5].map(i => {
  const a = parseInt(from.slice(i, i + 2), 16), b = parseInt(to.slice(i, i + 2), 16);
  return Math.round(a + (b - a) * amount).toString(16).padStart(2, '0');
}).join('').toUpperCase();

/**
 * The closest color to `color` (moving toward `toward`) that reaches `minimum`
 * contrast on every background, optionally under an overlay that scales
 * luminance by `light`. Returns `color` unchanged when it already does.
 */
export function ensureContrast(color: string, backgrounds: string[], minimum: number, toward: string, light = 1): string {
  for (let step = 0; step <= 40; step++) {
    const candidate = step ? mix(color, toward, step / 40) : color.toUpperCase();
    if (backgrounds.every(bg => contrastUnder(candidate, bg, light) >= minimum)) return candidate;
  }
  return toward.toUpperCase();
}

/**
 * Darkest point of the CRT overlay (global.css .crt-overlay): an 18 % scanline
 * row over the vignette's 22 % corner (refresh.css). Text there is planned to
 * stay readable even at that worst point.
 */
export const CRT_WORST_LIGHT = (1 - 0.18) * (1 - 0.22);

/**
 * Colors the interface actually paints, derived from a theme without changing
 * the saved theme. Text colors meet WCAG AA (4.5:1) on both surfaces and
 * control borders and focus rings the 3:1 non-text minimum. With the CRT
 * effect on, the same minimums are met under its darkest corner. Built-in
 * themes keep their colors wherever they already pass; custom and plugin
 * themes are nudged only as far as needed, toward their own text color.
 * Decorative frame borders keep the theme's own `border` color.
 */
export function readableThemeColors(colors: ThemeColors, { crt = false } = {}) {
  const surfaces = [colors.bg, colors.bgRaised];
  const light = crt ? CRT_WORST_LIGHT : 1;
  const dark = luminance(colors.bg) < 0.18;
  const fg = ensureContrast(colors.fg, surfaces, 4.5, dark ? '#FFFFFF' : '#000000', light);
  const text = (color: string) => ensureContrast(color, surfaces, 4.5, fg, light);
  return {
    fg,
    fgMuted: text(colors.fgMuted),
    accent: text(colors.accent),
    highlight: text(colors.highlight),
    error: text(colors.error),
    warn: text(colors.warn),
    borderUi: ensureContrast(colors.border, surfaces, 3, fg, light),
    focus: ensureContrast(colors.highlight, [...surfaces, colors.selection], 3, fg, light),
  };
}
