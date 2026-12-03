import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4195,strictPort:true}});
const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1280,height:950}});
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4195');
 await page.getByTestId('btn-settings').click();
 for(const label of ['Examples','Settings','Help','Samples'])await page.getByRole('checkbox',{name:label,exact:true}).uncheck();
 for(let i=0;i<5;i++)await page.getByRole('button',{name:'Move Sound Math earlier',exact:true}).click();
 await page.keyboard.press('Escape');
 for(const id of ['btn-examples','btn-settings','btn-samples'])assert.equal(await page.getByTestId(id).count(),0);
 const order=await page.locator('nav button:visible').allTextContents();assert.ok(order.indexOf('[SOUND MATH]')<order.indexOf('[COMMANDS]'));
 await page.locator('.toolbar-more summary').click();assert.equal(await page.getByRole('button',{name:'[? HELP]',exact:true}).count(),0);
 for(const id of ['btn-examples','btn-settings','btn-samples'])assert.equal(await page.getByTestId(id).count(),0,'unchecked actions never fall into More');
 await page.getByRole('button',{name:'[customize toolbar]',exact:true}).click();
 await page.getByRole('checkbox',{name:'Examples in More',exact:true}).check();await page.getByRole('checkbox',{name:'Settings in More',exact:true}).check();await page.keyboard.press('Escape');
 await page.reload();await page.getByTestId('btn-new').waitFor();assert.equal(await page.getByTestId('btn-settings').isVisible(),false);
 await page.locator('.toolbar-more summary').click();await page.getByTestId('btn-examples').waitFor();assert.equal(await page.getByTestId('btn-samples').count(),0);assert.equal(await page.getByRole('button',{name:'[? HELP]',exact:true}).count(),0);
 await page.screenshot({path:'/tmp/musico-custom-toolbar.png'});
 await page.locator('.toolbar-more summary').press('Escape');assert.equal(await page.getByTestId('btn-examples').isVisible(),false);
 // Editor-only mode moves enabled toolbar actions into More, but never resurrects removed ones.
 await page.getByTestId('btn-editor-only').click();await page.locator('.toolbar-more summary').click();assert.equal(await page.getByTestId('btn-samples').count(),0);assert.equal(await page.getByRole('button',{name:'[? HELP]',exact:true}).count(),0);await page.locator('.toolbar-more summary').press('Escape');await page.getByTestId('btn-editor-only').click();
 await page.locator('.toolbar-more summary').click();await page.getByTestId('btn-settings').click();await page.getByRole('button',{name:'[reset toolbar]',exact:true}).click();await page.keyboard.press('Escape');assert.equal(await page.getByTestId('btn-settings').isVisible(),true);assert.equal(await page.getByTestId('btn-samples').isVisible(),true);
 await page.setViewportSize({width:320,height:850});await page.getByTestId('btn-settings').click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.getByRole('checkbox',{name:'Help',exact:true}).uncheck();await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'[? HELP]',exact:true}).count(),0);
 console.log('PASS toolbar reorder, true removal (including Help/Samples), explicit More placement, editor-only preservation, customization access, persistence, Escape, reset and 320px.');
}finally{await browser.close();await server.close();}
