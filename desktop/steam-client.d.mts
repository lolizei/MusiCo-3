export const STEAM_APP_ID: number;
export interface SteamStatus { available: boolean; enabled: boolean; error: string | null }
export interface SteamConnection { account: string | null; disabled?: true; status(): SteamStatus; submitAchievements(ids: string[], progress?: Record<string, number>): void }
export function connectSteam(options?: { packaged?: boolean; resourcesPath?: string; load?: () => { init(appId: number): unknown }; writesEnabled?: boolean }): SteamConnection;
