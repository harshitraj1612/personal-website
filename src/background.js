export const BACKGROUND_SETTINGS = Object.freeze({
  maxDpr: 1.5,
  fps: 24,
  desktopStars: 150,
  mobileStars: 64,
  desktopRoseHeight: 0.8,
  desktopRoseWidth: 0.7,
  mobileRoseHeight: 0.65,
  mobileRoseWidth: 0.9,
  symbols: '+_=;0123456789',
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const hexRgb = (hex) => [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
const rgbMix = (from, to, amount) => from.map((value, index) => Math.round(value + (to[index] - value) * amount));
const rgbaString = (rgb, alpha) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;

const DARK_ROSE = ['#ff6b81', '#8c0c22', '#c8102e', '#2fa84f', '#8be59a', '#3fbf62'].map(hexRgb);
const LIGHT_ROSE = ['#c94a5d', '#68091a', '#a20d27', '#1e7135', '#6fac7b', '#2d8a48'].map(hexRgb);

function makeRoseGlyph(symbol, color, fontSize, dpr) {
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `bold ${fontSize}px monospace`;
  measure.textAlign = 'center';
  const metrics = measure.measureText(symbol);
  const pad = 2;
  const left = metrics.actualBoundingBoxLeft || fontSize * 0.3;
  const right = metrics.actualBoundingBoxRight || fontSize * 0.3;
  const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.75;
  const descent = metrics.actualBoundingBoxDescent || fontSize * 0.2;
  const width = left + right + pad * 2;
  const height = ascent + descent + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width * dpr));
  canvas.height = Math.max(1, Math.ceil(height * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const glyph = { canvas, symbol, x: left + pad, y: ascent + pad, width, height, baseline: pad + ascent };
  glyph.paint = (nextColor) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = rgbaString(nextColor, 1);
    ctx.fillText(symbol, pad + left, glyph.baseline);
  };
  glyph.paint(color);
  return glyph;
}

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

function createRosePoints() {
  const symbols = BACKGROUND_SETTINGS.symbols;
  const randomSymbol = () => symbols[Math.floor(Math.random() * symbols.length)];
  const points = [];
  const add = (X, Y, Z, color) => points.push({ X, Y, Z, color, symbol: randomSymbol() });

  [[3, 0.16, 0.95], [3, 0.28, 0.98], [4, 0.4, 0.94], [4, 0.52, 0.86], [5, 0.64, 0.72], [5, 0.78, 0.52]].forEach(([count, radius, height], ring) => {
    for (let petal = 0; petal < count; petal += 1) {
      for (let along = 0; along <= 8; along += 1) {
        for (let across = -6; across <= 6; across += 1) {
          const u = along / 8;
          const v = across / 6;
          const edge = along === 8 || (Math.abs(across) === 6 && along > 3);
          if (!edge && (along + across) % 2) continue;
          const angle = (petal * Math.PI * 2) / count + ring * 0.9 + v * 3.8 / count * (0.35 + 0.65 * Math.sin(u * 2));
          const rr = radius * Math.pow(Math.sin(u * 1.57), 0.6) + (ring > 3 ? Math.pow(u, 5) * 0.14 : 0);
          const y = height * Math.pow(u, 1.2) * (1 - 0.3 * v * v * u * u) - (ring > 4 ? Math.pow(u, 6) * 0.08 : 0);
          add(rr * Math.cos(angle), y, rr * Math.sin(angle), edge ? 0 : ring < 3 ? 1 : 2);
        }
      }
    }
  });

  for (let y = 0; y > -1.9; y -= 0.035) {
    for (let side = 0; side < 4; side += 1) {
      const angle = side * 1.57 + y * 3;
      add(0.035 * Math.cos(angle) + 0.08 * Math.sin(y * 2), y, 0.035 * Math.sin(angle), 3);
    }
  }

  for (let sepal = 0; sepal < 5; sepal += 1) {
    for (let u = 0; u < 1; u += 0.08) {
      const angle = sepal * 1.257;
      add(u * 0.45 * Math.cos(angle), 0.05 - u * u * 0.3, u * 0.45 * Math.sin(angle), 5);
    }
  }

  [[-0.7, 1, 0], [-1.15, -1, 0.5]].forEach(([startY, direction, depth]) => {
    for (let u = 0; u <= 1; u += 0.06) {
      for (let v = -1; v <= 1; v += 0.2) {
        const width = 0.3 * Math.sin(u * Math.PI);
        add(
          direction * u * 0.75 + 0.08 * Math.sin(startY * 2),
          startY + u * 0.25 + v * width * 0.7,
          depth * u + v * width * 0.3,
          Math.abs(v) < 0.1 ? 4 : 3,
        );
      }
    }
  });
  return points;
}

export function createBackground(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas?.getContext('2d', { alpha: true });
  if (!ctx) return { setTheme() {}, setReducedMotion() {}, destroy() {} };

  const rosePoints = createRosePoints();
  const roseSymbols = [...new Set(rosePoints.map((point) => point.symbol))];
  const projectedRosePoints = rosePoints.map((point) => ({ point, x: 0, z: 0 }));
  const roseSymbolIndex = new Map(roseSymbols.map((symbol, index) => [symbol, index]));
  const darkStarColors = ['#ffffff', '#d9b3ff', '#ff5a6e'].map(hexRgb);
  const lightStarColors = ['#7656a8', '#7656a8', '#9b0d22'].map(hexRgb);
  const starKinds = ['dot', 'spark', 'glow'];
  const starSprites = {
    dark: darkStarColors.map((color) => starKinds.map((kind) => makeStarSprite(color, kind))),
    light: lightStarColors.map((color) => starKinds.map((kind) => makeStarSprite(color, kind))),
  };

  const random = () => Math.random();
  let width = innerWidth;
  let height = innerHeight;
  let centerX = width / 2;
  let centerY = height / 2;
  let dpr = 1;
  let scale = 1;
  let raf = 0;
  let lastDraw = 0;
  let lastTime = 0;
  let reduced = reducedMotion;
  let stars = [];
  let mix = document.documentElement.dataset.theme === 'light' ? 1 : 0;
  let themeFrom = mix;
  let themeTo = mix;
  let themeStarted = 0;
  let roseGlyphs = [];
  let lastRoseGlyphBlend = -1;
  let roseElapsedMs = 0;
  let pointerX = -1000;
  let pointerY = -1000;

  const seedStars = () => {
    const count = matchMedia('(max-width: 760px)').matches
      ? BACKGROUND_SETTINGS.mobileStars
      : BACKGROUND_SETTINGS.desktopStars;
    stars = Array.from({ length: count }, () => ({
      x: random() * width,
      y: random() * height,
      speed: 2.5 + random() * 6.5,
      drift: (random() - 0.5) * 3.5,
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
    centerX = width / 2;
    centerY = height / 2;
    dpr = Math.min(devicePixelRatio || 1, BACKGROUND_SETTINGS.maxDpr);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const mobile = matchMedia('(max-width: 760px)').matches;
    const maxHeight = height * (mobile ? BACKGROUND_SETTINGS.mobileRoseHeight : BACKGROUND_SETTINGS.desktopRoseHeight);
    const maxWidth = width * (mobile ? BACKGROUND_SETTINGS.mobileRoseWidth : BACKGROUND_SETTINGS.desktopRoseWidth);
    scale = Math.min(maxHeight / 3, maxWidth / 2.4);
    const roseFontSize = Math.max(8, scale / 17);
    roseGlyphs = DARK_ROSE.map((color, colorIndex) => roseSymbols.map((symbol) => (
      makeRoseGlyph(symbol, rgbMix(color, LIGHT_ROSE[colorIndex], mix), roseFontSize, dpr)
    )));
    lastRoseGlyphBlend = mix;
    seedStars();
    if (reduced) draw(performance.now(), 0);
  };

  const themeBlendAt = (now) => {
    if (reduced || !themeStarted) return mix;
    const amount = clamp((now - themeStarted) / 2000, 0, 1);
    const eased = amount * amount * (3 - 2 * amount);
    mix = themeFrom + (themeTo - themeFrom) * eased;
    if (amount >= 1) themeStarted = 0;
    return mix;
  };

  const drawRose = (elapsedMs, blend) => {
    const rotation = reduced ? 0 : (elapsedMs / 80000) * Math.PI * 2;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const roseOpacity = 0.9 + (0.72 - 0.9) * blend;

    for (const item of projectedRosePoints) {
      item.x = item.point.X * cos - item.point.Z * sin;
      item.z = item.point.X * sin + item.point.Z * cos;
    }
    projectedRosePoints.sort((a, b) => a.z - b.z);

    for (const item of projectedRosePoints) {
      const y = item.point.Y + item.z * 0.22;
      const perspective = 1 + item.z * 0.08;
      const symbolIndex = roseSymbolIndex.get(item.point.symbol);
      const glyph = roseGlyphs[item.point.color][symbolIndex];
      let drawX = centerX + item.x * scale * perspective;
      let drawY = centerY - (y + 0.4) * scale * perspective;
      const dx = drawX - pointerX;
      const dy = drawY - pointerY;
      const distance = Math.hypot(dx, dy);
      if (distance < 92 && distance > 0) {
        const push = (1 - distance / 92) ** 2 * 18;
        drawX += (dx / distance) * push;
        drawY += (dy / distance) * push;
      }
      const depthAlpha = roseOpacity * clamp(0.68 + item.z * 0.38, 0.25, 1);
      ctx.globalAlpha = depthAlpha;
      ctx.drawImage(glyph.canvas, drawX - glyph.x * perspective, drawY - glyph.y * perspective, glyph.width * perspective, glyph.height * perspective);
    }
  };

  const drawStars = (now, dtSeconds, blend) => {
    for (const star of stars) {
      if (!reduced) {
        star.y += star.speed * dtSeconds;
        star.x += (star.drift + Math.sin(now * 0.00025 + star.phase) * 1.5) * dtSeconds;
        if (star.y > height + 8) {
          star.y = -4 - random() * 48;
          star.x = random() * width;
        }
        if (star.x < -8) star.x = width + random() * 8;
        else if (star.x > width + 8) star.x = -random() * 8;
      }

      const twinkle = reduced ? 0.82 : 0.76 + Math.sin(now * 0.001 * star.twinkleSpeed + star.phase) * 0.24;
      const size = star.size * (star.kind === 2 ? 1.5 : 1.1);
      let starX = star.x;
      let starY = star.y;
      const pushX = starX - pointerX;
      const pushY = starY - pointerY;
      const pointerDistance = Math.hypot(pushX, pushY);
      if (pointerDistance < 92 && pointerDistance > 0) {
        const push = (1 - pointerDistance / 92) ** 2 * 18;
        starX += (pushX / pointerDistance) * push;
        starY += (pushY / pointerDistance) * push;
      }
      const x = starX - size * 3;
      const y = starY - size * 3;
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
    roseElapsedMs += dtSeconds * 1000;
    if (blend !== lastRoseGlyphBlend) {
      for (let colorIndex = 0; colorIndex < roseGlyphs.length; colorIndex += 1) {
        const color = rgbMix(DARK_ROSE[colorIndex], LIGHT_ROSE[colorIndex], blend);
        for (const glyph of roseGlyphs[colorIndex]) glyph.paint(color);
      }
      lastRoseGlyphBlend = blend;
    }
    drawRose(roseElapsedMs, blend);
    drawStars(now, dtSeconds, blend);
    ctx.globalAlpha = 1;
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
  const onPointerMove = (event) => { pointerX = event.clientX; pointerY = event.clientY; };
  const onPointerLeave = () => { pointerX = -1000; pointerY = -1000; };
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  if (reduced) draw(performance.now(), 0);
  else start();

  return {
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
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, width, height);
    },
  };
}
