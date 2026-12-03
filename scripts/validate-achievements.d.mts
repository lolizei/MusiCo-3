export interface ContractData { definitions: { id: string; title: string; description: string; stat: string; statGoal: number; goal: number; kind: string }[]; stats: { id: string; max: number }[]; achievements: Record<string, string>[]; links: Record<string, string>[] }
export function readAchievementContract(root?: string): ContractData;
export function validateAchievementContract(data: ContractData): { achievements: number; stats: number };
export function auditAchievementFiles(root?: string): { achievements: number; stats: number; icons: Record<string, string> };
