import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from '../../src/themes/themes';
import { contrastRatio, contrastUnder, CRT_WORST_LIGHT, ensureContrast, readableThemeColors } from '../../src/themes/contrast';

test('every built-in theme paints AA text and 3:1 controls/focus on both surfaces', () => {
  for (const theme of THEMES) {
    const c = theme.colors, painted = readableThemeColors(c);
    for (const surface of [c.bg, c.bgRaised]) {
      for (const text of [c.fg, painted.fgMuted, c.accent, c.highlight, c.error, c.warn]) assert.ok(contrastRatio(text, surface) >= 4.5, `${theme.id}: ${text} on ${surface}`);
      assert.ok(contrastRatio(painted.borderUi, surface) >= 3, `${theme.id}: control border`);
      assert.ok(contrastRatio(painted.focus, surface) >= 3, `${theme.id}: focus ring`);
    }
  }
});

test('colors that already pass are unchanged; others move minimally toward the text color', () => {
  const cmd = THEMES.find(t => t.id === 'cmd')!.colors;
  assert.equal(readableThemeColors(cmd).fgMuted, cmd.fgMuted.toUpperCase());
  const matrix = THEMES.find(t => t.id === 'matrix')!.colors;
  const muted = readableThemeColors(matrix).fgMuted;
  assert.notEqual(muted, matrix.fgMuted);
  assert.ok(contrastRatio(muted, matrix.bgRaised) >= 4.5 && contrastRatio(muted, matrix.bgRaised) < 5.5, 'just enough, not a different color');
  assert.equal(ensureContrast('#000000', ['#000000'], 4.5, '#FFFFFF').length, 7);
});

test('with CRT on, every built-in theme keeps AA text and 3:1 controls under the darkest overlay point', () => {
  for (const theme of THEMES) {
    const c = theme.colors, painted = readableThemeColors(c, { crt: true });
    for (const surface of [c.bg, c.bgRaised]) {
      for (const text of [painted.fg, painted.fgMuted, painted.accent, painted.highlight, painted.error, painted.warn]) assert.ok(contrastUnder(text, surface, CRT_WORST_LIGHT) >= 4.5, `${theme.id}: ${text} on ${surface} under CRT`);
      assert.ok(contrastUnder(painted.borderUi, surface, CRT_WORST_LIGHT) >= 3, `${theme.id}: control border under CRT`);
      assert.ok(contrastUnder(painted.focus, surface, CRT_WORST_LIGHT) >= 3, `${theme.id}: focus under CRT`);
    }
  }
});

test('custom themes: every text color is nudged toward the theme text color, never replaced', () => {
  const low = { bg: '#101010', bgRaised: '#181818', fg: '#D0D0D0', fgMuted: '#555555', accent: '#7A7A7A', highlight: '#3A5A7A', error: '#AA4444', warn: '#8A7A30', border: '#2A2A2A', selection: '#202020' };
  for (const crt of [false, true]) {
    const painted = readableThemeColors(low, { crt });
    const light = crt ? CRT_WORST_LIGHT : 1;
    for (const key of ['fg', 'fgMuted', 'accent', 'highlight', 'error', 'warn'] as const) {
      assert.ok(contrastUnder(painted[key], low.bg, light) >= 4.5 && contrastUnder(painted[key], low.bgRaised, light) >= 4.5, `${key} crt=${crt}`);
    }
    assert.notEqual(painted.error, painted.warn, 'distinct roles stay distinct');
  }
  const unreadable = { ...low, fg: '#202020' };
  assert.ok(contrastRatio(readableThemeColors(unreadable).fg, unreadable.bg) >= 4.5, 'even a text color equal to the background is rescued');
});
