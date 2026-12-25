export const BACKGROUND_SETTINGS = Object.freeze({
  petals: 7,
  maxDpr: 1.5,
  fps: 30,
  desktopStars: 180,
  mobileStars: 70,
  lightViolet: '#7656a8',
  darkViolet: '#4b2a7a',
  darkRed: '#8b0f26',
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const hexRgb = (hex) => [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
const rgbMix = (from, to, amount) => from.map((value, index) => Math.round(value + (to[index] - value) * amount));
const rgbString = (rgb) => `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`;
const rgbaString = (rgb, alpha) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;

function makeStarSprite(color, kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 24;
  canvas.height = 24;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const glow = ctx.createRadialGradient(12, 12, 0, 12, 12, kind === 'glow' ? 11 : 8);
  glow.addColorStop(0, rgbaString(color, kind === 'glow' ? 0.35 : 0.2));
  glow.addColorStop(1, rgbaString(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 24, 24);

  if (kind === 'spark') {
    ctx.fillStyle = rgbaString(color, 0.92);
    ctx.beginPath();
    ctx.moveTo(12, 6);
    ctx.lineTo(13.3, 10.7);
    ctx.lineTo(18, 12);
    ctx.lineTo(13.3, 13.3);
    ctx.lineTo(12, 18);
    ctx.lineTo(10.7, 13.3);
    ctx.lineTo(6, 12);
    ctx.lineTo(10.7, 10.7);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = rgbaString(color, kind === 'glow' ? 0.85 : 0.95);
    ctx.beginPath();
    ctx.arc(12, 12, kind === 'glow' ? 1.25 : 1, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

export function createFlower(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas?.getContext('2d', { alpha: true });
  if (!ctx) return { update() {}, setTheme() {}, setReducedMotion() {}, destroy() {} };

  const darkStarColors = ['#ffffff', '#d9b3ff', '#ff5a6e'].map(hexRgb);
  const lightStarColors = ['#7656a8', '#7656a8', '#9b0d22'].map(hexRgb);
  const starKinds = ['dot', 'spark', 'glow'];
  const starSprites = {
    dark: darkStarColors.map((color) => starKinds.map((kind) => makeStarSprite(color, kind))),
    light: lightStarColors.map((color) => starKinds.map((kind) => makeStarSprite(color, kind))),
  };

  const random = () => Math.random();
  const pointerlessCenter = { x: innerWidth / 2, y: innerHeight / 2 };
  let width = innerWidth;
  let height = innerHeight;
  let dpr = 1;
  let progress = 0;
  let raf = 0;
  let lastDraw = 0;
  let lastTime = 0;
  let reduced = reducedMotion;
  let stars = [];
  let mix = document.documentElement.dataset.theme === 'light' ? 1 : 0;
  let themeFrom = mix;
  let themeTo = mix;
  let themeStarted = 0;

  const seedStars = () => {
    const count = matchMedia('(max-width: 760px)').matches
      ? BACKGROUND_SETTINGS.mobileStars
      : BACKGROUND_SETTINGS.desktopStars;
    stars = Array.from({ length: count }, () => ({
      x: random() * width,
      y: random() * height,
      speed: 5 + random() * 13,
      drift: (random() - 0.5) * 7,
      phase: random() * Math.PI * 2,
      twinkleSpeed: 0.7 + random() * 1.4,
      brightness: 0.48 + random() * 0.45,
      size: 1 + random() * 2,
      color: Math.floor(random() * 3),
      kind: Math.floor(random() * 3),
    }));
  };

  const resize = () => {
    width = innerWidth;
    height = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, BACKGROUND_SETTINGS.maxDpr);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pointerlessCenter.x = width / 2;
    pointerlessCenter.y = height / 2;
    seedStars();
    if (reduced) draw(performance.now(), 0);
  };

  const themeBlendAt = (now) => {
    if (reduced || !themeStarted) return mix;
    const amount = clamp((now - themeStarted) / 1200, 0, 1);
    const eased = amount * amount * (3 - 2 * amount);
    mix = themeFrom + (themeTo - themeFrom) * eased;
    if (amount >= 1) themeStarted = 0;
    return mix;
  };

  const drawFlower = (now, blend) => {
    const darkViolet = hexRgb(BACKGROUND_SETTINGS.darkViolet);
    const lightViolet = hexRgb(BACKGROUND_SETTINGS.lightViolet);
    const violet = rgbMix(darkViolet, lightViolet, blend);
    const darkRed = hexRgb(BACKGROUND_SETTINGS.darkRed);
    const flowerAlpha = 0.34 + (0.14 - 0.34) * blend;
    const radius = Math.min(width, height) * 0.19;
    const openness = 0.84 + progress * 0.11;
    const breathe = reduced ? 1 : 1 + Math.sin(now / 6500) * 0.025;
    const rotation = reduced ? 0 : now * 0.000018;

    ctx.save();
    ctx.translate(pointerlessCenter.x, pointerlessCenter.y);
    ctx.rotate(rotation);
    ctx.scale(breathe, breathe);

    for (let petal = 0; petal < BACKGROUND_SETTINGS.petals; petal += 1) {
      const angle = (petal * Math.PI * 2) / BACKGROUND_SETTINGS.petals;
      const reach = radius * openness;
      const side = radius * 0.46;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-side * 0.28, radius * 0.08);
      ctx.bezierCurveTo(-side * 0.55, -radius * 0.12, -side * 0.54, -reach * 0.68, 0, -reach);
      ctx.bezierCurveTo(side * 0.54, -reach * 0.68, side * 0.55, -radius * 0.12, side * 0.28, radius * 0.08);
      ctx.bezierCurveTo(side * 0.16, radius * 0.4, -side * 0.16, radius * 0.4, -side * 0.28, radius * 0.08);
      ctx.fillStyle = rgbaString(violet, flowerAlpha);
      ctx.strokeStyle = rgbaString(violet, flowerAlpha * 1.4);
      ctx.lineWidth = 1.1;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const coreAlpha = 0.06 * (1 - blend);
    if (coreAlpha > 0.002) {
      ctx.fillStyle = rgbaString(darkRed, coreAlpha);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawStars = (now, dt, blend) => {
    for (const star of stars) {
      if (!reduced) {
        star.y += star.speed * dt;
        star.x += (star.drift + Math.sin(now * 0.00025 + star.phase) * 1.5) * dt;
        if (star.y > height + 8) {
          star.y = -4 - random() * 48;
          star.x = random() * width;
        }
        if (star.x < -8) star.x = width + random() * 8;
        else if (star.x > width + 8) star.x = -random() * 8;
      }

      const twinkle = reduced ? 0.82 : 0.76 + Math.sin(now * 0.001 * star.twinkleSpeed + star.phase) * 0.24;
      const size = star.size * (star.kind === 2 ? 1.5 : 1.1);
      const x = star.x - size * 3;
      const y = star.y - size * 3;
      const sprite = starSprites.dark[star.color][star.kind];
      const lightIndex = star.color === 2 ? 2 : 0;
      const lightSprite = starSprites.light[lightIndex][star.kind];

      if (blend < 0.999) {
        ctx.globalAlpha = star.brightness * twinkle * (1 - blend);
        ctx.drawImage(sprite, x, y, size * 6, size * 6);
      }
      if (blend > 0.001) {
        ctx.globalAlpha = star.brightness * twinkle * blend * 0.45;
        ctx.drawImage(lightSprite, x, y, size * 6, size * 6);
      }
    }
    ctx.globalAlpha = 1;
  };

  function draw(now, dtSeconds = 0) {
    ctx.clearRect(0, 0, width, height);
    const blend = themeBlendAt(now);
    drawFlower(now, blend);
    drawStars(now, dtSeconds, blend);
  }

  const frame = (now) => {
    if (document.hidden || reduced) return;
    if (now - lastDraw >= 1000 / BACKGROUND_SETTINGS.fps) {
      const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0;
      lastDraw = now;
      lastTime = now;
      draw(now, dt);
    }
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (reduced || document.hidden || raf) return;
    lastDraw = 0;
    lastTime = 0;
    raf = requestAnimationFrame(frame);
  };

  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (reduced) {
      draw(performance.now(), 0);
    } else {
      start();
    }
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  if (reduced) draw(performance.now(), 0);
  else start();

  return {
    update(value) {
      progress = clamp(value, 0, 1);
    },
    setTheme(theme) {
      const target = theme === 'light' ? 1 : 0;
      if (reduced) {
        mix = target;
        themeFrom = target;
        themeTo = target;
        draw(performance.now(), 0);
        return;
      }
      themeFrom = mix;
      themeTo = target;
      themeStarted = performance.now();
    },
    setReducedMotion(value) {
      reduced = value;
      if (reduced) {
        cancelAnimationFrame(raf);
        raf = 0;
        draw(performance.now(), 0);
      } else start();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, width, height);
    },
  };
}
