import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {GENRE_SNIPPETS} from '../../src/tutorials/genres/index.ts';
import {installOutputMeter} from './audio-probe.mjs';
const selected=GENRE_SNIPPETS.filter(s=>!process.argv[2]||s.genre===process.argv[2]);assert.ok(selected.length>0);
const server=await preview({preview:{host:'127.0.0.1',port:4200,strictPort:true}}),browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1280,height:950}});
const errors=[],results=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.addInitScript(installOutputMeter);await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4200');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 for(const snippet of selected){
  // Stop tails before resetting the output probe so a previous snippet cannot pass this one.
  await page.locator('.cm-content').press('Control+.');await page.waitForTimeout(400);
  await page.locator('.cm-content').fill(snippet.code);await page.evaluate(()=>{window.__levels={peak:0,readings:0,nonzero:0,clipped:0};});
  await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor({timeout:15000});await page.waitForTimeout(2500);await page.evaluate(()=>{window.__levels={peak:0,readings:0,nonzero:0,clipped:0};});await page.waitForTimeout(3500);
  const levels=await page.evaluate(()=>window.__levels);assert.ok(levels.nonzero>100,snippet.label);assert.equal(levels.clipped,0,snippet.label);
  assert.ok(!/ERROR DETECTED|ERROR WHILE PLAYING/.test(await page.getByTestId('terminal-log').innerText()),snippet.label);
  results.push({label:snippet.label,...levels});console.log('PASS',snippet.label,'actual output peak',levels.peak);
 }
 assert.deepEqual(errors,[]);await page.locator('.cm-content').press('Control+.');
 await page.getByRole('tab',{name:'snippets',exact:true}).click();await page.getByLabel('Category',{exact:true}).selectOption('genres');assert.equal(await page.locator('.snippet').count(),GENRE_SNIPPETS.length);
 await writeFile(`/tmp/musico-genres-${process.argv[2]??'all'}.json`,JSON.stringify(results,null,2));
 console.log(`PASS ${selected.length} original genre snippets: actual Strudel + offline audio; listening remains manual.`);
}catch(e){console.log(await page.locator('body').innerText());throw e;}finally{await browser.close();await server.close();}
