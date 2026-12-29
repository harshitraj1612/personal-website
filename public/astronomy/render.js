import { core, galaxyPhase, patternSpeed } from './galaxy.js';

// Both shader passes share the line of nodes, origin and clock. The cold
// dust lane is thinner in projection than the surrounding stellar disk.
const disk = `
const vec2 nucleus = vec2(${core[0]}.,${core[1]}.);
const mat2 axis = mat2(.874,-.486,.486,.874);
`;

const projection = `
${disk}
const vec2 size = vec2(1600.,912.6);
const vec2 center = vec2(301.6,515.3);
const float tilt = .305;
const float perspective = .00016;
const float interval = .31415926536;
uniform float phase;
uniform vec4 frame;
varying vec2 coord, previous, upcoming;
varying vec4 weights;
uniform sampler2D illumination;
#ifdef GRID_LIGHT
varying vec3 lighting;
#else
varying vec2 pattern;
varying float spiralWeight;
#endif

// Preserve the broad exposure of the nucleus. Farther out, let the large
// clouds travel with their fine structure, including in the cropped arms.
vec3 skyLight(vec2 here, vec2 spiral, float strength, vec2 a, vec2 b, vec4 w) {
  vec3 local=texture2D(illumination,here).rgb;
  vec3 dust=texture2D(illumination,a).rgb*w.x+texture2D(illumination,b).rgb*w.y;
  return (texture2D(illumination,spiral).rgb-local)*strength
    + (1.-w.w)*(w.x+w.y)*local + (w.w-w.z)*dust;
}
`;

const vertex = `
attribute vec2 position;
${projection}
// Intersect viewing rays with the inclined disk. Trace its orbits backwards
// and project the source coordinates into the original panorama.
vec2 orbitSource(vec3 disk, float a) {
  float c=cos(a), s=sin(a);
  vec2 q=mat2(c,-s,s,c)*disk.xy;
  return nucleus + axis*(q*vec2(1.,tilt)) / (disk.z+perspective*q.y);
}
float clearSky(vec2 p) {
  // Don't stretch the clipped edges or drag foreground lights into a lane.
  vec2 margin=min(p,size-p);
  return smoothstep(3.,24.,min(margin.x,margin.y))*
    smoothstep(79.,117.,distance(p,center))*
    smoothstep(26.,62.,distance(p,vec2(205.,718.)))*
    smoothstep(12.,32.,distance(p,vec2(782.,67.)))*
    smoothstep(14.,34.,distance(p,vec2(773.,343.)))*
    smoothstep(18.,43.,distance(p,vec2(1350.,506.)));
}
void main() {
  coord=vec2(position.x,-position.y)*frame.zw+frame.xy;
  vec2 uv=(coord-nucleus)*axis/dot(axis[0],axis[0]);
  uv.y/=tilt;
  vec3 plane=vec3(uv,1.-perspective*uv.y);
  float r=length(uv)/plane.z;
  #ifdef GRID_LIGHT
  vec2 pattern;
  float spiralWeight;
  #endif
  pattern=orbitSource(plane,phase)/size;

  // Two overlapping generations of filaments follow the same flow.
  // Renew each at zero weight, before perspective stretches the detail.
  float arc=mod(phase,interval);
  // Limit tangential speed in the outer disk. Trace short arcs there so
  // cropped filaments keep moving without sampling outside the panorama.
  float rate=min(1.,455./max(r,1.));
  vec2 a=orbitSource(plane,arc*rate), b=orbitSource(plane,(arc-interval)*rate);
  previous=a/size;
  upcoming=b/size;
  float blend=smoothstep(0.,interval,arc);
  float disk=smoothstep(48.,128.,r)*(1.-smoothstep(1120.,1530.,r))*clearSky(coord);
  vec2 coverage=disk*vec2(clearSky(a)*(1.-blend),clearSky(b)*blend);
  // Compensate for fine detail lost when the two flow samples overlap.
  float gain=mix(1.,inversesqrt(1.-2.*blend*(1.-blend)),.6);
  weights=vec4(coverage,gain,mix(.32,.87,smoothstep(375.,670.,r)));
  spiralWeight=.34*(1.-smoothstep(430.,595.,r))*disk;
  #ifdef GRID_LIGHT
  lighting=skyLight(coord/size,pattern,spiralWeight,previous,upcoming,weights);
  #endif
  gl_Position=vec4(position,0.,1.);
}`;
const fragment = `
precision highp float;
${projection}
uniform vec2 planet;
uniform vec3 lens;
uniform sampler2D sky;
uniform float time, planetScale;
vec3 photo(vec2 p) { return texture2D(sky,p/size).rgb; }
vec3 galaxy() {
  float coverage=weights.x+weights.y;
  if(coverage<=0. || phase==0.) return photo(coord);
  #ifndef GRID_LIGHT
  vec3 lighting=skyLight(coord/size,pattern,spiralWeight,previous,upcoming,weights);
  #endif
  vec3 filaments=texture2D(sky,previous).rgb*weights.x+texture2D(sky,upcoming).rgb*weights.y;
  vec3 color=lighting+filaments*weights.z;
  if(coverage<.9999) color+=photo(coord)*(1.-coverage);
  return color;
}
void main() {
  vec3 color=galaxy();
  // Local thin-lens approximation. Deflection fades smoothly into the
  // undistorted scene and follows the visible black hole shortcut.
  vec2 ray=coord-lens.xy;
  float radius=length(ray);
  if(lens.z>0. && radius<lens.z*2.4) {
    float ring=lens.z*.36;
    float fade=1.-smoothstep(lens.z*.8,lens.z*2.4,radius);
    vec2 shift=ray/max(radius,1.)*ring*ring/max(radius,ring*.42)*fade;
    vec3 bent=photo(coord-shift);
    color=mix(color,bent,fade*.88);
  }
  // Reconstruct the small patch of sky occluded by the foreground planet.
  vec2 offset = coord - center;
  float dist = length(offset);
  if(dist < 88.) {
    vec3 empty = photo(vec2(191.,coord.y)+vec2(offset.x*.38,38.))*.6
               + photo(vec2(413.,coord.y)+vec2(offset.x*.4,-90.))*.4;
    color = mix(empty,color,smoothstep(70.,88.,dist));
  }
  // Orthographic ray/sphere intersection. The surface map uses the lit
  // hemisphere from the artwork. Keep the terminator facing the core.
  vec2 q = (coord-planet)/(68.*planetScale);
  float r = length(q);
  if (r < 1.2) {
    vec2 toward=normalize(nucleus-planet);
    vec2 lit=normalize(vec2(.7,-.8));
    float c=dot(toward,lit), s=toward.x*lit.y-toward.y*lit.x;
    q=mat2(c,s,-s,c)*q;
    vec3 normal = vec3(q,sqrt(max(0.,1.-dot(q,q))));
    float incidence = clamp(dot(normal,normalize(vec3(.7,-.8,-.82))),0.,1.);
    vec2 surface = q*vec2(66.2,65.5);
    surface.x += sin(time*.045)*2.2*normal.z*normal.z;
    vec3 rock = photo(center + surface);
    vec3 rim = vec3(.39,.62,1.)*pow(incidence,1.7);
    rock += rim * pow(1.-normal.z,4.)*.4;
    color = mix(color,rock,1.-smoothstep(.989,1.003,r));
    color += rim * exp(-abs(r-.995)*27.)*.45;
  }
  gl_FragColor=vec4(color,1.);
}`;

// A rotating disk of stars in an inclined orbital plane and a nearby
// star field projected with a perspective camera.
const starVS = `
attribute vec4 particle;
uniform vec4 frame;
uniform vec2 pointer,planet;
uniform vec3 wake, lens;
uniform float time, pixel, spread, planetScale;
${disk}
varying vec4 light;
void main(){
  float phase = particle.w*628.;
  vec2 pt;
  float amplitude;
  float radius;
  if(particle.z<0.) {
    float distance = -particle.z;
    float shift=1./distance;
    pt=particle.xy + (vec2(sin(time*.051+phase),cos(time*.048+phase))*2.4 - pointer*8.)*shift;
    pt += (vec2(800.,456.)-frame.xy)*.035*shift;
    radius=(.5+pow(particle.w,8.)*2.7)*(.85+shift*.27);
    amplitude=.32+particle.w*.4;
  } else {
    float d=particle.x;
    // A softened, flat outer rotation curve. The sampled disk keeps its
    // original inclination and center while inner orbits turn faster.
    float theta=particle.y + time*${patternSpeed}*sqrt(1.12)*inversesqrt(d*d+.12);
    float y=sin(theta)*d;
    float depth=y*.88+(particle.z-.06)*.46;
    vec2 disc=vec2(d*cos(theta),y*.46-(particle.z-.06)*.88);
    pt=nucleus + axis*disc*(368./(1.+depth*.14)) - pointer*depth*5.;
    radius=.48+pow(particle.w,9.)*1.7;
    amplitude=(.11+particle.w*.18)*(1.-smoothstep(.78,1.23,d))*smoothstep(.025,.18,d);
  }
  vec2 bend=pt-lens.xy;
  float impact=length(bend);
  if(lens.z>0. && impact<lens.z*2.4) {
    float ring=lens.z*.36;
    pt+=bend/max(impact,1.)*ring*ring/max(impact,ring*.42)*
      (1.-smoothstep(lens.z*.8,lens.z*2.4,impact));
  }
  vec2 delta=pt-wake.xy;
  float dist=length(delta);
  if(dist<wake.z) {
    float falloff=1.-dist/wake.z;
    pt+=delta/max(.01,dist)*wake.z*.196*falloff*falloff;
  }
  amplitude*=smoothstep(68.*planetScale,68.*planetScale+1.,length(pt-planet));
  vec2 p=(pt-frame.xy)/frame.zw;
  gl_Position=vec4(p.x,-p.y,0.,1.);
  gl_PointSize=max(1.5,pixel*radius*3.*spread);
  vec3 tint=mix(vec3(.48,.71,1.),vec3(1.,.74,.59),.5+.5*sin(phase));
  light=vec4(tint,amplitude*(.76+.24*sin(time*(.28+particle.w)+phase)));
}`;
const starFS = `
precision mediump float;
varying vec4 light;
void main(){
  vec2 q = gl_PointCoord-.5;
  float d=dot(q,q);
  float glow=exp(-d*86.)+.14*exp(-d*18.);
  gl_FragColor=vec4(light.rgb,glow*light.a);
}`;

function stars() {
  let seed = 163;
  const random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296;
  const data = [];
  for (let i=0;i<19000;i++) {
    const r = Math.pow(random(),.79)*1.22;
    const angle = Math.log(r+.25)*4.3 + i%3*2.0944 + (random()+random()-1)*.82;
    data.push(r,angle,.06+(.05+.035*r)*(random()+random()-1)*.65,random());
  }
  for(let i=0;i<1700;i++) data.push(random()*1600,random()*912,-(.48+random()*2.1),random());
  return new Float32Array(data);
}

// Interpolate the orbit, attenuation and depth across a regular grid
// instead of solving the same projection millions of times per frame.
function skyGrid(cols=180,rows=104) {
  const points=[];
  for(let y=0;y<rows;y++) {
    const top=2*y/rows-1, bottom=2*(y+1)/rows-1;
    if(y) points.push(1,top,-1,top); // degenerate triangles join the strips
    for(let x=0;x<=cols;x++) {
      const u=2*x/cols-1;
      points.push(u,top,u,bottom);
    }
  }
  return new Float32Array(points);
}

// Decode large WebP files before the GPU upload. An HTML image can be
// decoded again synchronously by texImage2D, blocking scroll and input.
export async function skyImage(size, forGPU) {
  const url='/astronomy/sky-'+size+'.webp';
  if(forGPU && size>1600 && typeof createImageBitmap==='function') {
    const response=await fetch(url,{priority:'high'});
    if(!response.ok) throw Error('Could not load '+url);
    const blob=await response.blob();
    try { return await createImageBitmap(blob); }
    catch { /* Some browsers decode WebP only through an image element. */ }
  }
  const image=new Image();
  image.fetchPriority='high';
  image.src=url;
  await image.decode();
  return image;
}

export async function renderer(canvas) {
  const gl = canvas.getContext('webgl',{alpha:false, antialias:false, depth:false, powerPreference:'low-power'});
  if(!gl) return null;
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  async function program(vs,fs,attr,width,data) {
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(p,shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(p,0,attr);
    gl.linkProgram(p);
    // A synchronous link-status check can block the whole intro on a cold
    // shader cache. Let the browser paint and accept input while it links.
    while(parallel && !gl.isContextLost() && !gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)) {
      await new Promise(requestAnimationFrame);
    }
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    const locations={};
    for(const key of ['frame','planet','pointer','time','pixel','spread','wake','phase','planetScale','illumination','lens']) locations[key]=gl.getUniformLocation(p,key);
    return (frame,time) => {
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.vertexAttribPointer(0,width,gl.FLOAT,false,0,0);
      gl.uniform4fv(locations.frame,frame);
      gl.uniform1f(locations.time,time);
      return locations;
    };
  }
  const dust=stars();
  const grid=skyGrid();
  // Sample the diffuse 100 × 57 map on the grid. Only full-resolution
  // textures need per-pixel sampling. Older WebGL devices use the same
  // lighting formula in the fragment shader if vertex reads aren't supported.
  const preamble=gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)>0 ? '#define GRID_LIGHT\n' : '';
  const [sky,lights]=await Promise.all([
    program(preamble+vertex,preamble+fragment,'position',2,grid),
    program(starVS,starFS,'particle',4,dust)
  ]);
  gl.enableVertexAttribArray(0);
  for(const unit of [gl.TEXTURE1,gl.TEXTURE0]) {
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    for (const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  }
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  let lit=false;
  return {
    limit:gl.getParameter(gl.MAX_TEXTURE_SIZE),
    load(image) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      // Extract a tiny diffuse map once from the first panorama. Texture
      // upgrades can then refine the lanes without changing the lighting.
      if(!lit) {
        const map=document.createElement('canvas');
        map.width=100;
        map.height=57;
        const ctx=map.getContext('2d');
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(image,0,0,map.width,map.height);
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
        gl.activeTexture(gl.TEXTURE0);
        lit=true;
      }
    },
    draw(frame,time,planet,pointer,ratio,scale,wake,planetScale=1,lens=[0,0,0]) {
      gl.viewport(0,0,canvas.width,canvas.height);
      const s=sky(frame,time);
      gl.uniform1i(s.illumination,1);
      gl.uniform1f(s.phase,galaxyPhase(time));
      gl.uniform1f(s.planetScale,planetScale);
      gl.uniform3fv(s.lens,lens);
      gl.uniform2fv(s.planet,planet);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,grid.length/2);
      gl.enable(gl.BLEND);
      const v=lights(frame,time);
      gl.uniform1f(v.planetScale,planetScale);
      gl.uniform3fv(v.lens,lens);
      gl.uniform2fv(v.pointer,pointer);
      if(wake) gl.uniform3fv(v.wake,wake);
      gl.uniform2fv(v.planet,planet);
      gl.uniform1f(v.pixel,ratio);
      gl.uniform1f(v.spread,Math.min(1.8,Math.sqrt(scale)));
      gl.drawArrays(gl.POINTS,0,dust.length/4);
      gl.disable(gl.BLEND);
    }
  };
}
