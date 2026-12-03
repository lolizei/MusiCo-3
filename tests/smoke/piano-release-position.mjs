// Adversarial event-order regression: pointer-up has the final location even
// when the last pointermove was coalesced/dropped. No sleeps or weaker target.
import { _electron as electron } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';
import { requireSteamDisabledPackage } from './native-test-package.mjs';
const executablePath=path.resolve(process.argv[2]);await requireSteamDisabledPackage(executablePath);
const profile=await mkdtemp(path.join(os.tmpdir(),'musico-release-point-'));let app;
try{
 app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});
 const page=await app.firstWindow();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.evaluate(async()=>window.desktopApp.saves.write('beatexe.piano.v2',JSON.stringify({version:2,bpm:90,bars:1,sound:'sine',notes:[{id:1,midi:60,start:0,length:4}],drums:{bd:[],sd:[],hh:[],cp:[]}})));
 await page.reload();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();await page.getByTestId('btn-pianoroll').click();
 const note=page.locator('.pr-note[data-note-id="1"]');await note.waitFor();
 const points=await note.evaluate(el=>{el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect(),grid=el.closest('.pr-grid');grid.addEventListener('pointerdown',e=>grid.dataset.pointer=String(e.pointerId),{once:true});return{x:r.right-2,y:r.top+r.height/2,to:r.right+r.width};});
 await page.mouse.move(points.x,points.y);await page.mouse.down();
 await page.locator('.pr-grid').evaluate((el,p)=>el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:Number(el.dataset.pointer),clientX:p.to,clientY:p.y,button:0,buttons:0})),points);
 await page.mouse.up();
 const value=await note.getAttribute('data-length');assert.equal(value,'8','Final release point must extend four steps even with no intermediate move');
 await page.getByRole('button',{name:'[ Undo ]',exact:true}).click();assert.equal(await note.getAttribute('data-length'),'4','One undo restores pre-drag sketch');
 console.log('PASS release point: final resize coordinate committed and one undo restores original, with last pointermove deliberately omitted.');
}finally{if(app){await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();}await rm(profile,{recursive:true,force:true});}
