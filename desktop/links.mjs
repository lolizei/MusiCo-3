const documentation = new Set([
  'https://strudel.cc/learn/synths/',
  'https://strudel.cc/learn/mini-notation/',
  'https://strudel.cc/learn/effects/',
]);

/** Only the app's documentation destinations may reach the OS URL handler. */
export function documentationAddress(address) {
  if (typeof address !== 'string' || address.length > 512) return null;
  try {
    const url = new URL(address);
    if (url.username || url.password || url.search || url.hash) return null;
    return documentation.has(url.href) ? url.href : null;
  } catch { return null; }
}

export async function openDocumentation(address, openExternal) {
  const url = documentationAddress(address);
  if (!url) return false;
  try { await openExternal(url); return true; }
  catch { return false; }
}
