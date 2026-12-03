import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4201,strictPort:true}}),browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1280,height:950}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4201');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 const editor=page.locator('.cm-content');
 await editor.fill('s("sine").gain(0.5)');await page.getByTestId('btn-run').click();await page.locator('.cm-beat-playing-token').first().waitFor();
 const levels=new Set(),colors=new Set(),progress=new Set();
 for(let i=0;i<30;i++){
  const values=await page.locator('.cm-beat-playing-token').first().evaluate(e=>({level:e.style.getPropertyValue('--beat-level'),color:getComputedStyle(e).color,progress:e.style.getPropertyValue('--beat-progress')}));
  levels.add(values.level);colors.add(values.color);progress.add(values.progress);await page.waitForTimeout(30);
 }
 assert.ok(levels.size>1,'intensity fades across audio duration');assert.ok(colors.size>1,'text returns toward foreground while the background fades');assert.ok(progress.size>1,'progress underline advances');assert.ok(await page.locator('.cm-beat-playing-gutter').count()>0);
 await editor.fill('s("sine*4").gain(0)');await page.getByTestId('btn-run').click();await page.waitForTimeout(1000);assert.equal(await page.locator('.cm-beat-playing-token').count(),0,'silent events never glow');
 await editor.fill('note("c2").s("sine").gain(0.4)');await page.getByTestId('btn-run').click();await page.locator('.cm-beat-family-bass').first().waitFor();
 await editor.fill('note("c5").s("sine").gain(0.4)');await page.getByTestId('btn-run').click();await page.locator('.cm-beat-family-synth').first().waitFor();
 await page.screenshot({path:'/tmp/musico-final-token-fade.png'});assert.deepEqual(errors,[]);
 console.log('PASS actual engine: audio-duration intensity/foreground fade, progress, gutter, silent events and low/high-note families.');
}finally{await browser.close();await server.close();}
