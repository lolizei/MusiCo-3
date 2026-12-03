import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import {endpoint,invite,parseInvite,createDuo} from '../../src/duo/session';

test('Duo invitation accepts capability rooms and rejects unsafe/ambiguous endpoints',()=>{
 const room='ab'.repeat(32),value=invite('ws://127.0.0.1:1234',room);
 assert.deepEqual(parseInvite(value),{relay:'ws://127.0.0.1:1234',room});
 assert.equal(endpoint('wss://relay.example'), 'wss://relay.example');
 for(const address of ['http://localhost:1234','ws://192.168.1.2:1234','wss://user:secret@relay.example','wss://relay.example/path','wss://relay.example/?token=x'])assert.throws(()=>endpoint(address));
 for(const value of ['garbage',invite('ws://localhost:1234','short'), 'musico-duo-v1:'+ 'x'.repeat(3001)])assert.throws(()=>parseInvite(value));
});

test('Yjs concurrent same-position inserts, overlapping deletes, replay and reload converge',()=>{
 const a=new Y.Doc(),b=new Y.Doc();const at=a.getText('composition'),bt=b.getText('composition');at.insert(0,'abcdef');Y.applyUpdate(b,Y.encodeStateAsUpdate(a));
 at.delete(1,3);at.insert(1,'ALICE');bt.delete(2,3);bt.insert(2,'BOB');
 const au=Y.encodeStateAsUpdate(a),bu=Y.encodeStateAsUpdate(b);Y.applyUpdate(a,bu);Y.applyUpdate(b,au);Y.applyUpdate(a,bu);
 assert.equal(at.toString(),bt.toString());assert.ok(at.toString().includes('ALICE'));assert.ok(at.toString().includes('BOB'));
 const restored=new Y.Doc();Y.applyUpdate(restored,Y.encodeStateAsUpdate(a));assert.equal(restored.getText('composition').toString(),at.toString());
 [a,b,restored].forEach(d=>d.destroy());
});

 test('damaged Duo recovery is refused without overwriting its stored state',()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');let writes=0;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=> 'not-valid-base64@@@',setItem:()=>writes++}});
  try {assert.throws(()=>createDuo(invite('ws://localhost:1234','a'.repeat(64)),null,'Tester',()=>{}),/Damaged recovery/);assert.equal(writes,0);}
  finally {if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else Reflect.deleteProperty(globalThis,'localStorage');}
 });
