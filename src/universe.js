import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { starCloud, blackHole } from './deep-space.js';
import { solarSystem } from './solar.js';

const path='/astronomy/models/';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const angles = [
  ['Overview', 24, 36], ['Above', 0, 89.95], ['Below', 0, -89.95], ['Front', 0, 1],
  ['Back', 180, 1], ['Left', -90, 1], ['Right', 90, 1],
  ['High oblique', 120, 54], ['Low oblique', -48, -24], ['Close-up', 16, 27, .53]
];
const defaults = {
  milky:[-23,36], m31:[24,21], m51:[-19,64], m104:[0,8], m87:[0,5], solar:[16,48],
  sgra:[0,14], saturn:[20,19], earth:[-20,13], jupiter:[7,7], moon:[2,4],
  voyager:[58,18,.71], jw:[-14,55], webb:[5,23,.9], hubble:[58,26]
};

function dispose(root) {
  const resources=new Set();
  root.traverse(node=>{
    if(node.geometry) resources.add(node.geometry);
    for(const m of [node.material].flat()) if(m) {
      resources.add(m);
      for(const value of Object.values(m)) if(value?.isTexture) resources.add(value);
    }
  });
  for(const r of resources) {
    r.dispose();
    if(r.isTexture) r.image?.close?.();
  }
}

// No resolved terrain maps exist for these exoplanets. Shade a continuous
// 3D noise field on the sphere instead of projecting an artist's photo.
function concept(id) {
  return new T.ShaderMaterial({
    uniforms:{kind:{value:id==='trappist' ? 0 : id==='kepler' ? 1 : 2}},
    vertexShader:`varying vec3 p;
      void main(){p=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 p;
      uniform int kind;
      float rnd(vec3 a){
        a=fract(a*.1031);
        a+=dot(a,a.zyx+33.31);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec3 a){
        vec3 i=floor(a), f=fract(a);
        f=f*f*(3.-2.*f);
        vec3 d=vec3(1.,0.,0.);
        return mix(mix(mix(rnd(i),rnd(i+d),f.x),mix(rnd(i+d.yxz),rnd(i+d.xxy),f.x),f.y),
          mix(mix(rnd(i+d.yyx),rnd(i+d.xyx),f.x),mix(rnd(i+d.yxx),rnd(i+1.),f.x),f.y),f.z);
      }
      void main(){
        vec3 n=normalize(p), q=n*4.;
        float t=0.;
        for(int i=0;i<8;i++){t+=noise(q)*exp2(-float(i+1)); q=q*2.13+17.;}
        vec3 c=mix(vec3(.14,.31,.45),vec3(.84,.64,.42),smoothstep(.43,.48,t));
        if(kind==1)c=mix(vec3(.26,.29,.49),vec3(.91,.69,.49),
          .5+.35*sin(n.y*45.+9.*t)+.12*cos(n.y*180.+45.*t));
        if(kind==2)c=mix(vec3(.14,.04,.07),vec3(.91,.39,.19),smoothstep(.25,.73,t));
        c=mix(c,vec3(1.,.84,.76),smoothstep(.60,.75,t)*.85);
        float lit=dot(n,normalize(vec3(-1.,.66,.39)));
        float rim=pow(1.-max(dot(n,normalize(cameraPosition)),0.),3.);
        gl_FragColor=vec4(c*(.075+.98*sqrt(max(lit,0.)))+vec3(.34,.5,.7)*rim*smoothstep(-.35,.2,lit),1.);
      }`
  });
}

async function model(item) {
  const {id,group} = item;
  if (group==='Galaxies' || id==='m42' || id==='crab') return starCloud(id);
  if (id==='sgra') return blackHole();
  if (group==='Other systems') return new T.Mesh(new T.SphereGeometry(8.6,96,64),concept(id));
  if (id==='sun' || id==='moon') {
    const map = await new T.TextureLoader().loadAsync(path+id+'.webp');
    map.colorSpace=T.SRGBColorSpace;
    return new T.Mesh(new T.SphereGeometry(8.6,96,64),id==='sun' ?
      new T.MeshBasicMaterial({map}) : new T.MeshStandardMaterial({map}));
  }
  const {scene} = await loader.loadAsync(path+id+'.glb');
  const box=new T.Box3().setFromObject(scene,true);
  const size=box.getSize(new T.Vector3());
  const group3d=new T.Group();
  scene.position.sub(box.getCenter(new T.Vector3()));
  group3d.add(scene);
  group3d.scale.setScalar(17.8/Math.max(...size.toArray()));
  return group3d;
}

export function createViewer(host, navigate) {
  const stage = host.querySelector('.space-stage');
  const markers = host.querySelector('.space-markers');
  const cameraMenu = host.querySelector('.space-angle');
  const play = host.querySelector('.space-play');
  const solarBar = host.querySelector('.space-time');
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  stage.prepend(canvas);
  const camera=new T.PerspectiveCamera(40,1,.01,300);
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false;
  controls.minDistance=11;
  controls.maxDistance=150;
  controls.autoRotateSpeed=.56;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const scene=new T.Scene();
  const sun=new T.DirectionalLight(0xfff3dd,3.5);
  sun.position.set(-5,4,4);
  const fill=new T.DirectionalLight(0x89bcff,2);
  fill.position.set(2,1,-6);
  const ambient=new T.HemisphereLight(0xe9f1ff,0x938bb3,1);
  scene.add(sun,fill,ambient);
  let current, frame, last=0, serial=0, spinning=!reduce.matches, visible=false;
  let pins=[];
  for(const [name] of angles) cameraMenu.add(new Option(name));
  function setView() {
    if(!current) return;
    const i=cameraMenu.selectedIndex;
    const [yaw,elevation,factor=1]=(!i && defaults[current.item.id]) || angles[i].slice(1);
    const solar=current.item.id==='solar';
    const close=solar && i===angles.length-1;
    const distance=(close ? current.innerDistance() : (solar?39:35)*factor) / Math.min(1,camera.aspect);
    camera.position.setFromSphericalCoords(distance,(90-elevation)*Math.PI/180,yaw*Math.PI/180);
    controls.target.set(0,0,0);
    controls.update(0);
  }
  function resize() {
    const w=stage.clientWidth, h=stage.clientHeight;
    if(!w || !h) return;
    const aspect=w/h;
    camera.position.multiplyScalar(Math.min(1,camera.aspect)/Math.min(1,aspect));
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2,1800/Math.max(w,h)));
    renderer.setSize(w,h,false);
    draw();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(stage);
  function mark(id,position,name) {
    const el=document.createElement('button');
    const label=document.createElement('span');
    label.textContent=name || id[0].toUpperCase()+id.slice(1);
    el.append(label);
    el.setAttribute('aria-label','Explore '+el.textContent);
    el.onclick=()=>navigate(id);
    markers.append(el);
    pins.push({el,position,label,width:el.textContent.length*6.6+8});
  }
  const projected=new T.Vector3();
  function draw() {
    if(!current?.object || !visible || document.hidden) return;
    renderer.render(scene,camera);
    const used=[];
    const w=stage.clientWidth, h=stage.clientHeight;
    for(const pin of pins){
      const {el,position}=pin;
      projected.copy(position).project(camera);
      const x=pin.x=(1+projected.x)*w/2, y=pin.y=(1-projected.y)*h/2;
      el.hidden = projected.z>1 || projected.z<0 || x<10 || y<10 || x>w-10 || y>h-10;
      if(el.hidden) continue;
      el.style.transform='translate('+x+'px,'+y+'px)';
    }
    for (const {el,label,x,y,width} of pins) {
      if(el.hidden) continue;
      const offset=width/2+12;
      const place=[[0,18],[0,-18],[offset,0],[-offset,0]].find(([dx,dy])=>{
        const l=x+dx, t=y+dy;
        return l>width/2 && l<w-width/2 && t>9 && t<h-9 &&
          !pins.some(p=>!p.el.hidden && Math.abs(l-p.x)<width/2+8 && Math.abs(t-p.y)<16) &&
          !used.some(([u,v,s])=>Math.abs(l-u)<(width+s)/2 && Math.abs(t-v)<16);
      });
      el.classList.toggle('dot-only',!place);
      if(place) used.push([x+place[0],y+place[1],width]);
      const [dx,dy]=place || [0,18];
      label.style.translate=dx+'px '+dy+'px';
    }
  }
  function tick(now) {
    frame=0;
    if(!current?.object || !visible || document.hidden || !spinning) return;
    frame=requestAnimationFrame(tick);
    if(now-last<32) return;
    const dt=Math.min(.1,(now-last)/1000);
    last=now;
    if(current.update) {
      current.update(dt);
      draw();
    } else controls.update(dt);
  }
  function resume() {
    cancelAnimationFrame(frame);
    controls.autoRotate=spinning && !current?.update;
    play.textContent=spinning ? 'Pause' : 'Play';
    play.title=(spinning?'Pause ':'Start ')+(current?.update?'orbital motion':'camera rotation');
    last=performance.now();
    draw();
    if(visible && spinning && !document.hidden) frame=requestAnimationFrame(tick);
  }
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    resume();
  }).observe(stage);
  document.addEventListener('visibilitychange',resume);
  reduce.addEventListener('change',()=>{spinning=!reduce.matches;resume();});
  controls.addEventListener('change',draw);
  controls.addEventListener('start',()=>{
    if(!current?.update && spinning) { spinning=false; resume(); }
  });
  canvas.onkeydown=e=>{
    const v = new T.Spherical().setFromVector3(camera.position);
    const step=.13;
    switch(e.key) {
      case 'ArrowLeft': v.theta-=step;break;
      case 'ArrowRight': v.theta+=step;break;
      case 'ArrowUp': v.phi-=step;break;
      case 'ArrowDown': v.phi+=step;break;
      case '+': case '=': v.radius*=.87;break;
      case '-': v.radius/=.87;break;
      default:return;
    }
    e.preventDefault();
    camera.position.setFromSpherical(v.makeSafe());
    controls.update(0);
  };
  play.onclick=()=>{spinning=!spinning;resume();};
  cameraMenu.onchange=()=>{setView();draw();};
  solarBar.onclick=()=>draw();
  host.querySelector('.space-reset').onclick=()=>{cameraMenu.selectedIndex=0;setView();draw();};
  function clear() {
    serial++;
    cancelAnimationFrame(frame);
    if(current?.object){
      scene.remove(current.object);
      dispose(current.object);
      renderer.renderLists.dispose();
    }
    current=null;
    markers.replaceChildren();
    pins=[];
    solarBar.replaceChildren();
    solarBar.hidden=true;
    renderer.clear();
  }
  async function show(item) {
    clear();
    if(host.closest('.sky-inspector')) spinning=!reduce.matches && !document.querySelector('.sky-motion.paused');
    const request=serial;
    current={item};
    resize();
    cameraMenu.selectedIndex=0;
    setView();
    const system = item.id==='solar';
    controls.minDistance=system ? .5 : 11;
    cameraMenu.lastElementChild.textContent=system ? 'Inner planets' : 'Close-up';
    const object = system ? solarSystem(mark,solarBar,setView,draw) : {object:await model(item)};
    if(request!==serial) {dispose(object.object);return;}
    Object.assign(current,object);
    if(item.id==='sgra') current.update=dt=>{object.object.material.uniforms.elapsed.value+=dt;};
    solarBar.hidden=!system;
    sun.visible=fill.visible=!system;
    ambient.intensity=system?.72:item.group==='Spacecraft'?2.25:1;
    if(item.id==='milky') mark('solar',new T.Vector3(-4.6,.1,2.45),'Solar System');
    canvas.setAttribute('aria-label',item.name+' in 3D. Drag or use arrows to rotate. Pinch, scroll or use plus and minus to zoom.');
    scene.add(current.object);
    resume();
  }
  return {show,clear};
}
