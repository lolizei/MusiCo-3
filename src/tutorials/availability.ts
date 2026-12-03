import type { Snippet } from './content';
export function availabilityText(value: Snippet['availability']): string {
  switch (value) {
    case 'offline': return 'Offline · bundled sound';
    case 'download': return 'Download · external samples (may be cached)';
    case 'context': return 'Depends on your sound · preview demo is offline';
  }
}
