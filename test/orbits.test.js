import {test} from 'node:test';
import assert from 'node:assert/strict';
import {day, j2000, orbit, planetIds} from '../src/orbits.js';

const radius=(id,time)=>Math.hypot(...orbit(id,time,false).position);

test('Earth-Moon barycenter in the J2000 ecliptic, converted to Y up',()=>{
  const [x,y,z] = orbit('earth',j2000,false).position;
  assert.ok(Math.abs(x+.1772)<.0001);
  assert.ok(Math.abs(y)<.00001);
  assert.ok(Math.abs(z+.9672)<.0001);
});

test('Mercury speeds up near perihelion and spans its expected range in AU',()=>{
  const samples=Array.from({length:89},(_,i)=>j2000+i*day);
  samples.sort((a,b)=>radius('mercury',a)-radius('mercury',b));
  const near=samples[0],far=samples.at(-1);
  assert.ok(Math.abs(radius('mercury',near)-.3075)<.001);
  assert.ok(Math.abs(radius('mercury',far)-.4667)<.001);
  function speed(time){
    const before=orbit('mercury',time-day/2,false).position;
    const after=orbit('mercury',time+day/2,false).position;
    return Math.hypot(...after.map((v,i)=>v-before[i]));
  }
  assert.ok(speed(near)>1.5*speed(far));
});

test('compressed display preserves direction and elliptical shape for every planet',()=>{
  assert.equal(planetIds.length,8);
  for(const time of [Date.UTC(1800,0),j2000,Date.UTC(2050,11,31)]) {
    for(const id of planetIds) {
      const normal=orbit(id,time,false), scaled=orbit(id,time,true);
      const factor=Math.hypot(...scaled.position)/Math.hypot(...normal.position);
      for(const field of [o=>o.position,o=>o.at(0),o=>o.at(Math.PI),o=>o.at(Math.PI/2)]){
        field(normal).forEach((v,i)=>assert.ok(Math.abs(v*factor-field(scaled)[i])<1e-9));
      }
    }
  }
  assert.throws(()=>orbit('earth',Date.UTC(2051,0),true),RangeError);
  assert.throws(()=>orbit('earth',Date.UTC(1799,11),false),RangeError);
});
