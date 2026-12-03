// Isolated browser profiles only. No real Steam account or progress mutations.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4219,strictPort:true}});
const browser=await chromium.launch(); let checks=0;
try {
 for (const mode of ['save','saveas','rename','draft','near-match','empty','failed-save']) {
  const context=await browser.newContext(); const page=await context.newPage();
  await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4219');
  await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
  const command=async text=>{await page.getByTestId('terminal-input').fill(text);await page.getByTestId('terminal-input').press('Enter');};
  const earned=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('beatexe.discoveries.v1')||'{}').unlocked?.ZDJ);
  assert.equal(await earned(),undefined);checks++;
  if(mode==='empty')await page.locator('.cm-content').fill('');
  if(mode==='failed-save')await page.evaluate(()=>{Storage.prototype.setItem=function(){throw new DOMException('Test quota','QuotaExceededError');};});
  if(mode==='rename') {await command('saveas original');await command('rename ZdJ');}
  else if(mode==='draft') await command('rename zdj');
  else if(mode==='saveas'||mode==='near-match')await command(mode==='saveas'?'saveas ZDJ':'saveas zdj remix');
  else {await page.getByTestId('btn-save').click();await page.getByTestId('dialog-input').fill('zdj');await page.getByTestId('dialog-confirm').click();}
  if(['save','saveas','rename'].includes(mode)) {
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('beatexe.discoveries.v1')||'{}').unlocked?.ZDJ>0);
   const first=await earned();await command('save');assert.equal(await earned(),first);checks++;
   await page.reload();await page.getByTestId('btn-save').waitFor();assert.equal(await earned(),first);checks++;
  } else {assert.equal(await earned(),undefined,mode);checks++;}
  await context.close();
 }
 console.log(`PASS ${checks} ZDJ browser checks: Save, Save As, persisted rename, draft, near-match, empty, failed save, restart/idempotency. Steam delivery not tested.`);
} finally {await browser.close();await server.close();}
