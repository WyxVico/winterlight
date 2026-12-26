// studio-begin
const library=$('song-library'), listen=$('listen');
let customMusic=config.music,customTitle=config.music?config.songName:'';
let importing = 0;
let songRequest = 0;
function importBusy(change) {
  importing += change;
  $('save').disabled = importing > 0;
  $('share').disabled = importing > 0;
}
// studio-end
function photoLabel(i,visible){
  return visible?choose('放大第 '+(i+1)+' 张照片','Enlarge photo '+(i+1)):tr('点亮铃铛，展开星空照片');
}
function syncMedia() {
  photoRail.replaceChildren();
  photoRail.classList.toggle('revealed',revealed());
  config.photos.forEach((url,index) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'keepsake';
    tile.setAttribute('aria-label',photoLabel(index,revealed()));
    const img = document.createElement('img');
    img.src=url; img.alt='';
    const bell=document.createElement('canvas');bell.className='chime';bell.width=bell.height=192;
    paintChime(bell,index);
    tile.append(img,bell);
    tile.addEventListener('click',()=>{if(revealed())showPhoto(index);else setShape('scatter');});
    photoRail.append(tile);
  });
  redraw();
// studio-begin
  $('photo-info').textContent = config.photos.length ? choose('已挂上 '+config.photos.length+' / 12 张。点铃铛展开星空，再点照片放大。',config.photos.length+' / 12 photos. Tap a bell, then a photo to enlarge it.') : tr('最多 12 张。照片藏在粒子铃铛里，展开星空后才能查看。');
  $('clear-photos').hidden=!config.photos.length;
// studio-end
  syncSong();
}
function syncSong(){
  // A previously shared card may refer to a retired recording.
  const recording=config.track && modelAssets.querySelector('#song-'+config.track);
  if(config.track && !recording){config.track='';if(!config.music)config.songName='';}
  const current=config.track || (config.music?'custom':'');
  $('music-toggle').hidden=!current;
// studio-begin
  library.querySelector('[value="custom"]').hidden=!customMusic;
  library.value=current;
  $('clear-music').hidden=!current&&!customMusic;
  listen.disabled=!current;
  $('music-info').textContent=current==='custom' ? config.songName : current?choose('已选「'+library.selectedOptions[0].textContent+'」，可离线循环播放。','Your track will loop, even offline.'):tr('内置 4 首纯音乐，也可上传 12 MB 以内的音频。');
// studio-end
  const ref=config.track||config.music||'';
  if(playingSource===ref)return;
  player.pause();playingSource=ref;
  if(ref)player.src=config.track?recording.textContent:config.music;
  else player.removeAttribute('src');
  player.load();syncPlayback();
}
// studio-begin
library.onchange=()=>{
  ++songRequest;
  const restart=!player.paused, key=library.value;
  config.track=key==='custom'?'':key;
  config.music=key==='custom'?customMusic:'';
  config.songName=key==='custom'?customTitle:key?library.selectedOptions[0].textContent:'';
  syncSong();if(restart && key)playSong();
};
// studio-end
function openPanel(panel) {
  if (panel.open) return;
  if (typeof panel.showModal==='function') panel.showModal();
  else panel.setAttribute('open','');
}
function closePanel(panel) {
  if (typeof panel.close==='function' && panel.open) panel.close();
  else panel.removeAttribute('open');
}
function showPhoto(i) {
  if (!config.photos.length || !revealed()) return;
  photoIndex=(i+config.photos.length)%config.photos.length;
  $('album-image').src=config.photos[photoIndex];
  $('album-count').textContent=(photoIndex+1)+' / '+config.photos.length;
  $('album-next').hidden=config.photos.length<2;
  openPanel(album);
}
$('album-close').onclick=()=>closePanel(album);
$('album-next').onclick=()=>showPhoto(photoIndex+1);
album.addEventListener('click',e=>{if (e.target===album) closePanel(album);});
// studio-begin
async function readPicture(file) {
  if (file.size>22*1024*1024) throw new Error('每张照片须小于 22 MB。');
  const src=URL.createObjectURL(file);
  try {
    const image=new Image();
    await new Promise((ok,fail)=>{image.onload=ok;image.onerror=()=>fail(new Error('照片无法读取，请试试 JPG 或 PNG。'));image.src=src;});
    const scale=Math.min(1,1100/Math.max(image.width,image.height));
    const thumb=document.createElement('canvas');
    thumb.width=Math.max(1,Math.round(image.width*scale));thumb.height=Math.max(1,Math.round(image.height*scale));
    const paint=thumb.getContext('2d');
    paint.fillStyle='#19151b';paint.fillRect(0,0,thumb.width,thumb.height);paint.drawImage(image,0,0,thumb.width,thumb.height);
    return thumb.toDataURL('image/jpeg',.83);
  } finally {URL.revokeObjectURL(src);}
}
$('photo-file').onchange=async e=>{
  const files=Array.from(e.target.files); e.target.value='';
  if (!files.length) return;
  const available=12-config.photos.length;
  if (!available) {notify('已有 12 张照片，可先清空再选。');return;}
  importBusy(1); $('photo-file').disabled=$('clear-photos').disabled=true;
  try {
    for(const file of files.slice(0,available)) config.photos.push(await readPicture(file));
    if(files.length>available) notify('贺卡最多保留 12 张照片。');
    setShape('tree');
  } catch(error){notify(error.message);}
  finally {syncMedia();importBusy(-1);$('photo-file').disabled=$('clear-photos').disabled=false;}
};
$('clear-photos').onclick=()=>{config.photos=[];syncMedia();};
function readData(file) {
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('无法读取音乐文件。'));reader.readAsDataURL(file);});
}
$('music-file').onchange=async e=>{
  const file=e.target.files[0]; e.target.value=''; if(!file) return;
  const request=++songRequest;
  const types={mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',ogg:'audio/ogg'};
  const type=types[file.name.split('.').pop().toLowerCase()] || file.type;
  if (!type.startsWith('audio/') || !player.canPlayType(type)) {notify('此设备无法播放这种格式，请选择 MP3。');return;}
  if (file.size>12*1024*1024) {notify('请选择 12 MB 以内的音乐。');return;}
  importBusy(1);
  try {
    const data=await readData(new Blob([file],{type}));
    if(request===songRequest) {config.track='';customMusic=config.music=data;customTitle=config.songName=file.name;syncSong();notify('配乐已添加，点「试听」即可播放。');}
  } catch(error){notify(error.message);}
  finally{importBusy(-1);}
};
$('clear-music').onclick=()=>{++songRequest;customTitle=customMusic=config.track=config.music=config.songName='';syncSong();};
listen.onclick=()=>toggleMusic();
// studio-end
function playSong(){if(playingSource)player.play().catch(e=>{if(e.name!=='AbortError')notify('请点「播放配乐」开始播放。');});}
function toggleMusic(){if(player.paused)playSong();else player.pause();}
$('music-toggle').onclick=toggleMusic;
function syncPlayback(){
// studio-begin
  listen.textContent=tr(player.paused?'试听':'暂停');
// studio-end
  $('music-toggle').textContent=tr(player.paused?'播放配乐':'暂停配乐');
  $('mail-music').textContent=tr(player.paused?'播放配乐':'暂停配乐');
  $('music-toggle').setAttribute('aria-pressed',String(!player.paused));
}
for(const event of ['pause','play','emptied'])player.addEventListener(event,syncPlayback);
player.addEventListener('error',()=>{if(playingSource)notify('这首音乐在当前设备上无法解码，请试试 MP3。');});
syncMedia();
// Keep the surprise independent of both the photo ornaments and the opening parcel.
const underTree=$('tree-present'),presentPanel=$('present-panel');
const presentCover=underTree.querySelector('.present-bow'),presentBody=underTree.querySelector('.present-cube');
let paintedColor='',openTimer=0,presentPreview=false;
function paintParcel(){
  if(paintedColor===config.color)return;
  paintedColor=config.color;
  const light=rgba(mix(color,[255,247,255],.67),1);
  const pearl=rgba(mix(color,[255,255,255],.9),1);
  const pure=rgba(color,1),mid=rgba(color.map(v=>Math.round(255*(v/255)**2.4)),1);
  const dark=rgba(mix(color.map(v=>Math.round(255*(v/255)**3)),[12,9,24],.57),1);
  const deep=rgba(mix(color,[12,7,26],.87),1);
  for(const sheet of [presentBody,presentCover]){
    const g=sheet.getContext('2d');g.setTransform(3,0,0,3,0,0);g.clearRect(0,0,120,120);
    function gloss(x,y,u,v,...colors){
      const fill=g.createLinearGradient(x,y,u,v);
      colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c));return fill;
    }
    function panel(path,fill,stroke=light,pen=.9){
      const p=new Path2D(path);g.fillStyle=fill;g.fill(p);g.lineWidth=pen;g.strokeStyle=stroke;g.stroke(p);
    }
    const silk=gloss(35,50,51,50,mid,light,'#fff',pearl,light,mid);
    if(sheet===presentBody){
      // Faces meet along the same foreshortened front edge as the lid.
      panel('M18 54L75 61V109L18 99Z',gloss(20,53,68,105,dark,mid,pure,mid,dark));
      panel('M75 61L103 50V95L75 109Z',gloss(75,51,102,96,mid,dark,deep,dark));
      panel('M37 57L51 59V105L37 102Z',silk,pearl,.7);
      panel('M86 56L94 54V100L86 104Z',gloss(86,70,94,70,mid,pearl,pure,mid),pure,.6);
      panel('M18 56L75 61L103 50V60L75 74L18 66Z','#160a254f','transparent');
      const r=randomizer(1212);
      for(let j=0;j<190;j++){
        const x=21+51*r(),y=67+26*r()+(x-21)*.15;
        g.fillStyle=rgba([255,255,255],r()*.68);g.fillRect(x,y,.4+r()*.9,1);
      }
    }else{
      panel('M14 43L44 33L106 39L76 52Z',gloss(10,31,91,52,pearl,pure,light,pure),pearl);
      panel('M14 43L76 52V68L14 58Z',gloss(17,54,79,55,mid,pure,light,mid,dark));
      panel('M76 52L106 39V54L76 68Z',gloss(75,42,107,59,light,mid,dark,mid));
      panel('M36 46L52 48V64L36 61Z',silk,pearl);
      panel('M36 46L66 35L80 36L52 48Z',pearl);
      panel('M27 39L36 36L96 44L86 48Z',light);
      panel('M86 48L96 44V59L86 64Z',gloss(86,49,96,49,mid,light,pearl,pure));
      for(const flip of [-1,1]){
        g.save();g.translate(58,39);g.scale(flip,1);g.rotate(flip*.09);
        panel('M0 0C5 -18 22 -39 34 -27C48 -12 24 0 0 0Z',gloss(6,-4,31,-29,dark,pure,pearl,'#fff',mid),pearl,1.45);
        panel('M5 -2C21 -24 37 -24 32 -16Q29 -9 5 -2Z',gloss(16,-18,24,-3,dark,mid,pure,light),light);
        panel('M0 -4Q14 -8 22 9L14 8L11 14Q9 4 0 1Z',gloss(1,0,19,8,light,mid,pearl,pure),pearl,.85);
        g.restore();
      }
      panel('M51 32 Q58 28 65 32 L64 44 Q58 47 51 43Z',gloss(51,33,65,42,pure,pearl,'#fff',mid));
      g.fillStyle='white';
      for(const [x,y,r] of [[26,21,5.2],[76,52,6],[95,35,3.8],[47,41,3]]){
        g.save();g.translate(x,y);g.scale(r,r);g.beginPath();g.moveTo(0,-1.45);g.lineTo(.15,-.15);g.lineTo(1,0);g.lineTo(.15,.15);g.lineTo(0,1.45);g.lineTo(-.15,.15);g.lineTo(-1,0);g.lineTo(-.15,-.15);g.fill();g.restore();
      }
    }
  }
}
function placePresent(){
  const valid=!!config.present;
  underTree.hidden=!valid||shape!=='tree';
  if(!valid)return;
  const narrow=mobile.matches,caption=scene.querySelector('.letter');
  const side=clamp(Math.round(height*.178),54,narrow?78:104);
  const floor=narrow?Math.min(h-62,caption.offsetTop-6):h-72;
  base=Math.min(base,Math.max(.4*h,floor-side*.91));
  height=Math.min(height,Math.max(76,base-Math.min(h*.105,83)));
  const offCenter=narrow&&base+side*.86>floor;
  const left=offCenter?Math.min(w-side*.62,center+height*.39):center;
  const top=offCenter?Math.max(side*.5,floor-side*.5):base+side*.37;
  Object.assign(underTree.style,{width:side+'px',height:side+'px',left:left+'px',top:top+'px'});
  paintParcel();
}
function refreshPresent(){
  if(!config.present||shape!=='tree'){
    clearTimeout(openTimer);openTimer=0;
    underTree.classList.remove('untying');
    underTree.hidden=true;
  }else if(!underTree.hidden || spread+love<.03){
    underTree.hidden=false;paintParcel();
  }
}
function showPresent(preview=false){
  if(!config.present||presentPanel.open)return;
  presentPreview=preview;
  const item=config.present;
  presentPanel.classList.toggle('long-present',item.name.length>24);
  $('present-image').src=item.image;
  $('present-caption').textContent=item.name;
  $('present-back').textContent=tr(preview?'返回定制':'收好礼物');
  presentPanel.style.setProperty('--present-color',rgba(mix(color,[255,255,255],.65),1));
  openPanel(presentPanel);presentPanel.scrollTop=0;
  $('present-close').focus({preventScroll:true});
}
function resetPresent(){
  underTree.classList.remove('untying');
  $('present-image').removeAttribute('src');$('present-caption').textContent='';
  const target=presentPreview?$('present-preview'):underTree;
  if(target&&!target.hidden)target.focus({preventScroll:true});
}
function hidePresent(){
  closePanel(presentPanel);
  if(typeof presentPanel.close!=='function')resetPresent();
}
presentPanel.addEventListener('close',resetPresent);
$('present-close').onclick=$('present-back').onclick=hidePresent;
presentPanel.addEventListener('click',e=>{if(e.target===presentPanel)hidePresent();});
underTree.onclick=()=>{
  if(openTimer||!config.present||shape!=='tree'||!$('card-opening').hidden)return;
  if(gentler.matches){showPresent();return;}
  underTree.classList.add('untying');
  openTimer=setTimeout(()=>{
    openTimer=0;
    if(!editor?.open && !album.open && !$('sharing')?.open && $('card-opening').hidden && shape==='tree')showPresent();
    else underTree.classList.remove('untying');
  },430);
};
if(window.ResizeObserver){
  new ResizeObserver(()=>{if(config.present&&mobile.matches)resize();}).observe(scene.querySelector('.letter'));
}
// studio-begin
const enableGift=$('present-enabled'),giftField=$('present-name'),giftFile=$('present-file');
let presentData='',giftJob=0,giftLoading=false;
function giftNotice(text,warn=false){
  $('present-status').textContent=tr(text);
  $('present-status').classList.toggle('warn',warn);
}
function applyPresent(){
  const active=enableGift.checked,name=giftField.value.trim(),before=!!config.present;
  config.present=active&&name&&presentData&&!giftLoading?{name,image:presentData}:null;
  $('present-fields').hidden=!active;
  $('present-description').hidden=active;
  $('present-preview').hidden=!config.present;
  $('present-clear').hidden=!presentData;
  $('present-thumb').hidden=!presentData;
  if(presentData&&$('present-thumb').getAttribute('src')!==presentData)$('present-thumb').src=presentData;
  if(!presentData)$('present-thumb').removeAttribute('src');
  $('present-pick').textContent=tr(presentData?'更换图片':'添加礼物图片');
  giftNotice(giftLoading?'正在处理图片…':config.present?'礼物已放到树下，收件人点开礼盒才能看到。':presentData?'再填写礼物名称就准备好了。':'请添加礼物照片，避免露出地址或订单号。');
  if(before!==!!config.present){if(config.present)setShape('tree',true);resize();}
  refreshPresent();
}
function validatePresent(event){
  if(!enableGift.checked||config.present)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(!editor.open)openPanel(editor);
  const missing=giftField.value.trim()?giftFile:giftField;
  $('present-setup').scrollIntoView({block:'center'});
  missing.focus({preventScroll:true});
  giftNotice(giftLoading?'请等图片处理完成。':'请补全礼物名称和图片，或关闭「送一份礼物」。',true);
}
for(const id of ['save','share','done','opening-replay'])$(id).addEventListener('click',validatePresent,true);
enableGift.onchange=()=>{
  if(!enableGift.checked){giftJob++;giftLoading=false;}
  applyPresent();
  if(enableGift.checked)$('present-setup').scrollIntoView({block:'nearest'});
};
giftField.oninput=applyPresent;
$('present-preview').onclick=()=>showPresent(true);
$('present-clear').onclick=()=>{giftJob++;giftLoading=false;presentData='';applyPresent();giftFile.focus();};
giftFile.onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const job=++giftJob;
  giftLoading=true;importBusy(1);applyPresent();
  let error='';
  try{
    if(!file.type.startsWith('image/'))throw Error('请选择一张商品图片。');
    const src=await readPicture(file);
    if(src.length>=2600000)throw Error('这张图片太大，请换一张试试。');
    if(job===giftJob)presentData=src;
  }catch(err){error=err.message;}
  finally{
    importBusy(-1);
    if(job===giftJob){
      giftLoading=false;applyPresent();
      if(error)giftNotice(tr(error)+(presentData?tr(' 仍保留原图。'):''),true);
    }
  }
};
// studio-end
