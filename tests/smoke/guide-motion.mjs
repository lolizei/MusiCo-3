import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4199,strictPort:true}}),browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1280,height:950}});
const visible=()=>page.locator('.teaching-frame').evaluateAll(es=>es.filter(e=>getComputedStyle(e).visibility==='visible').map(e=>e.textContent));
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4199');
 for(const step of ['1','2','4']){await page.getByLabel('Choose a lesson',{exact:true}).selectOption(step);await page.getByTestId('guide-illustration').waitFor();const first=await visible();await page.waitForTimeout(1100);assert.equal((await visible()).length,1);assert.notDeepEqual(await visible(),first);}
 await page.screenshot({path:'/tmp/musico-guide-pitch.png'});
 await page.getByTestId('btn-settings').click();const toggle=page.getByLabel('Reduce motion (system preference is always respected)',{exact:true});await toggle.check();await page.keyboard.press('Escape');const still=await visible();await page.waitForTimeout(1100);assert.deepEqual(await visible(),still);assert.equal(still.length,1);
 await page.reload();await page.getByLabel('Choose a lesson',{exact:true}).selectOption('1');assert.equal(await page.locator('.teaching-frame').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 await page.getByTestId('btn-settings').click();assert.equal(await toggle.isChecked(),true);await toggle.uncheck();await page.keyboard.press('Escape');
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.teaching-frame').first().evaluate(e=>getComputedStyle(e).animationName),'none');assert.equal((await visible()).length,1);
 await page.setViewportSize({width:320,height:850});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('PASS three educational illustrations, single visible frame, saved reduced motion, OS preference and 320px layout.');
}finally{await browser.close();await server.close();}
