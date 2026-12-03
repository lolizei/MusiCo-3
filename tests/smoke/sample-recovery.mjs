import { chromium } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { installOutputMeter } from './audio-probe.mjs';
const server=await preview({preview:{host:'127.0.0.1',port:4204,strictPort:true}}),browser=await chromium.launch();
const audio=await readFile('public/samples/piano/C4v8.mp3');
try {
 for(const failure of ['network','decode']) {
  const page=await browser.newPage();await page.addInitScript(installOutputMeter);
  let restored=false,files=0;
  await page.route('https://**/*',async route=>{
   const url=route.request().url();
   if(url==='https://samples.test/map.json')await route.fulfill({json:{_base:'https://samples.test/',recovery_piano:{C4:'C4.mp3'}},headers:{'access-control-allow-origin':'*'}});
   else if(url==='https://samples.test/C4.mp3'){
    files++;if(!restored&&failure==='network')await route.abort('internetdisconnected');
    else await route.fulfill({body:restored?audio:Buffer.from('not audio'),contentType:'audio/mpeg',headers:{'access-control-allow-origin':'*'}});
   }else await route.abort('internetdisconnected');
  });
  await page.goto('http://127.0.0.1:4204');const state=page.getByTestId('engine-state');
  await state.filter({hasText:'ready'}).waitFor({timeout:60000});
  await page.getByTestId('sample-recovery').waitFor(); // failed initial sample-map request is visible
  await page.getByRole('tab',{name:'snippets',exact:true}).click();
  assert.equal(await page.getByTestId('snippet-availability').count(),118);
  assert.equal(await page.getByTestId('snippet-availability').filter({hasText:'Download ·'}).count(),11);
  assert.ok(await page.getByTestId('snippet-availability').filter({hasText:'Depends on your sound'}).count()>0);
  const original=await page.locator('.cm-content').innerText();
  await page.getByRole('button',{name:'Preview warm sine bass',exact:true}).click();
  await page.waitForFunction(()=>window.__levels.nonzero>0);assert.equal(await page.locator('.cm-content').innerText(),original);
  await page.getByTestId('btn-stop').click();
  const code="await samples('https://samples.test/map.json');\n$: note(\"c4\").s(\"recovery_piano\").gain(.1)";
  await page.locator('.cm-content').fill(code);
  await page.getByTestId('terminal-input').fill('saveas Sound recovery fixture');await page.getByTestId('terminal-input').press('Enter');
  await page.getByTestId('btn-run').click();
  await state.filter({hasText:'stopped: sound unavailable'}).waitFor({timeout:20000}).catch(async e=>{console.log('Fixture state:',await state.innerText(),'files:',files,await page.getByTestId('terminal-log').innerText());throw e;});
  await page.getByTestId('sample-recovery').waitFor();
  assert.equal(await page.getByTestId('sample-recovery').count(),1);
  assert.match(await page.getByTestId('sample-recovery').innerText(),/Save your projects and export recordings first/);
  await page.locator('.cm-content').press('Control+.');await state.filter({hasText:'ready'}).waitFor();
  const before=files;await page.waitForTimeout(500);assert.equal(files,before); // no retry queue after STOP
  restored=true;
  await page.getByRole('button',{name:'[Reload sound setup]',exact:true}).click();
  await state.filter({hasText:'ready'}).waitFor({timeout:60000});
  await page.getByTestId('dialog-confirm').waitFor();
  assert.match(await page.getByRole('dialog').innerText(),/Restore all/);
  await page.getByTestId('dialog-confirm').click();
  assert.equal(await page.locator('.cm-content').innerText(),code);
  assert.equal(await page.evaluate(()=>window.__levels.nonzero),0); // reload never reruns code
  await page.getByTestId('btn-run').click();
  await page.waitForFunction(()=>window.__levels.nonzero>0,undefined,{timeout:20000});
  assert.equal(await page.getByTestId('sample-recovery').count(),0);assert.equal(files,before+1);
  await page.getByTestId('btn-stop').click();
  console.log('PASS '+failure+': all availability labels, offline preview, visible sample/map failure, no retry after STOP, explicit reload clears failed cache, editor preserved and actual decoded output recovers without autoplay.');
  await page.close();
 }
}finally{await browser.close();await server.close();}
