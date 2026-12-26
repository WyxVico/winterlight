import {studioPage,readerPage} from '../pages.mjs';
// The store only receives authenticated ciphertext and a one-way revocation token.
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async text=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
const byteLimit=48*1024*1024;
async function cards(request,env,path){
  const origin=request.headers.get('Origin');
  const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin'});
  const send=(status,body=null)=>new Response(body,{status,headers});
  if(origin && origin!==new URL(request.url).origin)return send(403);
  if(request.method==='OPTIONS')return send(204);
  const store=env.BUCKET;
  if(!store)return send(503);
  const match=path.match(/^\/api\/cards\/([a-f0-9]{32})$/);
  if(!match && path!=='/api/cards')return send(404);
  if(!match && request.method==='POST'){
    if(request.headers.get('content-type')!=='application/octet-stream')return send(415);
    const size=Number(request.headers.get('content-length'));
    if(!Number.isSafeInteger(size)||size<32||!request.body)return send(400);
    if(size>byteLimit)return send(413);
    const ip=request.headers.get('cf-connecting-ip');
    if(ip){
      const hour=Math.floor(Date.now()/3600000);
      const quota='quota/'+await digest(ip);
      const previous=await store.head(quota);
      const used=previous?.customMetadata||{};
      const amount=used.hour===String(hour)?Number(used.bytes):0;
      const count=used.hour===String(hour)?Number(used.count):0;
      if(amount+size>128*1024*1024||count>=60)return send(429);
      await store.put(quota,'1',{customMetadata:{hour:String(hour),bytes:String(amount+size),count:String(count+1)}});
    }
    const id=random(16),token=random(24);
    await store.put('sealed/'+id,request.body,{customMetadata:{proof:await digest(token)}});
    headers.set('Content-Type','application/json; charset=utf-8');
    return send(201,JSON.stringify({id,token}));
  }
  if(!match)return send(405);
  const name='sealed/'+match[1];
  if(request.method==='GET'){
    const file=await store.get(name);
    if(!file)return send(404);
    headers.set('Content-Type','application/octet-stream');
    headers.set('Content-Disposition','attachment; filename="letter.bin"');
    headers.set('Content-Security-Policy',"default-src 'none'; sandbox");
    return send(200,file.body);
  }
  if(request.method==='DELETE'){
    const token=request.headers.get('X-Revoke')||'';
    if(!/^[a-f0-9]{48}$/.test(token))return send(403);
    const file=await store.head(name);
    if(!file)return send(404);
    if(file.customMetadata.proof!==await digest(token))return send(403);
    await store.delete(name);return send(204);
  }
  return send(405);
}
export default {
  async fetch(request,env){
    const url=new URL(request.url),path=url.pathname;
    if(path.startsWith('/api/cards')){
      try{return await cards(request,env,path);}catch{return new Response(null,{status:503});}
    }
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
    if(path.startsWith('/res/') && env.ASSETS)return env.ASSETS.fetch(request);
    const shared=/^\/c\/[a-f0-9]{32}\/?$/.test(path);
    if(!shared&&path!=='/'&&path!=='/index.html')return new Response('贺卡地址不完整',{status:404});
    const headers={'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'};
    return new Response(request.method==='HEAD'?null:shared?readerPage:studioPage,{headers});
  }
};
