import { renderer, skyImage } from '../public/astronomy/render.js';
import { core, galaxyPhase, planetOrbit, skyQuality } from '../public/astronomy/galaxy.js';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function startSky(canvas, reducedMotion, discovery) {
  const button = document.querySelector('.sky-motion');
  const atlas = document.querySelector('.atlas');
  const pointer = [0, 0], aim = [0, 0];
  let gpu, texture, frame, last = 0, elapsed = 0;
  const pending=new Set();
  let width, height, ratio, scale, narrow, tracking = false;
  let paused = reducedMotion.matches;
  let readyResolve;
  canvas.skyReady = new Promise(resolve => { readyResolve=resolve; });
  const frameInterval=matchMedia('(pointer: coarse)').matches ? 1/30 : 1/60;

  function requestDraw() {
    if (!frame && !atlas.open && gpu && texture && !document.hidden && !(document.documentElement.classList.contains('journey-active') && canvas.classList.contains('ready'))) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, .25) : 0;
    if (!paused && last && dt < frameInterval-.001) return requestDraw();
    last = now;
    if (!paused) {
      elapsed += dt;
      for (let i = 0; i < 2; i++) pointer[i] += (aim[i] - pointer[i]) * (1 - Math.exp(-dt * 4));
    }
    // Frame the bright core beside the name, or above it on narrow screens.
    const [px, py] = pointer;
    const fw = width / (2 * scale), fh = height / (2 * scale);
    const x = clamp(core[0] - fw * (narrow ? .36 : .46) + px * 7 + Math.sin(elapsed * .08) * 4, fw, 1600 - fw);
    const y = clamp(core[1] + fh * (narrow ? .52 : .18) + py * 4 + Math.sin(elapsed * .1) * 3, fh, 912.6 - fh);
    const phase=galaxyPhase(elapsed);
    const [ox,oy,depth]=planetOrbit(phase,fw,fh,narrow);
    const planet=[ox - px*12*depth,oy - py*12*depth];
    discovery.place(width/2 + (core[0]-x)*scale, height/2 + (core[1]-y)*scale, phase, paused ? 0 : dt,
      width/2+(planet[0]-x)*scale, height/2+(planet[1]-y)*scale, 68*depth*scale);
    const wake = [x + fw * aim[0], y + fh * aim[1], tracking && !paused ? 92 / scale : 0];
    const [lx,ly,lr]=discovery.lens();
    const lens=[x+(lx-width/2)/scale,y+(ly-height/2)/scale,lr/scale];
    gpu.draw([x,y,fw,fh], elapsed, planet, pointer, ratio, 1, wake, depth,lens);
    if (!canvas.classList.contains('ready')) canvas.classList.add('ready');
    readyResolve?.();readyResolve=null;
    if (!paused) requestDraw();
  }

  async function load(size) {
    if(!size || pending.has(size)) return;
    if(size<=texture) { if(!gpu){readyResolve?.();readyResolve=null;}return; }
    pending.add(size);
    const context = gpu;
    let image;
    try {
      image=await skyImage(size,!!context);
      if(context!==gpu || size<=texture) return;
      if(context) context.load(image);
      else canvas.parentElement.style.setProperty('--panorama', 'url("' + image.src + '")');
      texture=size;
    } catch {
      // A failed large download should leave a usable sky.
      if(context===gpu && size>1600) load(size>5600?5600:size>3200?3200:1600);
      else { readyResolve?.();readyResolve=null; }
      return;
    } finally {
      image?.close?.();
      if(context===gpu) pending.delete(size);
    }
    if(!context) { readyResolve?.();readyResolve=null;return; }
    button.hidden = false;
    requestDraw();
  }

  let resizeTimer;
  function upgrade() {
    if(navigator.connection?.saveData) return;
    load(skyQuality(width,height,devicePixelRatio,gpu?.limit).textureWidth);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const quality=skyQuality(w,h,devicePixelRatio);
    if(w===width && h===height && quality.ratio===ratio) return;
    width = w;
    height = h;
    discovery.resize(width,height);
    narrow = width < 720 && height > width;
    // Keep the backing buffer at display density, even during heavy frames.
    ratio=quality.ratio;
    scale=quality.scale;
    const pixelWidth=Math.round(width*ratio), pixelHeight=Math.round(height*ratio);
    if(canvas.width!==pixelWidth) canvas.width=pixelWidth;
    if(canvas.height!==pixelHeight) canvas.height=pixelHeight;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(upgrade, 300);
    requestDraw();
  }
  function motion(stop) {
    paused = stop;
    button.classList.toggle('paused', paused);
    button.title = paused ? 'Play sky' : 'Pause sky';
    button.setAttribute('aria-label', button.title);
    restartClock();
  }
  let generation=0;
  async function init() {
    const ticket=++generation;
    const context=await renderer(canvas).catch(()=>null);
    if(ticket!==generation) return;
    gpu=context;
    if(gpu && gpu.limit<1600) gpu=null;
    pending.clear();
    // The CSS fallback already has the small panorama. Upgrade it too if
    // WebGL is unavailable, without showing an unusable playback control.
    texture=gpu ? 0 : 1600;
    clearTimeout(resizeTimer);
    load(skyQuality(width,height,devicePixelRatio,navigator.connection?.saveData ? Math.min(3200,gpu?.limit||3200) : gpu?.limit).textureWidth);
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    generation++;
    canvas.classList.remove('ready');
    button.hidden = true;
    cancelAnimationFrame(frame);
    pending.clear();
    frame = gpu = texture = null;
  });
  canvas.addEventListener('webglcontextrestored', init);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', discovery.checkContent, { passive: true });
  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    tracking = true;
    aim[0] = event.clientX * 2 / width - 1;
    aim[1] = event.clientY * 2 / height - 1;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { tracking = false; aim.fill(0); });
  function restartClock() {
    cancelAnimationFrame(frame);
    frame=0;
    last=0;
    requestDraw();
  }
  document.addEventListener('visibilitychange', restartClock);
  document.addEventListener('atlaschange', restartClock);
  document.addEventListener('journeycomplete', restartClock);
  reducedMotion.addEventListener('change', event => motion(event.matches));
  button.addEventListener('click', () => motion(!paused));
  resize();
  motion(paused);
  init();
}
