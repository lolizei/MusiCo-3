import { createRequire } from 'node:module';
import path from 'node:path';
import statDefinitions from './stat-definitions.json' with { type: 'json' };
import { validAccount } from './cloud-store.mjs';
import { STEAM_WRITES_ENABLED, STEAM_DISABLED_MESSAGE } from './variant.mjs';

export const STEAM_APP_ID = 5067350;

// Native Steam APIs stay in the main process; no identity input from the UI.
export function connectSteam({ packaged = false, resourcesPath = '', load, writesEnabled = STEAM_WRITES_ENABLED } = {}) {
  // Off in Next: never initialise the SDK, so no presence, Cloud, stats,
  // achievements or Steam-profile saves. Local saves keep working.
  if (!writesEnabled) return { account: null, disabled: true, submitAchievements: () => { throw new Error(STEAM_DISABLED_MESSAGE); }, status: () => ({ available: false, enabled: false, error: STEAM_DISABLED_MESSAGE }) };
  try {
    const require = createRequire(import.meta.url);
    const binding = (load ?? (() => require(packaged ? path.join(resourcesPath, 'steamworks', 'index.js') : 'steamworks.js')))();
    const client = binding.init(STEAM_APP_ID);
    if (client.utils.getAppId() !== STEAM_APP_ID) throw new Error('Steam returned a different application.');
    const account = String(client.localplayer.getSteamId().steamId64);
    if (account === 'local' || !validAccount(account)) throw new Error('Steam returned an invalid account.');
    return {
      account,
      submitAchievements: (ids, progress = {}) => {
        if (String(client.localplayer.getSteamId().steamId64) !== account) throw new Error('Steam account changed. Restart before unlocking achievements.');
        for (const [name, value] of Object.entries(progress)) {
          const definition = statDefinitions.find(stat => stat.id === name);
          if (!definition || !Number.isInteger(value) || value < 0 || value > definition.max) throw new Error('Invalid Steam progress stat.');
          const previous = client.stats.getInt(name);
          if (!Number.isInteger(previous) || previous < 0 || previous > definition.max) throw new Error('Steam stats are unavailable. Definitions may be unpublished; retry shortly.');
          if (!client.stats.setInt(name, Math.max(previous, value))) throw new Error('Steam could not accept progress stats. Retry shortly.');
        }
        for (const id of ids) {
          if (!client.achievement.isActivated(id) && !client.achievement.activate(id)) throw new Error('Steam could not accept an achievement. Definitions may be unpublished or Steam is not ready. Retry shortly.');
        }
        // Retry StoreStats even when SetAchievement previously succeeded locally.
        if ((ids.length || Object.keys(progress).length) && !client.stats.store()) throw new Error('Steam could not store achievement progress. Your progress is kept; retry shortly.');
      },
      status: () => {
        try {
          // Never continue writing to an old account if the client changes user.
          if (String(client.localplayer.getSteamId().steamId64) !== account) return { available: false, enabled: false, error: 'Steam account changed. Close and reopen MusiCo before saving.' };
          return { available: true, enabled: client.cloud.isEnabledForAccount() && client.cloud.isEnabledForApp(), error: null };
        } catch { return { available: false, enabled: false, error: 'Steam connection unavailable. Close and reopen through Steam.' }; }
      },
    };
  } catch {
    return { account: null, submitAchievements: () => { throw new Error('Steam is unavailable.'); }, status: () => ({ available: false, enabled: false, error: 'Steam could not be connected. Local saves remain available; launch MusiCo through Steam to use your Steam saves.' }) };
  }
}
