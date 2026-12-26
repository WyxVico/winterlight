
'use strict';

const $ = id => document.getElementById(id);
const scene = $('scene');
const canvas = $('scene-canvas');
const ctx = canvas.getContext('2d', {alpha:false});
const sky = document.createElement('canvas');
const skyCtx = sky.getContext('2d', {alpha:false});
const editor = $('editor');
const modelAssets=$('mp-assets');
modelAssets.remove();
// studio-begin
const original = '<!doctype html>\n' + document.documentElement.outerHTML;
// studio-end
const mobile = matchMedia('(max-width:680px)');
const gentler = matchMedia('(prefers-reduced-motion:reduce)');
const preset = {
  ice:{name:'冰蓝极光', color:'#91dfff', background:'aurora', topper:'heart'},
  rose:{name:'玫瑰星尘', color:'#ff99c9', background:'rose', topper:'heart'}
};
const defaults = {photos:[], music:'', songName:'', theme:'rose', name:'', letter:'', signature:'', message:'願你今冬有光，歲歲有暖。', avatar:'', quality:'auto', color:preset.rose.color, background:preset.rose.background, topper:preset.rose.topper};
const photoFormat = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const levels = {low:[1900,470,42,1,30], medium:[3900,775,72,1.3,45], high:[6800,1150,115,1.75,60]};
const backdrops = {
  aurora:{top:'#070e23', middle:'#15354b', bottom:'#0d2636', glimmer:[117,226,237], hills:['#193440','#101f30','#0c1928']},
  rose:{top:'#060408', middle:'#100b15', bottom:'#140d18', glimmer:[239,157,211], hills:['#17101c','#130e19','#100b15']},
  midnight:{top:'#050815', middle:'#17223a', bottom:'#11172c', glimmer:[163,186,239], hills:['#202b41','#161f34','#0d1426']}
};

const hasKey=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
function readConfig(source) {
  if (!source || typeof source !== 'object') return {};
  const clean = {};
  for (const [key, limit] of [['name',24],['message',88],['letter',2000],['signature',36]]) {
    if (typeof source[key] === 'string') clean[key] = source[key].slice(0,limit);
  }
  if (hasKey(preset,source.theme)) clean.theme = source.theme;
  if (source.effect==='galaxy'||source.effect==='classic') clean.effect=source.effect;
  if (hasKey(backdrops,source.background)) clean.background = source.background;
  if (source.topper === 'star' || source.topper === 'heart') clean.topper = source.topper;
  if (source.quality === 'auto' || hasKey(levels,source.quality)) clean.quality = source.quality;
  if (typeof source.color === 'string' && /^#[a-f0-9]{6}$/i.test(source.color)) clean.color = source.color;
  if (typeof source.avatar === 'string' && source.avatar.length < 260000 && photoFormat.test(source.avatar)) clean.avatar = source.avatar;
  if(Array.isArray(source.photos)) clean.photos=source.photos.filter(p=>typeof p==='string' && p.length<2600000 && photoFormat.test(p)).slice(0,12);
  if(typeof source.music==='string' && source.music.length<17000000 && /^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(source.music)) clean.music=source.music;
  if(typeof source.songName==='string') clean.songName=source.songName.slice(0,255);
  if(['night','wish','holly','pine'].includes(source.track))clean.track=source.track;
  const item=source.present;
  if(item && typeof item.name==='string' && item.name.trim() && typeof item.image==='string' &&
     item.image.length<2600000 && photoFormat.test(item.image)){
    clean.present={name:item.name.trim().slice(0,80),image:item.image};
  }
  return clean;
}

function parse(data) {
  try { return JSON.parse(data) || {}; } catch { return {}; }
}

const seed = parse($('card-data').textContent);
const storageKey = 'winterlight:' + (typeof seed.cardId === 'string' ? seed.cardId.slice(0,64) : 'studio-v2');
let saved;
try { saved = parse(localStorage.getItem(storageKey)); } catch { saved = {}; }
const seedConfig = readConfig(seed);
const savedConfig = readConfig(saved);
// Personal fields always come from the file itself, never from browser storage,
// so customizing one person's card cannot leak into another person's file.
delete savedConfig.photos; delete savedConfig.music; delete savedConfig.track; delete savedConfig.songName; delete savedConfig.name; delete savedConfig.message; delete savedConfig.avatar;
delete savedConfig.letter;delete savedConfig.signature;delete savedConfig.present;
const config = seed.cardId
  ? {...defaults, ...savedConfig, ...seedConfig}
  : {...defaults, ...seedConfig, ...savedConfig};
// Cards sent before the cinema option keep their original appearance.
config.effect=seed.cardId?(seedConfig.effect||'classic'):(config.effect||'galaxy');
if (!seed.cardId && window.location?.search.includes('style=rose') && config.theme!=='rose') {
  Object.assign(config,{theme:'rose',color:preset.rose.color,background:'rose',topper:'heart'});
}
const rgba = (color, alpha) => `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
const mix = (from,to,amount) => from.map((value,i) => Math.round(value+(to[i]-value)*amount));
const clamp = (value,min,max) => Math.min(max,Math.max(value,min));
const tau = Math.PI*2;
const fract = value => value-Math.floor(value);

function randomizer(seedValue) {
  let value = seedValue;
  return () => {
    value = (Math.imul(1664525,value)+1013904223) >>> 0;
    return value/4294967296;
  };
}

const random = randomizer(18651225);
const snow = [];
const stars = [];
const ground = [];
const heart = [];

for (let i=0;i<745;i++) stars.push([random(),random(),random(),random()]);
for (let i=0;i<levels.high[2];i++) snow.push([random(),random(),random(),random()]);
for (let i=0;i<365;i++) ground.push([random()*tau,Math.pow(random(),.7),random(),random()]);
for (let i=0;i<275;i++) {
  const a = random()*tau;
  const r = .36+.69*Math.sqrt(random());
  heart.push([16*Math.pow(Math.sin(a),3)*r,-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*r,random(),random()]);
}

let w=1,h=1,dpr=1,center=0,tip=0,height=1,base=0;
let detail=levels.medium;
// Bind interface copy once, before any personal fields are filled.
const strings={
  "粒子圣诞贺卡": "Interactive Christmas card",
  "缀满星尘与螺旋光带的爱心圣诞树": "A heart-topped tree wrapped in starlight",
  "粒子圣诞树，可左右拖动或使用方向键旋转": "Christmas tree. Drag or use the arrow keys to rotate.",
  "切换粒子造型": "Change the shape",
  "圣诞树": "Tree",
  "星空": "Stars",
  "爱心": "Heart",
  "手势摄像头": "Gesture camera",
  "前置摄像头预览": "Front camera preview",
  "关闭手势摄像头": "Turn off camera",
  "正在打开摄像头…": "Opening the camera…",
  "重试": "Retry",
  "张掌散开 · 握拳成树": "Open palm for stars · Fist for tree",
  "三指爱心 · 捏合看照片": "Three fingers for a heart · Pinch for photos",
  "打开圣诞礼盒": "Open your Christmas gift",
  "轻触打开礼盒": "Tap to unwrap",
  "圣诞来信": "A Christmas letter",
  "信件正文": "Letter",
  "看圣诞树": "See the tree",
  "播放配乐": "Play music",
  "暂停配乐": "Pause music",
  "跳过片头": "Skip intro",
  "静态预览 · 请在浏览器打开网页链接，或用支持 JavaScript 的 HTML 查看器打开文件。": "Still preview. Open the link in a browser or use an HTML viewer that supports JavaScript.",
  "场景控制": "Playback controls",
  "手势": "Gestures",
  "暂停动画": "Pause animation",
  "播放动画": "Play animation",
  "沉浸观看": "Immersive view",
  "退出沉浸": "Exit immersive view",
  "贺卡相册": "Photo album",
  "放大的贺卡照片": "Full-size photo",
  "下一张": "Next",
  "收起照片": "Close",
  "打开树下的礼物": "Open the gift under the tree",
  "拆开礼物": "Unwrap",
  "收起礼物": "Close gift",
  "送給你的禮物": "A gift for you",
  "礼物照片": "Gift photo",
  "回到圣诞树": "Back to the tree",
  "收好礼物": "Back to the tree",
  "手势停留片刻": "Hold still for a moment",
  "把手放入画面": "Show your hand",
  "张掌 · 星光散开": "Open palm · Stars",
  "握拳 · 聚成树": "Fist · Tree",
  "三指 · 爱心": "Three fingers · Heart",
  "捏合 · 放大照片": "Pinch · View photo",
  "先张掌展开星空": "Open your palm to reveal photos",
  "这棵树没有照片": "No photos in this tree",
  "当前浏览器不支持相机，请用新版 Chrome 或 Edge 打开。": "Camera access is unavailable. Try the latest Chrome or Edge.",
  "浏览器要求安全连接，请用 HTTPS 网址或在电脑上双击贺卡打开。": "Use an HTTPS link or open the card file on your computer for camera access.",
  "正在打开相机…": "Opening the camera…",
  "正在加载本地识别…": "Loading on-device tracking…",
  "相机画面读取失败，请关闭其他视频应用后重试。": "Close other video apps and try the camera again.",
  "相机未授权，请在浏览器中允许相机访问。": "Allow camera access in your browser.",
  "未找到摄像头，请检查连接。": "No camera found. Check the connection.",
  "摄像头可能被占用，请关闭其他视频应用后重试。": "Camera busy. Close other video apps and retry.",
  "相机打开失败，请检查系统相机权限。": "Check your device’s camera permissions.",
  "文件缺少手势模型，请重新下载完整贺卡。": "Gesture files missing. Download the full card again.",
  "浏览器无法运行本地模型，请使用新版 Chrome 或 Edge，并允许 WebAssembly。": "Tracking requires WebAssembly. Try the latest Chrome or Edge.",
  "正在切换到兼容模式…": "Switching to compatibility mode…",
  "正在启动兼容模式…": "Starting compatibility mode…",
  "正在切换到通用模式…": "Switching to standard mode…",
  "点亮铃铛，展开星空照片": "Tap the bell to reveal photos",
  "这棵树还没有照片。": "This tree has no photos yet.",
  "请先张掌展开星空，再捏合放大照片。": "Open your palm for stars, then pinch to view a photo.",
  "请点「播放配乐」开始播放。": "Tap Play music to start.",
  "这首音乐在当前设备上无法解码，请试试 MP3。": "This device cannot play the track. Try an MP3."
};
// studio-begin
Object.assign(strings,{
  "冬夜来信": "Winterlight",
  "分享链接和二维码": "Share a link or QR code",
  "分享": "Share",
  "导出贺卡": "Download",
  "定制我的树": "Customize",
  "关闭定制": "Close editor",
  "风格": "Theme",
  "动画效果": "Animation",
  "星河光纱": "Starlight Veil",
  "经典光带": "Classic Ribbon",
  "冰蓝极光": "Ice Aurora",
  "玫瑰星尘": "Rose Stardust",
  "名字": "To",
  "写下想送给谁": "Recipient’s name",
  "祝福": "Greeting",
  "写一句冬日祝福": "Write a winter wish",
  "写一封信（可选）": "Personal letter (optional)",
  "想在打开礼盒后，对收信人说些什么？": "What would you like them to read when they open the gift?",
  "不写信，拆开礼盒后直接播放动画。": "Leave this blank to go straight to the animation.",
  "拆开礼盒后先读信，再看圣诞树。": "Your letter appears before the tree.",
  "落款（可选）": "Signature (optional)",
  "写下你的名字": "Your name",
  "头像": "Profile photo",
  "头像预览": "Profile photo preview",
  "选择图片": "Choose photo",
  "移除": "Remove",
  "选择头像图片": "Choose a profile photo",
  "树的颜色": "Tree color",
  "树顶": "Tree topper",
  "星星": "Star",
  "背景": "Background",
  "极光雪夜": "Northern lights",
  "玫瑰夜空": "Rose sky",
  "纯净星空": "Midnight",
  "画质": "Quality",
  "自动": "Auto",
  "省电": "Battery saver",
  "均衡": "Balanced",
  "高清": "High",
  "送一份礼物": "Add a gift",
  "在树下藏一份礼物，拆开后才能看到图片和名称。": "Hide a gift under the tree. Its photo and name appear when unwrapped.",
  "礼物名称": "Gift name",
  "比如，给你的第一条羊绒围巾": "A cashmere scarf, just for you",
  "礼物图片预览": "Gift preview",
  "选择礼物图片": "Choose a gift photo",
  "添加礼物图片": "Add gift photo",
  "移除图片": "Remove photo",
  "建议用商品照片，避免露出地址或订单号。": "Choose a photo without addresses or order numbers.",
  "预览拆开后的礼物": "Preview the unwrapped gift",
  "更换图片": "Change photo",
  "正在处理图片…": "Processing photo…",
  "礼物已放到树下，收件人点开礼盒才能看到。": "Your gift is under the tree. Tap the box to reveal it.",
  "再填写礼物名称就准备好了。": "Add a name to finish your gift.",
  "请添加礼物照片，避免露出地址或订单号。": "Add a photo without addresses or order numbers.",
  "请等图片处理完成。": "Please wait for the photo to finish processing.",
  "请补全礼物名称和图片，或关闭「送一份礼物」。": "Add the gift name and photo or switch off Add a gift.",
  "请选择一张商品图片。": "Choose an image of your gift.",
  "这张图片太大，请换一张试试。": "This image is too large. Try a smaller one.",
  " 仍保留原图。": " Your previous image is still selected.",
  "返回定制": "Back to editor",
  "贺卡照片": "Tree photos",
  "添加照片": "Add photos",
  "清空照片": "Clear photos",
  "背景音乐": "Soundtrack",
  "不配乐": "No music",
  "平安夜 · 柔弦钢琴": "Silent Night · Piano & strings",
  "祝你圣诞快乐 · 圆舞曲": "We Wish You a Merry Christmas · Waltz",
  "装饰大厅 · 铃音钢琴": "Deck the Halls · Bells & piano",
  "圣诞树 · 冬夜钢琴": "O Christmas Tree · Piano",
  "我的音乐": "My music",
  "试听": "Listen",
  "暂停": "Pause",
  "上传音乐": "Upload audio",
  "移除配乐": "Remove music",
  "从拆礼盒开始预览": "Preview from the beginning",
  "照片和音乐在本机处理。导出 HTML 可把它们和祝福一起保存。": "Photos and music stay on this device until you create a link. Download the HTML to keep an offline copy.",
  "完成定制": "Done",
  "拖动旋转 · 点击点亮星尘": "Drag to rotate · Tap for stardust",
  "切换风格": "Switch theme",
  "收好这封冬夜来信": "Keep your Christmas card",
  "照片和配乐会保存在 HTML 文件里。微信附件可能只显示封面。手机上可用支持 JavaScript 的 HTML 查看器打开，或在浏览器打开已发布的网页链接。": "The HTML file includes your photos and music. Some messaging apps only show the cover. Open the file in a browser that supports JavaScript or send the share link.",
  "保存 HTML 文件": "Save HTML file",
  "完成": "Done",
  "打包中…": "Preparing…",
  "未能下载离线资源，请检查网络再试。": "Check your connection and retry the offline download.",
  "生成文件失败，请减少照片或缩短配乐后重试。": "Couldn’t create the file. Try fewer photos or a shorter track.",
  "请选择 22 MB 以内的图片。": "Choose an image up to 22 MB.",
  "图片无法读取。": "Unable to read this image.",
  "正在读取图片…": "Reading image…",
  "头像已添加，导出贺卡即可保留。": "Profile photo added. Download the card to keep it.",
  "无法读取图片，请试试 JPG、PNG 或 WebP。": "Try a JPG, PNG, or WebP image.",
  "头像已移除。": "Profile photo removed.",
  "每张照片须小于 22 MB。": "Each photo must be under 22 MB.",
  "照片无法读取，请试试 JPG 或 PNG。": "Couldn’t read the photo. Try JPG or PNG.",
  "已有 12 张照片，可先清空再选。": "All 12 slots are full. Clear photos to start again.",
  "贺卡最多保留 12 张照片。": "You can add up to 12 photos.",
  "最多 12 张。照片藏在粒子铃铛里，展开星空后才能查看。": "Hide up to 12 photos in the bells. Switch to Stars to reveal them.",
  "内置 4 首纯音乐，也可上传 12 MB 以内的音频。": "Choose from four tracks or upload audio up to 12 MB.",
  "无法读取音乐文件。": "Unable to read the audio file.",
  "此设备无法播放这种格式，请选择 MP3。": "Unsupported format. Try an MP3.",
  "请选择 12 MB 以内的音乐。": "Choose an audio file up to 12 MB.",
  "配乐已添加，点「试听」即可播放。": "Soundtrack added. Tap Listen to preview it.",
  "分享这份礼物": "Share your gift",
  "关闭分享": "Close sharing",
  "生成后，把链接或二维码发到微信。朋友点开礼盒就能读信、看动画，不能修改贺卡。": "Send a link or QR code. Your recipient can open the gift and watch the animation, but can’t edit the card.",
  "点击生成才会加密上传当前贺卡，包括信、礼物名称和图片、照片及配乐。拿到链接或二维码的人都能查看，请只发给想分享的人。": "Creating a link encrypts and uploads the letter, gift details, photos and music. Anyone with the link or QR code can view the card. Share it privately.",
  "生成链接和二维码": "Create link & QR code",
  "这张圣诞贺卡的微信分享二维码": "QR code for this Christmas card",
  "长按保存图片，或用微信扫一扫": "Scan to open or press and hold to save",
  "贺卡链接": "Card link",
  "复制链接": "Copy link",
  "保存二维码": "Save QR code",
  "链接保留生成时的内容。修改贺卡后，请重新生成。": "This link holds a snapshot. Create a new one after editing.",
  "管理这台设备生成的链接": "Manage links created on this device",
  "撤销后，链接和二维码都将失效。已经保存的副本不受影响。清除浏览器数据会丢失撤销凭证。": "Revoking disables the link and QR code. Saved copies still work. Clearing browser data removes your ability to revoke links.",
  "当前浏览器不能保存撤销凭证。请在关闭网页前管理链接。": "Manage links before closing this page. This browser can’t save revocation details.",
  "撤销": "Revoke",
  "撤销这份贺卡？原链接和二维码会同时失效。": "Revoke this card? Its link and QR code will stop working.",
  "已撤销这份贺卡。": "Card revoked.",
  "未能撤销，请检查网络后重试。": "Couldn’t revoke the card. Check your connection and try again.",
  "如果没有自动下载，手机可长按上方二维码保存，电脑可右键另存图片。": "If the download didn’t start, press and hold or right-click the QR code to save it.",
  "链接已复制，粘贴到微信就能发送。": "Link copied. Paste it into your message.",
  "请长按已选中的链接复制。": "Press and hold the selected link to copy it.",
  "这个浏览器无法加密贺卡。请用新版浏览器打开 HTTPS 工坊，或导出 HTML。": "Encryption is unavailable. Open the HTTPS site in a recent browser or download the HTML.",
  "正在加密…": "Encrypting…",
  "贺卡太大，请减少照片或缩短配乐。": "Card too large. Try fewer photos or a shorter track.",
  "正在生成链接…": "Creating link…",
  "文件过大，请减少照片或缩短配乐。": "File too large. Try fewer photos or a shorter track.",
  "短时间生成次数太多，请稍后再试。": "Too many requests. Try again shortly.",
  "未能连接分享服务。请检查网络后再试，仍可导出 HTML 文件。": "Couldn’t connect. Try again later or download the HTML file."
});
// studio-end
const languageKey='winterlight:studio-language:'+document.documentElement.lang;
const validLang=v=>v==='zh'||v==='en';
const browserLang=/^zh/i.test(navigator.language||'zh')?'zh':'en';
let lang=validLang(seed.lang)?seed.lang:browserLang;
if(editor){
  lang=document.documentElement.lang==='en'?'en':'zh';
  try{
    const requested=new URLSearchParams(location.search).get('lang');
    const pick=validLang(requested)?requested:localStorage.getItem(languageKey);
    if(validLang(pick))lang=pick;
  }catch{}
}
const tr=zh=>lang==='en'&&Object.prototype.hasOwnProperty.call(strings,zh)?strings[zh]:zh;
const choose=(zh,en)=>lang==='en'?en:zh;
const greeting=()=>choose('願你今冬有光，歲歲有暖。','May your winter glow with warmth and wonder.');
const address=name=>name?choose('致 ','To ')+name:'';
const bindings=[];
for(const el of document.body.querySelectorAll('*:not(script):not(style):not(svg):not(path)')){
  if(el.closest('#wish,#recipient,#mail-text,#mail-from,#mail-to,#present-caption,script,style'))continue;
  for(const node of el.childNodes){
    if(node.nodeType!==3||el.tagName==='TEXTAREA')continue;
    const zh=node.data.trim();
    if(zh&&Object.prototype.hasOwnProperty.call(strings,zh))bindings.push(()=>{node.data=tr(zh);});
  }
  for(const attr of ['aria-label','alt','title','placeholder']){
    const zh=el.getAttribute(attr);
    if(zh&&Object.prototype.hasOwnProperty.call(strings,zh))bindings.push(()=>el.setAttribute(attr,tr(zh)));
  }
}
let defaultWish=editor && config.message===defaults.message;
function localizeCard(){
  config.lang=lang;
  if(defaultWish)config.message=greeting();
  document.documentElement.lang=choose('zh-CN','en');
  document.title=editor?choose('冬夜来信 · 粒子圣诞树','Winterlight · Christmas Card Studio'):choose('冬夜来信 · 你的圣诞礼物','Winterlight · Your Christmas Gift');
  document.querySelector('meta[name=description]').content=choose('一棵会发光的粒子圣诞树。写下祝福，装饰你自己的冬夜贺卡。','Create a glowing Christmas tree with your own letter, photos and music.');
  for(const bind of bindings)bind();
  for(const b of document.querySelectorAll('[data-language]')){
    b.querySelector('span').textContent=choose('EN','中文');
    b.setAttribute('aria-label',choose('Switch to English','切换到中文'));
    b.title=b.getAttribute('aria-label');
  }
  $('recipient').textContent=address(config.name.trim());
  $('mail-to').textContent=address(config.name.trim());
  $('wish').textContent=config.message;
  $('wish').hidden=!config.message.trim();
}
localizeCard();
function toggleLanguage(){
  lang=choose('en','zh');
  localizeCard();
// studio-begin
  try{localStorage.setItem(languageKey,lang);}catch{}
  syncControls();
  applyPresent();
  $('editor-status').textContent=tr('照片和音乐在本机处理。导出 HTML 可把它们和祝福一起保存。');
  $('share-png').download=choose('冬夜来信-二维码.png','Winterlight-QR.png');
// studio-end
  syncMedia();syncPlayback();setPaused(paused);
  $('toast').hidden=true;
  resize();
  document.dispatchEvent(new Event('winterlanguage'));
}
for(const b of document.querySelectorAll('[data-language]'))b.onclick=toggleLanguage;
