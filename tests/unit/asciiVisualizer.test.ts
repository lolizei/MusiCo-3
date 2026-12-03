import test from 'node:test';
import assert from 'node:assert/strict';
import { AsciiRenderer, MODES } from '../../src/audio/visualizer/render';
test('all modes resize, stay bounded and support ASCII-only output', () => {
 const r=new AsciiRenderer(),freq=new Uint8Array(1024).fill(180),wave=new Uint8Array(2048);
 for(let i=0;i<wave.length;i++)wave[i]=Math.round(128+100*Math.sin(i/10));
 for(const mode of MODES){const text=r.render(mode,freq,wave,48000,60,8,1000,true);assert.equal(text.split('\n').length,9);assert.ok(text.split('\n').slice(0,-1).every(l=>l.length===60));assert.match(text,/^[\x00-\x7F]*$/);}
 const idle=r.render('hacker',new Uint8Array(1024),new Uint8Array(2048).fill(128),48000,20,5,1200,true);assert.equal(idle.split('\n')[0].length,20);
});
test('spectrum has release smoothing and slowly falling peaks', () => {
 const r=new AsciiRenderer(),freq=new Uint8Array(1024).fill(220),wave=new Uint8Array(2048).fill(128);
 r.render('spectrum',freq,wave,48000,20,8,1000,false);const level=r.levels[10],peak=r.peaks[10];
 freq.fill(0);r.render('spectrum',freq,wave,48000,20,8,1034,false);
 assert.ok(r.levels[10]>0&&r.levels[10]<level);assert.ok(r.peaks[10]>r.levels[10]&&r.peaks[10]<=peak);
});

test('new ASCII modes animate with audio and rest on a flat line without audio', () => {
 for (const mode of ['rain','pulse','tunnel','city','donut','fire'] as const) {
  const r=new AsciiRenderer(),freq=new Uint8Array(1024).fill(200),wave=new Uint8Array(2048).fill(128),frames=new Set<string>();
  for(let i=0;i<20;i++)frames.add(r.render(mode,freq,wave,48000,60,9,1000+i*100,true));
  assert.ok(frames.size>1,mode);assert.ok([...frames].every(s=>/^[\x00-\x7F]*$/.test(s)));
  const idle=new AsciiRenderer().render(mode,new Uint8Array(1024),wave,48000,60,9,1000,true);
  assert.ok(idle.includes('-'.repeat(60)));
 }
});


test('new scenes fit tiny and wide grids without non-finite output', () => {
 for(const mode of ['tunnel','city','donut','fire'] as const) for(const [cols,rows] of [[8,3],[160,24]]) {
  const r=new AsciiRenderer();const frequency=new Uint8Array(1024).fill(255),wave=new Uint8Array(2048).fill(128);
  for(let i=0;i<50;i++){const text=r.render(mode,frequency,wave,44100,cols,rows,i*34,true);assert.equal(text.length,(cols+1)*rows);assert.ok(!text.includes('undefined'));}
 }
});
