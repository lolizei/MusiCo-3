import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeSettings} from '../../src/settings/settings';
test('terminal sizing migrates old settings and rejects nonfinite or excessive heights',()=>{
 assert.equal(sanitizeSettings({}).terminalSize,'normal');
 assert.equal(sanitizeSettings({terminalSize:'collapsed',terminalHeight:NaN}).terminalHeight,240);
 assert.equal(sanitizeSettings({terminalSize:'collapsed'}).terminalSize,'collapsed');
 assert.equal(sanitizeSettings({terminalHeight:1e9}).terminalHeight,500);
 assert.equal(sanitizeSettings({terminalHeight:-10}).terminalHeight,150);
 assert.equal(sanitizeSettings({terminalSize:'invalid'}).terminalSize,'normal');
 assert.equal(sanitizeSettings({terminalSize:'double',terminalHeight:240}).terminalSize,'double');
 assert.equal(sanitizeSettings({terminalSize:'double',terminalHeight:240}).terminalHeight,240);
});
