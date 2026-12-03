import {ipcMain} from 'electron';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import path from 'node:path';
import {isAppAddress} from './paths.mjs';
import {DiscordPresence} from './discord-presence.mjs';
export function setupDiscord(getWindow,profile){
  let applicationId='';try{applicationId=JSON.parse(readFileSync(new URL('./discord-config.json',import.meta.url),'utf8')).applicationId;}catch{}
  const file=path.join(profile,'discord-presence.json');
  const client=new DiscordPresence({applicationId,notify:status=>{const w=getWindow();if(w&&!w.isDestroyed()&&isAppAddress(w.webContents.getURL()))w.webContents.send('discord:status',status);}});
  const guard=event=>{const w=getWindow();if(!w||event.sender!==w.webContents||event.senderFrame!==w.webContents.mainFrame||!isAppAddress(event.sender.getURL()))throw Error('Forbidden');};
  ipcMain.handle('discord:status',(event,...args)=>{guard(event);if(args.length)throw Error('Invalid request');return client.snapshot();});
  ipcMain.handle('discord:enable',(event,value,...args)=>{guard(event);if(args.length||typeof value!=='boolean')throw Error('Invalid setting');writeFileSync(file+'.tmp',JSON.stringify({enabled:value}));renameSync(file+'.tmp',file);return client.enable(value);});
  ipcMain.handle('discord:activity',(event,value,...args)=>{guard(event);if(args.length)throw Error('Invalid request');client.update(value);});
  // Test profiles always start disconnected, even if a copied setting exists.
  if(!process.env.BEAT_TEST_USER_DATA){try{if(JSON.parse(readFileSync(file,'utf8')).enabled===true)client.enable(true);}catch{}}
  return client;
}
