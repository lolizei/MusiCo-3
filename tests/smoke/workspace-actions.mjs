import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4196,strictPort:true}});
const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1000,height:800}});
async function toggle(){await page.keyboard.press('Control+Shift+p');await page.getByTestId('palette-input').fill('Toggle Playback section');await page.keyboard.press('Enter');}
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4196');await page.getByTestId('btn-new').waitFor();
 assert.equal(await page.locator('.playback-panel').count(),1);
 await toggle();assert.equal(await page.locator('.playback-panel').count(),0);
 await page.getByTestId('btn-editor-only').click();assert.equal(await page.locator('.playback-panel').count(),0);
 await toggle();assert.equal(await page.locator('.playback-panel').count(),1);
 await page.getByTestId('btn-editor-only').click();assert.equal(await page.locator('.playback-panel').count(),0);
 await toggle();assert.equal(await page.locator('.playback-panel').count(),1);
 await page.getByTestId('btn-editor-only').click();assert.equal(await page.locator('.playback-panel').count(),1);
 await page.reload();await page.getByTestId('btn-new').waitFor();assert.equal(await page.locator('.playback-panel').count(),1);
 await page.getByTestId('btn-editor-only').click();
 assert.equal(await page.getByRole('button',{name:'Close learning panel',exact:true}).count(),0);
 await page.keyboard.press('Control+Shift+p');await page.getByTestId('palette-input').fill('Toggle help panel');await page.keyboard.press('Enter');
 assert.equal(await page.getByRole('complementary',{name:'Beginner help'}).count(),0);
 assert.equal(await page.getByTestId('mode-toggle').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('.cm-content').evaluate(e=>e===document.activeElement),true);
 await page.reload();await page.getByTestId('btn-new').waitFor();assert.equal(await page.getByRole('complementary',{name:'Beginner help'}).count(),0);
 await page.getByTestId('mode-toggle').click();await page.keyboard.press('F1');
 assert.equal(await page.getByRole('complementary',{name:'Beginner help'}).isVisible(),true);
 assert.equal(await page.getByTestId('mode-toggle').getAttribute('aria-pressed'),'false');
 await page.getByTestId('btn-settings').click();await page.getByRole('button',{name:'[Focus layout]',exact:true}).click();await page.keyboard.press('Escape');
 await page.locator('.toolbar-more summary').click();assert.ok(await page.locator('.toolbar-group-label').count()>0);
 await page.screenshot({path:'/tmp/musico-clean-workspace.png'});
 await page.locator('.toolbar-more summary').press('Escape');
 await page.setViewportSize({width:360,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByTestId('btn-run').waitFor();assert.ok(await page.getByTestId('btn-settings').isVisible());

 console.log('PASS Playback palette toggles visible layout, preserves both preferences and survives reload; closing/opening Help preserves error mode and focus.');
}finally{await browser.close();await server.close();}
