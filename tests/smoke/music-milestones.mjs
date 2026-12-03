// Real renderer + Strudel + measured master audio; isolated browser, no native Steam proof.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4214,strictPort:true}}), browser=await chromium.launch(), page=await browser.newPage();
const flags=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('beatexe.discoveries.v1')||'{}').flags||[]);
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4214');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.getByTestId('btn-sound-math').click();await page.getByRole('button',{name:'[ Create Strudel tab ]',exact:true}).click();
 await page.getByTestId('btn-save').click();await page.getByTestId('dialog-input').fill('Milestone smoke');await page.getByTestId('dialog-confirm').click();
 assert.ok(!(await flags()).includes('mathSong'));
 await page.getByTestId('btn-run').click();await page.waitForTimeout(3500);await page.getByTestId('btn-save').click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('beatexe.discoveries.v1')||'{}').flags?.includes('mathSong'),undefined,{timeout:12000});
 await page.locator('.cm-content').press('Control+.');await page.getByRole('button',{name:'Close Milestone smoke',exact:true}).click();
 await page.getByTestId('btn-open').click();await page.getByRole('option').filter({hasText:'Milestone smoke'}).click();assert.ok(!(await flags()).includes('returnProject'));
 await page.getByTestId('btn-run').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('beatexe.discoveries.v1')||'{}').flags?.includes('returnProject'),undefined,{timeout:12000});
 await page.locator('.cm-content').press('Control+.');await page.getByTestId('btn-settings').click();await page.getByTestId('settings-mascot').selectOption('musico');
 await page.getByRole('button',{name:'Say hello',exact:true}).click();assert.match(await page.getByTestId('mascot-hello-status').innerText(),/wink/);await page.waitForTimeout(1300);
 await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'Say hello',exact:true}).click();assert.match(await page.getByTestId('mascot-hello-status').innerText(),/hello, human/);
 await page.getByTestId('settings-mascot').selectOption('off');assert.equal(await page.getByRole('button',{name:'Say hello',exact:true}).count(),0);
 console.log('PASS real offline Sound Math playback + same-code save, close/reopen playback, optional wink and reduced-motion greeting. Browser eligibility only; real Steam delivery unverified.');
}finally{await browser.close();await server.close();}
