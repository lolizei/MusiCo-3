import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {MATH_LESSONS} from '../../src/tutorials/mathMusic.ts';
import {installOutputMeter} from './audio-probe.mjs';
const server=await preview({preview:{host:'127.0.0.1',port:4196,strictPort:true}});
const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1280,height:950}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.addInitScript(installOutputMeter);await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4196');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 for(const lesson of MATH_LESSONS){
  await page.getByTestId('btn-stop').click({force:true});await page.locator('.cm-content').fill(lesson.code);
  await page.evaluate(()=>{window.__levels={peak:0,readings:0,nonzero:0,clipped:0};});
  await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor({timeout:10000});await page.waitForTimeout(2400);
  const level=await page.evaluate(()=>window.__levels);assert.ok(level.nonzero>0,lesson.title);assert.equal(level.clipped,0,lesson.title);console.log('PASS',lesson.title,'actual audio peak',level.peak);
 }
 await page.getByTestId('btn-stop').click();
 await page.getByRole('tab',{name:'snippets',exact:true}).click();await page.getByLabel('Category',{exact:true}).selectOption('math');assert.equal(await page.locator('.snippet').count(),8);
 await page.getByRole('button',{name:'Preview math: beating tones',exact:true}).click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();
 await page.getByRole('tab',{name:'notes',exact:true}).click();await page.getByText('Math Music: formulas you can hear',{exact:true}).click();await page.getByText('Math: beating tones',{exact:true}).click();
 await page.screenshot({path:'/tmp/musico-math-music-guide.png'});assert.deepEqual(errors,[]);console.log('PASS math category, existing preview control and notes explanations.');
}catch(e){console.log(await page.locator('body').innerText());throw e;}finally{await browser.close();await server.close();}
