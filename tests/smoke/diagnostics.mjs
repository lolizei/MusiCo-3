import { chromium, _electron as electron } from '@playwright/test';
import installedElectron from 'electron';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const server = await preview({preview:{host:'127.0.0.1',port:4203,strictPort:true}});
const browser = await chromium.launch(); const page = await browser.newPage();
const profile = await mkdtemp(path.join(os.tmpdir(),'musico-diagnostics-'));
let app;
try {
 await page.route('https://**/*', r=>r.abort());
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.testClipboard=text;}}});
 });
 await page.goto('http://127.0.0.1:4203');await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.locator('.cm-content').fill('SECRET_USER_CODE is not defined');
 await page.getByTestId('btn-run').click();await page.getByTestId('btn-settings').click();
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await page.getByRole('button',{name:'[Copy diagnostics]',exact:true}).click();
 await page.getByTestId('diagnostics-result').filter({hasText:'Diagnostics copied'}).waitFor();
 const text=await page.evaluate(()=>window.testClipboard);
 assert.match(text,/Runtime: browser/);assert.match(text,/Build: unknown/);assert.match(text,/Steam transport: unknown/);
 assert.ok(!text.includes('SECRET_USER_CODE'));assert.equal(requests.length,0);
 await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('/private/secret-token');};});
 await page.getByRole('button',{name:'[Copy diagnostics]',exact:true}).click();
 await page.getByTestId('diagnostics-result').filter({hasText:'Clipboard unavailable'}).waitFor();
 assert.ok(!(await page.getByTestId('diagnostics-result').innerText()).includes('secret-token'));
 await page.screenshot({path:'/tmp/musico-diagnostics-settings.png'});
 app=await electron.launch({executablePath:installedElectron,args:[process.cwd()],env:{...process.env,BEAT_TEST_USER_DATA:profile}});
 const native=await app.firstWindow();await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].hide());
 await native.getByTestId('btn-settings').waitFor();
 const metadata=await native.evaluate(()=>window.desktopApp.diagnostics());
 assert.deepEqual(Object.keys(metadata).sort(),['build','os']);assert.equal(metadata.os,'Linux');assert.match(metadata.build,/^0\.2\.1\+[a-f0-9]{12}\.[a-f0-9]{12}(?:\.dirty)?$/);
 // An actual second renderer with the same preload must not get the main window's metadata.
 const foreign=await app.evaluate(async({BrowserWindow},preload)=>{
  const other=new BrowserWindow({show:false,webPreferences:{preload,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  try {await other.loadURL('about:blank');return await other.webContents.executeJavaScript('Promise.resolve().then(() => { if (!window.desktopApp) throw new Error("preload missing"); return window.desktopApp.diagnostics(); }).then(()=>false,e=>String(e))');}
  finally {other.destroy();}
 },path.resolve('desktop/preload.cjs'));
 assert.match(String(foreign),/Forbidden/);
 console.log('PASS diagnostics: allowlisted native metadata, foreign-renderer rejection, private error omission, browser fallback, clipboard success/failure and zero requests on copy.');
} finally {if(app)await app.close();await browser.close();await server.close();await rm(profile,{recursive:true,force:true});}
