// Starlight Veil. Model space is measured in tree heights, +z faces the viewer.
// Only the camera and twinkle phases change per frame. Both renderers use the same mesh.
const cinemaLength=6870;
let cinemaTime=cinemaLength,cinemaTick=null;
const sat=t=>clamp(t,0,1);
function smooth(a,b,t){const u=sat((t-a)/(b-a));return u*u*(3-2*u);}
const blend=(a,b,k)=>a+(b-a)*k;
const violet=[173,142,255],gold=[255,199,123],azure=[106,175,255],milk=[255,246,255];
const skirts=[.098,.186,.282,.391,.516,.659,.816,.98];
// Curved seams flare out from a narrow shoulder. A travelling ripple lifts the hem.
function mantle(k,u,a) {
  const end=skirts[k],b=a+(1-u)*(.62+.1*Math.sin(k*2));
  const sweep=Math.sin(3*b+k*.96),fold=Math.cos(7*b-k*.23);
  const r=(.009+.438*end)*(.055+.945*u**1.13)*(1+(.034*sweep+.017*fold)*u);
  const y=end-(.098+.309*end)*(1-u)**1.48+u*(.012+.04*end)*(.74*sweep+.22*fold-.38);
  return [r*Math.cos(b),y,r*Math.sin(b)];
}
function garland(t,a=0){
  const b=4.12*tau*t+.31+a,r=.013+.425*t;
  return [Math.cos(b)*r,.028+t*.934+.014*Math.sin(3*b)*t,Math.sin(b)*r];
}
function makeCrystalCloud(){
  const rand=randomizer(912541),data=new Float32Array(roseTotal*6);
  for(let i=0,j=0;i<roseTotal;i++,j+=6){
    const q=rand(),k=Math.floor(rand()**.564*skirts.length),end=skirts[k];
    const a=tau*rand(),cloud=rand()+rand()+rand()-1.5;
    let pt,kind;
    if(q<.79){
      const edge=q<.22,thread=q>.35&&q<.68;
      // Coherent strands follow the same twisting surface as the dust.
      const theta=thread?Math.floor(a*8)/8+.009*cloud:a;
      const u=edge?1-.11*rand()**2:rand()**.88;
      pt=mantle(k,u,theta);
      const jitter=(edge?.011:.022)*(.34+end);
      pt[1]+=jitter*cloud;pt[0]+=(rand()-.5)*jitter;pt[2]+=(rand()-.5)*jitter;
      kind=edge?(rand()<.24?2:1):rand()<.21?3:0;
    }else if(q<.94){
      const t=rand()**.78;
      pt=garland(t,(rand()-.5)*.083);
      pt[1]+=cloud*(.009+.026*t);
      kind=rand()<.25?2:1;
    }else{
      const y=.04+rand()**.73*.971,r=(.1+.4*rand())*y;
      pt=[Math.cos(a)*r,y,Math.sin(a)*r];kind=0;
    }
    data[j]=pt[0];data[j+1]=Math.max(0,pt[1]);data[j+2]=pt[2];
    data[j+3]=kind;data[j+4]=rand();data[j+5]=rand();
  }
  return data;
}

// A narrow stellar nursery behind the tree, cached at the target resolution.
function paintGalaxy(g){
  const rand=randomizer(9342),ice=config.background==='aurora',rose=config.background==='rose';
  const cold=ice?[87,179,227]:[90,123,239],warm=rose?[235,107,169]:[170,142,255];
  const fog=(x,y,r,c,a)=>{
    g.fillStyle=radial(g,x,y,r,c,a);
    g.fillRect(x-r,y-r,2*r,2*r);
  };
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  g.fillStyle=rose?'#07040d':'#030614';g.fillRect(0,0,w,h);
  g.globalCompositeOperation='lighter';
  fog(center,base-height*.44,height*.76,rose?[105,30,76]:[18,76,126],.18);
  fog(center,base,height*.68,cold,.083);
  if(ice){g.globalAlpha=.58;paintCurtain(g,w,h);g.globalAlpha=1;}
  const px=mobile.matches?3400:6900,scale=clamp(height/560,.65,1.45);
  const pick=[cold,violet,warm,azure,milk,gold];
  // Clustered stars, with a few transparent knots of nebula crossing the Milky Way.
  for(let n=0;n<97;n++){
    const f=rand(),x=f*w;
    const offset=(x-center)/Math.max(.75*w,.86*height);
    const y=tip+height*(.49-1.09*offset*offset-.34*offset+.051*Math.sin(19*f)+(rand()-.5)*.109);
    const col=pick[n%4],width=(.018+.091*rand())*height;
    fog(x,y,width*1.45,col,.012+rand()*.045);
    for(let j=0;j<5;j++)fog(x+(rand()-.5)*width,y+(rand()-.5)*width,width*(.15+.45*rand()),col,.012+rand()*.069);
    for(let j=0;j<px/97;j++){
      const xx=x+(rand()+rand()-1)*width*1.21,yy=y+(rand()+rand()-1)*width;
      const v=rand()**6,r=(.2+1.24*v)*scale;
      g.fillStyle=rgba(pick[j%6],.19+rand()*.5);
      g.fillRect(xx,yy,r,r);
      if(v>.87)fog(xx,yy,r*6,col,.23);
    }
  }
  for(let i=0;i<stars.length;i++){
    const [u,v,f,q]=stars[i],x=u*w,y=v*h,r=(.36+1.58*q**8)*scale;
    g.fillStyle=rgba(milk,.12+f*.66);g.fillRect(x,y,r,r);
    if(q>.959){fog(x,y,r*5,pick[i%5],.39);fog(x,y,r*1.42,milk,.82);}
  }
  g.globalCompositeOperation='source-over';
}

// A diffraction star is drawn once per tint. Draw calls reuse the small textures.
function cutStar(col){
  const el=document.createElement('canvas');el.width=el.height=192;
  const g=el.getContext('2d');g.translate(96,96);
  g.globalCompositeOperation='lighter';
  for(const [r,a,c] of [[92,.154,col],[42,.4,col],[17,.89,col],[9,1,milk]]){
    g.fillStyle=radial(g,0,0,r,c,a);g.fillRect(-r,-r,r*2,r*2);
  }
  for(let i=0;i<12;i++){
    const r=i%3===0?94:i%2===0?54:38;
    const grad=g.createLinearGradient(0,0,r,0);
    grad.addColorStop(0,rgba(milk,.96));grad.addColorStop(.14,rgba(col,.56));grad.addColorStop(1,rgba(col,0));
    g.fillStyle=grad;
    g.beginPath();g.moveTo(0,-3);g.quadraticCurveTo(9,-.85,r,-.42);g.lineTo(r,.42);g.quadraticCurveTo(9,.85,0,3);g.fill();
    g.rotate(tau/12);
  }
  return el;
}
let starAtlas,atlasColor,cloudColors;
function refreshStarlight(){
  if(atlasColor===config.color)return;
  atlasColor=config.color;
  const palette=[color,mix(color,milk,.56),[255,172,75],[65,159,255],[155,94,255],[255,220,169]];
  starAtlas=palette.map(cutStar);
  cloudColors=palette.map(c=>rgba(mix(c,milk,.28),1));
}
const crystalRnd=randomizer(512997);
const hemLines=skirts.map((end,i)=>Array.from({length:97},(_,j)=>mantle(i,1,tau*j/96)));
// Precompute the translucent folds and the bright warp threads between seams.
const warpLines=skirts.map((end,k)=>Array.from({length:36},(_,n)=>{
  const theta=tau*n/36+k*.431;
  return Array.from({length:13},(_,i)=>mantle(k,.15+i*.85/12,theta));
}));
const garlandLine=Array.from({length:301},(_,j)=>garland(j/300));
const lampCloud=Array.from({length:148},(_,i)=>{
  const k=Math.floor(crystalRnd()**.67*8),a=tau*crystalRnd();
  const pt=i%4===0?garland(crystalRnd()):mantle(k,i%3===0?1:.25+crystalRnd()*.75,a);
  return {pt,phase:crystalRnd()*tau,freq:1.2+crystalRnd()*1.5,size:crystalRnd(),color:i%6};
});
const orbitDust=Array.from({length:2150},()=>[crystalRnd()*tau,crystalRnd(),crystalRnd(),crystalRnd()]);
function galaxyCamera(ms){
  const land=smooth(4670,6550,ms),pull=smooth(4300,6640,ms);
  const rollIn=smooth(850,2510,ms),push=smooth(2600,4380,ms);
  const disk=Math.min(w*.973,h*1.12),up=smooth(2210,5190,ms);
  const fly=blend(Math.max(w*1.23,h*1.59),disk,rollIn);
  const zoom=blend(fly,Math.min(h*2.53,w*2.57),push);
  const size=height*(zoom/height)**(1-pull);
  const roll=(-.145*Math.sin(rollIn*Math.PI)+.057*Math.sin(push*Math.PI))*(1-pull);
  const turn=view-2.2*(1-smooth(1100,6370,ms));
  const track=blend(.79,.58,smooth(3600,5020,ms));
  return {x:blend(w*.5,center,land),y:blend(.5*h+track*size*up,base,land),
    size,rise:up,slope:.038+.475*rollIn-.432*push,
    c:Math.cos(roll),s:Math.sin(roll),cos:Math.cos(turn),sin:Math.sin(turn),land,
    shine:smooth(5460,6300,ms)*(1-smooth(6300,6870,ms))};
}
// Same pinhole squeeze, pitch and roll as the vertex shader.
function worldPoint(cam,x,y,z){
  const a=cam.size*x/(1-z*.35),b=cam.size*((y-1)*cam.rise+z*cam.slope);
  projected.x=cam.x+cam.c*a-cam.s*b;
  projected.y=cam.y+cam.s*a+cam.c*b;
  projected.z=z;
  return projected;
}
function treePoint(cam,p){
  return worldPoint(cam,p[0]*cam.cos+p[2]*cam.sin,p[1],p[2]*cam.cos-p[0]*cam.sin);
}
function drawCrystalCPU(cam){
  const show=smooth(0,.14,cam.rise);if(show<=0)return;
  const count=detail===levels.low?2750:detail===levels.medium?4950:8300;
  const scale=clamp(cam.size/450,.74,2.8);
  const duty=1-spread-love,pulse=height*(1+.022*Math.sin(clock*2.4));
  for(let i=0;i<count;i++){
    const j=i*6,dx=roseData[j],dz=roseData[j+2],kind=roseData[j+3],seed=roseData[j+4],v=roseData[j+5]**4;
    const {x,y,z}=worldPoint(cam,dx*cam.cos+dz*cam.sin,roseData[j+1],dz*cam.cos-dx*cam.sin);
    let px=x,py=y;
    if(duty<1){
      const k=i*4,t=clock*.61+seed*51;
      px=x*duty+spread*(destinations[k]*w+height*.023*Math.cos(t))+love*(center+pulse*destinations[k+2]);
      py=y*duty+spread*(destinations[k+1]*h+height*.023*Math.sin(.75*t))+love*(tip+height*.46+pulse*destinations[k+3]);
    }
    const r=(.65+1.42*v)*scale,amp=show*(.45+v*.46+.21*Math.sin(clock*2+seed*51))*(1-love*.48)*(.86+.49*roseData[j+1]);
    if(kind>=2){glow(glints[i%4],px,py,r*12,amp*(kind===2?.52:.26));continue;}
    ctx.globalAlpha=sat(amp*(.94+z+(kind===1?.42:0)));ctx.fillStyle=cloudColors[i%6];
    ctx.fillRect(px,py,r,r);
  }
}
function diffraction(x,y,d,alpha,index=0,rotation=0){
  if(alpha<.01||d<1||x<-d||x>w+d||y<-d||y>h+d)return;
  ctx.save();ctx.translate(x,y);ctx.rotate(rotation);
  glow(starAtlas[index],0,0,d,alpha);
  ctx.restore();
}
function beam(x,y,r,a){
  ctx.save();ctx.translate(x,y);ctx.scale(1,.018);
  glow(glints[3],0,0,r*2,a);ctx.restore();
}
// Accretion disc. The rings and the tree share a vanishing point and ground plane.
function luminousDisk(cam,ms){
  const appear=smooth(260,1010,ms),settle=smooth(2680,4090,ms);
  if(appear<=0)return;
  const size=cam.size,q=blend(.016,1,1-(1-appear)**3),thin=1-.74*settle;
  const radii=[.344,.447,.553,.659,.74];
  const count=detail===levels.low||roseEconomy?720:mobile.matches?1250:2150;
  const exposure=appear*(1-.46*settle);
  ctx.save();ctx.translate(cam.x,cam.y);ctx.rotate(Math.atan2(cam.s,cam.c));
  ctx.scale(1,Math.max(.046,cam.slope*.8));
  glow(glints[0],0,0,size*q*1.44,.55*appear);
  ctx.restore();
  for(let j=0;j<radii.length;j++){
    const r=radii[j]*q;
    ctx.beginPath();
    for(let i=0;i<=128;i++){
      const a=tau*i/128;
      const {x,y}=worldPoint(cam,Math.cos(a)*r,1,Math.sin(a)*r);
      ctx.lineTo(x,y);
    }
    const power=exposure*[1,.76,.48,.31,.18][j];
    ctx.strokeStyle=cloudColors[[1,5,3,4,1][j]];
    for(let i=0;i<3;i++){
      ctx.globalAlpha=power*[.063,.19,.71][i];
      ctx.lineWidth=Math.max(.52,size*thin*[.023,.008,.0022][i]);ctx.stroke();
    }
  }
  const rotate=clock*.086+2.26*smooth(0,4930,ms);
  const zoom=clamp(size/520,.73,2.6);
  for(let i=0;i<count;i++){
    const [u,v,s,k]=orbitDust[i],j=i%5;
    const a=u+rotate*(1-j*.105);
    const r=q*(radii[j]+(v-.5)*(.015+.16*k**3)*(.65+.4*Math.sin(a*3+j)**2));
    const {x,y}=worldPoint(cam,Math.cos(a)*r,1,Math.sin(a)*r);
    const yy=y+(s-.5)*size*.016*(.24+v*v);
    if(x<-18||x>w+18||yy<-18||yy>h+18)continue;
    const pulse=.69+.31*Math.sin(3*clock+u*7);
    const d=zoom*(.28+k*k*1.45);
    ctx.globalAlpha=exposure*pulse*(.32+.65*v);
    ctx.fillStyle=cloudColors[i%6];ctx.fillRect(x,yy,d,d);
    if(i%17===0)diffraction(x,yy,(.012+s*.034)*size,exposure*pulse,i%6,a*.16);
  }
  const power=appear*(1-.76*settle);
  beam(cam.x,cam.y,Math.max(w,h)*.88,power);
  diffraction(cam.x,cam.y,Math.min(size*.45,height*.86),power,5,.2);
}
// A curved thread is split into small overlapping runs so the bright side can turn away.
function thread(cam,line,opacity,width,id){
  const n=line.length-1,step=n===96?12:6;
  for(let j=0;j<n;j+=step){
    const mid=treePoint(cam,line[j+(step>>1)]);
    const face=sat(.53+.48*mid.z/Math.max(.02,Math.hypot(line[j+(step>>1)][0],line[j+(step>>1)][2])));
    const light=(.12+.87*face)*opacity*(.69+.31*Math.sin(j*.13+clock*1.8+id));
    if(light<.014)continue;
    ctx.beginPath();
    for(let i=j;i<=j+step;i++){const {x,y}=treePoint(cam,line[i]);ctx.lineTo(x,y);}
    const tone=id===8?(j%30===0?1:0):(id+j/step)%4;
    ctx.strokeStyle=cloudColors[tone];
    ctx.globalAlpha=light*.069;ctx.lineWidth=width*5;ctx.stroke();
    ctx.globalAlpha=light*.20;ctx.lineWidth=width*1.55;ctx.stroke();
    ctx.globalAlpha=light*.84;ctx.lineWidth=Math.max(.52,width*.26);ctx.stroke();
  }
}
function drawVeils(cam){
  const u=smooth(.04,.33,cam.rise);
  if(u<=0)return;
  const size=cam.size;
  ctx.lineJoin='round';ctx.lineCap='round';
  const simple=detail===levels.low||roseEconomy;
  for(let k=0;k<skirts.length;k++){
    const length=skirts[k];
    thread(cam,hemLines[k],u*.81,size*(.002+.005*length),k);
    const lines=warpLines[k];
    for(let n=0;n<lines.length;n+=simple?3:1){
      const p=treePoint(cam,lines[n][12]);
      const power=sat(.34+p.z/length*1.64);
      if(power<.03)continue;
      const strength=u*power*(.078+.233*(.5+.5*Math.sin(n*9.4+k+clock*.77)));
      ctx.strokeStyle=cloudColors[(n+k)%5];
      ctx.beginPath();
      for(let i=0;i<13;i++){
        const {x,y}=treePoint(cam,lines[n][i]);
        ctx.lineTo(x,y);
      }
      ctx.globalAlpha=strength*.095;ctx.lineWidth=size*.016;ctx.stroke();
      ctx.globalAlpha=strength;ctx.lineWidth=Math.max(.54,size*.00118);
      ctx.stroke();
    }
  }
  thread(cam,garlandLine,u*.96,size*.013,8);
  // Separate bright, prismatic points flash one at a time along the moving seams.
  for(const p of lampCloud){
    const pt=treePoint(cam,p.pt);
    const face=sat(.5+pt.z/(.03+p.pt[1]*.76));
    const blink=(.5+.5*Math.cos(clock*p.freq+p.phase+cam.rise*8))**7;
    const d=(.032+.14*p.size**2)*size*(.76+.63*blink);
    const a=u*(.19+.81*face)*(.46+.51*blink+.18*cam.shine);
    if(a>.27)glow(starAtlas[p.color],pt.x,pt.y,d*1.53,a*.47);
    diffraction(pt.x,pt.y,d,a,p.color,p.phase+clock*.092);
  }
  for(let j=0;j<7;j++){
    const t=fract(.153*j-clock*.049);
    const {x,y,z}=treePoint(cam,garland(t));
    const l=u*sat(.55+z/(.01+t*.62))*Math.sin(Math.PI*t)**.45;
    glow(glints[j%4],x,y,size*.128,l*.94);
    diffraction(x,y,size*(.114+.124*t),l,j%6,clock*.14+j*1.7);
  }
}
function novaCrown(cam){
  const alpha=smooth(.1,.43,cam.rise);if(!alpha)return;
  const {x,y}=worldPoint(cam,0,-.021,0);
  const scale=cam.size,beat=.5+.5*Math.cos(clock*2.19);
  const r=scale*(.033+.0022*beat),brilliance=alpha*(.71+.16*beat+.13*cam.shine);
  const heartMode=config.topper==='heart';
  glow(glints[0],x,y,r*10,alpha*.67);
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);
  ctx.beginPath();
  if(heartMode){
    ctx.moveTo(0,1);
    ctx.bezierCurveTo(-.54,.59,-1.16,-.06,-.95,-.54);
    ctx.bezierCurveTo(-.81,-.98,-.32,-1.05,0,-.58);
    ctx.bezierCurveTo(.32,-1.05,.81,-.98,.95,-.54);
    ctx.bezierCurveTo(1.16,-.06,.54,.59,0,1);
  }else ctx.arc(0,0,.9,0,tau);
  const glass=ctx.createLinearGradient(-1,-1,.7,1);
  for(const [p,c,a] of [[0,milk,.9],[.25,azure,.4],[.57,color,.15],[.84,violet,.59],[1,milk,.8]])glass.addColorStop(p,rgba(c,a));
  ctx.globalAlpha=alpha;ctx.fillStyle=glass;ctx.fill();
  ctx.strokeStyle='#fff3fd';ctx.lineWidth=.06;ctx.stroke();
  ctx.clip();
  for(let i=0;i<50;i++){
    const [a,f,s]=orbitDust[i];
    ctx.globalAlpha=alpha*f;ctx.fillStyle=cloudColors[i%6];
    ctx.fillRect(Math.cos(a)*s,Math.sin(a)*s,.033,.042);
  }
  ctx.restore();
  diffraction(x,y+r*(heartMode?.91:.17),scale*(.33+cam.shine*.23),brilliance,5,.12+.035*clock);
  beam(x,y+r*(heartMode?.91:.17),scale*.26,brilliance);
  if(heartMode)diffraction(x-.62*r,y-.72*r,scale*.079,brilliance,3,-clock*.12);
}
function warpDust(cam,ms){
  const speed=smooth(380,938,ms)*(1-smooth(4210,5900,ms));
  if(speed<=0)return;
  const radius=.66*Math.hypot(w,h),dist=ms*.00046;
  for(let i=0;i<(mobile.matches?168:320);i++){
    const [theta,u,v,q]=orbitDust[i];
    const depth=fract(u+dist*(.36+.56*v)),r=(.05+depth*depth)*radius;
    const a=theta*.93+.168*dist;
    const dx=Math.cos(a),dy=Math.sin(a),x=w*.5+r*dx,y=h*.47+r*dy;
    const len=1+(7+19*v)*speed*depth**2;
    ctx.globalAlpha=speed*Math.sin(depth*Math.PI)*(.18+.7*q);
    ctx.strokeStyle=cloudColors[i%6];ctx.lineWidth=.35+1.07*v*v;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+len*(dx-dy*.36),y+len*(dy+dx*.36));ctx.stroke();
    if(q>.87)glow(glints[i%4],x,y,len*2,speed*q*.59);
  }
}
function drawGalaxy(){
  refreshStarlight();
  const ms=cinemaTime,cam=galaxyCamera(ms);
  if(ms<cinemaLength){
    // The universe starts almost completely dark. Open the sky as the heart ignites.
    ctx.globalAlpha=.96*(1-smooth(160,1480,ms));ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='#04030a';ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='lighter';
    warpDust(cam,ms);
    const ignition=smooth(280,660,ms)*(1-smooth(680,1250,ms));
    diffraction(cam.x,cam.y,Math.min(w,h)*1.05,ignition,1,ms*.00031);
  }
  if(spread+love<.9999){
    luminousDisk(cam,ms);
    drawVeils(cam);
    novaCrown(cam);
    if(spread+love>0){
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=Math.min(1,(spread+love)*2.6);
      ctx.drawImage(sky,0,0,w,h);ctx.globalCompositeOperation='lighter';
    }
  }
  drawRose(cam.cos,cam.sin,cam);
}
