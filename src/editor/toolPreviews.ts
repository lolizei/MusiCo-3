/**
 * Preview titles of the Piano Roll and Sound Math loops. Kept apart from the
 * lazily loaded panels so the app shell can recognise their previews without
 * pulling the panels into the startup bundle.
 */
export const PIANO_ROLL_PREVIEW = 'piano roll';
export const SOUND_MATH_PREVIEW = 'sound math';
/** Result of asking the app to rewrite the tab a Piano Roll sketch created. */
export type LinkedUpdate = 'updated' | 'missing' | 'edited';
