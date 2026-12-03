// Genuine SDK-off packaged UI captures; synthetic music, no real saves or accounts.
import {_electron as electron} from '@playwright/test';
import {requireSteamDisabledPackage} from './native-test-package.mjs';
import {selectControl} from './select-control.mjs';
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';
const exe=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
await requireSteamDisabledPackage(exe);await mkdir(out,{recursive:true});
const profile=await mkdtemp(path.join(os.tmpdir(),'musico-store-'));let app;
const captures=[];
try{
 app=await electron.launch({executablePath:exe,env:{...process.env,BEAT_TEST_USER_DATA:profile}});
 await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setSize(1920,1080);w.setFocusable(false);w.setIgnoreMouseEvents(true);w.showInactive();});
 const page=await app.firstWindow();await page.setViewportSize({width:1920,height:1080});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.evaluate(()=>window.desktopApp.saves.write('beatexe.piano.v2',JSON.stringify({version:2,bpm:120,bars:2,sound:'sine',notes:[0,4,8,12,16,20,24,28].flatMap((start,i)=>[0,4,7].map((n,j)=>({id:i*3+j+1,midi:60+n+(i%4===3?5:0),start,length:4}))),drums:{bd:[],sd:[],hh:[],cp:[]}})));
 await page.reload();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();
 await page.locator('.cm-content').fill('// NEON NOTEBOOK — change a note, press RUN\nconst BPM = 132\nsetcpm(BPM / 4)\n\n// warm chords, rolling bass and a bright melody\n$: note("<[c3,e3,g3] [a2,c3,e3] [f2,a2,c3] [g2,b2,d3]>")\n  .s("triangle").slow(2).gain(.08).room(.3)\n$: note("c2 c2 g2 c2 a1 a1 e2 a1")\n  .s("sine").decay(.18).sustain(0).gain(.12)\n$: note("c5 e5 g5 e5 a4 c5 e5 c5")\n  .s("sine").decay(.12).sustain(0).gain(.07)');
 const shot=async(name,caption)=>{await page.screenshot({path:path.join(out,name+'.png')});captures.push({file:name+'.png',caption});};
 const playback=page.getByRole('button',{name:'[show playback]',exact:true});if(await playback.isVisible())await playback.click();
 await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();
 await shot('01-live-coding','Layer melodies and bass in the live Strudel editor.');
 await page.getByTestId('btn-stop').click();await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor();
 await page.getByTestId('btn-pianoroll').click();await page.getByTestId('piano-grid').waitFor();
 await page.getByTestId('piano-grid').evaluate(el=>{el.scrollTop=500;});await shot('02-piano-roll','Draw chords and melodies across seven octaves, then create editable code.');await page.getByRole('button',{name:'[▶ PLAY LOOP]',exact:true}).click();await page.getByTestId('piano-playhead').waitFor();await shot('06-loop-preview','Audition the sketch with a loop playhead before creating a Strudel tab.');await page.keyboard.press('Escape');
 await page.getByTestId('btn-sound-math').click();await page.getByRole('dialog').waitFor();await shot('03-sound-math','Shape a sound with recipes, mathematical curves and mouse-drawn controls.');await page.keyboard.press('Escape');
 await page.getByTestId('btn-plugins').click();await page.getByRole('dialog').waitFor();await shot('04-plugin-manager','Explore bundled plugins and customize the studio without starting playback.');await page.keyboard.press('Escape');
 await selectControl(page,'Playback view','ASCII city');await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();
 await page.getByTestId('btn-editor-only').click();await shot('05-editor-focus','Focus on playing code in the customizable terminal workspace.');await page.getByTestId('btn-editor-only').click();await page.getByTestId('btn-stop').click();
 if(errors.length)throw new Error(errors.join('\n'));
 await writeFile(path.join(out,'CAPTURES.json'),JSON.stringify({executable:exe,build:await page.title(),syntheticMusic:true,steamDisabled:true,errors,captures},null,2));
 console.log('PASS six genuine 1920x1080 packaged screenshots; no renderer errors.');
}finally{if(app){await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close();}await rm(profile,{recursive:true,force:true});}
