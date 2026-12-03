import {_electron as electron} from '@playwright/test';
import {requireSteamDisabledPackage} from './native-test-package.mjs';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const executablePath=path.resolve(process.argv[2]);await requireSteamDisabledPackage(executablePath);
const profile=await mkdtemp(path.join(os.tmpdir(),'musico-settings-controls-'));
const out=path.resolve(process.argv[3]??'release/settings-controls-20261030');await mkdir(out,{recursive:true});
let app;let page;const errors=[],results=[];
const check=(name,value)=>{assert.ok(value,name);results.push({name,pass:true});console.log('PASS '+name);};
const launch=async()=>{
 app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});
 await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setFocusable(false);w.setIgnoreMouseEvents(true);w.showInactive();});
 page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
};
const choose=async(label,option)=>{
 const trigger=page.getByRole('combobox',{name:label,exact:true});await trigger.click();
 const list=page.getByRole('listbox',{name:label,exact:true});await list.waitFor();
 const items=list.getByRole('option').filter({hasNot:page.locator(':disabled')});
 const target=option?list.getByRole('option',{name:option,exact:true}):items.last();
 const text=await target.innerText();await target.click();await list.waitFor({state:'detached'});
 check(label+' mouse selection applies',(await trigger.innerText()).includes(text));return text;
};
try{
 await launch();await page.evaluate(()=>window.desktopApp.saves.write('beatexe.settings.v1',JSON.stringify({guideOpen:true,themeId:'cmd',startupAnimation:false})));await page.reload();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();
 const code='$: note("c3").s("sine").gain(.01)';await page.locator('.cm-content').fill(code);


 await page.locator('.cm-content').fill('$: note("c3").s("sine").gain(.01)');await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();
 await choose('Audio output device','System default');check('output choice keeps playback active',(await page.getByTestId('engine-state').innerText()).includes('playing'));
 await page.locator('.cm-content').press('Control+.');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();
 await page.getByTestId('btn-settings').click();
 const nav=page.getByRole('navigation',{name:'Settings sections'});
 for(const name of ['Workspace','Audio & performance','Companions','Keyboard','Saves & Steam','Plugins','Advanced','Appearance']){
  await nav.getByRole('button',{name,exact:true}).click();
  check(name+' section responds to mouse',await nav.getByRole('button',{name,exact:true}).getAttribute('aria-current')==='location');
 }
 for(const label of ['Startup reveal style','Startup duration','Startup colors'])await choose(label);
 await page.getByRole('combobox',{name:'Startup colors',exact:true}).click();await page.keyboard.press('Escape');check('Escape dismisses settings menu without closing Settings',await page.getByRole('dialog').isVisible()&&await page.getByRole('listbox').count()===0);
 await page.getByText('Customize colors / share a theme',{exact:true}).click();
 for(const label of ['Background','Raised background','Text','Secondary text','Accent','Highlight','Errors','Warnings','Borders','Selection']){
  await page.getByRole('button',{name:label+' color',exact:true}).click();
  const group=page.getByRole('group',{name:label+' color editor',exact:true});await group.waitFor();
  await group.getByRole('button',{name:'Use #9AC5FF',exact:true}).click();
  const hex=group.getByRole('textbox',{name:label+' hex color',exact:true});check(label+' swatch works',await hex.inputValue()==='#9AC5FF');
  await hex.fill('#123456');check(label+' hex updates actual theme',await page.getByRole('button',{name:label+' color',exact:true}).evaluate(e=>e.style.backgroundColor)==='rgb(18, 52, 86)');
  await hex.fill('#XYZ');check(label+' invalid hex is rejected',await hex.getAttribute('aria-invalid')==='true'&&await page.getByRole('button',{name:label+' color',exact:true}).evaluate(e=>e.style.backgroundColor)==='rgb(18, 52, 86)');
  await group.getByRole('slider',{name:label+' red',exact:true}).focus();await page.keyboard.press('ArrowRight');check(label+' RGB keyboard slider updates color',await hex.inputValue()==='#133456');
  await page.keyboard.press('Escape');check(label+' editor closes and restores focus',await group.count()===0&&await page.getByRole('button',{name:label+' color',exact:true}).evaluate(e=>e===document.activeElement));
  await page.getByRole('radio',{name:'Classic CMD',exact:true}).click();
 }
 await page.getByRole('button',{name:'Accent color',exact:true}).click();await page.getByRole('textbox',{name:'Accent hex color',exact:true}).fill('#AABBCC');await page.screenshot({path:path.join(out,'colors.png')});await page.keyboard.press('Escape');
 await nav.getByRole('button',{name:'Workspace',exact:true}).click();
 check('dependent view is disabled',await page.getByRole('combobox',{name:'Editor-only Playback view',exact:true}).isDisabled());
 await page.getByLabel('Show Playback in editor-only mode',{exact:true}).check();await choose('Editor-only Playback view');
 await page.getByLabel('Show ASCII companion in editor-only mode',{exact:true}).check();await choose('Editor-only bottom-left companion');await choose('Editor-only left animation speed');
 await nav.getByRole('button',{name:'Companions',exact:true}).click();await choose('ASCII animation','MusiCo website mascot');
 for(const label of ['Animation speed','Companion size','Companion placement','Companion palette','Companion color'])await choose(label);
 await page.keyboard.press('Escape');
 await page.getByTestId('btn-sound-math').click();for(const label of ['Math style','Math rate','Math target'])await choose(label);await page.getByText('Sound design (deeper)',{exact:true}).click();await choose('Bass sound');await page.screenshot({path:path.join(out,'sound-math.png')});await page.keyboard.press('Escape');
 await page.getByTestId('btn-pianoroll').click();for(const label of ['Snap','Note length','Piano tempo','Piano sound','Sketch length'])await choose(label);await page.screenshot({path:path.join(out,'piano.png')});await page.keyboard.press('Escape');
 await page.getByTestId('btn-plugins').click();await choose('Plugin filter','all');const plugin=page.getByTestId('plugin-io.github.lolizei.experimental.retro-visualizer');await plugin.locator('.plugin-name').click();await choose('Fall speed','fast');await choose('Characters','dots :.');await page.keyboard.press('Escape');
 await page.getByRole('tab',{name:'snippets',exact:true}).click();await choose('Category','drums');await choose('Category','all');
 check('all controls preserve editor code',await page.locator('.cm-content').innerText()===code);check('controls never start audio',(await page.getByTestId('engine-state').innerText()).includes('ready'));
 await page.waitForFunction(async()=>JSON.parse((await window.desktopApp.saves.read()).values['beatexe.settings.v1']).customTheme?.colors.accent==='#AABBCC');
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();await launch();
 check('color persists after real app restart',await page.evaluate(()=>document.documentElement.style.getPropertyValue('--accent'))==='#AABBCC');
 check('no renderer errors',errors.length===0);await writeFile(path.join(out,'RESULTS.json'),JSON.stringify({results,errors},null,2));console.log(`${results.length} checks passed`);
}finally{if(app){await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close().catch(()=>{});}await rm(profile,{recursive:true,force:true});}
