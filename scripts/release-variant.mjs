// Build-time identities only. The development checkout stays Next/Steam-off.
import assert from 'node:assert/strict';
import { playtestDesktop } from './prepare-playtest.mjs';

export function releaseVariantFiles(kind, files) {
  assert.ok(['next', 'main', 'playtest'].includes(kind), 'Unknown release variant');
  const result = { ...files };
  if (kind === 'next') return result;
  assert.match(files['desktop/variant.mjs'], /export const STEAM_WRITES_ENABLED = false;/);
  const playtest = kind === 'playtest';
  const profileName = playtest ? 'MusiCo-3-Playtest' : 'MusiCo-3';
  const suffix = playtest ? '.playtest' : '';
  result['desktop/variant.mjs'] = `// Generated at build time by scripts/release-variant.mjs.\nexport const VARIANT = Object.freeze(${JSON.stringify({
    id: kind, profileName, appUserModelId: `io.github.lolizei.musico3${suffix}`,
    desktopName: playtest ? 'musico-3-playtest.desktop' : 'musico-3.desktop',
    windowTitle: playtest ? 'MusiCo-3 Playtest' : 'MusiCo-3',
  }, null, 2)});\nexport const STEAM_WRITES_ENABLED = true;\nexport const STEAM_DISABLED_MESSAGE = 'Steam integration is unavailable.';\n`;
  if (playtest) {
    // Reuse the established fail-closed child AppID/Cloud/reward patch.
    result['desktop/steam-client.mjs'] = playtestDesktop('desktop/steam-client.mjs', files['desktop/steam-client.mjs']);
    const marker = 'getAppId: () => 5067350';
    assert.equal(files['desktop/main.mjs'].split(marker).length, 2);
    result['desktop/main.mjs'] = files['desktop/main.mjs'].replace(marker, 'getAppId: () => 5399950');
  }
  return result;
}
