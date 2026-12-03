import {_electron as electron} from '@playwright/test';
import installedElectron from 'electron';
import {WebSocket} from 'ws';
import {startDuoRelay,safePresence} from '../../scripts/duo-relay.mjs';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=await mkdtemp(path.join(os.tmpdir(),'musico-duo-'));
const apps=[];let count=0;
const check=(label,ok)=>{assert.ok(ok,label);console.log('PASS Duo: '+label);count++;};
const relay=await startDuoRelay({port:0});
const rejectedSocket=(address,origin)=>new Promise((resolve,reject)=>{
 const ws=new WebSocket(address,{headers:{Origin:origin}});
 const timeout=setTimeout(()=>{ws.terminate();reject(new Error('Unexpected upgrade response timeout'));},5000);
 ws.on('error',()=>{});ws.on('unexpected-response',(_request,response)=>{clearTimeout(timeout);response.resume();ws.terminate();resolve(response.statusCode);});
 ws.on('open',()=>{clearTimeout(timeout);ws.close();reject(new Error('Connection should have been rejected'));});
});
const launch=async(name)=>{
 const app=await electron.launch({executablePath:installedElectron,args:[process.cwd()],env:{...process.env,BEAT_TEST_USER_DATA:path.join(root,name)}});apps.push(app);
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.hide()));
 const p=await app.firstWindow();
 await p.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 return p;
};
const panel=p=>p.getByTestId('duo-panel');
const editor=p=>panel(p).locator('.cm-content');
const waitText=(p,text)=>p.waitForFunction(t=>document.querySelector('.duo-editor .cm-content')?.textContent.includes(t),text);
const code=p=>editor(p).locator('.cm-line').evaluateAll(lines=>lines.map(line=>{const clone=line.cloneNode(true);clone.querySelectorAll('.cm-ySelectionCaret').forEach(c=>c.remove());return clone.textContent;}).join('\n'));
const saveData=p=>p.evaluate(async()=>JSON.parse((await window.desktopApp.saves.read()).values['beatexe.projects.v1']??'[]'));
const connect=async(p)=>{await panel(p).getByTestId('duo-reconnect').click();await panel(p).getByTestId('duo-status').filter({hasText:'document synchronized'}).waitFor();};
const leave=async p=>{await panel(p).getByRole('button',{name:'[ Leave session ]',exact:true}).click();await panel(p).getByRole('button',{name:'[ Leave and keep original editor ]',exact:true}).click();};
try {
 check('relay bounds and sanitizes untrusted presence',JSON.stringify(safePresence({user:{name:'x'.repeat(100),color:'red;position:fixed'},cursor:{anchor:'invalid',head:null}}))===JSON.stringify({user:{name:'x'.repeat(30),color:'#64dcff',colorLight:'#64dcff33'},cursor:null,editing:false}));
 const a=await launch('a');let b=await launch('b');
 for(const [p,name] of [[a,'Alice'],[b,'Bob']]){
  await p.locator('.cm-content').fill(`note("c4").s("sine").gain(.1)\n// ORIGINAL_${name}`);
  await p.getByTestId('btn-save').click();await p.getByTestId('dialog-input').fill('original-'+name);await p.getByTestId('dialog-confirm').click();
  await p.waitForFunction(async()=>JSON.parse((await window.desktopApp.saves.read()).values['beatexe.projects.v1']??'[]').length===1);
  await p.getByTestId('btn-duo').click();await panel(p).getByLabel('Duo name',{exact:true}).fill(name);
 }
 await panel(a).getByLabel('Duo relay',{exact:true}).fill('ws://127.0.0.1:'+relay.port);
 await panel(a).getByTestId('duo-create').click();
 await panel(a).getByTestId('duo-status').filter({hasText:'document synchronized'}).waitFor();
 await panel(a).getByText('Private invitation · share only with your friend',{exact:true}).click();
 const invitation=await panel(a).getByLabel('Duo invitation to share').inputValue();
 await panel(b).getByLabel('Duo invitation',{exact:true}).fill(invitation);await panel(b).getByTestId('duo-join').click();
 await waitText(b,'ORIGINAL_Alice');check('join copies shared editor, not Bob local composition',(await code(b)).includes('ORIGINAL_Alice') && (await saveData(b))[0].code.includes('ORIGINAL_Bob'));
 const room=JSON.parse(Buffer.from(invitation.slice('musico-duo-v1:'.length),'base64').toString()).room;
 check('relay rejects a third participant',await rejectedSocket('ws://127.0.0.1:'+relay.port+'/'+room,'beat://app')===409);
 check('relay rejects unexpected browser origins',await rejectedSocket('ws://127.0.0.1:'+relay.port+'/'+room,'https://untrusted.example')===403);
 await a.waitForFunction(()=>document.querySelectorAll('.duo-people span').length===2);
 check('both independent processes show names and distinct participant colors',await a.evaluate(()=>{const spans=[...document.querySelectorAll('.duo-people span')];return spans.some(x=>x.textContent.includes('Alice'))&&spans.some(x=>x.textContent.includes('Bob'))&&new Set(spans.map(x=>x.style.borderColor)).size===2;}));
 await editor(a).press('Control+Home');await editor(a).press('Shift+ArrowRight');
 await b.waitForFunction(()=>document.querySelector('.duo-editor .cm-ySelection'));
 check('remote selections and named caret render',await b.locator('.duo-editor .cm-ySelectionCaret').count()>0);
 await Promise.all([a,b].map(async(p,i)=>{await editor(p).press('Control+End');await p.keyboard.insertText('\n// ONLINE_'+i);}));
 await waitText(a,'ONLINE_1');await waitText(b,'ONLINE_0');check('simultaneous online insertions converge',(await code(a))===(await code(b)));
 await panel(a).getByTestId('duo-disconnect').click();await panel(b).getByTestId('duo-disconnect').click();
 await Promise.all([a,b].map(async(p,i)=>{await editor(p).press('Control+End');await p.keyboard.insertText('\n// OFFLINE_'+i);}));
 check('disconnected editing stays available',(await code(a)).includes('OFFLINE_0') && !(await code(a)).includes('OFFLINE_1'));
 await connect(a);await connect(b);await waitText(a,'OFFLINE_1');await waitText(b,'OFFLINE_0');
 check('reconnect merges both offline edits without last-writer replacement',(await code(a))===(await code(b)));
 await panel(a).getByTestId('duo-disconnect').click();await panel(b).getByTestId('duo-disconnect').click();
 await Promise.all([a,b].map(async(p,i)=>{await editor(p).press('Control+Home');await editor(p).press('ArrowDown');await editor(p).press('Home');for(let k=0;k<12;k++)await editor(p).press('Shift+ArrowRight');await p.keyboard.insertText(i?'// BOB_OVERLAP':'// ALICE_OVERLAP');}));
 await connect(a);await connect(b);await waitText(a,'BOB_OVERLAP');await waitText(b,'ALICE_OVERLAP');
 check('overlapping offline replacements retain both inserted contributions',(await code(a))===(await code(b)));
 // Separate undo capture groups so this check targets only the latest local insertion.
 await a.waitForTimeout(600);
 await editor(a).press('Control+End');await a.keyboard.insertText('\n// UNDO_A');await waitText(b,'UNDO_A');
 await editor(b).press('Control+End');await b.keyboard.insertText('\n// KEEP_B');await waitText(a,'KEEP_B');
 await editor(a).press('Control+z');await a.waitForFunction(()=>!document.querySelector('.duo-editor .cm-content').textContent.includes('UNDO_A'));
 check('local undo preserves peer contribution',(await code(a)).includes('KEEP_B'));
 check('shared edits do not auto-play',(await a.getByTestId('engine-state').innerText()).includes('ready')&&(await b.getByTestId('engine-state').innerText()).includes('ready'));
 for(const p of [a,b]){await panel(p).getByTestId('duo-save').click();await panel(p).getByTestId('duo-message').filter({hasText:'Saved local snapshot'}).waitFor();}
 const as=await saveData(a),bs=await saveData(b);
 check('save creates separate identical snapshots and preserves originals',as.length===2&&bs.length===2&&as.find(x=>x.name==='duo-beat').code===bs.find(x=>x.name==='duo-beat').code&&as[0].code.includes('ORIGINAL_Alice')&&bs[0].code.includes('ORIGINAL_Bob'));
 await panel(a).getByTestId('duo-disconnect').click();await b.waitForFunction(()=>document.querySelectorAll('.duo-people span').length===1);
 check('disconnect removes absent peer presence',true);await connect(a);
 await editor(b).press('Escape');check('Escape focuses the leave confirmation',await panel(b).getByRole('alert').evaluate(e=>e===document.activeElement));
 await panel(b).getByRole('button',{name:'[ Stay in Duo ]',exact:true}).click();
 await leave(b);check('leaving restores original editor without replacing it',(await b.locator('.cm-content').textContent()).includes('ORIGINAL_Bob'));
 await b.getByTestId('btn-duo').click();await panel(b).getByRole('button',{name:'[ Resume last Duo recovery ]',exact:true}).click();await waitText(b,'KEEP_B');
 check('leave/rejoin restores same CRDT document',(await code(b))===bs.find(x=>x.name==='duo-beat').code);
 await leave(b);
 await apps[1].evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await apps[1].close();
 b=await launch('b');await b.getByTestId('btn-duo').click();
 await panel(b).getByRole('button',{name:'[ Resume last Duo recovery ]',exact:true}).click();await waitText(b,'KEEP_B');
 check('CRDT recovery and saved copies survive app restart',(await code(b))===bs.find(x=>x.name==='duo-beat').code&&(await saveData(b)).length===2);
 await relay.disconnectAll();await panel(a).getByTestId('duo-status').filter({hasText:'document synchronized'}).waitFor({timeout:15000});
 await a.waitForFunction(()=>document.querySelectorAll('.duo-people span').length===2);
 check('transport interruption automatically reconnects with presence',true);
 // Execute only reviewed code on Alice; no listener judgement is implied.
 await panel(a).getByRole('checkbox').check();await panel(a).getByRole('button',{name:'[ RUN locally ]',exact:true}).click();
 await a.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();
 check('RUN affects only initiating app',(await b.getByTestId('engine-state').innerText()).includes('ready'));
 await panel(a).getByRole('button',{name:'[ STOP locally ]',exact:true}).click();
 await panel(a).getByLabel('Duo local volume').fill('23');
 check('master volume remains local',await panel(b).getByLabel('Duo local volume').inputValue()!=='23');
 await editor(b).press('Control+End');await b.keyboard.insertText('\n// REVIEW_AGAIN');await waitText(a,'REVIEW_AGAIN');
 check('remote edits invalidate permission to run',await panel(a).getByRole('button',{name:'[ RUN locally ]',exact:true}).isDisabled());
 await b.evaluate(()=>{window.__duoSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('musico.duo.'))throw new Error('isolated blocked recovery');return window.__duoSet.call(this,k,v);};});
 await editor(b).press('Control+End');await b.keyboard.insertText('\n// BLOCKED_RECOVERY');
 await panel(b).getByRole('alert').filter({hasText:'recovery could not be written'}).waitFor();
 check('blocked recovery write is visible; in-memory work is retained',(await code(b)).includes('BLOCKED_RECOVERY'));
 await b.evaluate(()=>{Storage.prototype.setItem=window.__duoSet;});
 await mkdir('tests/smoke/artifacts',{recursive:true});await panel(a).evaluate(e=>{e.closest('[role=dialog]').scrollTop=0;});await a.screenshot({path:'tests/smoke/artifacts/duo-local.png'});
 await a.setViewportSize({width:390,height:844});check('Duo fits narrow viewport without page overflow',await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await leave(a);await leave(b);
 console.log(`${count}/${count} Duo local checks passed using two independent Electron apps and profiles; no two-device or listening claim.`);
} finally {
 for(const app of apps){try{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();}catch{}}
 await relay.close();assert.ok(path.basename(root).startsWith('musico-duo-'));await rm(root,{recursive:true,force:true});
}
