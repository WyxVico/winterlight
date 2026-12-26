import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

const release=fileURLToPath(new URL('./',import.meta.url));
const root=await mkdtemp(resolve(tmpdir(),'winterlight-'));
const base='http://127.0.0.1:8793';
const env={...process.env,PORT:'8793',CARD_DATA:root,TRUST_PROXY:'1'};
let server;
async function start(){
  server=spawn(process.execPath,['server.mjs'],{cwd:release,env,windowsHide:true,stdio:['ignore','pipe','inherit']});
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Could not start test server')})]);
}
async function stop(){
  if(server && server.exitCode===null && !server.signalCode){
    const stopped=once(server,'exit');server.kill();await stopped;
  }
}
async function read(path,options={}){
  return fetch(base+path,{...options,signal:AbortSignal.timeout(5000)});
}
try {
  await start();
  for (const route of ['/','/?lang=zh','/index.html?lang=en']){
    const r=await read(route);assert.equal(r.status,200);
    const text=await r.text();
    assert.match(text,/<html lang="zh-CN">/);
    for (const marker of ['id="share-make"','function drawQR(','function drawGalaxy(','id="edit"','id="save"','const origin=location.origin;'])assert(text.includes(marker),marker);
    assert(!/US\$1.99|PayPal|chatgpt\.site|@@galaxy/.test(text));
    for (const marker of ['checkout-confirm','¥0.99','模拟付款','微信支付','支付宝','仅供体验，不会扣款或收集付款信息。'])assert.equal(text.includes(marker),false,marker);
  }
  for (const item of ['mp-palm.bin','mp-base.bin','mp-fast.bin','mp-joints.bin','song-wish.mp3','song-pine.mp3','song-holly.mp3','song-night.mp3']){
    const r=await read('/res/'+item,{headers:{Range:'bytes=0-127'}});
    assert.equal(r.status,206);assert.equal((await r.arrayBuffer()).byteLength,128);
  }
  console.log('Studio, QR, galaxy, music and gesture assets PASS');
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=randomBytes(12),message=Buffer.from(JSON.stringify({name:'本机测试',lang:'zh',track:'night',letter:'圣诞平安',effect:'galaxy'}));
  const body=Buffer.concat([iv,Buffer.from(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,message))]);
  const headers={Origin:base,'Content-Type':'application/octet-stream','X-Real-IP':'127.0.0.1'};
  assert.equal((await read('/api/cards',{method:'POST',headers:{...headers,Origin:'https://example.org'},body})).status,403);
  const r=await read('/api/cards',{method:'POST',headers,body});assert.equal(r.status,201);
  const {id,token}=await r.json();
  const endpoint='/api/cards/'+id;
  await stop();await start();
  const player=await (await read('/c/'+id)).text();
  assert(!/checkout-confirm|¥0.99|模拟付款|PayPal/.test(player));
  assert(player.includes('function drawGalaxy()')&&player.includes('receiveLetter()')&&!player.includes('id="editor"'));
  const bytes=Buffer.from(await (await read(endpoint)).arrayBuffer());
  assert.deepEqual(Buffer.from(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},key,bytes.subarray(12))),message);
  assert.equal((await read(endpoint,{method:'DELETE',headers:{Origin:base,'X-Revoke':'a'.repeat(48)}})).status,403);
  const result=await read(endpoint,{method:'DELETE',headers:{Origin:base,'X-Revoke':token}});
  assert.equal(result.status,204);assert.equal((await read(endpoint)).status,404);
  console.log('Encrypted share, persistent storage after restart, viewer, revoke PASS');
}finally{await stop();await rm(root,{recursive:true,force:true});}
