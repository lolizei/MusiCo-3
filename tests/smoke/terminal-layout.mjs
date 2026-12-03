import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const server=await preview({preview:{host:'127.0.0.1',port:4198,strictPort:true}});
const browser=await chromium.launch();const page=await browser.newPage();const results=[];
try {
 await page.route('https://**/*',r=>r.request().url().endsWith('strudel.json')?r.fulfill({json:{}}):r.abort());
 await page.goto('http://127.0.0.1:4198');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await mkdir('tests/smoke/artifacts',{recursive:true});
 for(const [width,height] of [[1280,850],[1000,700],[900,500],[1630,850],[480,850],[360,500]]) {
  await page.setViewportSize({width,height});
  for(const size of ['Compact','Normal','2× terminal','Collapse']) {
   await page.getByRole('button',{name:size,exact:true}).click();
   const geo=await page.evaluate(()=>{const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {y:r.y,bottom:r.bottom,height:r.height,width:r.width}};return {terminal:box('.terminal'),editor:box('.workspace'),input:box('.terminal-input'),footer:box('.statusbar'),scroll:document.documentElement.scrollWidth,viewport:innerWidth,viewportHeight:innerHeight,pageHeight:document.documentElement.scrollHeight};});
   assert.ok(geo.editor.height>=159,JSON.stringify(geo));assert.ok(geo.input.bottom<=height+1,JSON.stringify(geo));assert.ok(geo.footer.bottom<=height+1,JSON.stringify(geo));assert.ok(geo.pageHeight<=height+1,JSON.stringify(geo));assert.ok(geo.input.bottom<=geo.terminal.bottom+1,JSON.stringify(geo));assert.ok(geo.terminal.bottom<=geo.footer.y+1,JSON.stringify(geo));assert.ok(geo.scroll<=width,JSON.stringify(geo));
   results.push({width,height,size,...geo});
   if(width===1000) await page.screenshot({path:`tests/smoke/artifacts/terminal-${size.toLowerCase()}.png`});
  }
 }
 await page.setViewportSize({width:1280,height:1080});
 await page.getByRole('button',{name:'Normal',exact:true}).click();const normalHeight=await page.locator('.terminal').evaluate(e=>e.getBoundingClientRect().height);
 await page.getByRole('button',{name:'2× terminal',exact:true}).click();const doubleHeight=await page.locator('.terminal').evaluate(e=>e.getBoundingClientRect().height);assert.ok(Math.abs(doubleHeight-normalHeight*2)<2,JSON.stringify({normalHeight,doubleHeight}));
 await page.reload();await page.getByRole('button',{name:'2× terminal',exact:true,pressed:true}).waitFor();
 await page.getByRole('separator',{name:'Terminal height'}).press('ArrowUp');assert.equal(await page.getByRole('separator',{name:'Terminal height'}).getAttribute('aria-valuenow'),'500');
 await page.getByRole('button',{name:'Normal',exact:true}).click();await page.getByRole('separator',{name:'Terminal height'}).press('ArrowDown');
 await page.getByTestId('btn-settings').click();await page.getByRole('searchbox',{name:'Find a setting'}).fill('workspace');await page.getByRole('group',{name:'Terminal size preference'}).getByRole('button',{name:'2× terminal',exact:true}).click();await page.keyboard.press('Escape');assert.ok(await page.getByRole('button',{name:'2× terminal',exact:true,pressed:true}).isVisible());await page.getByRole('button',{name:'Normal',exact:true}).click();
 await page.setViewportSize({width:1000,height:700});await page.getByRole('button',{name:'Normal',exact:true}).click();
 const divider=page.getByRole('separator',{name:'Terminal height'});const previousHeight=Number(await divider.getAttribute('aria-valuenow'));await divider.focus();await divider.press('ArrowUp');assert.equal(Number(await divider.getAttribute('aria-valuenow')),previousHeight+20);
 const r=await divider.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+5);await page.mouse.down();await page.mouse.move(r.x+r.width/2,r.y-25);await page.mouse.up();
 assert.ok(Number(await divider.getAttribute('aria-valuenow'))>previousHeight+20, await divider.getAttribute('aria-valuenow'));
 await page.getByRole('button',{name:'Collapse',exact:true}).click();await page.reload();await page.getByRole('button',{name:'Collapse',exact:true,pressed:true}).waitFor();
 await page.getByTestId('terminal-input').fill('definitely-not-a-command');await page.getByTestId('terminal-input').press('Enter');await page.locator('.terminal-error-summary').filter({hasText:/unknown/i}).waitFor();assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-testid')),'terminal-input');
 await page.getByTestId('terminal-input').fill('theme amber');await page.getByTestId('terminal-input').press('Enter');
 assert.ok(await page.getByRole('button',{name:'Collapse',exact:true}).evaluate(e=>{const s=getComputedStyle(e);return s.backgroundColor!== 'rgb(239, 239, 239)' && s.fontFamily===getComputedStyle(e.closest('.terminal')).fontFamily;}));
 await page.screenshot({path:'tests/smoke/artifacts/terminal-amber.png'});
 await writeFile('tests/smoke/artifacts/terminal-layout-results.json',JSON.stringify(results,null,2));console.log('PASS terminal: 24 size/viewport combinations, true 2× height, Settings choice + persistence, keyboard + drag resize, persistence, collapsed error + input focus');
} finally {await browser.close();await server.close();}
