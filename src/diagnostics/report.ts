/** Privacy by omission: no raw message, source, path or arbitrary field is exported. */
const CODES = ['audio', 'sample', 'sound', 'syntax', 'name', 'engine', 'save', 'steam', 'unknown'] as const;
export type ErrorCode = typeof CODES[number];
const recent: ErrorCode[] = [];
export function errorCode(error: unknown): ErrorCode {
  if (typeof error !== 'string') return 'unknown';
  if (/AudioWorklet|audio processor|worklet.*module/i.test(error)) return 'audio';
  if (/Failed to fetch|decode audio|download|NetworkError/i.test(error)) return 'sample';
  if (/sound .*not found|not found! Is it loaded/i.test(error)) return 'sound';
  if (/Unexpected token|Unterminated|mini-notation|SyntaxError/i.test(error)) return 'syntax';
  if (/is not defined|is not a function/i.test(error)) return 'name';
  return 'unknown';
}
export function recordDiagnosticError(message: unknown): void {
  const code = errorCode(message);
  if (recent.at(-1) !== code) recent.push(code);
  if (recent.length > 8) recent.shift();
}
const member = (value: unknown, allowed: readonly string[], fallback: string) => typeof value === 'string' && allowed.includes(value) ? value : fallback;
const flag = (value: unknown) => value === true ? 'yes' : value === false ? 'no' : 'unknown';
export function formatDiagnostics(input: {
  metadata?: { build?: unknown; os?: unknown }; desktop: boolean; engine: unknown;
  save?: { pending?: unknown; error?: unknown; snapshot?: { account?: unknown; steam?: { available?: unknown; enabled?: unknown; error?: unknown }; errors?: unknown[]; conflicts?: unknown[] } | null };
  achievements?: { busy?: unknown; error?: unknown };
  errors?: readonly unknown[];
}): string {
  const snapshot = input.save?.snapshot;
  const build = input.metadata?.build;
  const pending = input.save?.pending;
  return [
    'MusiCo diagnostics v1',
    `Build: ${typeof build === 'string' && /^\d+\.\d+\.\d+\+[a-f0-9]{12}\.[a-f0-9]{12}(?:\.dirty)?$/.test(build) ? build : 'unknown'}`,
    `OS: ${member(input.metadata?.os, ['Windows', 'Linux', 'macOS'], 'unknown')}`,
    `Runtime: ${input.desktop ? 'desktop' : 'browser'}`,
    `Engine: ${member(input.engine, ['offline', 'loading', 'ready', 'playing', 'blocked', 'error'], 'unknown')}`,
    `Profile: ${input.desktop ? member(snapshot?.account, ['steam', 'local'], 'unknown') : 'browser'}`,
    `Steam available: ${flag(snapshot?.steam?.available)}`,
    `Cloud enabled flag: ${flag(snapshot?.steam?.enabled)}`,
    'Steam transport: unknown (app cannot verify upload/download)',
    `Disk saves pending: ${typeof pending === 'number' && Number.isInteger(pending) && pending >= 0 ? Math.min(pending, 999) : 'unknown'}`,
    `Save error: ${input.save?.error ? 'yes' : 'no'}`,
    `Conflict: ${snapshot?.conflicts?.length ? 'yes' : 'no'}`,
    `Steam error: ${snapshot?.steam?.error ? 'yes' : 'no'}`,
    `Achievement request: ${input.achievements?.busy === true ? 'pending' : 'idle'}`,
    `Achievement error: ${input.achievements?.error ? 'yes' : 'no'}`,
    `Recent engine error categories: ${(input.errors ?? recent).slice(-8).map(e => member(e, CODES, 'unknown')).join(', ') || 'none'}`,
  ].join('\n');
}
