$('expand').addEventListener('click',()=>setImmersive(true));
$('exit').addEventListener('click',()=>setImmersive(false));
$('pause').addEventListener('click',()=>setPaused(!paused));
if(gentler.addEventListener)gentler.addEventListener('change',event=>setPaused(event.matches));
else if(gentler.addListener)gentler.addListener(event=>setPaused(event.matches));

function sparkle(x,y) {
  if (paused) return;
  const flecks=[];
  for(let i=0;i<44;i++) {
    const a=random()*tau;
    flecks.push({x:Math.cos(a),y:Math.sin(a),speed:26+random()*94,alpha:.31+random()*.66,size:.62+random()*1.6});
  }
  bursts=bursts.slice(-5);
  bursts.push({x,y,flecks,start:clock});
}

canvas.addEventListener('pointerdown',event=>{
  if (!event.isPrimary || event.button!==0) return;
  drag={id:event.pointerId,origin:event.clientX,previous:event.clientX,moved:false};
  canvas.setPointerCapture(event.pointerId);velocity=0;
});
canvas.addEventListener('pointermove',event=>{
  if (event.pointerId!==drag?.id) return;
  if (!drag.moved && Math.abs(event.clientX-drag.origin)<4) return;
  drag.moved=true;
  const dx=event.clientX-drag.previous;
  view+=dx*.008;
  velocity=clamp(dx*.21,-2.3,2.3);
  drag.previous=event.clientX;
  redraw();
});
canvas.addEventListener('pointerup',event=>{
  if (event.pointerId!==drag?.id) return;
  if (!drag.moved) {const rect=canvas.getBoundingClientRect();sparkle(event.clientX-rect.left,event.clientY-rect.top);}
  drag=null;
});
for (const name of ['lostpointercapture','pointercancel']) canvas.addEventListener(name,event=>{if (drag?.id===event.pointerId) drag=null;});
canvas.addEventListener('keydown',event=>{
  if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
    event.preventDefault();view+=event.key==='ArrowLeft'?-.14:.14;redraw();
  }
  if (event.key==='Enter' || event.key===' ') {event.preventDefault();sparkle(center,tip+height*.42);}
});
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && !document.querySelector('dialog[open]') && document.body.classList.contains('immersive')) setImmersive(false);
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {cancelAnimationFrame(frame);frame=0;}
  else {lastFrame=performance.now();redraw();}
});

let spread=0,love=0,shape='tree',flight=null;
const R=randomizer(51224);
function valentine(a){
  return [.424*Math.sin(a)**3,-.0265*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))];
}
const destinations=new Float32Array(roseTotal*4);
for(let i=0;i<destinations.length;i+=4){
  const [x,y]=valentine(R()*tau), r=R()<.72?.947+R()*.114:Math.sqrt(R());
  const dust=R()<.12?.22:.044;
  destinations.set([R(),R(),x*r+(R()-.5)*dust,y*r+(R()-.5)*dust],i);
}
function setShape(next,instant=false){
  if(album.open) closePanel(album);
  if(shape===next && !instant)return;
  shape=next;
  refreshPresent();
  const s=+(next==='scatter'),l=+(next==='heart');
  flight={at:performance.now(),a:spread,b:love,s,l};
  if(instant || paused || gentler.matches){spread=s;love=l;flight=null;}
  for(const b of scene.querySelectorAll('[data-shape]'))b.setAttribute('aria-pressed',String(b.dataset.shape===shape));
  redraw();
}
function updateShape(now){
  if(!flight)return;
  const f=flight,u=paused?1:clamp((now-f.at)/1280,0,1), k=u*u*u*(10+u*(6*u-15));
  spread=(1-k)*f.a+k*f.s;love=(1-k)*f.b+k*f.l;
  if(u>=1)flight=null;
}
for(const b of scene.querySelectorAll('[data-shape]'))b.onclick=()=>setShape(b.dataset.shape);
function drawConstellation(){
  const active=spread+love;
  if(active<=0)return;
  const pulse=height*(1+.022*Math.sin(clock*2.4));
  if(love>.35){
    const alpha=(love-.35)/.65;
    ctx.save();
    ctx.translate(center,tip+.46*height);
    ctx.scale(pulse,pulse);
    ctx.beginPath();
    for(const [x,y] of heartPath)ctx.lineTo(x,y);
    ctx.closePath();ctx.lineJoin='round';
    ctx.strokeStyle=rgba(color,1);
    for(const [width,strength] of [[.085,.036],[.05,.062],[.025,.073],[.012,.09]]){
      ctx.globalAlpha=strength*alpha;ctx.lineWidth=width;ctx.stroke();
    }
    ctx.restore();
  }
  for(let i=0;i<100;i++){
    const k=i*4,t=clock*.61+roseData[i*6+4]*51;
    const x=(spread*(w*destinations[k]+height*.023*Math.cos(t))+love*(center+destinations[k+2]*pulse))/active;
    const y=(spread*(h*destinations[k+1]+height*.023*Math.sin(t*.75))+love*(tip+.46*height+destinations[k+3]*pulse))/active;
    const shine=Math.pow(.5+.5*Math.sin(t*3.3+i),5)*active*active;
    if(shine<.025)continue;
    const r=height*(.006+.018*shine);
    glow(glints[i%2],x,y,r*5,shine*.82);
    ctx.globalAlpha=shine*.85;ctx.fillStyle='#fff2d5';ctx.beginPath();
    ctx.moveTo(x-r,y);ctx.lineTo(x-1,y-1);ctx.lineTo(x,y-r*1.48);ctx.lineTo(x+1,y-1);
    ctx.lineTo(x+r,y);ctx.lineTo(x+1,y+1);ctx.lineTo(x,y+r*1.48);ctx.lineTo(x-1,y+1);ctx.fill();
  }
}
// Stable branch slots keep every ornament reachable even as the tree rotates.
const slots=[[0,.285],[-.128,.523],[.144,.626],[-.21,.802],[.03,.897],[.272,.875],[.065,.427],[-.042,.698]];
const fullSlots=[[0,.245],[-.071,.397],[.075,.405],[-.145,.562],[.007,.555],[.154,.584],
[-.176,.728],[-.011,.71],[.178,.743],[-.217,.896],[-.035,.92],[.211,.901]];
function ornament(i,n){
  const unit=height,compact=n>8,rest=1-spread-love;
  let [dx,dy]=(compact?fullSlots:slots)[i];
  if(n===1){dy=.524;dx=.016;}
  if(n===2){dy=i?.728:.41;dx=i?.119:-.06;}
  if(n===3){dy=[.327,.614,.793][i];}
  if(n===4 && i===3){dx=-.095;dy=.865;}
  if(n===5 && i===4){dx=.118;}
  if(n===9 && i===7)dy=.896;
  if(n===10 && i===9)dx=.02;
  if(n===11 && i===10)dx=.142;
  const phase=view*2.4+i*.37;
  const sx=center+unit*(dx+(compact?.019:.025+dy*.023)*Math.sin(phase));
  const sy=tip+unit*(dy+.011*Math.cos(phase*1.2));
  const small=mobile.matches;
  const w0=small?.09:.37,w1=small?.91:.94,rows=n<=5?2:n<=9?3:4;
  const row=i%rows,col=Math.floor(i/rows),cols=Math.ceil((n-row)/rows);
  const xx=(col+.5+(row%2?.16:-.16))/cols;
  const drift=clock*.52+i*2.35;
  const ax=w*(w0+(w1-w0)*xx)+unit*.025*Math.sin(drift);
  const ay=(small?Math.max(52,tip-.17*height):h*.07)+(row+.5+.17*Math.sin(i*2.48+1))*((small?base:h*.89)-(small?Math.max(52,tip-.17*height):h*.07))/rows+unit*.02*Math.cos(drift);
  // Equal arc length spacing around the lobes and point.
  const right=i%2===0, count=right?Math.ceil(n/2):Math.floor(n/2);
  const t=count===1?.395:.188+.625*Math.floor(i/2)/(count-1);
  const q=heartPath[Math.floor((right?t:2-t)*.5*heartPath.length)];
  const pulse=unit*(1+.022*Math.sin(clock*2.4));
  const hx=center+q[0]*pulse,hy=tip+.46*unit+q[1]*pulse;
  const size=clamp(unit*(compact?.109:n>5?.13:.16),small?31:38,86);
  return {x:rest*sx+spread*ax+love*hx,y:rest*sy+spread*ay+love*hy,
    size:size*(rest*(.95+.07*Math.cos(phase))+spread*(1.25+.24*Math.sin(drift))+love*1.04)};
}
const heartPath=(()=>{
  const pts=[];let prev=valentine(0);
  for(let j=1;j<=720;j++){
    const q=valentine(j*tau/720);
    if(Math.hypot(q[0]-prev[0],q[1]-prev[1])>.006){pts.push(q);prev=q;}
  }return pts;
})();
// The bell is a scattering of lit points on a transparent shell. Cache by tree colour.
const tones=[];
function chime(i){
  const n=i%3;
  if(tones[n]?.key===config.color)return tones[n].image;
  const tile=document.createElement('canvas');tile.width=tile.height=192;
  const g=tile.getContext('2d'),random=randomizer(8279+n);
  g.scale(2,2);g.translate(48,48);g.rotate([-.135,.125,-.052][n]);g.translate(-48,-47);
  const pearl=mix(color,[255,255,255],.79),shade=color.map(v=>Math.round(v*.25));
  const bell=new Path2D('M21 67 C28 59 29 55 30 43 C31 28 36 23 48 22 C60 23 65 28 66 43 C67 55 68 59 75 67 Q48 73 21 67 Z');
  const band=new Path2D('M25 61 Q47 67 71 61 M21 67 Q18 71 24 72 Q48 78 72 72 Q78 71 75 67');
  const hanging=new Path2D('M48 8V13 M43 22 C37 10 59 10 53 22 M42 75 C42 84 54 84 54 75');
  const aura=g.createRadialGradient(48,47,2,48,47,46);
  aura.addColorStop(0,rgba(color,.19));aura.addColorStop(1,rgba(color,0));
  g.fillStyle=aura;g.fillRect(0,0,96,96);
  const wash=g.createLinearGradient(26,20,69,63);
  wash.addColorStop(0,rgba(color,.44));wash.addColorStop(.45,rgba(shade,.5));wash.addColorStop(1,rgba(color,.16));
  g.fillStyle=wash;g.fill(bell);
  g.lineCap=g.lineJoin='round';
  for(const path of [bell,band,hanging]){
    g.lineWidth=4;g.strokeStyle=rgba(shade,.74);g.stroke(path);
    g.shadowColor=rgba(color,1);g.shadowBlur=9;
    g.lineWidth=2.8;g.strokeStyle=rgba(color,.96);g.stroke(path);
    g.shadowBlur=0;g.lineWidth=1.4;g.strokeStyle=rgba(pearl,.92);g.stroke(path);
    g.setLineDash([.2,3.2]);g.strokeStyle='white';g.lineWidth=2.1;g.stroke(path);g.setLineDash([]);
  }
  g.globalCompositeOperation='lighter';
  function point(x,y,r,a,pale){
    g.fillStyle=rgba(pale?pearl:color,a);g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  for(let j=0;j<380;j++){
    const u=random(),edge=17.4*Math.sqrt(Math.min(1,5*u)) + 8*Math.pow(u,6);
    const angle=random()*Math.PI,dx=Math.cos(angle);
    const x=48+edge*dx+(random()-.5)*3,y=22+u*44+Math.sin(angle)*2;
    const bright=Math.exp(-Math.pow((dx+.57)*4,2));
    const f=random();
    point(x,y,.27+f*.88,.17+.41*f+.31*bright,f>.57);
  }
  for(let j=0;j<88;j++){
    const t=random(),x=20+56*t,y=68+3*Math.sin(t*Math.PI);
    point(x,y+random()*4,.52+random()*.8,random()*.88+.11,true);
  }
  for(const [x,y,r] of [[36,32,7],[64,62,4.5],[48,13,3.4]]){
    g.fillStyle='#fff';g.beginPath();g.moveTo(x-r,y);g.lineTo(x-1,y-1);g.lineTo(x,y-r*1.45);g.lineTo(x+1,y-1);
    g.lineTo(x+r,y);g.lineTo(x+1,y+1);g.lineTo(x,y+r*1.45);g.lineTo(x-1,y+1);g.fill();
  }
  tones[n]={image:tile,key:config.color};return tile;
}
function paintChime(canvas,i){
  const c=canvas.getContext('2d');c.clearRect(0,0,192,192);c.drawImage(chime(i),0,0);
  canvas.dataset.color=config.color;
}
function chimeSize(size){return clamp(size*.67,34,55);}
function revealed(){return shape==='scatter' && spread>.72;}
function positionPhotos(){
  if(config.present)refreshPresent();
  const list=photoRail.children,visible=revealed();
  if(photoRail.classList.contains('revealed')!==visible){
    photoRail.classList.toggle('revealed',visible);
    for(let i=0;i<list.length;i++)list[i].setAttribute('aria-label',photoLabel(i,visible));
  }
  for(let i=0;i<list.length;i++){
    const {x,y,size}=ornament(i,list.length);
    const target=visible?size:Math.max(44,size*.87);
    if(!visible){
      const glyph=list[i].lastElementChild;
      if(glyph.dataset.color!==config.color)paintChime(glyph,i);
      glyph.style.transform='scale('+(chimeSize(size)/target).toFixed(3)+')';
    }
    list[i].style.transform='translate3d('+(x-40)+'px,'+(y-40)+'px,0) scale('+target/80+')';
  }
}
function stampPhotos(g){
  const n=config.photos.length;
  for(let i=0;i<n;i++){
    const {x,y,size}=ornament(i,n),d=chimeSize(size);
    g.drawImage(chime(i),x-d/2,y-d/2,d,d);
  }
}
window.addEventListener('winter-hand-open',()=>setShape('scatter'));
window.addEventListener('winter-hand-heart',()=>setShape('heart'));
window.addEventListener('winter-hand-close',()=>setShape('tree'));
window.addEventListener('winter-hand-pinch',e=>{
  const n=config.photos.length;
  if(!n){notify('这棵树还没有照片。');return;}
  if(!revealed()){if(shape!=='scatter')notify('请先张掌展开星空，再捏合放大照片。');return;}
  if(album.open){showPhoto(photoIndex+1);return;}
  let selected=0,best=Infinity;
  if(e.detail) for(let i=0;i<n;i++){
    const p=ornament(i,n),d=Math.hypot(p.x-w*e.detail.x,p.y-h*e.detail.y);
    if(d<best){selected=i;best=d;}
  }
  showPhoto(selected);
});
const photoRail = $('memories');
const player = $('player');
const album = $('album');
let playingSource='';
let photoIndex = 0;
