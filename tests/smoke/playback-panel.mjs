import {chromium} from '@playwright/test';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4194,strictPort:true}}),browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1280,height:950}});
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4194');
 assert.equal(await page.getByTestId('btn-discoveries').count(),0);assert.equal(await page.getByLabel('ASCII only',{exact:true}).count(),0);
 assert.equal(await page.getByTestId('visualizer-text').count(),0);
 await page.getByRole('button',{name:'[show playback]',exact:true}).click();
 const editor=page.locator('.cm-content');await editor.fill('note("c3 e3 g3 c4").s("sine").gain(0.1)');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});await page.getByTestId('btn-run').click();
 for(const mode of ['scope','spectrum','hacker','rain','pulse','orbit','stars','tunnel','city','donut','fire']){await page.getByLabel('Playback view',{exact:true}).selectOption(mode);await page.waitForTimeout(250);assert.ok(Number(await page.getByTestId('visualizer-text').getAttribute('data-frames'))>0);await page.screenshot({path:'/tmp/musico-playback-'+mode+'.png'});}
 await page.getByLabel('Audio visualizer display; press V to cycle modes',{exact:true}).press('v');assert.equal(await page.getByLabel('Playback view',{exact:true}).inputValue(),'notes');
 await page.getByRole('region',{name:'Playback panel',exact:true}).press('v');assert.equal(await page.getByLabel('Playback view',{exact:true}).inputValue(),'piano');
 await page.getByRole('region',{name:'Playback panel',exact:true}).press('v');assert.equal(await page.getByLabel('Playback view',{exact:true}).inputValue(),'spectrum');
 await page.getByLabel('Playback view',{exact:true}).selectOption('notes');await page.getByTestId('note-timeline').waitFor();const timeline=await page.getByTestId('note-timeline').boundingBox(),timelineHost=await page.locator('.note-view-scroll').boundingBox();assert.ok(Math.abs(timeline.x+timeline.width/2-timelineHost.x-timelineHost.width/2)<2,'timeline centered');await page.screenshot({path:'/tmp/musico-centered-timeline.png'});assert.equal(await page.getByTestId('visualizer-text').count(),0);
 await page.getByLabel('Playback view',{exact:true}).selectOption('piano');await page.locator('.live-key').first().waitFor();const piano=await page.locator('.live-piano svg').boundingBox(),pianoHost=await page.locator('.live-piano-scroll').boundingBox();assert.ok(Math.abs(piano.x+piano.width/2-pianoHost.x-pianoHost.width/2)<2,'live piano centered');await page.screenshot({path:'/tmp/musico-centered-live-piano.png'});await page.setViewportSize({width:600,height:950});await page.getByLabel('Playback view',{exact:true}).selectOption('notes');const narrow=await page.locator('.note-view-scroll').evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,left:e.scrollLeft}));assert.ok(narrow.scroll>=narrow.width&&narrow.left===0,'narrow timeline keeps left edge accessible');
 await page.getByRole('button',{name:'[hide playback]',exact:true}).click();assert.equal(await page.locator('.live-key').count(),0);
 await page.getByTestId('btn-settings').click();await page.getByText('Steam achievements',{exact:true}).waitFor();assert.equal(await page.getByText('Show quiet badge celebrations',{exact:true}).count(),0);console.log('PASS compact panel, all thirteen views, collapse cleanup, Steam-only UI and no ASCII-only control.');
}finally{await browser.close();await server.close();}
