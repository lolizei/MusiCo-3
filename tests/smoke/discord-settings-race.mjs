// A delayed initial status must not overwrite a newer opt-in/status event.
import {chromium,expect} from '@playwright/test';import {preview} from 'vite';
const server=await preview({preview:{host:'127.0.0.1',port:4247,strictPort:true}});const browser=await chromium.launch();
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:4247');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.evaluate(()=>{window.__discordOn=false;window.desktopApp={discord:{activity:async()=>{},status:()=>new Promise(resolve=>window.__resolveDiscordInitial=resolve),onStatus:fn=>{window.__discordStatus=fn;return()=>{};},enable:async enabled=>{window.__discordOn=enabled;const status={enabled,status:enabled?'Connected':'Disabled',explanation:''};window.__discordStatus(status);return status;}}};});
 await page.getByTestId('btn-settings').click();await page.getByRole('button',{name:'Audio & performance',exact:true}).click();const toggle=page.getByLabel('Share generic MusiCo activity on Discord');await toggle.click();await expect(toggle).toBeChecked();
 await page.evaluate(()=>window.__resolveDiscordInitial({enabled:false,status:'Disabled',explanation:''}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await expect(toggle).toBeChecked();
 await toggle.click();await expect(toggle).not.toBeChecked();if(await page.evaluate(()=>window.__discordOn))throw Error('disable did not persist');console.log('PASS delayed initial status cannot overwrite explicit opt-in or disable');
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r));}
