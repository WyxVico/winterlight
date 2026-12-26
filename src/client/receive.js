
(async()=>{'use strict';
// Only a fragment key can authenticate and decrypt this snapshot.
async function receiveLetter(){
  const id=location.pathname.split('/')[2];
  const keyText=location.hash.match(/^#([A-Za-z0-9_-]{43})(?:$|[?&#])/);
  const hint=document.getElementById('sealed-message');
  const chinese=/^zh/i.test(navigator.language);
  if(chinese){
    document.documentElement.lang='zh-CN';
    document.title='冬夜来信 · 你的圣诞礼物';
    hint.textContent='正在收取冬夜来信…';
    document.getElementById('sealed-retry').textContent='重新打开';
  }
  function fail(message,en){hint.textContent=chinese?message:en;return null;}
  if(!keyText)return fail('链接不完整，请从微信重新打开原链接，或识别原二维码。','This link is incomplete. Open the original link or scan the QR code.');
  if(!window.crypto?.subtle)return fail('当前浏览器无法解密贺卡。请复制完整链接，用 Safari 或 Chrome 打开。','Copy the full link and open it in Safari or Chrome to read this card.');
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),90000);
  let data;
  try{
    const response=await fetch('/api/cards/'+id,{credentials:'omit',cache:'no-store',signal:controller.signal});
    if(response.status===404)return fail('这份贺卡已撤销或不存在。','This card has been revoked or no longer exists.');
    if(!response.ok || !response.headers.get('content-type')?.startsWith('application/octet-stream'))throw Error();
    data=await response.arrayBuffer();
  }catch{return fail('暂时没能收到贺卡。请检查网络，稍后再试。','Check your connection and try again.');}
  finally{clearTimeout(timeout);}
  try{
    const raw=atob(keyText[1].replace(/-/g,'+').replace(/_/g,'/')+'=');
    const key=await crypto.subtle.importKey('raw',Uint8Array.from(raw,c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt']);
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(data,0,12)},key,new Uint8Array(data,12));
    const details=JSON.parse(new TextDecoder().decode(plain));
    if(!details||typeof details!=='object'||typeof details.message!=='string')throw Error();
    details.cardId=id;
    return details;
  }catch{return fail('贺卡未能解密，请使用完整的原链接或二维码。','Unable to decrypt the card. Use the full link or the original QR code.');}
}
const letterData=await receiveLetter();
if(!letterData){document.getElementById('sealed-retry').hidden=false;return;}

// Load the camera engine only on demand. HTML exports get local copies.
const inFlight=new Map();
function loadEmbedded(id){
  if(inFlight.has(id))return inFlight.get(id);
  const task=(async()=>{
    const song=id.startsWith('song-');
    const node=modelAssets.querySelector('#'+id);
    if(node && !node.textContent.startsWith('/'))return;
    const url=song?node.textContent:'/res/'+id+'.bin';
    const response=await fetch(url);
    if(!response.ok||response.headers.get('content-type')?.includes('html'))throw Error('Missing asset');
    const raw=new Uint8Array(await response.arrayBuffer());
    if(raw.length<1000||(!song&&(raw[0]!==31||raw[1]!==139)))throw Error('Invalid asset');
    let s='';
    for(let i=0;i<raw.length;i+=16384)s+=String.fromCharCode(...raw.subarray(i,i+16384));
    const el=node||document.createElement('script');
    el.id=id;el.type='application/octet-stream';el.textContent=(song?'data:audio/mpeg;base64,':'')+btoa(s);
    if(!node)modelAssets.append(el);
  })().finally(()=>inFlight.delete(id));
  inFlight.set(id,task);return task;
}

{{player}}document.body.classList.add('received');$('sealed').remove();
})().catch(()=>{document.getElementById('sealed-message').textContent=/^zh/i.test(navigator.language)?'加载失败，请重新打开贺卡。':'Unable to load this card. Please reopen it.';document.getElementById('sealed-retry').hidden=false;});
