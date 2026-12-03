import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4198,strictPort:true}}),browser=await chromium.launch(),page=await browser.newPage();
try{
 await page.addInitScript(()=>localStorage.setItem('beatexe.settings.v1',JSON.stringify({startupAnimation:true,animations:true})));
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4198');
 await page.getByTestId('startup-greeting').waitFor();await page.getByRole('button',{name:'Skip welcome',exact:true}).click();assert.equal(await page.getByTestId('startup-greeting').count(),0);
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.getByRole('button',{name:'[show playback]',exact:true}).click();await page.getByTestId('visualizer-idle').waitFor();
 await page.locator('.cm-content').fill('note("c3 e3").s("sine").gain(.1)');await page.getByTestId('btn-run').click();await page.getByTestId('playback-feedback').filter({hasText:'CODE LIVE'}).waitFor();assert.equal(await page.getByTestId('visualizer-idle').count(),0);
 await page.locator('.cm-content').fill('s(');await page.getByTestId('btn-run').click();await page.getByTestId('playback-feedback').filter({hasText:'CHECK CODE'}).waitFor();
 await page.getByTestId('btn-stop').click();await page.getByTestId('playback-feedback').filter({hasText:'STOPPED'}).waitFor();await page.waitForTimeout(1600);assert.equal(await page.getByTestId('playback-feedback').count(),0);assert.equal(await page.getByTestId('startup-greeting').count(),0);
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.cm-content').press('Control+.');assert.equal(await page.getByTestId('playback-feedback').count(),0);assert.equal(await page.getByTestId('visualizer-idle').evaluate(e=>getComputedStyle(e).animationName),'none');
 console.log('PASS skippable welcome, RUN/STOP/error confirmation, idle, reduced motion and no repeated splash.');
}finally{await browser.close();await server.close();}
