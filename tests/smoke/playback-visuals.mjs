import { chromium } from '@playwright/test';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { installOutputMeter } from './audio-probe.mjs';
const server = await preview({ preview: { host:'127.0.0.1', port:4197, strictPort:true } });
const browser = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const page = await browser.newPage({viewport:{width:1280,height:950}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.addInitScript(installOutputMeter);
 await page.addInitScript(()=>{const connect=AudioNode.prototype.connect;AudioNode.prototype.connect=function(...args){if(this.context instanceof AudioContext&&args[0] instanceof AudioDestinationNode)window.__timingContext=this.context;return connect.apply(this,args);};});
 const wav=Buffer.alloc(44+4800*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(48000,24);wav.writeUInt32LE(96000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(9600,40);
 for(let i=0;i<4800;i++)wav.writeInt16LE(Math.round(Math.sin(i/12)*12000*Math.exp(-i/900)),44+i*2);
 await page.route('**/test-drum.wav',route=>route.fulfill({contentType:'audio/wav',body:wav}));
 await page.route('https://**/*',route=>route.request().url().endsWith('strudel.json')?route.fulfill({json:{_base:'http://127.0.0.1:4197/',bd:['test-drum.wav'],sd:['test-drum.wav'],hh:['test-drum.wav']}}):route.abort());
 await page.goto('http://127.0.0.1:4197');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 await page.getByRole('button',{name:'[show playback]',exact:true}).click();
 const editor=page.locator('.cm-content');
 await editor.fill('s("sine square [triangle triangle] sawtooth")');
 await page.getByTestId('btn-run').click();
 await page.locator('.cm-beat-playing-token').first().waitFor({timeout:30000});
 const seen=new Set();
 for(let i=0;i<100;i++){for(const t of await page.locator('.cm-beat-playing-token').allTextContents())seen.add(t);await page.waitForTimeout(30);}
 assert.ok(seen.has('sine')&&seen.has('square')&&seen.has('triangle')&&seen.has('sawtooth'),JSON.stringify([...seen]));
 assert.ok(await page.locator('.cm-beat-playing-line').count());
 // The user's exact mini pattern, using deterministic local audio fixtures.
 await editor.fill('s("bd sd [hh hh] sd")');await page.getByTestId('btn-run').click();
 await page.locator('.cm-beat-playing-token').filter({hasText:'bd'}).waitFor();
 const drums=new Set();for(let i=0;i<90;i++){for(const t of await page.locator('.cm-beat-playing-token').allTextContents())drums.add(t);await page.waitForTimeout(30);}
 assert.ok(drums.has('bd')&&drums.has('sd')&&drums.has('hh'),JSON.stringify([...drums]));

 await page.screenshot({path:'/tmp/musico-live-highlighting.png'});
 await editor.fill('s("sine")');
 await page.waitForTimeout(60);assert.equal(await page.locator('.cm-beat-playing-token').count(),0);
 await page.getByTestId('btn-run').click();await page.locator('.cm-beat-playing-token').filter({hasText:'sine'}).waitFor();
 assert.equal((await page.locator('.cm-beat-playing-token').allTextContents()).every(t=>t==='sine'),true);
 await editor.fill('s("sine square triangle sawtooth").onTrigger((h,n,c,t)=>{window.__testTiming??=[];window.__testTiming.push({name:h.value.s,t});},false)');
 await page.evaluate(()=>{window.__timingDelays=[];const observer=new MutationObserver(()=>{const context=window.__timingContext;if(!context)return;const stamp=context.getOutputTimestamp();const now=stamp.contextTime||context.currentTime;for(const mark of document.querySelectorAll('.cm-beat-playing-token')){const hap=(window.__testTiming||[]).findLast(h=>h.name===mark.textContent&&h.t<=now+.05&&!h.observed);if(hap){hap.observed=true;window.__timingDelays.push((now-hap.t)*1000);}}});observer.observe(document.querySelector('.cm-content'),{childList:true,subtree:true});window.__timingObserver=observer;});
 await page.getByTestId('btn-run').click();await page.waitForTimeout(6500);
 const delays=await page.evaluate(()=>{window.__timingObserver.disconnect();return window.__timingDelays;});
 assert.ok(delays.length>=4,JSON.stringify(delays));assert.ok(delays.every(x=>x>=-5&&x<50),JSON.stringify(delays));console.log('Measured highlight onset delays (audio output clock, ms):',delays);
 // Stress the actual scheduler/editor together, with offline synths and high cps.
 await editor.fill('setcps(2)\n'+Array.from({length:8},(_,i)=>`$: s("sine*32").freq(${120+i*40}).gain(0.003)`).join('\n'));
 await page.getByTestId('btn-run').click();
 const dense=await page.evaluate(()=>new Promise(resolve=>{
   const gaps=[];let previous=performance.now(),maxMarks=0;const end=previous+12000;
   const tick=now=>{gaps.push(now-previous);previous=now;maxMarks=Math.max(maxMarks,document.querySelectorAll('.cm-beat-playing-token').length);if(now<end)requestAnimationFrame(tick);else{gaps.sort((a,b)=>a-b);resolve({p95:gaps[Math.floor(gaps.length*.95)],max:Math.max(...gaps),maxMarks,frames:gaps.length});}};requestAnimationFrame(tick);
 }));
 assert.ok(dense.p95<50,JSON.stringify(dense));assert.ok(dense.maxMarks<=256,JSON.stringify(dense));
 console.log('12s dense editor profile (8 layers, 32 events/cycle, 2 cps):',dense);
 await page.screenshot({path:'/tmp/musico-enhanced-highlights.png'});
 // Bounded retainers after repeated RUN/STOP: GC is outside the frame-time window.
 const denseCode=await editor.innerText();const cdp=await page.context().newCDPSession(page);
 await editor.press('Control+.');await page.waitForTimeout(250);await cdp.send('HeapProfiler.collectGarbage');
 const heap=[(await cdp.send('Runtime.getHeapUsage')).usedSize];
 for(let i=0;i<3;i++){await editor.fill(denseCode+'\n// repeat '+i);await page.getByTestId('btn-run').click();await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();await page.waitForTimeout(1500);await editor.press('Control+.');await page.waitForTimeout(250);await cdp.send('HeapProfiler.collectGarbage');heap.push((await cdp.send('Runtime.getHeapUsage')).usedSize);}
 assert.ok(heap.at(-1)-heap[0]<4*1024*1024,JSON.stringify(heap));console.log('Retained JS heap after stopped dense runs (bytes):',heap);await cdp.detach();

 await editor.fill('s("sine square [triangle triangle] sawtooth")');await page.getByTestId('btn-run').click();await page.waitForTimeout(2200);
 const screen=page.getByTestId('visualizer-text');
 const modes={};
 for(const mode of ['spectrum','scope','hacker','rain','pulse','orbit','stars','tunnel','city','donut','fire']) {
  await page.getByLabel('Playback view',{exact:true}).selectOption(mode);
  const before=await screen.getAttribute('data-frames');
  const frames=new Set();
  for(let i=0;i<16;i++){frames.add(await screen.evaluate(canvas=>canvas.toDataURL()));await page.waitForTimeout(40);}
  assert.ok(frames.size>1,mode+' responds to real audio');
  modes[mode]=Number(await screen.getAttribute('data-frames'))-Number(before);
 }
 await page.getByLabel('Playback view',{exact:true}).selectOption('hacker');
 await page.screenshot({path:'/tmp/musico-ascii-visualizer.png'});
 await page.getByLabel('Audio visualizer display; press V to cycle modes',{exact:true}).press('v');
 assert.equal(await page.getByLabel('Playback view',{exact:true}).inputValue(),'rain');
 const wide=(await screen.textContent()).split('\n')[0].length;
 await page.setViewportSize({width:760,height:950});await page.waitForTimeout(120);
 assert.ok((await screen.textContent()).split('\n')[0].length<wide);
 const performanceResult=await page.evaluate(()=>{
  const src=document.querySelector('[data-testid="visualizer-text"]');
  const pre=document.createElement('pre'),canvas=document.createElement('canvas');document.body.append(pre,canvas);canvas.width=900;canvas.height=128;
  pre.style.cssText='font:12px/16px monospace;position:fixed;top:0';
  const ctx=canvas.getContext('2d');ctx.font='12px monospace';const values=[src.textContent,src.textContent.replace(/ /g,'.')];
  const begin=performance.now();for(let i=0;i<300;i++){pre.textContent=values[i%2];pre.getBoundingClientRect();}const dom=performance.now()-begin;
  const next=performance.now();for(let i=0;i<300;i++){ctx.clearRect(0,0,900,128);values[i%2].split('\n').forEach((line,y)=>ctx.fillText(line,0,16*y));}const drawing=performance.now()-next;
  pre.remove();canvas.remove();return {preMs:dom/300,canvasMs:drawing/300,audio:window.__levels};
 });
 assert.ok(performanceResult.preMs<4,'text update costs less than 4ms');assert.ok(performanceResult.audio.nonzero>0,'real output remains nonzero');
 console.log('Visualizer frames over ~640ms per mode:',modes,'render benchmark:',performanceResult);
 await page.getByRole('button',{name:'[hide playback]',exact:true}).click();assert.equal(await screen.count(),0);
 await page.getByRole('button',{name:'[show playback]',exact:true}).click();await screen.waitFor();
 await page.getByTestId('btn-settings').click();
 await page.getByLabel('Highlight sounding code tokens',{exact:true}).uncheck();await page.waitForTimeout(60);assert.equal(await page.locator('.cm-beat-playing-token').count(),0);
 await page.getByLabel('Highlight sounding code tokens',{exact:true}).check();await page.keyboard.press('Escape');await page.locator('.cm-beat-playing-token').first().waitFor();
 await editor.fill('s(');await page.getByTestId('btn-run').click();await page.waitForTimeout(150);assert.equal(await page.locator('.cm-beat-playing-token').count(),0);
 await page.getByTestId('btn-stop').click();await page.waitForTimeout(60);assert.equal(await page.locator('.cm-beat-playing-token').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: exact nested mini tokens, active lines, edit invalidation, re-evaluation and STOP with real Strudel audio.');
} catch(e) {console.log(await page.locator('body').innerText());throw e;} finally { await browser.close(); await server.close(); }
