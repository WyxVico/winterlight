let color=rgb(config.color);
let tint=mix(color,[250,252,255],.48);
let gemColors=[];
let glints=[];
let paused=gentler.matches;
let clock=0,lastFrame=0,view=.22,velocity=0,drag=null;
let bursts=[];
let frame=0,dirty=true,fadeTimer;

function sprite(col) {
  const texture = document.createElement('canvas');
  texture.width=texture.height=48;
  const paint = texture.getContext('2d');
  const grad = paint.createRadialGradient(24,24,0,24,24,24);
  for (const [stop,alpha] of [[0,.97],[.075,.88],[.15,.47],[.31,.15],[.59,.047],[1,0]]) grad.addColorStop(stop,rgba(col,alpha));
  paint.fillStyle=grad;
  paint.fillRect(0,0,48,48);
  return texture;
}

function radial(paint,x,y,r,col,strength) {
  const gradient=paint.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,rgba(col,strength));
  gradient.addColorStop(.38,rgba(col,strength*.42));
  gradient.addColorStop(1,rgba(col,0));
  return gradient;
}

function paintCurtain(paint, width, height) {
  const p=[101,222,181],q=[109,165,252];
  for (let layer=0; layer<3;layer++) {
    for (let x=-1; x<width; x+=1.5) {
      const t=x/width;
      const curve=.392+Math.sin(t*7.8+layer*.42)*.074+Math.sin(t*18+layer*.65)*.041-t*.14+layer*.039;
      const y=height*curve;
      const high=height*(.087+.12*(.5+.5*Math.sin(t*12+layer*2)));
      const filament=.32+.54*Math.pow(.5+.5*Math.sin(t*298+layer*5+Math.sin(t*38)*6),2);
      const strength=.27*filament*(.48+.52*Math.pow(Math.sin(t*6+layer*1.2),2));
      const gradient=paint.createLinearGradient(0,y-high,0,y+height*.04);
      gradient.addColorStop(0,rgba(q,0));
      gradient.addColorStop(.36,rgba(q,strength*.44));
      gradient.addColorStop(.82,rgba(p,strength));
      gradient.addColorStop(1,rgba(p,0));
      paint.fillStyle=gradient;
      paint.fillRect(x,y-high,2,high+height*.04);
    }
  }
}

function paintLandscape(paint,width,height,bg,horizon) {
  for (let tier=0;tier<3;tier++) {
    paint.beginPath();
    paint.moveTo(0,height);
    for (let i=0;i<=175;i++) {
      const t=i/175;
      const range=.03+ .025*Math.sin(t*10+tier*1.9) +.027*Math.sin(t*16.5+tier*.9) + .011*Math.sin(t*43+4*tier) +.005*Math.sin(t*119-tier*1.8);
      paint.lineTo(t*width,horizon+height*(tier*.031-range));
    }
    paint.lineTo(width,height);
    paint.closePath();
    paint.fillStyle=bg.hills[tier];
    paint.fill();
  }

  const fr = randomizer(2149);
  for (let i=0;i<84;i++) {
    const t=fr(), x=t*width, distance=Math.abs(x-center)/width;
    const size=(7+46*Math.pow(fr(),2))*(.77+distance);
    const foot=horizon+height*(.022+.022*Math.sin(t*19)+.01*Math.sin(t*55));
    if (distance<.12 || (mobile.matches && distance<.24)) continue;
    paint.beginPath();
    paint.moveTo(x,foot-size);
    for (let j=1;j<=4;j++) {
      paint.lineTo(x+size*j*.049,foot-size+size*j*.235);
      paint.lineTo(x+size*j*.025,foot-size+size*j*.235);
    }
    for (let j=4;j>=1;j--) {
      paint.lineTo(x-size*j*.025,foot-size+size*j*.235);
      paint.lineTo(x-size*j*.049,foot-size+size*j*.235);
    }
    paint.closePath();
    paint.fillStyle=i%3===0?bg.hills[1]:bg.hills[2];
    paint.fill();
  }

  const water=paint.createLinearGradient(0,horizon-height*.035,0,height);
  water.addColorStop(0,rgba(bg.glimmer,0));
  water.addColorStop(.38,rgba(bg.glimmer,.053));
  water.addColorStop(1,rgba(bg.glimmer,0));
  paint.fillStyle=water;paint.fillRect(0,horizon-height*.035,width,height-horizon+height*.035);
  for (let i=0;i<660;i++) {
    const ty = Math.pow(fr(),1.65), x=fr()*width, y=horizon+(height-horizon)*ty;
    const size = (1+fr()*9)*(ty+.12);
    paint.fillStyle=rgba(bg.glimmer,(.015+fr()*.093)*(1-ty*.68));
    paint.fillRect(x,y,size,.4+ty*.43);
  }
}

function refreshSky() {
  if (!skyCtx) return;
  sky.width=Math.ceil(w*dpr);
  sky.height=Math.ceil(h*dpr);
  skyCtx.setTransform(dpr,0,0,dpr,0,0);
  if(config.effect==='galaxy')return paintGalaxy(skyCtx);
  const bg=backdrops[config.background];
  const horizon=base-height*.048;
  const wash=skyCtx.createLinearGradient(0,0,0,h);
  wash.addColorStop(0,bg.top);wash.addColorStop(.57,bg.middle);wash.addColorStop(1,bg.bottom);
  skyCtx.fillStyle=wash;skyCtx.fillRect(0,0,w,h);
  skyCtx.fillStyle=radial(skyCtx,center,horizon*.66,Math.max(w*.48,h*.48),bg.glimmer,.16);
  skyCtx.fillRect(0,0,w,h);
  if (config.background==='aurora') paintCurtain(skyCtx,w,h);
  if (config.background==='rose') {
    for (const [offset,altitude,spread,alpha] of [[-.37,.35,.29,.16],[.23,.54,.25,.16],[-.20,.57,.29,.104],[.37,.25,.23,.09]]) {
      skyCtx.fillStyle=radial(skyCtx,center+w*offset,h*altitude,Math.max(w*.52,h*.72)*spread*2.2,bg.glimmer,alpha);
      skyCtx.fillRect(0,0,w,h);
    }
  }
  for (let i=0;i<stars.length;i++) {
    const [x,y,v,s]=stars[i];
    const size=.44+s*s*1.25;
    skyCtx.fillStyle=rgba([218,233,252],.11+v*.59);
    skyCtx.fillRect(x*w,y*horizon*.98,size,size);
    if (s>.982) {
      skyCtx.fillStyle=rgba(bg.glimmer,.27);
      skyCtx.fillRect(x*w-size*1.25,y*horizon*.98+.6,size*3.5,.55);
      skyCtx.fillRect(x*w+.55,y*horizon*.98-size*1.35,.55,size*3.5);
    }
  }
  if (config.background!=='rose') paintLandscape(skyCtx,w,h,bg,horizon);
}

function resize() {
  if (!ctx) return;
  w=scene.clientWidth; h=scene.clientHeight;
  const mode=config.quality==='auto'?(mobile.matches?'medium':'high'):config.quality;
  detail=levels[mode];
  dpr=Math.min(window.devicePixelRatio || 1,detail[3]);
  canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
  center=w*(mobile.matches?.5:.655);
  height=mobile.matches?Math.min(w*.96,h*.56):Math.min(h*.715,w*.52);
  base=h*(mobile.matches?.649:.815);
  placePresent();
  tip=base-height;
  positionRose();
  refreshSky();
  redraw();
}

function glow(image,x,y,size,alpha) {
  ctx.globalAlpha=clamp(alpha,0,1);
  ctx.drawImage(image,x-size/2,y-size/2,size,size);
}

const projected={x:0,y:0,z:0};
// Original rose renderer. Starlit Christmas (JustPlayinger) informed the use of
// branch whorls and one static GPU point buffer: github.com/JustPlayinger/starlit-christmas
// Geometry, shaders, ribbon profile and Canvas fallback below are specific to this card.
const roseLayer=document.createElement('canvas');
roseLayer.setAttribute('aria-hidden','true');
roseLayer.style.cssText='position:absolute;pointer-events:none;z-index:0;mix-blend-mode:screen';
let roseData,roseGL,roseTried=false,roseRatio=1,roseEconomy=false,slowFrames=0,previousRAF=0;
const roseTotal=38000;
