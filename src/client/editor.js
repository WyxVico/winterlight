// studio-begin
function persist() {
  try { const {name,message,letter,signature,avatar,photos,music,track,songName,present,...prefs}=config; localStorage.setItem(storageKey,JSON.stringify(prefs)); return true; } catch { return false; }
}

let converter;
function traditional(s){if(!converter)converter=OpenCC.Converter({from:'cn',to:'tw'});return converter(s);}
function updateText() {
  $('wish').textContent=traditional(config.message.trim());
  $('wish').hidden=!config.message.trim();
  $('recipient').textContent=address(config.name.trim());
  $('signoff').hidden=!(config.name.trim() || config.avatar);
  for (const id of ['portrait','avatar-preview']) {
    const img=$(id);
    img.hidden=!config.avatar;
    if (config.avatar && img.getAttribute('src')!==config.avatar) img.src=config.avatar;
    if (!config.avatar) img.removeAttribute('src');
  }
  $('remove').hidden=!config.avatar;
}

$('message').addEventListener('blur',()=>{config.message=traditional(config.message);$('message').value=config.message;updateText();});
function updateMailFields(){
  const used=!!config.letter.trim();
  $('signature-field').hidden=!used;
  $('letter-count').textContent=config.letter.length+' / 2000';
  $('mail-info').firstElementChild.textContent=tr(used?'拆开礼盒后先读信，再看圣诞树。':'不写信，拆开礼盒后直接播放动画。');
}
for(const id of ['letter','signature']){
  $(id).addEventListener('input',e=>{config[id]=e.target.value;updateMailFields();});
}
function syncControls() {
  $('letter').value=config.letter;$('signature').value=config.signature;
  updateMailFields();
  for (const key of ['color','background','quality','topper','name','effect']) $(key).value=config[key];
  $('message').value=config.message;
  $('theme').querySelector('span').textContent=tr(preset[config.theme].name);
  $('theme').setAttribute('aria-label',choose('切换风格，当前','Switch theme. Current theme: ') + tr(preset[config.theme].name));
  for (const button of document.querySelectorAll('[data-preset]')) button.setAttribute('aria-pressed',String(config.theme===button.dataset.preset));
  scene.dataset.theme=config.theme;
  updateText();
}

function applyPreset(theme) {
  const {color,background}=preset[theme];
  Object.assign(config,{theme,color,background});
  syncControls();updatePalette();resize();persist();
}

// studio-end
function setPaused(value) {
  paused=value;
  $('pause').setAttribute('aria-pressed',String(paused));
  const label=tr(paused?'播放动画':'暂停动画');
  $('pause').setAttribute('aria-label',label);$('pause').title=label;
  $('pause').querySelector('use').setAttribute('href',paused?'#i-play':'#i-pause');
  lastFrame=performance.now();
  if (!value) redraw();
}

function setImmersive(value) {
  document.body.classList.toggle('immersive',value);
  if (value) $('exit').focus(); else $('expand').focus();
}

function notify(message) {
  const status=$('toast');
  status.textContent=tr(message);status.hidden=false;
  clearTimeout(fadeTimer);
  fadeTimer=setTimeout(()=>{ status.hidden=true; },3200);
}

// studio-begin
async function resizePhoto(file) {
  if (!file.type.startsWith('image/') || file.size>22*1024*1024) throw new Error('请选择 22 MB 以内的图片。');
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    const thumb=document.createElement('canvas');
    thumb.width=thumb.height=256;
    const crop=Math.min(image.naturalWidth,image.naturalHeight);
    if (!crop) throw new Error('图片无法读取。');
    const paint=thumb.getContext('2d');
    paint.fillStyle='#10202d';paint.fillRect(0,0,256,256);
    paint.drawImage(image,(image.naturalWidth-crop)/2,(image.naturalHeight-crop)/2,crop,crop,0,0,256,256);
    return thumb.toDataURL('image/jpeg',.86);
  } finally { URL.revokeObjectURL(url); }
}

$('file').addEventListener('change', async event=>{
  const file=event.target.files[0];
  event.target.value='';
  if (!file) return;
  const status=$('editor-status');
  importBusy(1);$('upload').disabled=true;
  status.textContent=tr('正在读取图片…');
  try {
    config.avatar=await resizePhoto(file);
    updateText();
    status.textContent=tr('头像已添加，导出贺卡即可保留。');
  } catch (error) {
    status.textContent=tr(error.message.includes('22 MB')?error.message:'无法读取图片，请试试 JPG、PNG 或 WebP。');
  } finally { importBusy(-1);$('upload').disabled=false; }
});
$('upload').addEventListener('click',()=>$('file').click());
$('remove').addEventListener('click',()=>{
  config.avatar='';updateText();persist();$('editor-status').textContent=tr('头像已移除。');$('upload').focus();
});

$('effect').addEventListener('change',event=>{
  config.effect=event.target.value;
  roseData=makeRoseData();
  if(roseGL){
    const {gl,buffer}=roseGL;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,roseData,gl.STATIC_DRAW);
  }
  refreshSky();redraw();persist();
});
for (const key of ['name','message','color','topper','background','quality']) {
  $(key).addEventListener('input',event=>{
    config[key]=event.target.value;
    if(key==='message')defaultWish=false;
    if (key==='name' || key==='message') updateText();
    else if (key==='quality') resize();
    else if (key==='background') {refreshSky();redraw();}
    else {if(key==='color') updatePalette();redraw();}
    persist();
  });
}

$('edit').addEventListener('click',()=>{openPanel(editor);$('close').focus();});
$('close').addEventListener('click',()=>closePanel(editor));
$('done').addEventListener('click',()=>closePanel(editor));
editor.addEventListener('click',event=>{
  if (event.target===editor && event.clientX<editor.getBoundingClientRect().left) closePanel(editor);
});
$('theme').addEventListener('click',()=>applyPreset(config.theme==='ice'?'rose':'ice'));
for (const button of document.querySelectorAll('[data-preset]')) button.addEventListener('click',()=>applyPreset(button.dataset.preset));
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

function captureCover(){
  const poster=$('tree-poster');
  if(!ctx || w<2 || h<2) return poster.src;
  const previous=[spread,love];
  spread=love=0;
  try {
  render();
  const shot=document.createElement('canvas');
  shot.width=640;shot.height=800;
  const g=shot.getContext('2d');
  const cropHeight=height*1.28,cropWidth=cropHeight*.8;
  const left=center-cropWidth*.5,top=tip-height*.14;
  const scale=shot.height/cropHeight;
  g.setTransform(scale,0,0,scale,-left*scale,-top*scale);
  g.drawImage(canvas,0,0,w,h);
  if(roseGL && !roseLayer.hidden){
    g.globalCompositeOperation='screen';
    g.drawImage(roseLayer,0,0,w,h);
  }
  g.globalCompositeOperation='source-over';
  stampPhotos(g);
  return shot.toDataURL('image/jpeg',.86);
  } finally { [spread,love]=previous;redraw(); }
}
function exportCard(){
  const doc=new DOMParser().parseFromString(original,'text/html');
  const el=id=>doc.getElementById(id);
  const cardId=Date.now().toString(36)+Math.random().toString(36).slice(2,10);
  const details={...config,message:traditional(config.message),cardId};
  if(!details.letter.trim()){details.letter='';details.signature='';}
  el('card-data').textContent=JSON.stringify(details).replace(/</g,'\\u003c');
  el('wish').textContent=details.message;
  doc.documentElement.lang=choose('zh-CN','en');
  doc.title=choose('冬夜来信 · 你的圣诞礼物','Winterlight · Your Christmas Gift');
  el('recipient').textContent=address(config.name.trim());
  if(lang==='en')doc.querySelector('.static-note').textContent=tr(doc.querySelector('.static-note').textContent);
  el('signoff').hidden=!(config.name || config.avatar);
  if(config.avatar){el('portrait').src=config.avatar;el('portrait').hidden=false;}
  else{el('portrait').removeAttribute('src');el('portrait').hidden=true;}
  el('tree-poster').src=captureCover();
  el('scene').dataset.theme=config.theme; el('scene').style.setProperty('--accent',rgba(tint,1));
  // Export a dedicated playback page. Discard the authoring controls and their code.
  for(const node of doc.querySelectorAll('header,#author-style,#editor,#download-panel,#sharing,#qr-library,#theme,.hint,#opencc-source'))node.remove();
  doc.body.classList.add('viewer');
  const runtime=el('winter-runtime');
  runtime.textContent=runtime.textContent.replace(/^\/\/ studio-begin\r?\n[\s\S]*?^\/\/ studio-end\s*$/gm,'');
  if(runtime.textContent.includes('function exportCard('))throw Error('Playback build failed');
  const html=doc.documentElement.outerHTML;
  const at=html.indexOf('<script id="card-data"');
  if(at<0)throw new Error('Missing card data');
  const assets=Array.from(modelAssets.children).filter(n=>n.id.startsWith('mp-')||n.id==='song-'+config.track);
  return new Blob(['<!doctype html>\n',html.slice(0,at),'<div hidden id="mp-assets">',...assets.map(n=>n.outerHTML),'</div>',html.slice(at)],{type:'text/html;charset=utf-8'});
}
let downloadUrl;
$('save').onclick=async()=>{
  try {
    $('save').disabled=true;
    $('save').querySelector('span').textContent=tr('打包中…');
    const ids=['mp-palm','mp-joints','mp-base','mp-fast'];
    if(config.track)ids.push('song-'+config.track);
    try{await Promise.all(ids.map(loadEmbedded));}
    catch{notify('未能下载离线资源，请检查网络再试。');return;}
    finally{$('save').disabled=importing>0;$('save').querySelector('span').textContent=tr('导出贺卡');}
    if(config.track)await loadEmbedded('song-'+config.track);
    const blob=exportCard(),filename=choose('冬夜来信-圣诞贺卡.html','Winterlight-Christmas-Card.html');
    if (/iP(?:hone|ad|od)/i.test(navigator.userAgent) && typeof File==='function' && navigator.canShare){
      const file=new File([blob],filename,{type:'text/html'});
      if(navigator.canShare({files:[file]})){
        try{await navigator.share({files:[file],title:'冬夜来信'});return;}catch(error){if(error.name==='AbortError')return;}
      }
    }
    if(downloadUrl)URL.revokeObjectURL(downloadUrl);
    downloadUrl=URL.createObjectURL(blob);
    const link=$('download-file');link.href=downloadUrl;link.download=filename;
    openPanel($('download-panel'));link.click();
  }catch(error){notify('生成文件失败，请减少照片或缩短配乐后重试。');}
};
$('download-close').onclick=()=>closePanel($('download-panel'));
// Only the authoring page can create or revoke a link.
(()=>{
  const panel=$('sharing'),make=$('share-make'),note=$('share-status'),urlField=$('share-url');
  const origin=location.origin;
  const storeName='winterlight:issued:'+origin;
  const issued=new Map();
  let busy=false,revocations=[],imageUrl='';
  try{revocations=JSON.parse(localStorage.getItem(storeName)||'[]').filter(r=>r && /^[a-f0-9]{32}$/.test(r.id)&&/^[a-f0-9]{48}$/.test(r.token)&&Number.isFinite(r.at));}catch{}
  function say(message=''){note.hidden=!message;note.textContent=tr(message);}
  $('share-png').download=choose('冬夜来信-二维码.png','Winterlight-QR.png');
  function remember(){
    try{localStorage.setItem(storeName,JSON.stringify(revocations));}
    catch{say('当前浏览器不能保存撤销凭证。请在关闭网页前管理链接。');}
    list();
  }
  async function request(path,options){
    const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),120000);
    try{return await fetch(origin+'/api/cards'+path,{...options,signal:ac.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});}
    finally{clearTimeout(timer);}
  }
  function list(){
    const target=$('share-list');target.textContent='';
    $('share-history').hidden=!revocations.length;
    for(const entry of revocations){
      const row=document.createElement('div'),title=document.createElement('span'),btn=document.createElement('button');
      const current=urlField.value.includes('/c/'+entry.id+'#');
      title.textContent=new Date(entry.at).toLocaleString(choose('zh-CN','en-GB'),{hour12:false})+(current?choose(' · 当前',' · Current'):'');
      btn.type='button';btn.textContent=tr('撤销');row.append(title,btn);target.append(row);
      btn.onclick=async()=>{
        if(!confirm(tr('撤销这份贺卡？原链接和二维码会同时失效。')))return;
        btn.disabled=true;
        try{
          const res=await request('/'+entry.id,{method:'DELETE',headers:{'X-Revoke':entry.token}});
          if(res.status!==204&&res.status!==404)throw Error();
          issued.delete(entry.id);
          if(urlField.value.includes('/c/'+entry.id+'#'))reset();
          revocations=revocations.filter(r=>r.id!==entry.id);
          say('已撤销这份贺卡。');remember();
        }catch{btn.disabled=false;say('未能撤销，请检查网络后重试。');}
      };
    }
  }
  function drawQR(url){
    const qr=qrcode(0,'M');qr.addData(url,'Byte');qr.make();
    const n=qr.getModuleCount(),s=14,canvas=document.createElement('canvas');
    canvas.width=canvas.height=(n+8)*s;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#09121c';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*s,(y+4)*s,s,s);
    const png=canvas.toDataURL('image/png');
    $('share-qr').src=png;
    if(imageUrl)URL.revokeObjectURL(imageUrl);
    const bytes=Uint8Array.from(atob(png.split(',')[1]),c=>c.charCodeAt(0));
    imageUrl=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
    $('share-png').href=imageUrl;
  }
  function reset(){
    $('share-create').hidden=false;$('share-result').hidden=true;
    urlField.value='';$('share-qr').removeAttribute('src');$('share-png').removeAttribute('href');
    say();list();
  }
  function result(url){
    drawQR(url);urlField.value=url;
    $('share-create').hidden=true;$('share-result').hidden=false;
    say();list();if(panel.open)$('share-copy').focus({preventScroll:true});
  }
  const encode=value=>btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  function snapshot(){
    const data={...config,message:traditional(config.message)};
    if(!data.letter.trim())data.letter=data.signature='';
    return new TextEncoder().encode(JSON.stringify(data));
  }
  async function fingerprint(bytes){return encode(await crypto.subtle.digest('SHA-256',bytes));}
  $('share').onclick=async()=>{
    if(!busy)reset();
    openPanel(panel);
    if(!busy&&issued.size){
      const hash=await fingerprint(snapshot());
      for(const item of issued.values())if(!busy&&item.hash===hash){result(item.url);break;}
    }
  };
  $('share-close').onclick=()=>closePanel(panel);
  $('share-png').onclick=()=>{
    say('如果没有自动下载，手机可长按上方二维码保存，电脑可右键另存图片。');
  };
  urlField.onclick=()=>urlField.select();
  $('share-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(urlField.value);say('链接已复制，粘贴到微信就能发送。');}
    catch{
      urlField.focus();urlField.select();urlField.setSelectionRange(0,urlField.value.length);
      let ok=false;try{ok=document.execCommand('copy');}catch{}
      say(ok?'链接已复制，粘贴到微信就能发送。':'请长按已选中的链接复制。');
    }
  };
  make.onclick=async()=>{
    if(busy||importing)return;
    if(!window.isSecureContext||!window.crypto?.subtle){say('这个浏览器无法加密贺卡。请用新版浏览器打开 HTTPS 工坊，或导出 HTML。');return;}
    busy=true;make.disabled=true;make.textContent=tr('正在加密…');say();
    try{
      const bytes=snapshot();
      if(bytes.length+28>48*1024*1024){say('贺卡太大，请减少照片或缩短配乐。');return;}
      const key=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
      const secret=await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);
      const hash=await fingerprint(bytes);
      const body=new Blob([iv,await crypto.subtle.encrypt({name:'AES-GCM',iv},secret,bytes)],{type:'application/octet-stream'});
      make.textContent=tr('正在生成链接…');
      const response=await request('',{method:'POST',body});
      if(response.status===413){say('文件过大，请减少照片或缩短配乐。');return;}
      if(response.status===429){say('短时间生成次数太多，请稍后再试。');return;}
      if(response.status!==201)throw Error();
      const {id,token}=await response.json();
      if(!/^[a-f0-9]{32}$/.test(id)||!/^[a-f0-9]{48}$/.test(token))throw Error();
      const url=origin+'/c/'+id+'#'+encode(key);
      issued.set(id,{hash,url});
      revocations.unshift({id,token,at:Date.now()});
      result(url);remember();
    }catch{say('未能连接分享服务。请检查网络后再试，仍可导出 HTML 文件。');}
    finally{make.disabled=busy=false;make.textContent=tr('生成链接和二维码');}
  };
})();
// studio-end
