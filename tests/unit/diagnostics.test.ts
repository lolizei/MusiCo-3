import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDiagnostics, errorCode, recordDiagnosticError } from '../../src/diagnostics/report';
import { readDiagnosticMetadata } from '../../desktop/diagnostics.mjs';
const build = '0.2.1+5f6b0d0603a3.6b710d21c252';
test('diagnostics omit all raw private inputs and unknown fields by construction', () => {
  const secrets = ['76561198000000001', '/home/alice/secret.beat', 'C:\\Users\\alice\\beat.json', 'https://private.test/?token=hunter2', 'note("secret")', 'alice@example.org', 'My private project'];
  for (const secret of secrets) {
    const text = formatDiagnostics({ metadata: { build: secret, os: secret }, desktop: true, engine: secret, save: { pending: secret, error: secret, snapshot: { account: secret, steam: { available: secret, enabled: secret, error: secret }, errors: [secret], conflicts: [secret] } }, achievements: { error: secret }, errors: [secret, { message: secret }] });
    assert.ok(!text.includes(secret)); assert.match(text, /Steam transport: unknown/);
    assert.match(text, /Save error: yes/); assert.match(text, /Build: unknown/);
    assert.equal(errorCode(secret), 'unknown');
  }
});
test('diagnostics preserve only validated metadata, status and a bounded category history', () => {
  for (let i = 0; i < 20; i++) recordDiagnosticError(i % 2 ? 'private is not defined' : 'Failed to fetch https://private.test');
  const text = formatDiagnostics({ metadata: { build, os: 'Linux' }, desktop: true, engine: 'blocked', save: { pending: 999999, snapshot: { account: 'steam', steam: { available: true, enabled: false } } } });
  assert.match(text, new RegExp(build.replace(/[+.]/g, '\\$&')));
  assert.match(text, /Cloud enabled flag: no/); assert.match(text, /Disk saves pending: 999/);
  assert.equal(text.split('Recent engine error categories: ')[1].split(', ').length, 8);
  assert.ok(!text.includes('private')); assert.equal(errorCode('SyntaxError: Unexpected token (2:3)'), 'syntax');
  assert.equal(errorCode('AudioWorklet module failure'), 'audio');
  assert.equal(errorCode('sound "secret" not found'), 'sound');
});
test('native diagnostic read rejects foreign sender, subframe, origin and arguments', () => {
  const contents = { getURL: () => 'beat://app/index.html', mainFrame: {} };
  const window = { webContents: contents };
  const event = { sender: contents, senderFrame: contents.mainFrame };
  assert.deepEqual(readDiagnosticMetadata(event, window, build, 'linux'), { build, os: 'Linux' });
  assert.deepEqual(readDiagnosticMetadata(event, window, '/private/path', 'unknown-platform'), { build: 'unknown', os: 'unknown' });
  for (const e of [{ ...event, sender: { getURL: () => 'beat://app/' } }, { ...event, senderFrame: {} }]) assert.throws(() => readDiagnosticMetadata(e, window, build, 'linux'), /Forbidden/);
  assert.throws(() => readDiagnosticMetadata(event, window, build, 'linux', '/etc/passwd'), /Forbidden/);
  assert.throws(() => readDiagnosticMetadata(event, null, build, 'linux'), /Forbidden/);
  contents.getURL = () => 'https://hostile.test/';
  assert.throws(() => readDiagnosticMetadata(event, window, build, 'linux'), /Forbidden/);
});
