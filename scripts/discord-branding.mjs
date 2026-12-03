// Re-export approved project vector artwork; no new visual design or external assets.
import {chromium} from '@playwright/test';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='discord/branding';await mkdir(out,{recursive:true});
const source='steam/store-page/artwork/shortcut-256-icon.svg';
const svg=await readFile(source,'utf8');
const browser=await chromium.launch();
try{
 const page=await browser.newPage({deviceScaleFactor:1});
 for(const size of [32,64,1024]){
  await page.setViewportSize({width:size,height:size});
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({path:`${out}/musico_logo-${size}.png`});
 }
}finally{await browser.close();}
await copyFile(`${out}/musico_logo-1024.png`,`${out}/application-icon.png`);
const hash=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
const record={name:'MusiCo:3',applicationId:'1556405970442264586',registeredName:'MusiCo3',intendedPresenceName:'MusiCo:3',source,sourceSha256:await hash(source),applicationIcon:{file:'application-icon.png',source,approvedDesktopReferenceSha256:await hash('desktop/icon.png'),sha256:await hash(`${out}/application-icon.png`)},presenceAssets:[{key:'musico_logo-1024',file:'musico_logo-1024.png',width:1024,height:1024,sha256:await hash(`${out}/musico_logo-1024.png`)}],descriptionSource:'steam/store-page/short-description.en.txt',storeUrl:'https://store.steampowered.com/app/5067350/'};
await writeFile(`${out}/ASSETS.json`,JSON.stringify(record,null,2)+'\n');
