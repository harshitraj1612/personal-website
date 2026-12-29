import { renderer, skyImage } from './render.js';
import { core } from './galaxy.js';

import { setupAtlas } from './atlas.js';
import { formText } from './fall.js';
const $ = selector => document.querySelector(selector);
setupAtlas();
const seen = new Set();
let finishTitle, currentTitle;
const space = $('#space');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const views = [
  ['Deep space', 'Among the ', 'stars'],
  ['Spiral galaxy','Galactic ', 'core'],
  ['Exoplanet','A distant ', 'world']
];
let gpu;
try { gpu=await renderer(space); } catch(error) { console.warn('Using still panorama',error); }
let w,h,base,dpr,world,viewsAt,active=0,detail=0,ready=false;
let target, camera, paused=reduce.matches, time=0, last=0, request=0;
const pointer=[0,0], aim=[0,0], touches=new Map();
const labels=[$('.core'),$('.planet')];

function layout(){
  w=space.clientWidth; h=space.clientHeight;
  dpr=Math.min(devicePixelRatio||1,2.5,Math.sqrt(8500000/(w*h)));
  space.width=Math.round(w*dpr); space.height=Math.round(h*dpr);
  base=Math.max(w/1530,h/870);
  const width=w/base, height=h/base;
  const mid=clamp(970-width*.115,800,970);
  const top=clamp(470,height/2+2,910-height/2);
  world=gpu?[Math.max(302,mid-width*.278),top+height*.028]:[302,515];
  viewsAt=[
    {x:mid,y:top,z:1},
    {x:core[0],y:core[1]+height*.032,z:Math.min(2.36,Math.max(2.08,width/415))},
    {x:world[0],y:world[1]+18,z:clamp(Math.min(width,height)/310,1.45,4.6)}
  ];
  select(active,true);
}
function bounds(view) {
  const x=w/(2*base*view.z),y=h/(2*base*view.z);
  view.x=clamp(view.x,x,1600-x);
  view.y=clamp(view.y,y,912.6-y);
  return view;
}
function select(index,instant=false) {
  active=(index+views.length)%views.length;
  target=bounds({...viewsAt[active]});
  if(instant || reduce.matches) camera={...target};
  $('nav [aria-current]')?.removeAttribute('aria-current');
  $('nav [data-view="'+active+'"]').setAttribute('aria-current','true');
  const [kind,title,accent]=views[active];
  $('#index').textContent='0'+(active+1);

  if (currentTitle !== title) {
    finishTitle?.();
    currentTitle = title;
    $('#type').textContent=kind;
    const emphasis = document.createElement('em');
    emphasis.textContent = accent;
    $('h1').replaceChildren(title, emphasis);
    if (!seen.has(title)) {
      seen.add(title);
      finishTitle = formText($('.description'), 'h1, #type');
    }
  }
  if(!instant&&!reduce.matches) $('.description').animate([{opacity:.15,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:500});
  schedule();
}
function zoom(factor,x=w/2,y=h/2){
  const previous=target.z;
  const next=clamp(previous*factor,1,5);
  const diff=(1/previous-1/next)/base;
  target=bounds({x:target.x+(x-w/2)*diff,y:target.y+(y-h/2)*diff,z:next});
  if(next===1 && previous!==1) select(0);
  schedule();
}
function schedule(){
  if(!request && !document.hidden && !$('.atlas').open) request=requestAnimationFrame(draw);
}
function draw(now){
  request=0;
  const dt=Math.min(.05,(now-last)/1000);
  if(!paused && dt<.015 && !touches.size && target.z===camera.z && target.x===camera.x && target.y===camera.y) {schedule();return}
  last=now;
  if(!paused) time+=dt;
  let moving=false;
  const follow=reduce.matches?1:1-Math.exp(-dt*(touches.size?30:6));
  for(const k in target){
    const diff=target[k]-camera[k];
    if(Math.abs(diff)>.0001) {camera[k]+=diff*follow; moving=true}
    else camera[k]=target[k];
  }
  if(!paused) for(let i=0;i<2;i++) pointer[i]+=(aim[i]-pointer[i])*(1-Math.exp(-dt*3));
  const [px,py]=pointer;
  const scale=base*camera.z;
  const fw=w/(2*scale),fh=h/(2*scale);
  const x=clamp(camera.x+(px*8+Math.sin(time*.08)*4)/camera.z,fw,1600-fw);
  const y=clamp(camera.y+(py*5+Math.sin(time*.12)*3)/camera.z,fh,912.6-fh);
  const planet=gpu?[world[0]-(px*12+Math.sin(time*.115)*6)/camera.z,world[1]-(py*10+Math.sin(time*.14)*4)/camera.z]:world;
  if(gpu && ready) gpu.draw([x,y,fw,fh],time,planet,pointer,dpr,camera.z);
  else {
    space.style.backgroundSize=1600*scale+'px auto';
    space.style.backgroundPosition=(fw-x)*scale+'px '+(fh-y)*scale+'px';
  }
  const coords=[[925,312],[planet[0]-33,planet[1]-32]];
  labels.forEach((label,i)=>{
    const sx=(coords[i][0]-x)*scale+w/2, sy=(coords[i][1]-y)*scale+h/2;
    label.hidden=active!==0||sx<25||sx>w-40||sy<90||sy>h*.7;
    label.style.transform='translate3d('+sx+'px,'+sy+'px,0)';
    label.classList.toggle('compact',sx<188);
  });
  $('#minus').disabled=target.z<=1;
  $('#plus').disabled=target.z>=5;
  if(moving||!paused) schedule();
}

function description(button, label){
  button.title=label;
  button.setAttribute('aria-label',label);
}
function setMotion(stop){
  paused=stop;
  $('#motion').classList.toggle('paused',stop);
  description($('#motion'),stop?'Play motion':'Pause motion');
  schedule();
}
function toggleLabels(){
  const hidden=$('main').classList.toggle('immersive');
  $('#labels').setAttribute('aria-pressed',String(!hidden));
  description($('#labels'),hidden?'Show controls':'Hide controls');
  document.dispatchEvent(new Event('atlaschange'));
}
document.querySelectorAll('[data-view]').forEach(button=>button.onclick=()=>select(Number(button.dataset.view)));
$('#motion').onclick=()=>setMotion(!paused);
$('#labels').onclick=toggleLabels;
$('#plus').onclick=()=>zoom(1.4);
$('#minus').onclick=()=>zoom(1/1.4);
$('#home').onclick=()=>select(0);
$('#expand').hidden=!document.fullscreenEnabled;
$('#expand').onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { $('#expand').hidden=true; }
};
document.addEventListener('fullscreenchange',()=>description($('#expand'),document.fullscreenElement?'Exit full screen':'Full screen'));
addEventListener('keydown',e=>{
  if($('.atlas').open||e.metaKey||e.ctrlKey||e.altKey) return;
  if(e.key==='Escape'&&$('main').classList.contains('immersive')) toggleLabels();
  if(e.key==='ArrowRight') select(active+1);
  if(e.key==='ArrowLeft') select(active-1);
  if(e.key==='+'||e.key==='=') zoom(1.4);
  if(e.key==='-') zoom(1/1.4);
  if(e.key==='Home'||e.key==='0') select(0);
});
space.addEventListener('wheel',e=>{
  e.preventDefault();
  zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-180,180)*.002),e.clientX,e.clientY);
},{passive:false});
space.onpointerdown=e=>{
  space.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,e);
};
space.onlostpointercapture=e=>touches.delete(e.pointerId);
space.onpointerleave=()=>{aim.fill(0)};
space.onpointermove=e=>{
  if(e.pointerType==='mouse'){
    aim[0]=2*e.clientX/w-1; aim[1]=2*e.clientY/h-1;
  }
  const old=touches.get(e.pointerId);
  if(!old) return;
  touches.set(e.pointerId,e);
  const other=[...touches.values()].find(p=>p.pointerId!==e.pointerId);
  if(other){
    const distance=p=>Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY);
    zoom(distance(e)/Math.max(1,distance(old)),(e.clientX+other.clientX)/2,(e.clientY+other.clientY)/2);
  }else{
    target.x-=(e.clientX-old.clientX)/(base*target.z);
    target.y-=(e.clientY-old.clientY)/(base*target.z);
    bounds(target);
    schedule();
  }
};
space.ondblclick=e=>target.z>1?select(0):zoom(2.3,e.clientX,e.clientY);
reduce.addEventListener('change',e=>setMotion(e.matches));
addEventListener('resize',layout);
document.addEventListener('atlaschange',schedule);
document.addEventListener('visibilitychange',()=>{last=performance.now();schedule()});
space.onwebglcontextlost=e=>{e.preventDefault(); ready=false; schedule()};
space.onwebglcontextrestored=async()=>{gpu=await renderer(space).catch(()=>null);detail=0;loadSky(1600)};
const loading=new Set();
async function loadSky(size) {
  if(!size || size<=detail || size>(gpu?.limit||8000) || loading.has(size)) return;
  loading.add(size);
  let image;
  try {
    image=await skyImage(size,!!gpu);
    if(size<=detail) return;
    if(gpu) gpu.load(image);
    else space.style.backgroundImage='url('+image.src+')';
  } catch { return } finally {
    image?.close?.();
    loading.delete(size);
  }
  detail=size;ready=true;schedule();
  if(size===1600) upgrade();
}
function upgrade() {
  if(!detail)return;
  const needed=base*1600*dpr*target.z;
  // Cap decoded texture memory on smaller devices.
  const deviceLimit = matchMedia('(pointer:coarse)').matches ? 5600 : 8000;
  const choices=[1600,3200,5600,8000].filter(s=>s<=Math.min(deviceLimit,gpu?.limit||8000));
  loadSky(choices.find(s=>s>=needed*.9)||choices.at(-1));
}
let pending;
function requestDetail(){
  clearTimeout(pending);
  pending=setTimeout(upgrade,240);
}
for(const event of ['click','wheel','pointerup','dblclick','keydown','resize']) addEventListener(event,requestDetail,{passive:true});
if (new URLSearchParams(location.search).get('from') === 'portfolio') {
  const back = $('.brand');
  back.textContent = '← Portfolio';
  back.style.letterSpacing = '.04em';
  back.style.fontSize = '15px';
  description(back, 'Back to portfolio');
  back.onclick = () => {
    if (document.referrer === location.origin + '/' && history.length > 1) history.back();
    else location.href = '/#home';
  };
}
layout();
setMotion(paused);
loadSky(1600);
