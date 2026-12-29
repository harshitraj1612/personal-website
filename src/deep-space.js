import * as T from 'three';

// Positions in a galaxy are a seeded morphological reconstruction, not a
// catalog of measured stars. The observer moves, the stars stay in place.
export function starCloud(id) {
  let seed = 942;
  const random = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  const normal = () => Math.sqrt(-2*Math.log(1-random())) * Math.cos(6.283185*random());
  const positions = [], colors = [], sizes = [];
  function point(x,y,z, rgb, size, light) {
    positions.push(x,y,z);
    colors.push(...rgb.map(v => v*light));
    sizes.push(size);
  }
  const gold = [1,.67,.36], blue = [.36,.61,1], rose = [1,.26,.34], white=[1,.94,.88];
  const tau = 2*Math.PI;
  if (id === 'crab' || id === 'm42') {
    const crab = id === 'crab';
    for (let i=0; i<420; i++) {
      const theta = tau*random(), phi = Math.acos(2*random()-1);
      const l = random(), twist = normal(), radius = 6.6 + normal()*.7;
      const tint = crab ? (l<.7 ? [1,.32,.1] : gold) : (l<.45 ? rose : l<.65 ? blue : [1,.51,.5]);
      for (let j=0; j<105; j++) {
        const a = j/105, spread = a*.22+.03;
        const t = theta+a*twist*.8 + normal()*.025;
        const p = phi + .2*Math.sin(7*a+theta)+normal()*.018;
        const r = crab ? radius+normal()*spread : 1+a*8;
        const x = r*Math.cos(t)*Math.sin(p), z = r*Math.sin(t)*Math.sin(p);
        const y = r*Math.cos(p);
        const haze = random()<.42;
        point(x*1.22, y*.84, z, tint, haze ? .6+random()*1.1 : .1, haze ? .007 : .22);
      }
    }
    for(let i=0;i<4300;i++) point(normal()*2.7,normal()*2,normal()*2,crab ? blue : [.58,.92,1],1.5,.009);
    for(let i=0;i<240;i++) point(normal()*4,normal()*3,normal()*3,white,.13+random()*.19,1.4);
  } else {
    const ring = id==='m104', oval = id==='m87', barred = id==='milky', pair = id==='m51';
    const radius = pair ? 7.2 : 9.8;
    if (!oval) {
      // Young blue associations and emission knots trace the thinner arms.
      for (let i=0; i<68000; i++) {
        const r = Math.sqrt(random())*radius;
        const a = Math.floor(random()*(barred ? 4 : 2));
        const loose = random()<(id==='m31' ? .68 : .53);
        const theta = ring || loose ? tau*random() :
          a*tau/(barred ? 4 : 2) + Math.log(Math.max(.25,r/radius))*3.85
          + .12*Math.sin(r*2+a)+normal()*(.23+.06*Math.sin(r*4+a));
        const x = r*Math.cos(theta), z = r*Math.sin(theta);
        const y = normal()*(loose ? .46 : .19);
        const haze = random()<.55;
        const lane = ring && r>6.3 && r<7.8;
        const attenuation = (lane ? .035 : 1) * Math.min(1,(radius-r)*.64) * (loose?.8:1)
          * (.76+.22*Math.sin(6*theta+r*4.2)) * (1.35-.73*r/radius);
        const tint = r<radius*.37 || ring ? gold : random()<.67 ? blue : white;
        point(x,y,z,tint,haze ? .32+random()*1.12 : .055+random()**6*.13,
          attenuation*(haze ? .011 : .15+random()**5*2.2));
        if (!loose && !ring && random()<.006) {
          const gas = random()<.52 ? rose : blue;
          for(let k=0;k<24;k++) point(x+normal()*.17,y+normal()*.08,z+normal()*.18,gas,.12+random()*.37,.066);
        }
      }
    }
    function bulge(n, cx, cz, size, squash, length) {
      for(let i=0;i<n;i++) {
        const r = (.18+random()**1.5*1.7)*size;
        const x = normal()*r*length, y=normal()*r*squash, z=normal()*r;
        if (x*x+y*y+z*z>110) continue;
        const haze = random()<.6;
        const dust = ring && Math.abs(y)<.14 && z>0;
        point(x+cx,y,z+cz,random()<.7 ? gold : white,haze ? .54+random()*.78 : .11,
          (dust ? .03 : 1)*(haze ? .013 : .45));
      }
    }
    bulge(oval ? 54000 : ring ? 32000 : 12000,0,0,oval ? 4.1 : ring ? 2.75 : .98,oval ? .9 : .7,barred ? 2.5 : 1);
    if(pair) bulge(6200,7,-4,1.18,.9,1);
    if(oval) for(let i=0;i<3600;i++) {
      const r=random()*9;
      point(r, r*.44+normal()*.12,normal()*.14,blue,.23,.09);
    }
  }
  const geometry = new T.BufferGeometry();
  for (const [name,data,size] of [['position',positions,3],['tint',colors,3],['diameter',sizes,1]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,size));
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.CustomBlending,
    blendSrc:T.OneFactor, blendDst:T.OneFactor,
    uniforms:{height:{value:500}},
    vertexShader:`
      uniform float height;
      attribute float diameter;
      attribute vec3 tint;
      varying vec3 light;
      void main(){
        vec4 eye = modelViewMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*eye;
        float d = diameter*height*projectionMatrix[1][1]*.5/-eye.z;
        gl_PointSize = max(1.4,d);
        light = tint * min(1., d*d/1.96);
      }`,
    fragmentShader:`
      varying vec3 light;
      void main(){
        vec2 v=2.*gl_PointCoord-1.;
        float k=max(0.,1.-dot(v,v));
        vec3 c=light*k*k*k;
        gl_FragColor=vec4(c,max(max(c.r,c.g),c.b));
      }`
  });
  const cloud=new T.Points(geometry,material);
  const viewport=new T.Vector2();
  cloud.onBeforeRender = renderer => { material.uniforms.height.value=renderer.getDrawingBufferSize(viewport).y; };
  return cloud;
}

// An idealized thin disk around a non-spinning black hole. Integrate u=Rs/r
// along rays using the Schwarzschild null orbit equation u'' = 1.5u² - u.
// The observer is distant. OrbitControls change inclination and field width.
// Emissivity, color, and the approaching-side brightness are illustrative.
export function blackHole() {
  const material = new T.ShaderMaterial({
    uniforms:{elapsed:{value:0}},
    transparent:true, depthWrite:false,
    vertexShader:`varying vec2 ndc;
      void main(){ ndc=position.xy; gl_Position=vec4(ndc,0.,1.); }`,
    fragmentShader:`
      uniform mat4 projectionMatrix;
      uniform float elapsed;
      varying vec2 ndc;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p) {
        vec2 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
          mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.y);
      }
      void main(){
        vec2 uv=ndc*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
        float b=max(.0001,length(uv)*length(cameraPosition)*.31);
        if(b>14.) discard;
        vec3 eye=normalize(cameraPosition);
        vec3 transverse=normalize(vec3(uv,0.)*mat3(viewMatrix));
        float u=0., v=1./b, prev=eye.y, stepSize=.075;
        vec3 light=vec3(0.);
        float vis=1.;
        for(int i=1;i<=96;i++){
          float old=u;
          v+=.5*stepSize*(1.5*u*u-u);
          u+=stepSize*v;
          v+=.5*stepSize*(1.5*u*u-u);
          float a=float(i)*stepSize;
          vec3 pos=cos(a)*eye + sin(a)*transverse;
          if(prev*pos.y<=0. && prev!=pos.y){
            float r=1./max(.001,mix(old,u,prev/(prev-pos.y)));
            if(r>=3. && r<11.){
              float f=(r-3.)/8.;
              float azimuth=atan(pos.z,pos.x)-elapsed*3./pow(r,1.5);
              vec2 lane=vec2(r*12.+sin(azimuth),cos(azimuth)*4.+r*3.);
              float heat=(.42+.58*noise(lane)+.27*noise(lane*4.));
              heat*=1.1-.56*transverse.x*eye.z+.56*transverse.z*eye.x;
              heat*=smoothstep(0.,.055,f)*(1.-smoothstep(.4,1.,f))*exp(-1.8*f);
              light+=vis*heat*vec3(1.8,.56+.44*heat,.19+.49*heat*heat);
              vis*=.18;
            }
          }
          if(u>=1. || u<=0.) break;
          prev=pos.y;
        }
        float edge=abs(b-2.598);
        light+=vec3(1.,.62,.3)*(.87*exp(-edge*45.)+.24*exp(-edge*2.));
        float alpha=max(1.-smoothstep(2.57,2.62,b),min(1.,light.r*2.));
        gl_FragColor=vec4(light/max(alpha,.001),alpha);
      }`
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;
  return mesh;
}
