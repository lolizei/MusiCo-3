import { _electron as electron } from '@playwright/test';
import installedElectron from 'electron';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const stage = path.resolve(process.argv[2] ?? '');
const info = JSON.parse(await readFile(path.join(stage,'PLAYTEST-PREPARATION.json'),'utf8'));
assert.equal(info.steamAppId,5399950);
const root = await mkdtemp(path.join(os.tmpdir(),'musico-playtest-native-'));
const account = '76561198000000001'; // Test fixture, not a real Steam login.
const instances = [];
let checks = 0;
const check = (name, condition) => { assert.ok(condition,name); checks++; console.log('PASS playtest native: '+name); };
async function launch(name) {
  const profile=path.join(root,name); await mkdir(profile,{recursive:true});
  await writeFile(path.join(profile,'test-steam.json'),JSON.stringify({account}));
  const app=await electron.launch({executablePath:installedElectron,args:[path.join(stage,'work-content')],env:{...process.env,BEAT_TEST_USER_DATA:profile}});
  instances.push(app);
  const page=await app.firstWindow();
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].hide());
  await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
  return {app,page,profile};
}
async function close(app) {
  await app.evaluate(({BrowserWindow})=>{for(const w of BrowserWindow.getAllWindows()){w.webContents.removeAllListeners('will-prevent-unload');w.webContents.on('will-prevent-unload',e=>e.preventDefault());}});
  await app.close(); instances.splice(instances.indexOf(app),1);
}
try {
  let a=await launch('isolated-a'); const b=await launch('isolated-b');
  check('two independent Playtest processes reach ready',true);
  check('native title identifies Playtest', (await a.app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].getTitle())).includes('Playtest'));
  check('native app identity is isolated',await a.app.evaluate(({app})=>app.getName())==='MusiCo-3-Playtest');
  const saved=await a.page.evaluate(()=>window.desktopApp.saves.read());
  check('child AppID accepted by guarded Steam fixture',saved.account==='steam' && saved.steam.available);
  check('Cloud is explicitly disabled with explanation',!saved.steam.enabled && saved.steam.error.includes('Playtest Cloud'));
  await a.page.getByTestId('terminal-input').fill('theme amber'); await a.page.getByTestId('terminal-input').press('Enter');
  await a.page.waitForFunction(async()=> (await window.desktopApp.saves.read()).values['beatexe.settings.v1']?.includes('amber'));
  check('theme saves to isolated Playtest disk profile', (await readdir(path.join(a.profile,'cloud','users',account))).length>0);
  const other=await b.page.evaluate(()=>window.desktopApp.saves.read());
  check('second profile is not changed',!other.values['beatexe.settings.v1']?.includes('amber'));
  // Nonempty achievements request exercises the native guard without Steam APIs.
  const reward=await a.page.evaluate(async()=>{try{return await window.desktopApp.achievements.sync();}catch(e){return String(e);}});
  check('achievement bridge refuses Playtest rewards explicitly',reward.accepted.length===0 && reward.error.includes('not enabled for this Playtest'));
  const project=JSON.stringify([{formatVersion:1,id:'playtest-isolated-beat',name:'Playtest isolation check',engine:'strudel',code:'note("c3").s("sine")',createdAt:1,updatedAt:1}]);
  await a.page.evaluate(value=>window.desktopApp.saves.write('beatexe.projects.v1',value),project);
  check('saved beat does not enter second profile',!(await b.page.evaluate(()=>window.desktopApp.saves.read())).values['beatexe.projects.v1']?.includes('playtest-isolated-beat'));
  await close(a.app); a=await launch('isolated-a');
  check('Playtest settings persist after restart',(await a.page.evaluate(()=>window.desktopApp.saves.read())).values['beatexe.settings.v1']?.includes('amber'));
  check('saved composition persists after restart',(await a.page.evaluate(()=>window.desktopApp.saves.read())).values['beatexe.projects.v1']?.includes('playtest-isolated-beat'));
  await writeFile(path.join(stage,'NATIVE-SMOKE.json'),JSON.stringify({checks,passed:true,method:'Two independent Electron processes with isolated temporary profiles and explicitly mocked Steam identity. Renderer readiness and disk persistence; NOT real Steam launch, Cloud transport or human listening.',buildId:info.buildId},null,2)+'\n');
  console.log(`${checks} native Playtest checks passed; real Steam behavior remains unverified.`);
} finally { for(const app of [...instances]) await close(app).catch(()=>{}); }
