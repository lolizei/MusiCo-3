// Minimal documented Discord local IPC. No auth, network service, or SDK dependency.
import net from 'node:net';
import path from 'node:path';
import {ACTIVITIES,PRESENCE_ASSETS} from './discord-activity.mjs';
export {ACTIVITIES,selectActivity} from './discord-activity.mjs';
export function frame(op, data) { const body=Buffer.from(JSON.stringify(data)); const head=Buffer.alloc(8); head.writeUInt32LE(op);head.writeUInt32LE(body.length,4);return Buffer.concat([head,body]); }
export function socketPaths(platform=process.platform, env=process.env) {
  if(platform==='win32') return Array.from({length:10},(_,i)=>`\\\\?\\pipe\\discord-ipc-${i}`);
  const roots=[env.XDG_RUNTIME_DIR,platform==='linux'&&env.XDG_RUNTIME_DIR?path.join(env.XDG_RUNTIME_DIR,'app','com.discordapp.Discord'):null,env.TMPDIR,env.TMP,env.TEMP,'/tmp'].filter(Boolean);
  return [...new Set(roots)].flatMap(root=>Array.from({length:10},(_,i)=>path.join(root,`discord-ipc-${i}`)));
}
export class DiscordPresence {
  constructor({applicationId='',connect=p=>net.createConnection(p),paths=socketPaths(),notify=()=>{},now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}={}) {
    Object.assign(this,{applicationId,connect,paths,notify,now,setTimer,clearTimer});
    this.enabled=false;this.activity='exploring';this.status='Disabled';this.socket=null;this.retry=null;this.sendTimer=null;this.attempt=0;this.lastSent=0;this.nonce=0;this.generation=0;
  }
  snapshot(){return {enabled:this.enabled,status:this.status,explanation:this.explanation??''};}
  report(status,explanation=''){this.status=status;this.explanation=explanation;this.notify(this.snapshot());}
  enable(value){
    if(typeof value!=='boolean')throw Error('Invalid presence setting');
    if(this.enabled===value)return this.snapshot();
    this.enabled=value;this.generation++;this.clearTimer(this.retry);this.clearTimer(this.sendTimer);this.retry=this.sendTimer=null;
    if(!value){this.close();this.report('Disabled');return this.snapshot();}
    if(!/^\d{17,20}$/.test(this.applicationId)){this.report('Unavailable','Discord application ID has not been configured.');return this.snapshot();}
    this.attempt=0;this.started=this.now();this.open();return this.snapshot();
  }
  update(activity){
    if(typeof activity!=='string'||!Object.hasOwn(ACTIVITIES,activity))throw Error('Invalid activity');
    if(this.activity===activity)return;
    this.activity=activity;this.started=this.now();this.schedule();
  }
  payload(){const activity={name:'MusiCo:3',type:0,details:ACTIVITIES[this.activity],assets:{...PRESENCE_ASSETS}};if(['playing','recording'].includes(this.activity))activity.timestamps={start:Math.floor(this.started/1000)};return {cmd:'SET_ACTIVITY',args:{pid:process.pid,activity},nonce:String(++this.nonce)};}
  schedule(){
    if(!this.enabled||this.status!=='Connected'||this.sendTimer)return;
    const delay=Math.max(0,15000-(this.now()-this.lastSent));
    this.sendTimer=this.setTimer(()=>{this.sendTimer=null;if(this.enabled&&this.status==='Connected'){this.socket?.write(frame(1,this.payload()));this.lastSent=this.now();}},delay);
    this.sendTimer?.unref?.();
  }
  open(){
    if(!this.enabled)return;
    const generation=this.generation;
    this.report('Waiting for Discord');let index=0;
    const tryNext=()=>{
      if(!this.enabled||generation!==this.generation)return;
      if(index>=this.paths.length){const delay=Math.min(60000,2000*2**Math.min(this.attempt++,5));this.retry=this.setTimer(()=>{this.retry=null;this.open();},delay);this.retry?.unref?.();return;}
      let socket;try{socket=this.connect(this.paths[index++]);}catch{tryNext();return;}
      this.socket=socket;let bytes=Buffer.alloc(0),done=false,ready=false;
      const failed=()=>{if(done)return;done=true;socket.destroy();if(this.socket===socket)this.socket=null;if(!this.enabled||generation!==this.generation)return;if(ready){this.clearTimer(this.sendTimer);this.sendTimer=null;this.report('Waiting for Discord');this.retry=this.setTimer(()=>{this.retry=null;this.open();},2000);this.retry?.unref?.();}else tryNext();};
      socket.setTimeout(2000,failed);
      socket.on('error',failed);socket.on('close',failed);
      socket.on('connect',()=>socket.write(frame(0,{v:1,client_id:this.applicationId})));
      socket.on('data',chunk=>{
        if(done||generation!==this.generation)return;
        bytes=Buffer.concat([bytes,chunk]);
        while(bytes.length>=8){const op=bytes.readUInt32LE(0),length=bytes.readUInt32LE(4);if(length>65536){failed();return;}if(bytes.length<8+length)return;
          const body=bytes.subarray(8,8+length);bytes=bytes.subarray(8+length);let message;try{message=JSON.parse(body.toString());}catch{failed();return;}
          if(op===3){socket.write(frame(4,message));continue;}
          if(op===2||message.evt==='ERROR'){failed();return;}
          if(op===1&&message.evt==='READY'&&!ready){ready=true;socket.setTimeout(0);this.attempt=0;this.lastSent=0;this.report('Connected');this.schedule();}
        }
      });
    };tryNext();
  }
  close(){
    this.clearTimer(this.retry);this.clearTimer(this.sendTimer);this.retry=this.sendTimer=null;
    const socket=this.socket;this.socket=null;
    if(socket){try{socket.end(frame(1,{cmd:'SET_ACTIVITY',args:{pid:process.pid,activity:null},nonce:String(++this.nonce)}));}catch{socket.destroy();}const timer=this.setTimer(()=>socket.destroy(),250);timer?.unref?.();}
  }
  dispose(){this.enabled=false;this.generation++;this.close();this.report('Disabled');}
}
