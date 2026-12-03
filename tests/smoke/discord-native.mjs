import {extractFile} from '@electron/asar';
import {_electron as electron,expect} from '@playwright/test';
import {requireSteamDisabledPackage} from './native-test-package.mjs';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const executablePath=path.resolve(process.argv[2]);await requireSteamDisabledPackage(executablePath);
const configured=!!JSON.parse(extractFile(path.join(path.dirname(executablePath),'resources/app.asar'),'desktop/discord-config.json').toString()).applicationId;
const waitNative=async(page,predicate)=>{const end=Date.now()+10000;while(Date.now()<end){const status=await page.evaluate(()=>window.desktopApp.discord.status());if(predicate(status))return;await new Promise(r=>setTimeout(r,50));}throw Error('Discord setting did not settle');};
const profile=await mkdtemp(path.join(os.tmpdir(),'musico-discord-'));let app;
try{
 app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});
 const page=await app.firstWindow();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 assert.deepEqual(await page.evaluate(()=>window.desktopApp.discord.status()),{enabled:false,status:'Disabled',explanation:''});
 await page.getByTestId('btn-settings').click();await page.getByRole('button',{name:'Audio & performance',exact:true}).click();
 const checkbox=page.getByLabel('Share generic MusiCo activity on Discord');await checkbox.waitFor();assert.equal(await checkbox.isChecked(),false);
 await checkbox.click();await waitNative(page,s=>s.enabled);await expect(checkbox).toBeChecked();if(!configured)await page.getByText('Unavailable — Discord application ID has not been configured.',{exact:true}).waitFor();else assert.notEqual((await page.evaluate(()=>window.desktopApp.discord.status())).status,'Unavailable','configured build uses its real public ID');
 assert.equal(JSON.parse(await readFile(path.join(profile,'discord-presence.json'),'utf8')).enabled,true);
 const rejected=await page.evaluate(async()=>{try{await window.desktopApp.discord.activity('private-project.beat');return false;}catch{return true;}});assert.equal(rejected,true);
 await checkbox.click();await waitNative(page,s=>!s.enabled);await expect(checkbox).not.toBeChecked();assert.equal((await page.evaluate(()=>window.desktopApp.discord.status())).status,'Disabled');
 await checkbox.click();await waitNative(page,s=>s.enabled);await expect(checkbox).toBeChecked();await app.close();app=null;
 app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});const restart=await app.firstWindow();await restart.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});assert.equal((await restart.evaluate(()=>window.desktopApp.discord.status())).enabled,false,'test profile never silently enables persisted presence');
 console.log('PASS native Discord: off by default, configured/unconfigured setting/status, persisted device toggle, invalid payload rejected, disable, isolated restart. No real Discord-client claim.');
}finally{await app?.close();await rm(profile,{recursive:true,force:true});}
