import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const server=await preview({preview:{host:'127.0.0.1',port:4198,strictPort:true}});
const browser=await chromium.launch();
const page=await browser.newPage();
await page.addInitScript(()=>localStorage.setItem('beatexe.settings.v1',JSON.stringify({terminalAnimation:'musico',companion:{size:'large'}})));
await page.route('https://**/*',r=>r.request().url().endsWith('strudel.json')?r.fulfill({json:{}}):r.abort());
const results=[];
try{
 await page.goto('http://127.0.0.1:4198');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.locator('.cm-content').fill('note("c3 e3 g3").s("sine").gain(.1)');
 await page.getByTestId('btn-run').click();
 await page.getByTestId('terminal-animation').waitFor();
 for(const [width,height] of [[1280,720],[1000,600],[900,600],[480,850],[320,850]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(150);
  const result=await page.evaluate(()=>{
   const box=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom}};
   const art=box('[data-testid="terminal-animation"]'),body=box('.terminal-body'),input=box('.terminal-input');
   const panel=box('.terminal'),footer=box('.statusbar');return {panel,footer,viewport:{width:innerWidth,height:innerHeight},art,body,input,contained:art.y>=body.y-1&&art.bottom<=body.bottom+1&&art.bottom<=input.y+1&&input.bottom<=panel.bottom+1&&panel.bottom<=footer.y+1};
  });
  assert.ok(result.body.height>=35 && result.art.height>1,`Companion keeps visible space: ${JSON.stringify(result)}`);
  assert.ok(result.contained,`Mascot contained above command line at ${width}x${height}: ${JSON.stringify(result)}`);
  results.push(result);
  if(width===1000){await mkdir('tests/smoke/artifacts',{recursive:true});await page.screenshot({path:'tests/smoke/artifacts/mascot-normal.png'});}
 }
 console.log(JSON.stringify(results));
 await writeFile('tests/smoke/artifacts/mascot-normal-results.json',JSON.stringify(results,null,2));
}finally{await browser.close();await server.close();}
