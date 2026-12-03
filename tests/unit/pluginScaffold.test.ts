import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import '../../src/plugins/kinds';
import '../../src/tutorials/content';
import { pluginHost } from '../../src/plugins/host';
import { manifestErrors } from '../../src/plugins/manifest';

test('npm run plugins:new creates a valid, installable plugin for every kind', async () => {
  // Inside the repo so the @musico/plugin-api path alias resolves; removed afterwards.
  const dir = mkdtempSync(path.join('tests', 'unit', '.scaffold-'));
  try {
    for (const kind of ['theme', 'snippets', 'companion', 'view', 'command', 'engine']) {
      execFileSync(process.execPath, ['scripts/plugins-new.mjs', kind, `My ${kind}`], { env: { ...process.env, PLUGINS_DIR: dir } });
      const folder = path.join(dir, `my-${kind}`);
      assert.deepEqual(manifestErrors(JSON.parse(readFileSync(path.join(folder, 'plugin.json'), 'utf8'))), [], kind);
      const mod = await import(path.resolve(folder, 'index.ts'));
      assert.equal(pluginHost.install(mod.default), true, `${kind}: ${pluginHost.issues.at(-1)?.message}`);
    }
    assert.throws(() => execFileSync(process.execPath, ['scripts/plugins-new.mjs', 'theme', 'My theme'], { env: { ...process.env, PLUGINS_DIR: dir }, stdio: 'pipe' }), /already exists/, 'never overwrites');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
