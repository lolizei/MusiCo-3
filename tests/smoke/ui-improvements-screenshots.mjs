// Regenerates docs/next/screenshots/ui-improvements (production build, offline). Run inside `unshare -rn` after `npm run build`.
import {chromium} from '@playwright/test';import {preview} from 'vite';
const port=4295;const out='docs/next/screenshots/ui-improvements/';
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1366,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
const shot=n=>page.screenshot({path:out+n+'.png'});
try{
 await page.route('https://**/*',r=>r.request().url().endsWith('strudel.json')?r.fulfill({json:{}}):r.abort());
 await page.goto(`http://127.0.0.1:${port}`);await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 const dialog=page.getByRole('dialog');
 await shot('01-toolbar-plugin-manager-button');
 await page.getByTestId('btn-plugins').click();await dialog.getByText('Looking around').waitFor();
 await dialog.getByTestId('plugin-io.github.lolizei.experimental.retro-visualizer').locator('.plugin-name').click();
 await dialog.getByTestId('plugin-io.github.lolizei.experimental.retro-visualizer').scrollIntoViewIfNeeded();
 await shot('02-plugin-manager-details-settings');
 await dialog.getByTestId('plugin-io.github.lolizei.experimental.retro-visualizer').locator('.plugin-switch').click();
 await dialog.getByRole('status').filter({hasText:'Auto-start'}).scrollIntoViewIfNeeded();
 await shot('03-plugin-manager-auto-start');
 await page.keyboard.press('Escape');await page.waitForTimeout(400);await shot('04-auto-started-view');
 await page.getByTestId('btn-sound-math').click();await page.waitForTimeout(300);await shot('05-sound-math');
 await dialog.getByRole('button',{name:'[▶ PREVIEW]'}).click();await page.getByTestId('sound-math-playhead').waitFor({state:'attached',timeout:20000});
 await dialog.getByRole('button',{name:/^Wobble bass/}).click();await page.waitForTimeout(1600);await shot('06-sound-math-previewing');
 await page.keyboard.press('Escape');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();
 await page.getByTestId('btn-pianoroll').click();await page.waitForTimeout(300);
 const grid=page.getByTestId('piano-grid');
 const cell=async(midi,step)=>page.evaluate(([midi,step])=>{const s=document.querySelector('.pr-scroll'),g=document.querySelector('.pr-grid');const rh=parseFloat(s.style.getPropertyValue('--row-h'));const sw=g.getBoundingClientRect().width/document.querySelectorAll('.pr-drum-row')[0].children.length;s.scrollIntoView({block:'nearest'});const b=g.getBoundingClientRect();return {x:b.left+(step+.5)*sw,y:b.top+(96-midi+.5)*rh};},[midi,step]);
 await page.getByLabel('Sketch length',{exact:true}).selectOption('2');
 await page.getByLabel('Note length',{exact:true}).selectOption('4');
 await grid.evaluate(el=>{el.scrollTop=(96-72)*18-40;});
 const melody=[[60,0],[64,0],[67,0],[62,4],[65,4],[69,4],[64,8],[67,8],[71,8],[65,12],[69,12],[72,12],[60,16],[64,16],[67,16],[67,20],[71,20],[74,20],[72,28]];
 for(const [m,s] of melody){const p=await cell(m,s);await page.mouse.click(p.x,p.y);} 
 {const p=await cell(65,12);await page.mouse.click(p.x,p.y);await page.keyboard.down('Shift');const q=await cell(69,12);await page.mouse.click(q.x,q.y);const r=await cell(72,12);await page.mouse.click(r.x,r.y);await page.keyboard.up('Shift');}
 await shot('07-piano-roll-editor');
 await dialog.getByRole('button',{name:'[▶ PLAY LOOP]'}).click();await page.getByTestId('piano-playhead').waitFor({timeout:20000});await page.waitForTimeout(1300);
 await shot('08-piano-roll-looping-playhead');
 await dialog.getByRole('button',{name:'[? keys]'}).click();await dialog.getByLabel('Piano roll shortcuts').scrollIntoViewIfNeeded();await shot('09-piano-roll-shortcuts');
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:390,height:844});await page.getByTestId('btn-pianoroll').click().catch(async()=>{await page.getByRole('button',{name:'[MORE ▾]'}).click();await page.getByTestId('btn-pianoroll').click();});
 await page.waitForTimeout(400);await shot('10-piano-roll-390px');await page.keyboard.press('Escape');
 const input=page.getByTestId('terminal-input');await input.fill('theme sakura');await input.press('Enter');
await page.setViewportSize({width:1366,height:900});
 await page.getByTestId('btn-sound-math').click();await page.waitForTimeout(400);await shot('11-sound-math-sakura-theme');await page.keyboard.press('Escape');
 await page.setViewportSize({width:390,height:844});await page.getByTestId('btn-sound-math').click().catch(()=>{});await page.waitForTimeout(400);await shot('12-sound-math-390px-sakura');
 console.log('errors',errors);
}finally{await browser.close();await server.httpServer.close();}
