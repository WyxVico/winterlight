function makeRoseData() {
  if(config.effect==='galaxy')return makeCrystalCloud();
  const rng=randomizer(935211);
  const data=new Float32Array(roseTotal*6);
  for (let i=0;i<roseTotal;i++) {
    const choice=rng(), seed=rng(), size=rng();
    let radius, angle, y, kind;
    if (choice<.56) {
      // Overlapping skirts of needles. Their raised shoulders sit behind the next tier.
      const tier=Math.floor(Math.pow(rng(),.65)*10);
      const reach=.05+.95*Math.pow(rng(),.55);
      const branch=Math.floor(rng()*(10+tier));
      angle=(branch+1.48*(rng()-.5)*reach)*tau/(10+tier)+tier*1.72;
      const end=(tier+1)/10;
      radius=(.019+.374*end)*reach*(.97+.065*Math.sin(angle*5+tier));
      y=end-(1-reach)*(.095+end*.108)-.022*reach*reach+(rng()-.5)*(.017+.027*end);
      kind=seed>.88?3:0;
    } else {
      const t=Math.pow(rng(),.78);
      const spread=(rng()+rng()+rng()-1.5);
      const outer=choice>.84;
      angle=t*tau*4.65+.68+(rng()-.5)*.056;
      const width=(.010+.032*t)*(outer?1.6:.82);
      y=.025+.952*t+spread*width+.0035*Math.sin(angle*3.1+t*13);
      radius=(.014+.402*Math.pow(t,.94))+(rng()-.5)*width*1.15;
      kind=outer?2:1;
    }
    const off=i*6;
    data[off]=Math.cos(angle)*radius;data[off+1]=y;data[off+2]=Math.sin(angle)*radius;
    data[off+3]=kind;data[off+4]=seed;data[off+5]=size;
  }
  return data;
}

function openRoseGPU() {
  const gl=roseLayer.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:'low-power'});
  if (!gl || typeof gl.POINTS!=='number') return null;
  const vertex=`
    attribute vec3 pos, material;
    attribute vec4 target;
    uniform vec2 weights,stage;
    uniform vec3 tree;
    uniform vec2 turn;
    uniform float pixels, time, density;
    uniform vec3 pigment;
    uniform vec4 lens;
    uniform vec3 orbit;
    varying vec3 hue;
    varying float intensity, soft;
    void main(){
      float x=dot(pos.xz,turn);
      float z=dot(pos.xz,vec2(-turn.y,turn.x));
      float y=pos.y+.162*z;
      float rest=1.-weights.x-weights.y;
      vec2 origin=tree.xy+tree.z*vec2(x/(1.-.35*z),y);
      if(lens.w>0.){
        vec2 q=vec2(x/(1.-.35*z),(pos.y-1.)*orbit.x+z*orbit.y);
        origin=lens.xy+lens.w*vec2(q.x*orbit.z-q.y*lens.z,q.y*orbit.z+q.x*lens.z);
      }
      float t=time*.61+material.y*51.;
      vec2 sky=target.xy*stage+vec2(cos(t),sin(t*.75))*tree.z*.023;
      vec2 love=tree.xy+tree.z*(vec2(0.,.46)+target.zw*(1.+.022*sin(time*2.4)));
      vec2 p=origin*rest+sky*weights.x+love*weights.y;
      p+=tree.z*.18*vec2(sin(material.z*31.),cos(material.y*30.))*(1.-rest*rest-dot(weights,weights));
      gl_Position=vec4(2.*p.x/stage.x-1.,1.-2.*p.y/stage.y,0.,1.);
      float facing=smoothstep(-.75,.78,z/max(.018,length(pos.xz)));
      float seed=material.y;
      float mist=step(1.5,material.x);
      float band=step(.5,material.x)*(1.-step(2.5,material.x));
      float star=pow(material.z,4.);
      float light=.72+.28*sin(time*(.7+seed)+seed*57.);
      hue=mix(pigment,vec3(1.,.985,1.),mix(.31+.68*seed,.035+.32*seed,band));
      hue=mix(hue,pow(pigment,vec3(2.6)),mist*.92);
      intensity=mix(.39+.66*facing,.035+1.24*facing,band)*light*(.48+.75*seed);
      // The broad veil and small, bright grains use the same helix at different widths.
      soft=mist;
      intensity*=mix(1.,mix(.019,.075,band),mist)*density;
      gl_PointSize=clamp(pixels*mix(1.45+star*3.1,11.+seed*17.,mist),1.25,48.);
      if(lens.w>0.){
        vec3 hue2=mix(vec3(.16,.45,1.),vec3(.65,.33,1.),smoothstep(.12,.44,seed));
        hue2=mix(hue2,vec3(1.,.54,.12),smoothstep(.62,.78,seed));
        float patch=.5+.5*sin(17.*pos.x+8.*pos.y+9.*pos.z+time*.44);
        hue=mix(hue2,pow(pigment,vec3(1.85)),.19+.43*band+.15*patch);
        hue=mix(hue,vec3(1.),star*.31+.12*band);
        float flash=pow(.5+.5*sin(time*(1.5+seed*1.84)+seed*291.),5.);
        float sparkle=.38+star*.91+flash*(.71+star);
        intensity=mix(.24+.62*facing,.16+1.19*facing,band)*sparkle*density;
        intensity*=mix(1.,mix(.043,.074,band),mist)*smoothstep(.02,.23,orbit.x);
        intensity*=mix(.49,1.37,smoothstep(.015,.86,pos.y));
        gl_PointSize=clamp(pixels*mix(1.24+star*2.44,10.+seed*15.,mist),1.15,46.);
      }
      if(rest<.99999){
        float glint=.58+.42*sin(3.*t+target.y*47.);
        float visible=1.-smoothstep(.16,.24,fract(target.y*311.));
        float energy=mix(.21+1.2*star,.018,mist)*(.24+glint)*visible*density;
        intensity=intensity*rest+energy*(weights.x+weights.y*1.23);
        hue=mix(mix(pigment,vec3(1.,.87,.65),seed*seed),hue,rest);
        gl_PointSize=mix(clamp(pixels*mix(1.7+star*3.7,14.+seed*13.,mist),1.3,42.),gl_PointSize,rest);
      }
    }`;
  const fragment=`
    precision mediump float;
    varying vec3 hue;
    varying float intensity,soft;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float d=dot(p,p);
      float edge=max(0.,1.-d);
      float falloff=mix(edge*edge,edge*edge*edge,soft);
      gl_FragColor=vec4(hue*intensity*falloff,0.);
    }`;
  const program=gl.createProgram();
  for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {gl.deleteShader(shader);gl.deleteProgram(program);return null;}
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {gl.deleteProgram(program);return null;}
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,roseData,gl.STATIC_DRAW);
  for (const [name,offset] of [['pos',0],['material',12]]) {
    const loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,offset);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,destinations,gl.STATIC_DRAW);
  const attr=gl.getAttribLocation(program,'target');
  gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,0,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  gl.clearColor(0,0,0,1);
  const uniforms={};
  for (const key of ['turn','pixels','time','pigment','density','stage','weights','tree','lens','orbit']) uniforms[key]=gl.getUniformLocation(program,key);
  return {gl,uniforms,buffer};
}

function positionRose() {
  const active=true;
  if (active && !roseTried) {
    if(!roseData) roseData=makeRoseData();
    roseTried=true;try {roseGL=openRoseGPU();} catch {roseGL=null;}
    if (roseGL && !roseLayer.parentNode) canvas.after(roseLayer);
  }
  roseLayer.hidden=!(active && roseGL);
  if (roseLayer.hidden) return;
  const width=w, boxHeight=h;
  roseRatio=Math.min(dpr,roseEconomy && config.quality==='auto'?1:1.55);
  roseLayer.style.left='0';roseLayer.style.top='0';
  roseLayer.style.width=width+'px';roseLayer.style.height=boxHeight+'px';
  roseLayer.width=Math.ceil(width*roseRatio);roseLayer.height=Math.ceil(boxHeight*roseRatio);
  roseGL.gl.viewport(0,0,roseLayer.width,roseLayer.height);
}

roseLayer.addEventListener('webglcontextlost',event=>{
  event.preventDefault();roseGL=null;roseLayer.hidden=true;redraw();
});
roseLayer.addEventListener('webglcontextrestored',()=>{roseTried=false;positionRose();redraw();});

// Soft underlight follows the same helix as the bright GPU grains.
const roseSpine=Array.from({length:209},(_,i)=>{
  const t=i/208,a=t*4.65*tau+.68,r=.014+.402*Math.pow(t,.94);
  return {x:r*Math.cos(a),z:r*Math.sin(a),y:.025+.952*t,px:0,py:0,width:0};
});
function drawRoseSilk(cos,sin) {
  for (const p of roseSpine) {
    const z=p.z*cos-p.x*sin;
    p.px=center+(p.x*cos+p.z*sin)*height/(1-z*.35);
    p.py=tip+(p.y+z*.162)*height;
    const front=.5+.5*z/Math.max(.012,Math.hypot(p.x,p.z));
    p.width=height*(.004+.019*p.y)*(.025+1.19*front*front);
  }
  ctx.fillStyle=rgba(color.map(v=>Math.round(255*(v/255)**2.4)),1);
  for (const [width,alpha] of [[1.8,.075],[1.28,.13],[.84,.19],[.48,.21]]) {
    ctx.globalAlpha=alpha;
    ctx.beginPath();
    for (let i=0;i<roseSpine.length;i++) {
      const p=roseSpine[i];ctx.lineTo(p.px,p.py-p.width*width);
    }
    for (let i=roseSpine.length-1;i>=0;i--) {
      const p=roseSpine[i];ctx.lineTo(p.px,p.py+p.width*width);
    }
    ctx.closePath();ctx.fill();
  }
  glow(glints[0],center,base+height*.013,height*.30,.73);
}

function drawRose(cos,sin,cam=null) {
  if (roseGL) {
    const {gl,uniforms:u}=roseGL;
    const count=detail===levels.low || (config.quality==='auto' && roseEconomy)?11500:detail===levels.medium?23500:roseTotal;
    gl.uniform2f(u.turn,cos,sin);gl.uniform1f(u.time,clock);
    gl.uniform2f(u.stage,w,h);gl.uniform2f(u.weights,spread,love);gl.uniform3f(u.tree,center,tip,height);
    if(cam){
      gl.uniform4f(u.lens,cam.x,cam.y,cam.s,cam.size);
      gl.uniform3f(u.orbit,cam.rise,cam.slope,cam.c);
    }else gl.uniform4f(u.lens,0,0,0,0);
    const zoom=cam?clamp((cam.size/height)**.72,.92,2.14):1;
    gl.uniform1f(u.pixels,Math.max(.68,height/450)*roseRatio*zoom);
    gl.uniform3f(u.pigment,color[0]/255,color[1]/255,color[2]/255);
    gl.uniform1f(u.density,Math.sqrt(roseTotal/count));
    gl.clear(gl.COLOR_BUFFER_BIT);
    if(!cam||cam.rise>.02)gl.drawArrays(gl.POINTS,0,count);
    return;
  }
  // Keep the silhouette and soft ribbon even on devices that cannot create WebGL.
  if(cam)return drawCrystalCPU(cam);
  const count=detail===levels.low?2100:detail===levels.medium?3500:5500;
  const scale=clamp(height/430,.78,1.5);
  for (let i=0;i<count*6;i+=6) {
    const dx=roseData[i],dy=roseData[i+1],dz=roseData[i+2],kind=roseData[i+3],seed=roseData[i+4];
    const z=dz*cos-dx*sin;
    let x=center+(dx*cos+dz*sin)*height/(1-z*.35),y=tip+(dy+z*.162)*height;
    if(spread+love>0){
      const j=i/6*4, r=1-spread-love, pulse=height*(1+.022*Math.sin(clock*2.4));
      x=x*r+spread*(destinations[j]*w+height*.023*Math.cos(clock*.61+seed*51))+love*(center+pulse*destinations[j+2]);
      y=y*r+spread*(destinations[j+1]*h+height*.023*Math.sin((clock*.61+seed*51)*.75))+love*(tip+height*.46+pulse*destinations[j+3]);
    }
    const size=(.7+seed*1.6)*scale;
    if (kind===2) {glow(glints[0],x,y,size*9,(.23+z*.22)*(1-.7*love));continue;}
    ctx.globalAlpha=clamp(.39+seed*.37+z*.6,.14,1)*(1-love*.45);
    ctx.fillStyle=kind===0?rgba(tint,1):gemColors[0];
    ctx.fillRect(x,y,size,size);
  }
}

function drawGround() {
  const scale=height/450;
  ctx.save();
  ctx.translate(center,base+height*.045);
  ctx.scale(1,.215);
  ctx.globalAlpha=.6;
  ctx.fillStyle=radial(ctx,0,0,height*.59,color,.48);
  ctx.fillRect(-height*.59,-height*.59,height*1.18,height*1.18);
  ctx.restore();
  for (let i=0;i<3;i++) {
    ctx.beginPath();
    ctx.ellipse(center,base+height*.03,height*(.36+i*.12),height*(.042+i*.023),0,0,tau);
    ctx.strokeStyle=gemColors[0];
    ctx.globalAlpha=.17-i*.040;
    ctx.lineWidth=.65;
    ctx.stroke();
  }
  for (const [angle,r,shine,size] of ground) {
    const radius=height*(.156+r*.43);
    const x=center+Math.cos(angle+view*.17)*radius;
    const y=base+height*.039+Math.sin(angle+view*.17)*radius*.18;
    ctx.globalAlpha=(.06+shine*.29)*(1-r*.54);
    ctx.fillStyle=gemColors[0];
    ctx.fillRect(x,y,.55+scale*size*1.2,.55+size*.41);
  }
  glow(glints[0],center,base+height*.002,height*.14,.67);
}

function drawTopper() {
  const centerY=tip-height*.023;
  const s=clamp(height*.035,10,24);
  const pulse=.84+.16*Math.cos(clock*2);
  glow(glints[0],center,centerY,s*7,pulse*.85);
  if (config.topper==='heart') {
    const ratio=s/15;
    for (const [x,y,v,size] of heart) {
      const a=.32+v*.61;
      ctx.globalAlpha=a*pulse;
      ctx.fillStyle=v>.59?'#fff6fc':gemColors[0];
      ctx.fillRect(center+x*ratio,centerY+(y+1)*ratio,size*1.6+.5,size*1.6+.5);
    }
    return;
  }
  for (let i=0;i<2;i++) {
    ctx.save();ctx.translate(center,centerY);ctx.rotate(i*Math.PI*.25);
    const r=s*(i===0?1.37:.7);
    ctx.globalAlpha=pulse*(i===0?1:.49);
    ctx.beginPath();ctx.moveTo(0,-r);ctx.quadraticCurveTo(r*.13,-r*.12,r,0);ctx.quadraticCurveTo(r*.13,r*.12,0,r);ctx.quadraticCurveTo(-r*.13,r*.12,-r,0);ctx.quadraticCurveTo(-r*.13,-r*.12,0,-r);
    ctx.fillStyle='#f1ffff';ctx.fill();ctx.restore();
  }
}

function render() {
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.drawImage(sky,0,0,w,h);
  ctx.globalCompositeOperation='lighter';
  const cos=Math.cos(view),sin=Math.sin(view);
  if(config.effect==='galaxy')drawGalaxy();
  else {
  if(spread+love<.9999){
    drawGround();drawRoseSilk(cos,sin);drawTopper();
    if(spread+love>0){
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=Math.min(1,(spread+love)*2.6);
      ctx.drawImage(sky,0,0,w,h);ctx.globalCompositeOperation='lighter';
    }
  }
  drawRose(cos,sin);
  }
  drawConstellation();positionPhotos();
  if(config.effect==='galaxy' && cinemaTime<cinemaLength){ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';return;}
  ctx.fillStyle='#e1f3ff';
  for (let i=0;i<detail[2];i++) {
    const [dx,dy,z,phase]=snow[i];
    const y=fract(dy+clock*(.014+.047*z))*h;
    const x=fract(dx+.023*Math.sin(clock*(.43+z*.16)+phase*tau)+clock*.005)*w;
    ctx.globalAlpha=.11+z*.59;
    ctx.beginPath();ctx.arc(x,y,.56+z*z*1.44,0,tau);ctx.fill();
  }
  ctx.fillStyle=gemColors[0];
  bursts=bursts.filter(burst=>clock-burst.start<1.08);
  for (const burst of bursts) {
    const age=clock-burst.start;
    for (const fleck of burst.flecks) {
      const length=(1-Math.exp(-age*3))*fleck.speed;
      ctx.globalAlpha=(1-age/1.08)*fleck.alpha;
      ctx.fillRect(burst.x+fleck.x*length,burst.y+fleck.y*length+age*age*17,fleck.size,fleck.size);
    }
  }
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';
}

function tick(timestamp) {
  frame=0;
  if (document.hidden) return;
  const elapsed=timestamp-lastFrame;
  const autoRose=config.quality==='auto' && mobile.matches;
  const interval=timestamp-previousRAF;
  if (autoRose && !paused && !roseEconomy && interval<120 && interval>0) {
    slowFrames=clamp(slowFrames+(interval>26?1:-.6),0,32);
    if (slowFrames>=32) {roseEconomy=true;positionRose();}
  }
  previousRAF=timestamp;
  const targetFPS=autoRose?(roseEconomy || !roseGL?30:60):detail[4];
  if (dirty || elapsed>=1000/targetFPS-1) {
    const dt=Math.min(.06,elapsed*.001);
    if (!paused) {
      clock+=dt;
      if (!drag) {view+=(.157+velocity)*dt;velocity*=Math.exp(-dt*3.2);}
    }
    if(cinemaTick)cinemaTick(timestamp);
    updateShape(timestamp);render();scene.classList.add('painted');lastFrame=timestamp;dirty=false;
  }
  if ((!paused || dirty || cinemaTick) && !scene.classList.contains('unopened')) frame=requestAnimationFrame(tick);
}

function redraw() {
  if (!ctx) return;
  dirty=true;
  if (!frame && !document.hidden) frame=requestAnimationFrame(tick);
}

function updatePalette() {
  scene.dataset.theme=config.theme;
  color=rgb(config.color);
  tint=mix(color,[250,252,255],.48);
  gemColors=[rgba(tint,1),rgba(color,1)];
  glints=[sprite(color),sprite([255,211,145]),sprite(config.theme==='rose'?[255,213,240]:[131,230,192]),sprite([218,234,255])];
  scene.style.setProperty('--accent',rgba(mix(color,[255,255,255],.58),1));
}
