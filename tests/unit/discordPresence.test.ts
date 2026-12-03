import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
// @ts-ignore native ES module
import {DiscordPresence,frame,selectActivity,socketPaths,ACTIVITIES} from '../../desktop/discord-presence.mjs';
class Socket extends EventEmitter {
  writes:Buffer[]=[]; destroyed=false;
  write(value:Buffer){this.writes.push(value);}
  setTimeout(){return this;}
  end(value:Buffer){this.write(value);}
  destroy(){this.destroyed=true;this.emit('close');}
}
function fixture(){let time=100000;const sockets:Socket[]=[];const timers=new Map<number,{fn:()=>void,delay:number}>();let id=0;
  const client=new DiscordPresence({applicationId:'123456789012345678',paths:['test'],now:()=>time,connect:()=>{const s=new Socket();sockets.push(s);return s;},setTimer:(fn:()=>void,delay:number)=>{timers.set(++id,{fn,delay});return id;},clearTimer:(id:number)=>timers.delete(id)});
  const run=()=>{const entry=timers.entries().next().value;if(entry){timers.delete(entry[0]);time+=entry[1].delay;entry[1].fn();}};
  return {client,sockets,timers,run};
}
const decode=(value:Buffer)=>JSON.parse(value.subarray(8).toString());
test('off by default; no sockets or updates; configuration is required',()=>{const f=fixture();f.client.update('playing');assert.equal(f.sockets.length,0);assert.equal(f.client.snapshot().status,'Disabled');const c=new DiscordPresence();c.enable(true);assert.equal(c.snapshot().status,'Unavailable');c.dispose();});
test('handshake, fragmented READY, private payload, dedupe, timestamps, disable cleanup',()=>{
  const {client,sockets,timers,run}=fixture();client.enable(true);const s=sockets[0];s.emit('connect');assert.equal(decode(s.writes[0]).client_id,'123456789012345678');
  const ready=frame(1,{evt:'READY'});s.emit('data',ready.subarray(0,5));assert.equal(client.status,'Waiting for Discord');s.emit('data',ready.subarray(5));assert.equal(client.status,'Connected');run();
  assert.deepEqual(decode(s.writes[1]).args.activity,{name:'MusiCo:3',type:0,details:'Exploring MusiCo',assets:{large_image:'musico_logo-1024',large_text:'MusiCo:3 · Code for Music'}});
  client.update('playing');client.update('playing');assert.equal(timers.size,1);run();assert.ok(decode(s.writes.at(-1)!).args.activity.timestamps.start);
  client.update('exploring');run();assert.equal(decode(s.writes.at(-1)!).args.activity.timestamps,undefined);
  assert.throws(()=>client.update('secret-project.beat'));assert.throws(()=>client.update({details:'private'}));
  assert.equal(client.payload().args.activity.assets.large_image,'musico_logo-1024');
  client.payload().args.activity.assets.large_image='private';assert.equal(client.payload().args.activity.assets.large_image,'musico_logo-1024','caller cannot mutate branding constants');
  for(const activity of Object.keys(ACTIVITIES)){client.update(activity);assert.deepEqual(Object.keys(client.payload().args.activity).sort(),['playing','recording'].includes(activity)?['assets','details','name','timestamps','type']:['assets','details','name','type']);}
  client.enable(false);assert.equal(decode(s.writes.at(-1)!).args.activity,null);assert.equal(client.status,'Disabled');run();assert.ok(s.destroyed);const count=s.writes.length;client.update('playing');assert.equal(s.writes.length,count);assert.equal(timers.size,0);
});
test('missing Discord backs off, restart reconnects, ping replies, malformed frame closes',()=>{
 const {client,sockets,timers,run}=fixture();client.enable(true);sockets[0].emit('error',new Error('missing'));assert.equal([...timers.values()][0].delay,2000);run();sockets[1].emit('error',new Error('missing'));assert.equal([...timers.values()][0].delay,4000);run();const s=sockets[2];s.emit('data',frame(1,{evt:'READY'}));run();s.emit('data',frame(3,{hello:1}));assert.equal(s.writes.at(-1)!.readUInt32LE(0),4);s.emit('close');assert.equal(client.status,'Waiting for Discord');assert.equal(sockets.length,3);assert.equal([...timers.values()][0].delay,2000);run();assert.equal(sockets.length,4);const bad=Buffer.alloc(8);bad.writeUInt32LE(999999,4);sockets[3].emit('data',bad);assert.ok(sockets[3].destroyed);client.dispose();assert.equal(timers.size,0);
});
test('activity priority and local socket locations',()=>{assert.equal(selectActivity({recording:true,playing:true,panel:'piano'}),'recording');assert.equal(selectActivity({playing:true,panel:'piano'}),'playing');assert.equal(selectActivity({panel:'piano'}),'piano');assert.equal(selectActivity({duo:true,panel:'soundMath'}),'duo');assert.equal(selectActivity({writing:true}),'writing');assert.equal(selectActivity(),'exploring');assert.equal(socketPaths('win32',{})[0],'\\\\?\\pipe\\discord-ipc-0');assert.equal(socketPaths('linux',{XDG_RUNTIME_DIR:'/run/test'})[0],'/run/test/discord-ipc-0');assert.ok(socketPaths('linux',{XDG_RUNTIME_DIR:'/run/test'}).includes('/run/test/app/com.discordapp.Discord/discord-ipc-0'));assert.ok(!socketPaths('darwin',{XDG_RUNTIME_DIR:'/run/test'}).some((p:string)=>p.includes('com.discordapp.Discord')));});
