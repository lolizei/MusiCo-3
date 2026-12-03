import {_electron as electron} from '@playwright/test';import {requireSteamDisabledPackage} from './native-test-package.mjs';import {mkdtemp,rm} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const executablePath=path.resolve(process.argv[2]);await requireSteamDisabledPackage(executablePath);const profile=await mkdtemp(path.join(os.tmpdir(),'musico-capture-loss-'));let app;
try{
 app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.show();w.setIgnoreMouseEvents(true);});
 const page=await app.firstWindow();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.evaluate(()=>window.desktopApp.saves.write('beatexe.piano.v2',JSON.stringify({version:2,bpm:90,bars:1,sound:'sine',notes:[{id:1,midi:60,start:0,length:4}],drums:{bd:[],sd:[],hh:[],cp:[]}})));
 await page.reload();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();await page.getByTestId('btn-pianoroll').click();
 const note=page.locator('.pr-note[data-note-id="1"]');await note.scrollIntoViewIfNeeded();const b=await note.boundingBox();
 await page.locator('.pr-grid').evaluate(el=>el.addEventListener('pointerdown',e=>window.__captureId=e.pointerId,{once:true}));
 await page.mouse.move(b.x+b.width*.3,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width*.8,b.y+b.height/2,{steps:4});
 assert.notEqual(await note.getAttribute('data-start'),'0','real drag shows a live edit before interruption');
 await page.locator('.pr-grid').evaluate(el=>el.releasePointerCapture(window.__captureId));await page.mouse.up();
 await page.waitForFunction(()=>document.querySelector('.pr-note[data-note-id="1"]')?.getAttribute('data-start')==='0');
 assert.equal(await note.getAttribute('data-length'),'4');
 assert.equal(await page.getByRole('button',{name:'[ Undo ]',exact:true}).isDisabled(),true,'cancelled drag adds no undo step');
 await page.getByRole('button',{name:'[ Done ]',exact:true}).click();await page.getByTestId('btn-pianoroll').click();assert.equal(await note.getAttribute('data-start'),'0');
 console.log('PASS unexpected pointer capture loss restores the original sketch, adds no undo step and persists no partial edit.');
}finally{if(app){await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close();}await rm(profile,{recursive:true,force:true});}
