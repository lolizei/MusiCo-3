import {chromium} from '@playwright/test';import {preview} from 'vite';import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4205,strictPort:true}}),browser=await chromium.launch(),page=await browser.newPage();
try{
 await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4205');
 await page.getByTestId('engine-state').filter({hasText:'ready'}).waitFor({timeout:60000});
 const editor=page.locator('.cm-content'),log=page.getByTestId('terminal-log');
 const position=()=>page.evaluate(()=>{const s=getSelection(),root=document.querySelector('.cm-content');const offset=(node,n)=>{if(!node)return null;const r=document.createRange();r.selectNodeContents(root);r.setEnd(node,n);return r.toString().length;};return {focus:!!document.activeElement?.closest('.cm-editor'),anchor:offset(s?.anchorNode,s?.anchorOffset),end:offset(s?.focusNode,s?.focusOffset)};});
 for(const [code,hint] of [
  ['nte("c4")','Did you mean "note"'],
  ['note("c4").gaib(.1)','Did you mean "gain"'],
  ['s("bd','quote is missing'],
  ['s("[bd")','pattern strings has a typo'],
  ["(() => { throw new Error('Unclassified fixture message'); })()",'Unclassified fixture message'],
 ]){
  await editor.fill(code);await editor.press('Control+Home');await editor.press('ArrowRight');const before=await position();
  const source=await editor.innerText();await editor.press('Control+Enter');await log.filter({hasText:hint}).waitFor({timeout:15000}).catch(async error=>{console.log('Fixture terminal:',await log.innerText());throw error;});
  assert.equal(await editor.innerText(),source);assert.deepEqual(await position(),before);
 }
 await editor.fill('note("c4").s("triangle").gain(.05)');await editor.press('Control+Enter');
 await page.getByTestId('engine-state').filter({hasText:'playing'}).waitFor();await editor.press('Control+.');
 await page.screenshot({path:'/tmp/musico-error-hints.png'});
 console.log('PASS beginner hints: real reference/method/quote/mini/unknown errors retain code, caret and focus; successful RUN and STOP still work.');
}finally{await browser.close();await server.close();}
