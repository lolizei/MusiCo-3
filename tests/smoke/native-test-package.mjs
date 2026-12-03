import assert from 'node:assert/strict';
import path from 'node:path';
import { extractFile } from '@electron/asar';

// A throwaway userData directory does not isolate a real Steam account.
export async function requireSteamDisabledPackage(executablePath) {
  const asar = path.join(path.dirname(path.resolve(executablePath)), 'resources/app.asar');
  const source = extractFile(asar, 'desktop/variant.mjs');
  const identity = await import('data:text/javascript;base64,' + source.toString('base64'));
  assert.equal(identity.STEAM_WRITES_ENABLED, false, 'Automated native tests require an SDK-disabled package; a temporary profile does not isolate Steam');
  return identity.VARIANT;
}
