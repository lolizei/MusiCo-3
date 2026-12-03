// Real renderer/audio state with a mock narrow native bridge, not a Discord client.
import {chromium} from '@playwright/test';import {preview} from 'vite';import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4239,strictPort:true}});const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try{const page=await browser.newPage();await page.route('https://**/*',r=>r.request().url().endsWith('strudel.json')?r.fulfill({json:{}}):r.abort());await page.goto('http://127.0.0.1:4239');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.getByTestId('btn-settings').click();assert.equal(await page.getByText('Discord Rich Presence',{exact:true}).count(),0,'browser has no native setting');await page.keyboard.press('Escape');
 await page.evaluate(()=>{window.__presence=[];window.desktopApp={discord:{activity:async value=>{window.__presence.push(value);}}};});
 const wait=value=>page.waitForFunction(v=>window.__presence.at(-1)===v,value);
 await page.locator('.cm-content').fill('$: note("c3").s("sine").gain(.1)');await wait('writing');
 await page.getByTestId('btn-run').click();await wait('playing');await page.getByTestId('audio-record').click();await wait('recording');await page.getByTestId('audio-record').click();await wait('playing');await page.getByTestId('btn-stop').click();await wait('writing');
 await page.getByTestId('btn-pianoroll').click();await wait('piano');assert.match(await page.getByTestId('engine-state').textContent(),/ready/);
 assert.ok((await page.evaluate(()=>window.__presence)).every(v=>['exploring','writing','playing','piano','math','duo','recording'].includes(v)));
 console.log('PASS renderer: browser setting absent; real editor, RUN, recording, finish, STOP and Piano Roll emit only fixed activity enums through mock bridge.');
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r));}
