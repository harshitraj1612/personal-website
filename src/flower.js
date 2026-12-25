export const FLOWER_SETTINGS = Object.freeze({
  petals: 7,
  violet: '#4b2a7a',
  redGlow: '#8b0f26',
  rotationSpeed: 0.000018,
  cursorStrength: 0.08,
  scrollOpen: 0.11,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createFlower(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas?.getContext('2d', { alpha: true });
  if (!ctx) return { update() {}, destroy() {} };

  const pointer = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 };
  const center = { x: innerWidth / 2, y: innerHeight / 2 };
  let width = innerWidth;
  let height = innerHeight;
  let dpr = 1;
  let progress = 0;
  let raf = 0;
  let previous = performance.now();
  const started = previous;

  const resize = () => {
    width = innerWidth;
    height = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    center.x = width / 2;
    center.y = height / 2;
    if (reducedMotion) draw(performance.now());
  };

  const onPointer = (event) => {
    if (reducedMotion) return;
    pointer.tx = event.clientX;
    pointer.ty = event.clientY;
  };


  function drawWaves(now, isLight) {
    const palette = isLight ? ['#c9b8e6', '#f3c9c9'] : ['#4b2a7a', '#8b0f26'];
    const motion = reducedMotion ? 0 : now - started;
    const cursorX = (pointer.x - center.x) * 0.055;
    const cursorY = (pointer.y - center.y) * 0.055;
    const scrollY = progress * height * 0.035;
    const waves = [
      { x: -0.13, y: -0.08, period: 23000, phase: 0.2, scale: 0.56, color: 0 },
      { x: 0.16, y: 0.11, period: 26000, phase: 2.1, scale: 0.5, color: 1 },
      { x: -0.04, y: 0.19, period: 29000, phase: 4.2, scale: 0.44, color: 0 },
    ];
    const base = Math.min(width, height);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (const wave of waves) {
      const phase = reducedMotion ? wave.phase : motion / wave.period * Math.PI * 2 + wave.phase;
      const x = center.x + width * wave.x + Math.sin(phase) * width * 0.045 + cursorX;
      const y = center.y + height * wave.y + Math.cos(phase * 0.83) * height * 0.04 + cursorY - scrollY;
      const radius = base * wave.scale;
      const alpha = isLight ? 0.21 : 0.16;
      const gradient = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
      gradient.addColorStop(0, `${palette[wave.color]}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
      gradient.addColorStop(0.62, `${palette[wave.color]}${Math.round(alpha * 0.55 * 255).toString(16).padStart(2, '0')}`);
      gradient.addColorStop(1, `${palette[wave.color]}00`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.68, Math.sin(phase) * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(now) {
    const dt = Math.min(50, Math.max(0, now - previous));
    previous = now;
    pointer.x += (pointer.tx - pointer.x) * 0.08;
    pointer.y += (pointer.ty - pointer.y) * 0.08;

    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement.dataset.theme === 'light';
    drawWaves(now, isLight);
    const radius = Math.min(width, height) * 0.19;
    const openness = 0.84 + progress * FLOWER_SETTINGS.scrollOpen;
    const pointerX = (pointer.x - center.x) / Math.max(width, 1);
    const pointerY = (pointer.y - center.y) / Math.max(height, 1);
    const pointerDistance = Math.hypot(pointer.x - center.x, pointer.y - center.y);
    const cursorInfluence = reducedMotion ? 0 : 1 - clamp((pointerDistance - radius * 0.7) / (radius * 1.8), 0, 1);
    const tilt = clamp(pointerX * FLOWER_SETTINGS.cursorStrength * 2, -0.12, 0.12) * cursorInfluence;
    const brightness = isLight ? 0.72 + cursorInfluence * 0.12 : 0.42 + cursorInfluence * 0.16;
    const breathe = reducedMotion ? 1 : 1 + Math.sin((now - started) / 6500) * 0.025;
    const rotation = reducedMotion ? 0 : now * FLOWER_SETTINGS.rotationSpeed;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(rotation + tilt);
    ctx.scale(breathe, breathe);
    ctx.globalAlpha = brightness;

    for (let petal = 0; petal < FLOWER_SETTINGS.petals; petal += 1) {
      const angle = (petal * Math.PI * 2) / FLOWER_SETTINGS.petals;
      const reach = radius * openness;
      const side = radius * 0.46;

      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-side * 0.28, radius * 0.08);
      ctx.bezierCurveTo(-side * 0.55, -radius * 0.12, -side * 0.54, -reach * 0.68, 0, -reach);
      ctx.bezierCurveTo(side * 0.54, -reach * 0.68, side * 0.55, -radius * 0.12, side * 0.28, radius * 0.08);
      ctx.bezierCurveTo(side * 0.16, radius * 0.4, -side * 0.16, radius * 0.4, -side * 0.28, radius * 0.08);
      const fill = ctx.createRadialGradient(0, -radius * 0.25, radius * 0.05, 0, -radius * 0.34, reach);
      fill.addColorStop(0, isLight ? '#7656a818' : '#4b2a7a25');
      fill.addColorStop(0.72, isLight ? '#7656a830' : '#4b2a7a50');
      fill.addColorStop(1, isLight ? '#7656a804' : '#4b2a7a08');
      ctx.fillStyle = fill;
      ctx.strokeStyle = isLight ? '#7656a833' : '#4b2a7a88';
      ctx.lineWidth = 1.15;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (!isLight) {
      const glow = ctx.createRadialGradient(0, 0, radius * 0.06, 0, 0, radius * 1.3);
      glow.addColorStop(0, '#8b0f261e');
      glow.addColorStop(0.45, '#8b0f260c');
      glow.addColorStop(1, '#8b0f2600');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (!reducedMotion && !document.hidden) raf = requestAnimationFrame(draw);
    else if (!reducedMotion) previous += dt;
  }

  const onVisibility = () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (!reducedMotion) {
      previous = performance.now();
      raf = requestAnimationFrame(draw);
    }
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  if (reducedMotion) draw(performance.now());
  else raf = requestAnimationFrame(draw);

  return {
    update(value) {
      if (reducedMotion) return;
      progress = clamp(value, 0, 1);
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, width, height);
    },
  };
}
