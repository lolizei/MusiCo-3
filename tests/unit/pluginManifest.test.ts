import test from 'node:test';
import assert from 'node:assert/strict';
import { apiCompatible, manifestErrors, validateManifest } from '../../src/plugins/manifest';

const valid = { id: 'io.github.someone.cool', name: 'Cool', version: '1.2.3', apiVersion: '1.0', kinds: ['theme'], capabilities: [], author: 'someone', license: 'MIT' };

test('a complete manifest validates and is copied', () => {
  assert.deepEqual(manifestErrors(valid), []);
  const m = validateManifest(valid);
  assert.notEqual(m.kinds, valid.kinds);
  assert.equal(m.id, 'io.github.someone.cool');
});

test('each invalid field produces a clear message', () => {
  const cases: [Record<string, unknown>, RegExp][] = [
    [{ ...valid, id: 'Cool' }, /reverse-DNS/],
    [{ ...valid, id: 'nodot' }, /at least one dot/],
    [{ ...valid, name: '' }, /"name"/],
    [{ ...valid, version: '1.0' }, /semantic/],
    [{ ...valid, apiVersion: '2.0' }, /not supported/],
    [{ ...valid, apiVersion: 'one' }, /MAJOR.MINOR/],
    [{ ...valid, kinds: [] }, /at least one/],
    [{ ...valid, kinds: ['theme', 'theme'] }, /twice/],
    [{ ...valid, kinds: ['skin'] }, /Unknown kind "skin"/],
    [{ ...valid, capabilities: ['filesystem'] }, /Unknown capability "filesystem"/],
    [{ ...valid, author: ' ' }, /"author"/],
    [{ ...valid, license: undefined }, /SPDX/],
    [{ ...valid, homepage: 'https://x' }, /Unknown field "homepage"/],
  ];
  for (const [manifest, message] of cases) assert.match(manifestErrors(manifest).join(' '), message, JSON.stringify(manifest));
  assert.deepEqual(manifestErrors(null), ['plugin.json must contain one JSON object.']);
  assert.throws(() => validateManifest({ ...valid, version: 'x' }), /semantic/);
});

test('API compatibility: same major, plugin minor not newer than host', () => {
  assert.equal(apiCompatible('1.0', '1.0'), true);
  assert.equal(apiCompatible('1.0', '1.3'), true);
  assert.equal(apiCompatible('1.4', '1.3'), false);
  assert.equal(apiCompatible('2.0', '1.9'), false);
  assert.equal(apiCompatible('0.9', '1.0'), false);
});
