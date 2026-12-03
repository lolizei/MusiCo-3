import test from 'node:test';import assert from 'node:assert/strict';
import { nextUploadVdfs } from '../../scripts/next-upload-vdf.mjs';
test('reviewed main/child depot mappings preserve platform paths, explicit executable flags and no activation', () => {
 const files=nextUploadVdfs('0.2.1+main.abc','0.2.1+child.abc');
 assert.equal(Object.keys(files).length,7);
 for(const [name,text] of Object.entries(files))if(name.startsWith('app_')){
  assert.match(text,/"SetLive" ""/);assert.match(text,name.includes('_preview')?/"Preview" "1"/:/"Preview" "0"/);
  assert.equal(text.includes('5067351'),name.includes('5067350'));
  assert.equal(text.includes('5399951'),name.includes('5399950'));
 }
 assert.match(files['depot_build_5399951.vdf'],/"LocalPath" "playtest\/\*"/);
 for(const name of ['launch-musico-3.sh','musico-3','chrome_crashpad_handler','chrome-sandbox'])assert.ok(files['depot_build_5399951.vdf'].includes(`playtest/linux/MusiCo-3/${name}`));
 assert.throws(()=>nextUploadVdfs('bad"\nSetLive default','ok'));
});
