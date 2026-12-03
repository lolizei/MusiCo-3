import { _electron as electron } from '@playwright/test';
import { requireSteamDisabledPackage } from './native-test-package.mjs';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const executablePath=path.resolve(process.argv[2]); await requireSteamDisabledPackage(executablePath);
const out=path.resolve('release/ui-audit-20261029/before');await mkdir(out,{recursive:true});
const profile=await mkdtemp(path.join(os.tmpdir(),'musico-dropdown-before-'));
const app=await electron.launch({executablePath,env:{...process.env,BEAT_TEST_USER_DATA:profile}});
try {
 const page=await app.firstWindow();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.evaluate(()=>window.desktopApp.saves.write('beatexe.settings.v1',JSON.stringify({audioVisualizer:true,guideOpen:true,editorOnly:false,workspace:{playback:true,companion:true,meters:true}})));await page.reload();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();
 const notes=[];
 for(const label of ['Playback view','Choose a lesson']){
  const control=page.getByLabel(label,{exact:true});await control.scrollIntoViewIfNeeded();
  const before=await control.inputValue();await control.click();
  notes.push({label,before,hit:await control.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,220)}),focused:await control.evaluate(el=>el===document.activeElement),options:await control.locator('option').count()});
  await page.screenshot({path:path.join(out,label==='Playback view'?'view.png':'lesson.png')});
  await page.keyboard.press('Escape');
 }
 await page.getByTestId('btn-settings').click();
 await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name:'Advanced',exact:true}).click();
 notes.push({settings:await page.getByRole('dialog').evaluate(el=>({scrollTop:el.scrollTop,titleTop:el.querySelector('h2')?.getBoundingClientRect().top,dialogTop:el.getBoundingClientRect().top,navTop:el.querySelector('nav')?.getBoundingClientRect().top}))});
 await page.screenshot({path:path.join(out,'advanced.png')});
 await writeFile(path.join(out,'probe.json'),JSON.stringify(notes,null,2));console.log(JSON.stringify(notes));
}finally{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();await rm(profile,{recursive:true,force:true});}
