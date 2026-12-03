import {_electron as electron} from '@playwright/test';import installedElectron from 'electron';
import {mkdtemp,writeFile,mkdir} from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
const executable=process.argv[2];const profile=await mkdtemp(path.join(os.tmpdir(),'musico-icon-'));
const app=await electron.launch({executablePath:executable?path.resolve(executable):installedElectron,args:executable?[]:[process.cwd()],env:{...process.env,BEAT_TEST_USER_DATA:profile}});
try {
 const p=await app.firstWindow();await p.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 const id=await app.evaluate(({BrowserWindow})=>{const h=BrowserWindow.getAllWindows()[0].getNativeWindowHandle();return '0x'+h.readUInt32LE(0).toString(16);});
 const prop=execFileSync('xprop',['-id',id,'-f','_NET_WM_ICON','32c','_NET_WM_ICON','WM_CLASS'],{encoding:'utf8'});
 assert.match(prop,/_NET_WM_ICON\(CARDINAL\)/);assert.match(prop,/256, 256,/);assert.doesNotMatch(prop,/not found/);
 await mkdir('tests/smoke/artifacts',{recursive:true});await writeFile('tests/smoke/artifacts/window-icon.txt',prop);
 console.log('PASS running Linux window exposes 256×256 native X11 icon; visual panel/Windows acceptance remains manual.');
} finally {await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();}
