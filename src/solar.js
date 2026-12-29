import * as T from 'three';
import { day, orbit, planetIds } from './orbits.js';

const sizes = [.105,.135,.14,.115,.32,.27,.207,.2];
const start = Date.UTC(1800,0,1), end = Date.UTC(2051,0,1);

function texture(id, redraw) {
  const map = new T.TextureLoader().load('/astronomy/models/'+id+'-orbit.webp',redraw);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function solarSystem(mark, bar, reframe, redraw) {
  const scene = new T.Group();
  const clock = document.createElement('time');
  const scale = document.createElement('button');
  const speed = document.createElement('select');
  speed.setAttribute('aria-label','Orbital speed');
  for(const rate of [1,6,30]) speed.add(new Option(rate+(rate===1?' day/s':' days/s'),rate));
  speed.value = '6';
  bar.append(clock,speed,scale);
  const now = Date.now();
  let time = now >= start && now < end ? now : Date.UTC(2000,0,1,12);
  let compressed = true;
  const shape = new T.SphereGeometry(1,32,24);
  const sun = new T.Mesh(shape,new T.MeshBasicMaterial({map:texture('sun',redraw)}));
  const glow = document.createElement('canvas');
  glow.width=glow.height=128;
  const ctx=glow.getContext('2d');
  const corona=ctx.createRadialGradient(64,64,0,64,64,64);
  corona.addColorStop(0,'#fffae6');
  corona.addColorStop(.23,'#ffb851ab');
  corona.addColorStop(.48,'#f97b1e35');
  corona.addColorStop(1,'#ff7d1500');
  ctx.fillStyle=corona;
  ctx.fillRect(0,0,128,128);
  const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glow),transparent:true,depthWrite:false}));
  halo.scale.setScalar(11);
  sun.add(halo);
  sun.scale.setScalar(.49);
  scene.add(sun,new T.PointLight(0xffebd9,3,0,0));
  mark('sun',sun.position);
  const bodies = planetIds.map((id,i) => {
    const mesh = new T.Mesh(shape,new T.MeshStandardMaterial({map:texture(id,redraw)}));
    if(id==='saturn'){
      const rings=new T.Mesh(new T.RingGeometry(1.2,2.1,64),new T.MeshBasicMaterial({color:0xf7d398,transparent:true,opacity:.75,side:T.DoubleSide}));
      rings.rotation.x=1.12;
      mesh.add(rings);
    }
    const track = new T.LineLoop(new T.BufferGeometry(),
      new T.LineBasicMaterial({color:0x96b8e7,transparent:true,opacity:.45}));
    scene.add(mesh,track);
    mark(id,mesh.position);
    return {mesh,track,id};
  });
  function drawPaths() {
    scale.textContent = compressed ? 'Compressed' : 'AU spacing';
    scale.title = compressed ? 'Use true relative distances' : 'Spread the inner orbits apart';
    scale.setAttribute('aria-pressed',String(!compressed));
    const factor = compressed ? 1 : 11.4/30.07;
    sun.scale.setScalar(compressed ? .49 : .045);
    bodies.forEach(({mesh,track,id},i) => {
      const {at} = orbit(id,time,compressed);
      mesh.scale.setScalar(sizes[i]*(compressed ? 1 : i<4 ? .15 : .62));
      track.geometry.setFromPoints(Array.from({length:256},(_,n)=>new T.Vector3(...at(n*Math.PI/128)).multiplyScalar(factor)));
      track.geometry.computeBoundingSphere();
    });
  }
  function update(dt) {
    const nextTime = time+dt*Number(speed.value)*day;
    if (nextTime >= end || Math.floor(nextTime/day/365)!==Math.floor(time/day/365)){
      time = nextTime >= end ? start : nextTime;
      drawPaths();
    } else time = nextTime;
    const date = new Date(time).toISOString().slice(0,10);
    if(clock.dateTime!==date) clock.textContent=clock.dateTime=date;
    for(const {id,mesh} of bodies)
      mesh.position.fromArray(orbit(id,time,compressed).position).multiplyScalar(compressed ? 1 : 11.4/30.07);
  }
  scale.onclick = () => { compressed=!compressed; drawPaths(); update(0); reframe(); };
  drawPaths();
  update(0);
  return {object:scene,update,innerDistance:()=>compressed ? 17 : 2.2};
}
