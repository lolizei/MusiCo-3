// Local, volatile relay. No code execution, accounts, telemetry or public room list.
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {WebSocketServer, WebSocket} from 'ws';
import * as Y from 'yjs';
import * as sync from 'y-protocols/sync';
import * as awareness from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';

export function safePresence(state) {
  if (state === null) return null;
  const color = state?.user?.color === '#ff83bc' ? '#ff83bc' : '#64dcff';
  const id = value => value && Number.isSafeInteger(value.client) && value.client >= 0 && Number.isSafeInteger(value.clock) && value.clock >= 0 ? {client:value.client,clock:value.clock} : null;
  const relative = value => {
    if (!value || typeof value !== 'object') return null;
    const type=id(value.type),item=id(value.item),tname=value.tname==='composition'?'composition':null;
    if (!type && !tname) return null;
    return {type,item,tname,assoc:Number.isSafeInteger(value.assoc)?value.assoc:0};
  };
  const anchor=relative(state?.cursor?.anchor),head=relative(state?.cursor?.head);
  return {user:{name:typeof state?.user?.name==='string'?state.user.name.replace(/[\x00-\x1f\x7f]/g,'').slice(0,30):'Musician',color,colorLight:color+'33'},cursor:anchor&&head?{anchor,head}:null,editing:state?.editing===true};
}

export async function startDuoRelay({port=1234,host='127.0.0.1',allowedOrigin=process.env.DUO_ORIGIN}={}) {
  const rooms = new Map();
  const server = http.createServer((_req,res) => {res.writeHead(404);res.end('MusiCo Duo relay; use the app invitation.');});
  const wss = new WebSocketServer({noServer:true,maxPayload:1024*1024});
  const send = (ws, message) => {if(ws.readyState===WebSocket.OPEN) ws.send(message);};
  const broadcast = (room, message) => room.clients.forEach((_ids,ws)=>send(ws,message));
  server.on('upgrade',(req,socket,head)=>{
    const origin = req.headers.origin;
    if (!(origin === 'beat://app' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin ?? '') || (allowedOrigin && origin === allowedOrigin))) {socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');return;}
    const roomName = (req.url ?? '').slice(1);
    if (!/^[a-f0-9]{64}$/.test(roomName) || (!rooms.has(roomName) && rooms.size>=32)) {socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');return;}
    if ((rooms.get(roomName)?.clients.size ?? 0)>=2) {socket.end('HTTP/1.1 409 Conflict\r\n\r\n');return;}
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,roomName));
  });
  wss.on('connection',(ws,name)=>{
    let room = rooms.get(name);
    if (!room) {
      const doc=new Y.Doc(); const presence=new awareness.Awareness(doc);presence.setLocalState(null);
      room={doc,presence,clients:new Map(),touched:Date.now()}; rooms.set(name,room);
      doc.on('update',update=>{const e=encoding.createEncoder();encoding.writeVarUint(e,0);sync.writeUpdate(e,update);broadcast(room,encoding.toUint8Array(e));});
      presence.on('update',({added,updated,removed},origin)=>{
        const ids=room.clients.get(origin); if(ids) {added.forEach(id=>ids.add(id));removed.forEach(id=>ids.delete(id));}
        const e=encoding.createEncoder();encoding.writeVarUint(e,1);encoding.writeVarUint8Array(e,awareness.encodeAwarenessUpdate(presence,[...added,...updated,...removed]));broadcast(room,encoding.toUint8Array(e));
      });
    }
    room.clients.set(ws,new Set());room.touched=Date.now();
    let alive=true, count=0;
    ws.on('pong',()=>{alive=true;});
    const heartbeat=setInterval(()=>{count=0;if(!alive) ws.terminate();else {alive=false;ws.ping();}},15000);
    ws.on('message',data=>{
      try {
        if (++count>1500 || room.doc.getText('composition').length>500000) {ws.close(4400,'Room limit reached; export your local copy.');return;}
        const d=decoding.createDecoder(new Uint8Array(data)),type=decoding.readVarUint(d),e=encoding.createEncoder();
        if(type===0) {encoding.writeVarUint(e,0);sync.readSyncMessage(d,e,room.doc,ws);if(encoding.length(e)>1)send(ws,encoding.toUint8Array(e));}
        else if(type===1) {
          const update=decoding.readVarUint8Array(d);
          if(update.length>16384)throw new Error('Presence too large');
          const check=decoding.createDecoder(update),entries=decoding.readVarUint(check);
          if(entries>2)throw new Error('Too many presence entries');
          for(let i=0;i<entries;i++){
            decoding.readVarUint(check);decoding.readVarUint(check);decoding.readVarString(check);
          }
          awareness.applyAwarenessUpdate(room.presence,awareness.modifyAwarenessUpdate(update,safePresence),ws);
        }
        else if(type===3) {encoding.writeVarUint(e,1);encoding.writeVarUint8Array(e,awareness.encodeAwarenessUpdate(room.presence,[...room.presence.getStates().keys()]));send(ws,encoding.toUint8Array(e));}
        room.touched=Date.now();
      } catch {ws.close(4400,'Invalid collaboration message');}
    });
    ws.on('error',()=>{});
    ws.on('close',()=>{clearInterval(heartbeat);awareness.removeAwarenessStates(room.presence,[...room.clients.get(ws) ?? []],ws);room.clients.delete(ws);room.touched=Date.now();});
    const e=encoding.createEncoder();encoding.writeVarUint(e,0);sync.writeSyncStep1(e,room.doc);send(ws,encoding.toUint8Array(e));
    const a=encoding.createEncoder();encoding.writeVarUint(a,1);encoding.writeVarUint8Array(a,awareness.encodeAwarenessUpdate(room.presence,[...room.presence.getStates().keys()]));send(ws,encoding.toUint8Array(a));
  });
  const expiry=setInterval(()=>{for(const [name,room] of rooms)if(!room.clients.size && Date.now()-room.touched>86400000){room.presence.destroy();room.doc.destroy();rooms.delete(name);}},60000);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});
  return {port:server.address().port, disconnectAll(){wss.clients.forEach(ws=>ws.terminate());}, async close(){clearInterval(expiry);wss.clients.forEach(ws=>ws.terminate());await new Promise(resolve=>wss.close(resolve));await new Promise(resolve=>server.close(resolve));for(const r of rooms.values()){r.presence.destroy();r.doc.destroy();}}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const relay=await startDuoRelay({port:Number(process.env.DUO_PORT ?? 1234),host:process.env.DUO_HOST ?? '127.0.0.1'});
  console.log(`Duo relay listening on ${process.env.DUO_HOST ?? '127.0.0.1'}:${relay.port}. Volatile rooms; save/export your work. No public relay or Steam invites configured.`);
  for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>relay.close().then(()=>process.exit(0)));
}
