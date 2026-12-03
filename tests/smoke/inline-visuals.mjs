import {chromium} from '@playwright/test';import {preview} from 'vite';import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4212,strictPort:true}});const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const page=await browser.newPage({viewport:{width:1280,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.addInitScript(()=>localStorage.setItem('beatexe.settings.v1',JSON.stringify({inlineVisuals:true})));
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4212');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 const editor=page.locator('.cm-content');
 const code='$: s("sine*4").freq(220).gain(.15)._scope()\n$: s("square*4").freq(440).gain(0)._scope()\n$: note("c3 eb3 g3 bb3").s("triangle").gain(.1)._pianoroll()';
 await editor.fill(code);assert.equal(await page.locator('.inline-visual').count(),0);await page.getByTestId('btn-run').click();
 const scopes=page.locator('[data-kind="_scope"] canvas');
 const expand=async()=>{await page.getByRole('button',{name:'Expand inline scope',exact:true}).first().waitFor();while(await page.getByRole('button',{name:/^Expand inline/}).count())await page.getByRole('button',{name:/^Expand inline/}).first().click();};
 await page.getByRole('button',{name:'Expand inline scope',exact:true}).first().waitFor();assert.ok(await page.locator('.inline-visual').first().evaluate(e=>e.getBoundingClientRect().height<30));assert.equal(await scopes.first().getAttribute('data-frames'),null);await page.screenshot({path:'/tmp/musico-inline-compact.png'});
 await expand();await scopes.first().waitFor();await page.waitForTimeout(2200);
 assert.equal(await scopes.count(),2);const peaks=await scopes.evaluateAll(cs=>cs.map(c=>Number(c.dataset.peak)));assert.ok(peaks[0]>.01,JSON.stringify(peaks));assert.equal(peaks[1],0,'silent expression does not mirror master');
 const piano=page.locator('[data-kind="_pianoroll"] canvas');assert.equal(await piano.count(),1);assert.ok((await piano.getAttribute('data-notes')).split(',').includes('48'));assert.ok(!(await piano.getAttribute('data-notes')).split(',').includes('69'));
 const frames=Number(await scopes.first().getAttribute('data-frames'));await page.waitForTimeout(1000);const delta=Number(await scopes.first().getAttribute('data-frames'))-frames;assert.ok(delta>=15&&delta<=31,delta);
 await page.screenshot({path:'/tmp/musico-inline-visuals.png'});
 await page.getByRole('button',{name:'Collapse inline scope',exact:true}).first().click();const collapsed=await scopes.first().getAttribute('data-frames');await page.waitForTimeout(180);assert.equal(await scopes.first().getAttribute('data-frames'),collapsed);await page.getByRole('button',{name:'Expand inline scope',exact:true}).first().click();
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});const frozen=await scopes.first().getAttribute('data-frames');await page.waitForTimeout(180);assert.equal(await scopes.first().getAttribute('data-frames'),frozen);await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
 await page.getByTestId('btn-settings').click();await page.getByLabel('Inline scope & piano roll (RUN after enabling)',{exact:true}).uncheck();await page.waitForTimeout(200);assert.equal(await page.locator('.inline-visual').count(),0);await page.keyboard.press('Escape');assert.ok((await page.getByTestId('engine-state').innerText()).includes('playing'));
 await page.getByTestId('btn-settings').click();await page.getByLabel('Inline scope & piano roll (RUN after enabling)',{exact:true}).check();await page.keyboard.press('Escape');await page.getByTestId('btn-run').click();await expand();await scopes.first().waitFor();
 await editor.press('Control+End');await editor.press('Enter');await page.waitForTimeout(180);assert.equal(await page.locator('.inline-visual').count(),0);
 await editor.fill(code);await page.getByTestId('btn-run').click();await expand();await scopes.first().waitFor();await editor.press('Control+.');await page.waitForTimeout(180);assert.equal(await page.locator('.inline-visual').count(),0);
 await page.getByTestId('btn-run').click();await expand();await scopes.first().waitFor();await editor.fill('broken(');await page.getByTestId('btn-run').click();await page.waitForTimeout(180);assert.equal(await page.locator('.inline-visual').count(),0);
 await editor.fill(code);await page.getByTestId('btn-run').click();await expand();await scopes.first().waitFor();await page.getByTestId('btn-new').click();await page.waitForTimeout(180);assert.equal(await page.locator('.inline-visual').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS inline visuals: separate scope signals, expression MIDI, capped frames, off/edit/STOP/failure/project cleanup; no autoplay.');
}finally{await browser.close();await server.httpServer.close();}
