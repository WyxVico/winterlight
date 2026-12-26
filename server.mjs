// Node.js deployment with an HTTPS reverse proxy. Bind to loopback only.
import http from 'node:http';
import {Readable} from 'node:stream';
import {createReadStream} from 'node:fs';
import {readFile,writeFile,mkdir,stat,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import app from './server/cards.mjs';
const dir=dirname(fileURLToPath(import.meta.url));
const root=resolve(process.env.CARD_DATA||resolve(dir,'winterlight-data'));
const port=Number(process.env.PORT||8792);
for(const folder of ['sealed','quota'])await mkdir(resolve(root,folder),{recursive:true});
const bucket={
  async head(key){
    try{return {customMetadata:JSON.parse(await readFile(resolve(root,key+'.json'),'utf8'))};}
    catch(err){if(err.code==='ENOENT')return null;throw err;}
  },
  async put(key,body,options){
    await writeFile(resolve(root,key),body,{mode:0o600});
    await writeFile(resolve(root,key+'.json'),JSON.stringify(options.customMetadata),{mode:0o600});
  },
  async get(key){
    const meta=await this.head(key);
    return meta&&{...meta,body:Readable.toWeb(createReadStream(resolve(root,key)))};
  },
  async delete(key){await unlink(resolve(root,key+'.json'));await unlink(resolve(root,key));}
};
const staticFiles={async fetch(request){
  const path=new URL(request.url).pathname;
  if(!/^\/res\/(mp-(palm|joints|base|fast)\.bin|song-(holly|wish|pine|night)\.mp3)$/.test(path))return new Response(null,{status:404});
  const file=resolve(dir,'public'+path);
  const size=(await stat(file)).size;
  const audio=path.endsWith('.mp3');
  const headers=new Headers({'Content-Type':audio?'audio/mpeg':'application/octet-stream','Cache-Control':'public,max-age=86400','Accept-Ranges':'bytes'});
  let start=0,end=size-1,status=200;
  const range=request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
  if(range){
    start=Number(range[1]);if(range[2])end=Math.min(end,Number(range[2]));
    if(start>end)return new Response(null,{status:416});
    status=206;headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  }
  headers.set('Content-Length',end-start+1);
  return new Response(request.method==='HEAD'?null:Readable.toWeb(createReadStream(file,{start,end})),{status,headers});
}};
http.createServer(async(req,res)=>{
  try{
    const headers=new Headers(req.headers);
    headers.delete('cf-connecting-ip');
    if(process.env.TRUST_PROXY==='1'&&headers.has('x-real-ip'))headers.set('cf-connecting-ip',headers.get('x-real-ip'));
    const host=req.headers.host;
    const local=host==='127.0.0.1:'+port||host==='localhost:'+port;
    const url=(local?'http://':'https://')+host+req.url;
    const request=new Request(url,{method:req.method,headers,duplex:'half',body:req.method==='POST'?Readable.toWeb(req):undefined});
    const result=await app.fetch(request,{BUCKET:bucket,ASSETS:staticFiles});
    res.writeHead(result.status,Object.fromEntries(result.headers));
    if(result.body)Readable.fromWeb(result.body).on('error',()=>res.destroy()).pipe(res);else res.end();
  }catch{res.writeHead(500).end();}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
