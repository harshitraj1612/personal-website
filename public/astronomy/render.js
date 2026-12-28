// Scene coordinates use the original illustration's aspect ratio.
const vertex = `
attribute vec2 position;
varying vec2 screen;
void main() {
  screen = vec2(position.x, -position.y);
  gl_Position = vec4(position, 0., 1.);
}`;
const fragment = `
precision highp float;
varying vec2 screen;
uniform vec4 frame;
uniform vec2 planet;
uniform sampler2D sky;
uniform float time;
const vec2 size = vec2(1600.,912.6);
const vec2 center = vec2(301.6,515.3);
vec3 photo(vec2 p) { return texture2D(sky,p/size).rgb; }
void main() {
  vec2 coord = screen * frame.zw + frame.xy;
  vec3 color = photo(coord);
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
  vec2 q = (coord-planet)/68.;
  float r = length(q);
  if (r < 1.2) {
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
uniform vec3 wake;
uniform float time, pixel, spread;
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
    float theta=particle.y + time*.012/(d+.6);
    float y=sin(theta)*d;
    float depth=y*.88+(particle.z-.06)*.46;
    vec2 disc=vec2(d*cos(theta),y*.46-(particle.z-.06)*.88);
    pt=vec2(972.,375.) + mat2(.874,-.486,.486,.874)*disc*(368./(1.+depth*.14)) - pointer*depth*5.;
    radius=.48+pow(particle.w,9.)*1.7;
    amplitude=(.11+particle.w*.18)*(1.-smoothstep(.78,1.23,d))*smoothstep(.025,.18,d);
  }
  vec2 delta=pt-wake.xy;
  float dist=length(delta);
  if(dist<wake.z) {
    float falloff=1.-dist/wake.z;
    pt+=delta/max(.01,dist)*wake.z*.196*falloff*falloff;
  }
  amplitude*=smoothstep(68.,69.,length(pt-planet));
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

export function renderer(canvas) {
  const gl = canvas.getContext('webgl',{alpha:false, antialias:false, depth:false, powerPreference:'low-power'});
  if(!gl) return null;
  function program(vs,fs,attr,width,data) {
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
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    const locations={};
    for(const key of ['frame','planet','pointer','time','pixel','spread','wake']) locations[key]=gl.getUniformLocation(p,key);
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
  const sky=program(vertex,fragment,'position',2,new Float32Array([-1,-1,3,-1,-1,3]));
  const lights=program(starVS,starFS,'particle',4,dust);
  gl.enableVertexAttribArray(0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  for (const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  return {
    limit:gl.getParameter(gl.MAX_TEXTURE_SIZE),
    load(image) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    },
    draw(frame,time,planet,pointer,ratio,scale,wake) {
      gl.viewport(0,0,canvas.width,canvas.height);
      const s=sky(frame,time);
      gl.uniform2fv(s.planet,planet);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.enable(gl.BLEND);
      const v=lights(frame,time);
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
