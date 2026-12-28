import { renderer } from '../public/astronomy/render.js';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function startSky(canvas, reducedMotion) {
  const button = document.querySelector('.sky-motion');
  const atlas = document.querySelector('.atlas');
  const pointer = [0, 0], aim = [0, 0];
  let gpu, texture, frame, last = 0, elapsed = 0;
  let width, height, ratio, scale, narrow, tracking = false;
  let paused = reducedMotion.matches;

  function requestDraw() {
    if (!frame && !atlas.open && gpu && texture && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    const dt = Math.min((now - last) / 1000, .06);
    if (!paused && dt < .032) return requestDraw();
    last = now;
    if (!paused) {
      elapsed += dt;
      for (let i = 0; i < 2; i++) pointer[i] += (aim[i] - pointer[i]) * (1 - Math.exp(-dt * 4));
    }
    // Frame the bright core beside the name, or above it on narrow screens.
    const [px, py] = pointer;
    const fw = width / (2 * scale), fh = height / (2 * scale);
    const x = clamp(972 - fw * (narrow ? .36 : .46) + px * 7 + Math.sin(elapsed * .08) * 4, fw, 1600 - fw);
    const y = clamp(375 + fh * (narrow ? .52 : .18) + py * 4 + Math.sin(elapsed * .1) * 3, fh, 912.6 - fh);
    const planet = [
      x + fw * (narrow ? -.52 : .19) - px * 14 + Math.sin(elapsed * .14) * 6,
      y + fh * (narrow ? -.60 : .48) - py * 12 + Math.cos(elapsed * .11) * 4
    ];
    const wake = [x + fw * aim[0], y + fh * aim[1], tracking && !paused ? 92 / scale : 0];
    gpu.draw([x,y,fw,fh], elapsed, planet, pointer, ratio, 1, wake);
    canvas.classList.add('ready');
    if (!paused) requestDraw();
  }

  async function load(size) {
    const context = gpu;
    const image = new Image();
    image.src = '/astronomy/sky-' + size + '.webp';
    try { await image.decode(); } catch { return; }
    if (!context || context !== gpu || size <= (texture?.width || 0)) return;
    context.load(image);
    texture = image;
    button.hidden = false;
    requestDraw();
    if (size === 1600) upgrade();
  }

  let resizeTimer;
  function upgrade() {
    if (!gpu || !texture || navigator.connection?.saveData) return;
    const sizes = [1600,3200,5600,8000].filter(size => size <= gpu.limit);
    const needed = Math.min(narrow ? 3200 : 8000, 1600 * scale * ratio);
    const size = sizes.find(size => size >= needed * .9) || sizes.at(-1);
    if (size > texture.width) load(size);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    narrow = width < 720 && height > width;
    ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(6800000 / (width * height)));
    scale = Math.max(width / 1300, height / (narrow ? 686 : 860));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(upgrade, 300);
    requestDraw();
  }
  function motion(stop) {
    paused = stop;
    button.classList.toggle('paused', paused);
    button.title = paused ? 'Play sky' : 'Pause sky';
    button.setAttribute('aria-label', button.title);
    requestDraw();
  }
  function init() {
    try { gpu = renderer(canvas); } catch { gpu = null; }
    if (gpu) load(1600);
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    canvas.classList.remove('ready');
    button.hidden = true;
    cancelAnimationFrame(frame);
    frame = gpu = texture = null;
  });
  canvas.addEventListener('webglcontextrestored', init);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    tracking = true;
    aim[0] = event.clientX * 2 / width - 1;
    aim[1] = event.clientY * 2 / height - 1;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { tracking = false; aim.fill(0); });
  document.addEventListener('visibilitychange', requestDraw);
  document.addEventListener('atlaschange', requestDraw);
  reducedMotion.addEventListener('change', event => motion(event.matches));
  button.addEventListener('click', () => motion(!paused));
  resize();
  motion(paused);
  init();
}
