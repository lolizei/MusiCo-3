import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeSettings,loadSettings,saveSettings} from '../../src/settings/settings';
import {DEFAULT_THEME_ID} from '../../src/themes/themes';
test('foreground refresh defaults to 60, accepts bounded presets and preserves old appearance',()=>{
 assert.equal(DEFAULT_THEME_ID,'cmd');assert.equal(sanitizeSettings({}).themeId,'cmd');assert.equal(sanitizeSettings({themeId:'midnight'}).themeId,'midnight');
 for(const bad of [0,-1,Infinity,NaN,'120',240,{}])assert.equal(sanitizeSettings({interfaceFps:bad}).interfaceFps,60);
 for(const good of [30,60,120])assert.equal(sanitizeSettings({interfaceFps:good}).interfaceFps,good);
 const map=new Map<string,string>();const kv={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);},removeItem:(k:string)=>{map.delete(k);}};
 saveSettings(kv,sanitizeSettings({themeId:'amber',interfaceFps:30}));assert.equal(loadSettings(kv).interfaceFps,30);assert.equal(loadSettings(kv).themeId,'amber');
});
