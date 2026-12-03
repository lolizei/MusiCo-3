import type { SteamConnection } from './steam-client.mjs';
export interface AchievementResult { accepted: string[]; error: string | null }
export function earnedAchievementIds(text: string | null): string[];
export function syncAchievements(saves: { discoveries(): Promise<string | null> }, steam: SteamConnection): Promise<AchievementResult>;

export function discoveryStats(text: string | null): Record<string, number>;
