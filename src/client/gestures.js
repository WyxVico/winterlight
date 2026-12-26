// MediaPipe palm detector + landmark model, run directly on RGB pixels.
// No WebGL context, file requests or cross-origin isolation needed.
async function palmEngine(factory,assets){
  const m=await factory({wasmBinary:assets.wasm,printErr:()=>{}});
  function runner(bytes){
    const addr=m._malloc(bytes.length);m.HEAPU8.set(bytes,addr);
    const status=m.TFLiteWebModelRunner.CreateFromBufferAndOptions(addr,bytes.length,
      {numThreads:1,enableProfiling:false,maxProfilingBufferEntries:1024});
    if(!status.ok())throw Error(status.errorMessage());
    const r=status.value(),args=r.GetInputs(),outs=r.GetOutputs();
    const input=args.get(0),outputs=Array.from({length:outs.size()},(_,i)=>outs.get(i));
    return {input,outputs,run(){if(!r.Infer())throw Error('infer');}};
  }
  const palm=runner(assets.palm),joints=runner(assets.joints);
  const anchors=[];
  for(const [grid,reps] of [[24,2],[12,6]]){
    for(let y=0;y<grid;y++)for(let x=0;x<grid;x++)for(let k=0;k<reps;k++)anchors.push([(x+.5)/grid,(y+.5)/grid]);
  }
  // Maps a square crop in model coordinates back to the unmirrored camera frame.
  function transform(box,u,v){
    return [box.x+box.size*(u*box.c-v*box.s),box.y+box.size*(u*box.s+v*box.c)];
  }
  function crop(image,box,res,input,edge){
    const {width:w,height:h,data}=image;
    const du=box.size/res,cs=box.c*du,sn=box.s*du;
    let i=0;
    const [ox,oy]=transform(box,.5/res-.5,.5/res-.5);
    for(let j=0;j<res;j++){
      let ax=ox-j*sn-.5,ay=oy+j*cs-.5;
      for(let k=0;k<res;k++,ax+=cs,ay+=sn){
        if(!edge && (ax<0||ay<0||ax>=w-1||ay>=h-1)){
          input[i++]=0;input[i++]=0;input[i++]=0;continue;
        }
        const x=Math.max(0,Math.min(w-1.001,ax)),y=Math.max(0,Math.min(h-1.001,ay));
        const xi=x|0,yi=y|0,dx=x-xi,dy=y-yi;
        let a=4*(yi*w+xi),b=a+4*w;
        for(let c=0;c<3;c++,a++,b++){
          input[i++]=((1-dy)*((1-dx)*data[a]+dx*data[a+4])+dy*((1-dx)*data[b]+dx*data[b+4]))/255;
        }
      }
    }
  }
  function detectPalm(image){
    const {width:w,height:h}=image,side=Math.max(w,h);
    crop(image,{x:w/2,y:h/2,size:side,c:1,s:0},192,palm.input.data(),false);
    palm.run();
    const data=palm.outputs[0].data(),scores=palm.outputs[1].data();
    let best=-1,limit=.08;
    for(let i=0;i<scores.length;i++)if(scores[i]>limit){best=i;limit=scores[i];}
    if(best<0)return null;
    const [x,y]=anchors[best],k=best*18,scale=side/192;
    const theta=Math.atan2(data[k+9]-data[k+5],data[k+8]-data[k+4])+Math.PI/2;
    const c=Math.cos(theta),s=Math.sin(theta),size=scale*Math.max(data[k+2],data[k+3]);
    if(size<8)return null;
    return {x:w/2+(x-.5)*side+data[k]*scale+.5*size*s,
            y:h/2+(y-.5)*side+data[k+1]*scale-.5*size*c,c,s,size:size*2.6};
  }
  function nextCrop(p){
    const tx=.25*p[5].x+.5*p[9].x+.25*p[13].x,ty=.25*p[5].y+.5*p[9].y+.25*p[13].y;
    const angle=Math.atan2(ty-p[0].y,tx-p[0].x)+Math.PI/2;
    const c=Math.cos(angle),s=Math.sin(angle);
    let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
    for(const point of p){
      const x=point.x*c+point.y*s,y=point.y*c-point.x*s;
      xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
    }
    const x=(xmin+xmax)/2,y=(ymin+ymax)/2-.09*(ymax-ymin),size=Math.max(xmax-xmin,ymax-ymin)*1.93;
    return {x:x*c-y*s,y:y*c+x*s,size,c,s};
  }
  let tracked=null;
  return image=>{
    const region=tracked||detectPalm(image);
    if(!region)return null;
    crop(image,region,224,joints.input.data(),true);
    joints.run();
    tracked=null;
    if(joints.outputs[1].data()[0]<.52)return null;
    const a=joints.outputs[0].data(),points=[];
    for(let i=0;i<63;i+=3){
      const [x,y]=transform(region,a[i]/224-.5,a[i+1]/224-.5);
      points.push({x,y});
    }
    const next=nextCrop(points);
    if(next.size>15 && next.size<Math.max(image.width,image.height)*3)tracked=next;
    for(const p of points){p.x/=image.width;p.y/=image.height;}
    return points;
  };
}
// Run the same local models in a worker or directly if local workers are blocked.
async function createVisionWorker(onStage=()=>{}){
  if(typeof WebAssembly!=='object')throw Error('wasm unsupported');
  const unpack=key=>{
    const node=modelAssets.querySelector('#mp-'+key);
    if(!node)throw Error('missing model');
    const raw=atob(node.textContent),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return fflate.gunzipSync(bytes);
  };
  if(typeof loadEmbedded==='function')await Promise.all(['mp-palm','mp-joints'].map(loadEmbedded));
  const data={palm:unpack('palm'),joints:unpack('joints')};
  const simd=WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11));
  async function make(mode){
    if(typeof loadEmbedded==='function')await loadEmbedded('mp-'+mode);
    data.wasm=unpack(mode);
    if(typeof Worker==='function'){
      let worker,url;
      try{
        const source=[tflite_web_api_ModuleFactory.toString(),palmEngine.toString()];
        const script='var _scriptDir="";const factory=('+source[0]+');\n'+source[1]+'\n'+
          `let infer;
          onmessage=async({data})=>{
            try{
              if(data.wasm){infer=await palmEngine(factory,data);postMessage({ready:true});}
              else postMessage({points:infer(data)});
            }catch(err){postMessage({error:String(err)});}
          };`;
        url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
        worker=new Worker(url);
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('worker timeout')),10000);
          worker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};
          worker.onmessage=e=>{clearTimeout(timeout);e.data.ready?resolve():reject(Error(e.data.error));};
          worker.postMessage(data);
        });
        let local=null;
        return {
          async infer(image){
            if(local)return local(image);
            try{
              return await new Promise((ok,fail)=>{
                const t=setTimeout(()=>fail(Error('frame timeout')),4500);
                worker.onerror=e=>{clearTimeout(t);fail(Error(e.message));};
                worker.onmessage=e=>{clearTimeout(t);e.data.error?fail(Error(e.data.error)):ok(e.data.points);};
                worker.postMessage(image);
              });
            }catch{
              worker.terminate();onStage('正在切换到兼容模式…');
              local=await palmEngine(tflite_web_api_ModuleFactory,data);
              return local(image);
            }
          },
          background:true,shutdown(){worker.terminate();local=null;}
        };
      }catch{worker?.terminate();}
      finally{if(url)URL.revokeObjectURL(url);}
    }
    onStage('正在启动兼容模式…');
    const infer=await palmEngine(tflite_web_api_ModuleFactory,data);
    return {infer,background:false,shutdown(){}};
  }
  if(simd){
    try{return await make('fast');}
    catch{onStage('正在切换到通用模式…');}
  }
  return make('base');
}
// 21 hand landmarks. Normalize distances by palm width, use joint angles
// instead of skin colour or a stored background.
function poseOf(p,aspect){
  const dist=(i,j)=>Math.hypot((p[i].x-p[j].x)*aspect,p[i].y-p[j].y);
  const palm=Math.max(dist(5,17),dist(0,9)*.82,.001);
  const fingers=[5,9,13,17].map(i=>
    dist(0,i+3)>dist(0,i+1)+.11*palm &&
    dist(i,i+3)>.82*(dist(i,i+1)+dist(i+1,i+2)+dist(i+2,i+3)));
  const count=fingers.filter(Boolean).length;
  if(dist(4,8)<palm*.32 && fingers.slice(1).some(Boolean))return 'pinch';
  if(count>=4)return 'open';
  if(count===3 || (count===2 && fingers[0] && fingers[1] && dist(4,5)>palm*.65))return 'heart';
  if(count===0 && dist(8,0)<palm*1.62)return 'close';
  return '';
}
(()=>{
  const toggle=$('hand'),panel=$('hand-panel'),video=$('hand-video'),status=$('hand-status');
  const mesh=$('skeleton'),ink=mesh.getContext('2d');
  let latestStatus='';
  const say=s=>{latestStatus=s;const label=tr(s);if(status.textContent!==label)status.textContent=label;};
  document.addEventListener('winterlanguage',()=>{if(latestStatus)say(latestStatus);});
  let session=0,stream,engine,timer,previousX=null,stable='',candidate='',repeats=0;
  function release(){
    ++session;clearTimeout(timer);
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    video.srcObject=null;engine?.shutdown();engine=null;previousX=null;
    stable=candidate='';repeats=0;ink.clearRect(0,0,mesh.width,mesh.height);
    toggle.setAttribute('aria-pressed','false');
  }
  function dismiss(){release();panel.hidden=true;}
  function fail(text){release();say(text);$('hand-retry').hidden=false;}
  function track(p){
    const W=mesh.width,H=mesh.height;
    ink.clearRect(0,0,W,H);
    if(p){
      ink.lineWidth=2;ink.strokeStyle='#fff3cdbe';ink.fillStyle='#fff6dd';
      ink.beginPath();
      for(const line of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]){
        line.forEach((i,j)=>j?ink.lineTo(p[i].x*W,p[i].y*H):ink.moveTo(p[i].x*W,p[i].y*H));
      }
      ink.stroke();
      for(const pt of p){ink.beginPath();ink.arc(pt.x*W,pt.y*H,3,0,tau);ink.fill();}
    }
    if(document.querySelector('dialog[open]:not(#album)') || !$('card-opening').hidden){candidate=stable='';repeats=0;previousX=null;return;}
    const pose=p?poseOf(p,W/H):'';
    if(p && pose!=='pinch' && !album.open){
      const x=1-p[9].x;
      if(previousX!==null && Math.abs(x-previousX)<.15 && Math.abs(x-previousX)>.006){
        view+=(x-previousX)*3.5;redraw();
      }
      previousX=x;
    }else previousX=null;
    if(pose===candidate)repeats++;else{candidate=pose;repeats=1;}
    if(repeats<3 || (pose && pose===stable))return;
    stable=pose;
    if(!pose){say(p?'手势停留片刻':'把手放入画面');return;}
    say(({open:'张掌 · 星光散开',close:'握拳 · 聚成树',heart:'三指 · 爱心',pinch:config.photos.length?(revealed()?'捏合 · 放大照片':'先张掌展开星空'):'这棵树没有照片'})[pose]);
    window.dispatchEvent(new CustomEvent('winter-hand-'+pose,{detail:{x:1-p[8].x,y:p[8].y}}));
  }
  async function start(){
    release();const id=session;
    $('hand-retry').hidden=true;panel.hidden=false;toggle.setAttribute('aria-pressed','true');
    if(!navigator.mediaDevices?.getUserMedia){fail(window.isSecureContext?'当前浏览器不支持相机，请用新版 Chrome 或 Edge 打开。':'浏览器要求安全连接，请用 HTTPS 网址或在电脑上双击贺卡打开。');return;}
    say('正在打开相机…');
    try{
      const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:480},height:{ideal:360}},audio:false});
      if(id!==session){camera.getTracks().forEach(t=>t.stop());return;}
      stream=camera;video.srcObject=stream;await video.play();
      if(id!==session)return;
      say('正在加载本地识别…');
      const runner=await createVisionWorker(msg=>{if(id===session)say(msg);});
      if(id!==session){runner.shutdown();return;}
      engine=runner;
      const sample=document.createElement('canvas');
      const paint=sample.getContext('2d',{willReadFrequently:true});
      async function send(){
        if(id!==session)return;
        if(video.readyState<2 || !video.videoWidth){timer=setTimeout(send,120);return;}
        const last=performance.now();
        try{
          const factor=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight));
          const width=Math.round(video.videoWidth*factor),height=Math.round(video.videoHeight*factor);
          if(sample.width!==width || sample.height!==height){
            mesh.width=sample.width=width;mesh.height=sample.height=height;
          }
          paint.drawImage(video,0,0,width,height);
          const data=paint.getImageData(0,0,width,height).data;
          const points=await runner.infer({data,width,height});
          if(id!==session)return;
          track(points);
          timer=setTimeout(send,Math.max(runner.background?4:32,(runner.background?72:112)-(performance.now()-last)));
        }catch(e){if(id===session)fail('相机画面读取失败，请关闭其他视频应用后重试。');}
      }
      say('把手放入画面');send();
    }catch(e){
      if(id!==session)return;
      const reason={NotAllowedError:'相机未授权，请在浏览器中允许相机访问。',NotFoundError:'未找到摄像头，请检查连接。',NotReadableError:'摄像头可能被占用，请关闭其他视频应用后重试。'};
      fail(reason[e.name]||(!stream?'相机打开失败，请检查系统相机权限。':String(e).includes('missing model')?'文件缺少手势模型，请重新下载完整贺卡。':'浏览器无法运行本地模型，请使用新版 Chrome 或 Edge，并允许 WebAssembly。'));
    }
  }
  $('hand-retry').onclick=start;
  toggle.onclick=()=>panel.hidden?start():dismiss();
  $('hand-stop').onclick=()=>{dismiss();toggle.focus();};
  window.addEventListener('pagehide',dismiss);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dismiss();});
})();
if(document.body.classList.contains('viewer')){
  let controlsTimer;
  function showPlayback(){
    document.body.classList.remove('quiet');
    clearTimeout(controlsTimer);
    controlsTimer=setTimeout(()=>document.body.classList.add('quiet'),3700);
  }
  for(const event of ['pointerdown','pointermove','keydown','focusin']) document.addEventListener(event,showPlayback,{passive:true});
  const opening=$('card-opening');
  const watcher=new MutationObserver(()=>{if(opening.hidden)showPlayback();});
  watcher.observe(opening,{attributes:true,attributeFilter:['hidden']});
  showPlayback();
}
