import {chromium} from '@playwright/test';import {preview} from 'vite';import assert from 'node:assert/strict';
import {installOutputMeter} from './audio-probe.mjs';
const server=await preview({preview:{host:'127.0.0.1',port:4206,strictPort:true}}),browser=await chromium.launch(),page=await browser.newPage();
try{
 await page.addInitScript(installOutputMeter);await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4206');
 const ready=()=>page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});await ready();
 await page.getByRole('button',{name:'[show playback]',exact:true}).click();const select=page.getByLabel('Playback view',{exact:true});
 const modes=await select.locator('option').evaluateAll(es=>es.map(e=>e.value));assert.equal(modes.length,13);
 for(const mode of modes){
  await select.selectOption(mode);await page.reload();await ready();assert.equal(await select.inputValue(),mode);assert.equal(await page.evaluate(()=>window.__levels.nonzero),0);
 }
 await page.locator('.playback-panel').focus();await page.keyboard.press('v');assert.equal(await select.inputValue(),'spectrum');
 await page.reload();await ready();assert.equal(await select.inputValue(),'spectrum');
 await page.getByRole('button',{name:'[hide playback]',exact:true}).click();await page.reload();await ready();
 assert.equal(await select.count(),0);assert.equal(await page.getByTestId('visualizer-text').count(),0);assert.equal(await page.evaluate(()=>window.__levels.nonzero),0);
 await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('beatexe.settings.v1'));value.playbackView='future-or-corrupt';value.audioVisualizer=true;localStorage.setItem('beatexe.settings.v1',JSON.stringify(value));});
 await page.reload();await ready();assert.equal(await select.inputValue(),'spectrum');
 await page.screenshot({path:'/tmp/musico-playback-view-settings.png'});
 console.log('PASS persisted Playback views: all thirteen survive reload, V and select share state, unknown IDs fall back, hidden panel stays hidden and no restore autoplays.');
}finally{await browser.close();await server.close();}
