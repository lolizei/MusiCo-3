// Opt-in actual desktop Discord RPC acceptance. No tokens/user/profile contents logged.
import {_electron as electron,expect} from '@playwright/test';
import {requireSteamDisabledPackage} from './native-test-package.mjs';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
assert.ok(process.argv.includes('--real-discord'),'Explicit --real-discord required; sends generic presence to the signed-in client.');
const executablePath=path.resolve(process.argv[2]);await requireSteamDisabledPackage(executablePath);
const profile=await mkdtemp(path.join(os.tmpdir(),'musico-real-discord-'));const out=path.resolve(process.argv.includes('--out')?process.argv[process.argv.indexOf('--out')+1]:await mkdtemp(path.resolve('release/discord-real-client-')));await mkdir(out,{recursive:true});
let app;const results=[];const check=(name,value)=>{assert.ok(value,name);results.push({name,pass:true});console.log('PASS '+name);};
try{
 app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});
 await app.evaluate(async({BrowserWindow})=>{
  const w=BrowserWindow.getAllWindows()[0];w.setFocusable(false);w.setIgnoreMouseEvents(true);w.showInactive();
  const net=process.getBuiltinModule('net');const original=net.Socket.prototype.write,originalEnd=net.Socket.prototype.end;const watched=new WeakSet();
  globalThis.discordProof={writes:[],acks:[],errors:[],closed:0};
  net.Socket.prototype.end=function(buffer,...args){if(watched.has(this)&&Buffer.isBuffer(buffer)&&buffer.length>=8){try{const m=JSON.parse(buffer.subarray(8).toString());if(m.cmd==='SET_ACTIVITY'&&!globalThis.discordProof.writes.some(x=>x.nonce===m.nonce))globalThis.discordProof.writes.push({nonce:m.nonce,activity:m.args.activity});}catch{}}return originalEnd.call(this,buffer,...args);};
  net.Socket.prototype.write=function(buffer,...args){
   if(Buffer.isBuffer(buffer)&&buffer.length>=8){try{const op=buffer.readUInt32LE(0),msg=JSON.parse(buffer.subarray(8).toString());
    if(op===0&&msg.client_id==='1556405970442264586'&&!watched.has(this)){
     watched.add(this);let bytes=Buffer.alloc(0);
     this.on('close',()=>globalThis.discordProof.closed++);
     this.on('data',chunk=>{bytes=Buffer.concat([bytes,chunk]);while(bytes.length>=8){const size=bytes.readUInt32LE(4);if(size>65536){bytes=Buffer.alloc(0);return;}if(bytes.length<8+size)return;let response;try{response=JSON.parse(bytes.subarray(8,8+size).toString());}catch{return;}bytes=bytes.subarray(8+size);
      if(response.cmd==='SET_ACTIVITY'){
       if(response.evt==='ERROR')globalThis.discordProof.errors.push({nonce:response.nonce,code:response.data?.code,message:response.data?.message});
       else {const d=response.data;globalThis.discordProof.acks.push({nonce:response.nonce,cleared:d===null,applicationId:d?.application_id,name:d?.name,details:d?.details,assets:d?.assets});}
      }
     }});
    }
    if(watched.has(this)&&op===1&&msg.cmd==='SET_ACTIVITY'&&!globalThis.discordProof.writes.some(x=>x.nonce===msg.nonce))globalThis.discordProof.writes.push({nonce:msg.nonce,activity:msg.args.activity});
   }catch{}}
   return original.call(this,buffer,...args);
  };
 });
 const page=await app.firstWindow();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 check('default off',!(await page.evaluate(()=>window.desktopApp.discord.status())).enabled);check('no presence payload before opt-in',(await app.evaluate(()=>globalThis.discordProof.writes.length))===0);
 await page.getByTestId('btn-settings').click();await page.getByRole('button',{name:'Audio & performance',exact:true}).click();const toggle=page.getByLabel('Share generic MusiCo activity on Discord');await toggle.click();
 await page.waitForFunction(async()=>(await window.desktopApp.discord.status()).status==='Connected',null,{timeout:20000});
 const acknowledged=async details=>{await page.waitForFunction(async text=>{const s=await window.desktopApp.discord.status();return s.status==='Connected';},details);await expectAck(details);};
 async function expectAck(details,after=0){let ok=false;for(let n=0;n<220;n++){const proof=await app.evaluate(()=>globalThis.discordProof);if(proof.errors.length)throw Error(JSON.stringify(proof.errors));if(proof.acks.slice(after).some(a=>a.details===details)){ok=true;break;}await new Promise(r=>setTimeout(r,100));}check('real client acknowledges '+details,ok);}
 await acknowledged('Exploring MusiCo');await page.screenshot({path:path.join(out,'native-connected.png')});
 // Actual app states drive the renderer/main bridge, rather than injecting presence enum values.
 await page.keyboard.press('Escape');await page.getByTestId('btn-pianoroll').click();check('opening Piano Roll does not start audio',(await page.getByTestId('engine-state').innerText()).includes('ready'));await expectAck('Composing in Piano Roll');await page.keyboard.press('Escape');
 await page.getByTestId('btn-sound-math').click();await expectAck('Exploring Sound Math');await page.keyboard.press('Escape');
 await page.locator('.cm-content').fill('$: note("c3 e3").s("sine").gain(.01)');await expectAck('Writing a pattern');
 await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();await expectAck('Playing music');
 await page.getByTestId('audio-record').click();await page.getByTestId('btn-pianoroll').click();await expectAck('Recording a take');check('recording takes priority over an open Piano Roll',(await page.getByTestId('engine-state').innerText()).includes('playing'));await page.keyboard.press('Escape');await page.getByTestId('audio-record').click();const stopBoundary=await app.evaluate(()=>globalThis.discordProof.acks.length);await page.locator('.cm-content').press('Control+.');await expectAck('Exploring MusiCo',stopBoundary);const stopped=await app.evaluate(()=>globalThis.discordProof.writes.filter(x=>x.activity).at(-1).activity);check('stopped idle state has no playback timer',stopped.details==='Exploring MusiCo'&&!stopped.timestamps);
 await page.getByTestId('btn-settings').click();await page.getByRole('button',{name:'Audio & performance',exact:true}).click();await toggle.click();
 await page.waitForFunction(async()=>(await window.desktopApp.discord.status()).status==='Disabled');await expect(toggle).not.toBeChecked();check('toggle settles off',!(await toggle.isChecked()));await new Promise(r=>setTimeout(r,400));
 const proof=await app.evaluate(()=>globalThis.discordProof);check('disable sends null and closes socket',proof.writes.at(-1)?.activity===null&&proof.closed>0);
 check('all activity payloads have fixed public name/art',proof.writes.filter(x=>x.activity).every(x=>x.activity.name==='MusiCo:3'&&x.activity.assets.large_image==='musico_logo-1024'));
 check('no private project/code/path in payloads',proof.writes.filter(x=>x.activity).every(x=>Object.keys(x.activity).every(k=>['name','type','details','assets','timestamps'].includes(k))));
 check('no renderer errors',errors.length===0);
 await writeFile(path.join(out,'REAL-CLIENT.json'),JSON.stringify({os:process.platform,applicationId:'1556405970442264586',executablePath,results,proof,errors,visualCardObserved:false,clientRestartTested:false,appQuitClearingTested:false},null,2));
 console.log(`${results.length} actual Discord IPC checks passed; visual card/restart acceptance remains separately reported.`);
}finally{if(app){await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close().catch(()=>{});}await rm(profile,{recursive:true,force:true});}
