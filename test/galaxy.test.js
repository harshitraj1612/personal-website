import {test} from 'node:test';
import assert from 'node:assert/strict';
import {core, galaxyPhase, patternSpeed, planetOrbit, skyQuality} from '../public/astronomy/galaxy.js';

test('Match the sky to display density and allow for the cropped panorama',()=>{
  for(const [width,height,dpr,texture] of [
    [1280,720,1,3200],
    [1450,979,2,5600],
    [390,844,3,5600],
    [3840,2160,1,8000]
  ]) {
    const {ratio,textureWidth}=skyQuality(width,height,dpr);
    assert.equal(ratio,dpr);
    assert.equal(textureWidth,texture);
  }
});

test('Respect texture and pixel budgets without scaling below the visible viewport',()=>{
  assert.equal(skyQuality(1450,979,2,4096).textureWidth,3200);
  assert.equal(skyQuality(1450,979,2,2048).textureWidth,1600);
  const {ratio}=skyQuality(3840,2160,2);
  assert.ok(ratio>=1 && 3840*2160*ratio**2<=9000001);
  assert.equal(skyQuality(5120,2880,2).ratio,1);
});

for(const portrait of [false,true]) {
  test(`Planet completes a continuous clockwise orbit in ${portrait?'portrait':'landscape'}`,()=>{
    const period=2*Math.PI/patternSpeed;
    const at=t=>planetOrbit(galaxyPhase(t),portrait?158:635,430,portrait);
    let [x,y]=at(0);
    let turn=0;
    for(let i=1;i<=360;i++){
      const [u,v,scale]=at(i*period/360);
      assert.ok(scale>0 && scale<=1);
      const cross=(x-core[0])*(v-core[1])-(y-core[1])*(u-core[0]);
      const dot=(x-core[0])*(u-core[0])+(y-core[1])*(v-core[1]);
      assert.ok(cross>0);
      turn+=Math.atan2(cross,dot);
      x=u;
      y=v;
    }
    assert.ok(Math.abs(turn-2*Math.PI)<1e-10);
    assert.ok(at(period).every((v,i)=>Math.abs(v-at(0)[i])<1e-9));
  });
}
