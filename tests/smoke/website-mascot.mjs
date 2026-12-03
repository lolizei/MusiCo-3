import {chromium} from '@playwright/test';import {preview} from 'vite';import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4199,strictPort:true}});const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1000,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4199');await page.getByTestId('btn-settings').click();await page.getByTestId('settings-mascot').selectOption('musico');
 const art=page.locator('.website-mascot-art');await art.waitFor();await art.evaluate(el=>el.scrollIntoView({block:'center'}));assert.ok((await art.innerText()).includes('///'));
 // Change detection uses the application's real animation clock, not fake engine events.
 const first=await art.textContent();await page.waitForFunction(initial=>document.querySelector('.website-mascot-art')?.textContent!==initial,first,{timeout:8000});
 await page.waitForFunction(()=>Number(document.querySelector('.website-mascot-art')?.dataset.look)>0,{},{timeout:25000});
 await page.waitForFunction(()=>document.querySelector('.website-mascot-art')?.dataset.morphing==='false');
 await page.screenshot({path:'/tmp/musico-website-mascot.png'});
 await page.getByLabel('Animations (respects reduced motion)',{exact:true}).uncheck();const still=await art.textContent();await page.waitForTimeout(250);assert.equal(await art.textContent(),still);
 await page.getByLabel('Animations (respects reduced motion)',{exact:true}).check();await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(100);const reduced=await art.textContent();await page.waitForTimeout(200);assert.equal(await art.textContent(),reduced);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.setViewportSize({width:320,height:850});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.keyboard.press('Escape');await page.reload();await page.getByTestId('btn-settings').click();assert.equal(await page.getByTestId('settings-mascot').inputValue(),'musico');
 await page.getByTestId('settings-mascot').selectOption('off');assert.equal(await art.count(),0);
 await page.getByTestId('settings-mascot').selectOption('musico');await page.getByLabel('Show ASCII companion in editor-only mode',{exact:true}).check();await page.getByLabel('Editor-only bottom-left companion',{exact:true}).selectOption('musico');await page.getByLabel('Text editor only mode',{exact:true}).check();await page.keyboard.press('Escape');
 await page.locator('.cm-content').fill('$: note("c3 e3 g3").s("sine").gain(.1)');await page.getByTestId('btn-run').click();await page.getByTestId('terminal-animation').waitFor();await page.getByTestId('editor-only-left-animation').waitFor();assert.equal(await art.count(),2);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.locator('.cm-content').press('Control+.');assert.equal(await art.count(),0);assert.deepEqual(errors,[]);
 console.log('PASS website mascot: selection, live blink, preview, motion off/reduced, 320px, persistence and None.');
}finally{await browser.close();await server.close();}
