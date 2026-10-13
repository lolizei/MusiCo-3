export function documentationAddress(address: unknown): string | null;
export function openDocumentation(address: unknown, openExternal: (address: string) => Promise<unknown>): Promise<boolean>;
