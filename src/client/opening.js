// studio-begin
syncControls();
// studio-end
updatePalette();setPaused(paused);resize();
document.body.classList.add("ready");
// One continuous trajectory from the pendant to the illuminated tree tip.
(() => {
  const cover=$('card-opening'),layer=$('opening-canvas'),skip=$('opening-skip'),replay=$('opening-replay');
  const ink=layer.getContext('2d');
  if(!ink)return;
  const unit=n=>Math.max(0,Math.min(1,n));
  const ease=n=>{n=unit(n);return n*n*(3-2*n);};
  const lerp=(a,b,t)=>a+(b-a)*t;
  const cubic=(a,b,c,d,t)=>{const s=1-t;return s*s*s*a+3*s*t*(s*b+t*c)+t*t*t*d;};
  const rng=randomizer(50141);
  const motesOnTrail=Array.from({length:360},()=>[rng(),rng(),rng(),rng()]);
  const brightDust=Array.from({length:135},()=>[rng(),rng(),rng()]);
  const ascent=1240,dive=940,spiral=3760,duration=dive+spiral+610;
  let animation=0,started=0,last=0,fromMail=false,origin=[.5,.5];
  let gemSprite,gemKey;
  function stop(){
    cancelAnimationFrame(animation);animation=0;
    if(cinemaTick){
      cinemaTick=null;cinemaTime=cinemaLength;redraw();
    }
    cover.hidden=true;layer.width=1;layer.height=1;
    scene.classList.remove('tracing','flying');
  }
  function prepareLayer(){
    const ratio=Math.min(1.6,window.devicePixelRatio||1);
    const bw=Math.ceil(w*ratio),bh=Math.ceil(h*ratio);
    if(layer.width!==bw||layer.height!==bh){layer.width=bw;layer.height=bh;}
    ink.setTransform(ratio,0,0,ratio,0,0);
    ink.globalAlpha=1;ink.globalCompositeOperation='source-over';
    ink.clearRect(0,0,w,h);
  }
  function crystal(){
    if(gemKey===config.color)return gemSprite;
    const c=document.createElement('canvas');c.width=c.height=288;
    const b=c.getContext('2d');b.translate(144,144);
    const edge=new Path2D('M0 65 C-9 55 -65 16 -65 -19 C-65 -60 -24 -72 0 -40 C24 -72 65 -60 65 -19 C65 16 9 55 0 65 Z');
    const pink=color.map(v=>Math.round(255*(v/255)**3.8));
    const rim=mix(color,[255,255,255],.69);
    const halo=b.createRadialGradient(0,0,5,0,0,144);
    halo.addColorStop(0,rgba(color,.88));halo.addColorStop(.53,rgba(color,.34));halo.addColorStop(1,rgba(color,0));
    b.fillStyle=halo;b.fillRect(-144,-144,288,288);
    b.shadowColor=rgba(color,1);b.shadowBlur=18;b.lineWidth=4.2;b.strokeStyle='#ffffff';b.stroke(edge);
    b.shadowBlur=0;
    const body=b.createLinearGradient(-20,-57,12,64);
    for(const [p,t] of [[0,rim],[.28,color],[.68,pink],[1,rim]])body.addColorStop(p,rgba(t,1));
    b.fillStyle=body;b.fill(edge);
    b.save();b.clip(edge);
    for(const sign of [-1,1]){
      b.save();b.scale(sign,1);
      for(const [pts,a] of [
        [[0,-41,37,-65,12,-15],.56],[[37,-65,65,-31,12,-15],.16],
        [[65,-31,76,9,35,-1],.55],[[76,9,47,29,35,-1],.15],
        [[35,-1,47,29,0,65],.48],[[12,-15,35,-1,0,27],.26],[[0,27,0,65,12,31],.54],
        [[0,-41,12,-15,0,-3],.27]
      ]){
        b.fillStyle='rgba(255,255,255,'+a+')';b.beginPath();
        for(let j=0;j<6;j+=2)b.lineTo(pts[j],pts[j+1]);b.closePath();b.fill();
      }
      b.restore();
    }
    b.strokeStyle='#fff';b.lineWidth=5.5;b.lineCap='round';b.beginPath();b.moveTo(-51,-22);b.quadraticCurveTo(-48,-43,-31,-44);b.stroke();
    b.restore();b.strokeStyle=rgba(rim,.98);b.lineWidth=2.6;b.stroke(edge);
    for(const [a,r,s] of brightDust){
      const [x,y]=valentine(a*tau);const k=146+18*r;
      b.fillStyle='rgba(255,255,255,'+(.32+s*.67)+')';b.beginPath();b.arc(x*k,y*k-5,.55+s*1.9,0,tau);b.fill();
    }
    gemKey=config.color;gemSprite=c;return c;
  }
  function heartAt(x,y,r,t,alpha,tilt=0){
    if(alpha<=0||r<=0)return;
    ink.save();ink.globalAlpha=alpha;ink.translate(x,y);ink.rotate(tilt);
    ink.drawImage(crystal(),-2.2*r,-2.2*r,4.4*r,4.4*r);
    ink.globalCompositeOperation='lighter';
    for(const [a,b,p] of [[-.58,-.65,0],[.79,-.38,2],[.15,.78,4]]){
      const q=r*(.07+.28*Math.pow(.5+.5*Math.sin(p+t*.005),5));
      ink.save();ink.translate(a*r,b*r);ink.scale(q,q);ink.fillStyle='#fff';
      ink.beginPath();ink.moveTo(-1,0);ink.quadraticCurveTo(0,-.06,0,-1.42);ink.quadraticCurveTo(.06,0,1,0);
      ink.quadraticCurveTo(0,.06,0,1.42);ink.quadraticCurveTo(-.06,0,-1,0);ink.fill();ink.restore();
    }
    ink.restore();
  }
  function crest(){return [w*.5,h*.485-Math.min(h*.265,height*.405)];}
  function launchPoint(u){
    const [x,y]=crest(),dx=origin[0]*w,dy=origin[1]*h;
    const v=1-(1-unit(u))**2;
    return [lerp(dx,x,ease(v))+.088*height*Math.sin(v*tau),lerp(dy,y,v)-height*.13*Math.sin(v*Math.PI)];
  }
  function launch(ms){
    prepareLayer();
    const u=unit(ms/ascent),a=ease(u/.12);
    const [x,y]=launchPoint(u);
    const r=clamp(height*.075,23,44)*(.42+.58*ease(u/.58)+.2*Math.sin(Math.PI*u));
    ink.globalCompositeOperation='lighter';
    for(const [i,j,k] of brightDust){
      if(i>u||u-i>.46)continue;
      const age=(u-i)/.46,[px,py]=launchPoint(i);
      ink.globalAlpha=(1-age)*(.32+k*.65)*a;ink.fillStyle=j>.65?'white':rgba(tint,1);
      const z=.7+1.9*k;
      ink.fillRect(px+(j-.5)*age*r*2,py+age*age*r,z,z);
    }
    ink.globalCompositeOperation='source-over';
    heartAt(x,y,r,ms,a*(config.letter.trim()?1-ease((u-.78)/.22):1),-.24*Math.sin(u*tau));
  }
  // This is the same perspective and rotation as the actual particle ribbon.
  function orbit(u){
    const y=1-u,r=.014+.402*Math.pow(y,.94),angle=y*4.65*tau+.68-view,z=Math.sin(angle)*r;
    return [center+Math.cos(angle)*r*height/(1-z*.35),tip+(.025+.952*y+.162*z)*height];
  }
  function progress(e){const p=unit((e-dive)/spiral);return p*(.56+.44*p*p);}
  function pathAt(e){
    if(e<dive){
      const [x,y]=crest(),[ex,ey]=orbit(0),u=unit(e/dive);
      const reach=Math.min(height*.4,w*.88-ex);
      return [cubic(x,x+.06*height,ex+reach,ex,u),cubic(y,y,ey-height*.11,ey,u)];
    }
    const [x,y]=orbit(progress(e)),lastBit=ease((e-dive-spiral+16)/310);
    return [lerp(x,center,lastBit),lerp(y,tip-height*.023,lastBit)];
  }
  function frame(now){
    if(cover.hidden)return;
    const e=now-started;
    if(e>=duration||document.hidden||gentler.matches){stop();return;}
    animation=requestAnimationFrame(frame);
    if(now-last<1000/60-1)return;
    last=now;prepareLayer();
    const u=progress(e),fade=1-ease((e-dive-spiral-190)/405);
    // Unveil the real moving branches from below, right behind the heart.
    ink.drawImage(sky,0,0,w,h);
    if(fromMail&&e<680){
      const aura=ink.createRadialGradient(w*.5,h*.44,0,w*.5,h*.44,h*.63);
      aura.addColorStop(0,config.theme==='ice'?'#1b384f':'#49263f');aura.addColorStop(1,'#080912');
      ink.globalAlpha=1-ease(e/680);ink.fillStyle=aura;ink.fillRect(0,0,w,h);
    }
    ink.globalAlpha=1;
    const unlock=ease((e-dive-spiral+100)/545);
    if(u>0){
      const boundary=base-height*(u-.05+unlock*.16);
      const mask=ink.createLinearGradient(0,boundary-.105*height,0,boundary+.085*height);
      mask.addColorStop(0,'#0000');mask.addColorStop(1,'#000');
      ink.globalCompositeOperation='destination-out';ink.globalAlpha=ease(u/.08);
      ink.fillStyle=mask;ink.fillRect(0,0,w,h);
      ink.fillStyle='#000';ink.globalAlpha=unlock;ink.fillRect(0,0,w,h);
    }
    ink.globalCompositeOperation='lighter';ink.lineCap='round';ink.lineJoin='round';
    const n=88,pts=[],tail=Math.min(e,640);
    const show=fade*ease(e/160);
    for(let j=0;j<=n;j++)pts.push(pathAt(e-tail*(1-j/n)));
    for(const [width,opacity] of [[.023,.095],[.009,.36],[.0028,.94]]){
      ink.strokeStyle=opacity>.8?'#fff':rgba(color,1);ink.lineWidth=Math.max(.85,height*width);
      for(let j=0;j<11;j++){
        ink.globalAlpha=show*opacity*((j+1)/11)**1.5;
        ink.beginPath();
        for(let k=0;k<=8;k++){const [x,y]=pts[j*8+k];ink.lineTo(x,y);}
        ink.stroke();
      }
    }
    for(const [a,b,c,d] of motesOnTrail){
      const index=Math.floor(n*a),[x,y]=pts[index],radius=(1-a)*height*.07;
      ink.globalAlpha=show*(.18+.78*c)*a;ink.fillStyle=d>.45?'#fff':rgba(color,1);
      const size=(.45+d*1.56)*Math.max(.86,height/520);
      ink.fillRect(x+Math.sin(b*tau)*radius*c,y+Math.cos(b*tau)*radius*c+(1-a)*height*.02,size,size);
    }
    const [x,y]=pts[n],tipPulse=Math.sin(Math.PI*unit((e-spiral-dive+55)/500));
    const s=lerp(clamp(height*.075,23,44),clamp(height*.037,11,22),ease(e/dive));
    ink.globalCompositeOperation='source-over';
    heartAt(x,y,s*(1+.33*tipPulse+.045*Math.sin(e*.008)),e+ascent,fade*(fromMail?ease(e/300):1),Math.sin(e*.005)*.12*(1-u));
    ink.globalAlpha=1;
  }
  function start(){
    stop();
    if(gentler.matches||!ctx||w<2||h<2)return;
    scene.classList.add('tracing');cover.hidden=false;
    if(config.effect==='galaxy'){
      started=performance.now();scene.classList.add('flying');
      cinemaTime=0;
      cinemaTick=now=>{
        const e=cinemaTime=Math.max(0,now-started);
        if(e>=cinemaLength){stop();return;}
        if(e<745){
          prepareLayer();
          const [x,y]=crest(),u=ease(e/597),r=clamp(height*.075,23,44);
          const a=(1-ease((e-388)/325))*(fromMail?ease(e/250):1);
          heartAt(lerp(x,w*.5,u)+height*.062*Math.sin(Math.PI*u),lerp(y,h*.5,u),r*(1-.93*u),e,a,.2*Math.sin(tau*u));
        }else if(layer.width!==1){layer.width=1;layer.height=1;}
      };
      cinemaTick(started);redraw();return;
    }
    started=performance.now();last=0;frame(started);
  }
  // Keep the optional letter in front until the reader starts the heart animation.
  const intro=$('unwrapping'), unwrap=$('unwrap'), paper=$('mail-sheet'), next=$('mail-next');
  const scroll=paper.querySelector('.mail-scroll'), dust=$('winter-dust'), fx=dust.getContext('2d');
  const mailAudio=$('mail-music');
  const seed=randomizer(241225);
  const motes=Array.from({length:320},()=>[seed(),seed(),seed(),seed(),seed()]);
  let step='idle',delayed=0,dustFrame=0,ignited=0,previous=0;
  function paintDust(now){
    if(!fx || intro.hidden||document.hidden)return;
    if(!gentler.matches)dustFrame=requestAnimationFrame(paintDust);
    if(now-previous<(step==='opening'?16:36) && previous && !gentler.matches)return;
    previous=now;
    const scale=Math.min(1.5,window.devicePixelRatio||1);
    const aw=Math.ceil(w*scale),ah=Math.ceil(h*scale);
    if(dust.width!==aw||dust.height!==ah){dust.width=aw;dust.height=ah;}
    fx.setTransform(scale,0,0,scale,0,0);
    fx.clearRect(0,0,w,h);
    const t=gentler.matches?0:now*.001,x0=w*.5,y0=h*.485,side=unwrap.offsetWidth;
    const rise=step==='opening'?unit((now-ignited-140)/920):0;
    if(step==='opening' && !config.letter.trim() && now-ignited>720){
      const cross=ease((now-ignited-720)/(ascent-735));
      fx.globalAlpha=cross;fx.drawImage(sky,0,0,w,h);
      fx.globalAlpha=1-cross;
    }else fx.globalAlpha=1;
    if(step==='opening')launch(now-ignited);
    const tone=tint.join(',');
    fx.globalCompositeOperation='lighter';
    function halo(x,y,r,c,a){
      const halo=fx.createRadialGradient(x,y,0,x,y,r);
      halo.addColorStop(0,'rgba('+c+','+a+')');halo.addColorStop(1,'rgba('+c+',0)');
      fx.fillStyle=halo;fx.fillRect(x-r,y-r,r*2,r*2);
    }
    const quantity=mobile.matches?155:260;
    for(let j=0;j<quantity;j++){
      const [a,b,c,d,f]=motes[j];
      const x=w*a+11*Math.sin(t*.23+c*32),y=fract(b+t*(.004+.018*c))*h;
      const k=.51+.48*Math.sin(t*(.5+d)+f*48);
      if(j<17){halo(x,y,4+f*14,tone,.08*k);continue;}
      fx.fillStyle='rgba('+(c>.5?'250,248,255':tone)+','+(.06+k*.72)+')';
      const r=.46+Math.pow(f,4)*1.12;
      fx.beginPath();fx.arc(x,y,r,0,tau);fx.fill();
      if(j%13===0){
        const u=(3+6*c)*k;
        fx.beginPath();fx.moveTo(x-u,y);fx.lineTo(x-1,y-1);fx.lineTo(x,y-1.5*u);fx.lineTo(x+1,y-1);
        fx.lineTo(x+u,y);fx.lineTo(x+1,y+1);fx.lineTo(x,y+1.5*u);fx.lineTo(x-1,y+1);fx.fill();
        halo(x,y,u*2+.1,tone,.27*k);
      }
    }
    if(step==='gift'||step==='opening'){
      const floor=y0+side*.353;
      fx.save();fx.translate(x0,floor);fx.scale(1,.086);halo(0,0,side*.65,tone,.29*(1-rise));fx.restore();
      for(const [a,b,c,d,f] of motes){
        const radius=side*(.18+.58*Math.pow(b,2)),phase=a*tau+t*.08;
        const x=x0+radius*Math.cos(phase),y=floor+radius*Math.sin(phase)*.085+(f-.5)*side*.03;
        fx.fillStyle='rgba('+tone+','+((.36+.34*Math.sin(t*1.6+f*31))*(1-b)*(1-rise))+')';
        fx.fillRect(x,y,.5+c*2,.45+d);
      }

    }
  }
  function resetDust(){
    cancelAnimationFrame(dustFrame);previous=0;
    if(!intro.hidden)paintDust(performance.now());
  }
  function revealTree(){
    clearTimeout(delayed);cancelAnimationFrame(dustFrame);
    intro.hidden=true;scene.classList.remove('unopened');
    canvas.tabIndex=0;
    step='trail';skip.hidden=false;
    lastFrame=performance.now();redraw();
    start();
  }
  function readMail(){
    step='letter';unwrap.hidden=true;layer.width=1;layer.height=1;
    const name=config.name.trim(),signature=config.signature.trim();
    $('mail-to').textContent=address(name);$('mail-to').hidden=!name;
    $('mail-text').textContent=config.letter.replace(/^\s*\n|\s+$/g,'');
    $('mail-from').textContent=signature;$('mail-from').hidden=!signature;
    mailAudio.hidden=!playingSource;
    syncPlayback();
    paper.hidden=false;
    scroll.scrollTop=0;scroll.focus({preventScroll:true});
  }
  function presentGift(){
    clearTimeout(delayed);
    stop();fromMail=false;
    if(!$('hand-panel').hidden)$('hand-stop').click();
    if(document.body.classList.contains('immersive'))setImmersive(false);
    if(album.open)closePanel(album);
    setShape('tree',true);
    step='gift';cover.hidden=false;skip.hidden=true;canvas.tabIndex=-1;
    scene.classList.add('unopened');
    layer.width=1;layer.height=1;
    intro.hidden=false;paper.hidden=true;unwrap.hidden=false;unwrap.disabled=false;
    intro.classList.remove('cracking','departing');
    resetDust();
  }
  unwrap.addEventListener('click',()=>{
    if(step!=='gift')return;
    if(playingSource && player.paused)playSong();
    const bounds=unwrap.querySelector('img').getBoundingClientRect(),stage=intro.getBoundingClientRect();
    origin=[(bounds.left+bounds.width*.282-stage.left)/stage.width,(bounds.top+bounds.height*.397-stage.top)/stage.height];
    step='opening';ignited=performance.now();unwrap.disabled=true;intro.classList.add('cracking');
    const advance=()=>{if(config.letter.trim())readMail();else revealTree();};
    if(gentler.matches)advance();else delayed=setTimeout(advance,ascent);
  });
  mailAudio.addEventListener('click',toggleMusic);
  next.addEventListener('click',()=>{
    if(step!=='letter')return;
    fromMail=true;step='departing';intro.classList.add('departing');
    if(gentler.matches)revealTree();else delayed=setTimeout(revealTree,420);
  });
  skip.addEventListener('click',()=>{if(step==='trail')stop();});
  if(replay)replay.addEventListener('click',()=>{
    if(editor?.open)closePanel(editor);
    presentGift();unwrap.focus({preventScroll:true});
  });
// studio-begin
  let editedMail='';
  const currentMail=()=>JSON.stringify([config.name,config.letter,config.signature]);
  $('edit').addEventListener('click',()=>{editedMail=currentMail();});
  $('done').addEventListener('click',()=>{
    if(editedMail!==currentMail()||!intro.hidden)presentGift();
  });
// studio-end
  for(const id of ['edit','save','share','pause','theme','expand','hand']){
    $(id)?.addEventListener('click',()=>{if(step==='trail')stop();},true);
  }
  if(gentler.addEventListener)gentler.addEventListener('change',()=>{
    if(gentler.matches && step==='trail')stop();
    resetDust();
  });
  window.addEventListener('resize',resetDust);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && step==='trail')stop();
    resetDust();
  });
  presentGift();
})();

if(window.ResizeObserver)new ResizeObserver(resize).observe(scene);else window.addEventListener('resize',resize);
