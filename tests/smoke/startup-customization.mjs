import {chromium} from '@playwright/test';import {preview} from 'vite';import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4197,strictPort:true}});const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1000,height:800}});await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4197');await page.getByTestId('btn-settings').click();
 await page.getByRole('checkbox',{name:'Welcome animation on next launch (skippable)',exact:true}).check();
 await page.getByLabel('Startup reveal style',{exact:true}).selectOption('reveal');await page.getByLabel('Startup duration',{exact:true}).selectOption('5000');await page.getByRole('checkbox',{name:'Startup logo glow',exact:true}).uncheck();await page.getByLabel('Startup colors',{exact:true}).selectOption('amber');await page.keyboard.press('Escape');
 await page.reload();const welcome=page.getByTestId('startup-greeting');await welcome.waitFor();assert.equal(await welcome.getAttribute('data-palette'),'amber');assert.equal(await welcome.evaluate(e=>e.classList.contains('startup-glow')),false);
 await page.waitForFunction(()=>document.querySelector('.startup-logo')?.textContent.includes('____/'));
 await page.waitForFunction(()=>document.querySelector('.startup-logo')?.textContent.includes('|/ '));
 await page.screenshot({path:'/tmp/musico-startup-wink.png'});
 assert.equal(await page.locator('.startup-logo').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
 await page.getByRole('button',{name:'Skip welcome',exact:true}).click();await welcome.waitFor({state:'detached'});
 await page.getByTestId('btn-settings').click();assert.equal(await page.getByLabel('Startup colors',{exact:true}).inputValue(),'amber');await page.getByRole('checkbox',{name:'Startup logo wink',exact:true}).uncheck();assert.equal(await page.getByLabel('Startup reveal style',{exact:true}).inputValue(),'reveal');assert.equal(await page.getByLabel('Startup duration',{exact:true}).inputValue(),'5000');
 await page.getByRole('checkbox',{name:'Welcome animation on next launch (skippable)',exact:true}).uncheck();await page.keyboard.press('Escape');await page.reload();assert.equal(await welcome.count(),0);
 console.log('PASS custom startup: theme logo, settings persistence, duration/style/glow, Skip and disable.');
}finally{await browser.close();await server.close();}
