// Real production renderer/Strudel in a fresh browser profile. No Steam client.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4202,strictPort:true}}),browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1280,height:950}});
const progress=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('beatexe.discoveries.v1')||'{}'));
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4202');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.locator('.cm-content').fill('note("c3").s("sine").gain(.1)');await page.getByTestId('btn-run').click();await page.waitForTimeout(500);
 const before=await progress();await page.getByRole('button',{name:'[show playback]',exact:true}).click();
 const view=page.getByLabel('Playback view',{exact:true});const options=await view.locator('option').evaluateAll(es=>es.map(e=>e.value));assert.equal(options.length,13);
 for(const option of options)await view.selectOption(option);
 await page.getByTestId('btn-settings').click();await page.getByLabel('Reduce motion (system preference is always respected)',{exact:true}).check();await page.getByLabel('Welcome animation on next launch (skippable)',{exact:true}).check();await page.keyboard.press('Escape');
 const after=await progress();assert.deepEqual(after.flags,before.flags);assert.deepEqual(after.snippets,before.snippets);assert.deepEqual(after.unlocked,before.unlocked);
 await page.getByRole('tab',{name:'snippets',exact:true}).click();await page.getByLabel('Category',{exact:true}).selectOption('genres');assert.equal(await page.locator('.snippet').count(),30);
 const labels=['Brazilian phonk: syncopated low pulse','Hardstyle: kick and offbeat bass'];
 for(const label of [...labels,labels[0]]){await page.getByRole('button',{name:'Preview '+label,exact:true}).click();await page.waitForTimeout(2300);}
 const result=await progress();assert.equal(result.snippets.length,2);assert.ok(labels.every(label=>result.snippets.includes(label)));assert.ok(!result.sounds.includes('white'));assert.equal(result.unlocked.SNIPPETS_5,undefined);
 assert.equal(result.flags.includes('math'),false);assert.equal(result.flags.includes('piano'),false);
 console.log('PASS thirteen playback views and motion/welcome settings grant no accidental rewards; genre previews count once after two seconds and preserve MATH/PIANO scope.');
}finally{await browser.close();await server.close();}
