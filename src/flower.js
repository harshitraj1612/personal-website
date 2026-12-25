export const FLOWER_SETTINGS = Object.freeze({
  points: 7,
  colors: {
    violet: '#3b0a80',
    purple: '#8a12f0',
    magenta: '#f54bff',
    lilac: '#d9b3ff',
    cyan: '#16e0f5',
  },
  speed: 0.00012,
  layers: 42,
  cursorStrength: 60,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, amount) => a + (b - a) * amount;
const seeded = (seed) => {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
};

export function createFlower(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return { update() {}, destroy() {} };

  const settings = FLOWER_SETTINGS;
  const smallScreen = matchMedia('(max-width: 760px)').matches;
  const layers = reducedMotion ? 24 : smallScreen ? 20 : settings.layers;
  const ribbonSeed = seeded(91734);
  const ribbons = Array.from({ length: layers }, (_, index) => ({
    layer: index,
    phase: ribbonSeed() * Math.PI * 2,
    width: 0.18 + ribbonSeed() * 0.68,
    reach: 0.72 + ribbonSeed() * 0.38,
    hue: ribbonSeed(),
  }));
  const cursor = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, energy: 0 };
  const ripples = [];
  const sparks = [];
  const started = performance.now();
  const scene = { progress: 0 };
  let width = 1;
  let height = 1;
  let dpr = 1;
  let raf = 0;
  let lastTime = started;
  let pausedAt = 0;

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
  };

  const addSparks = (x, y, strength = 1) => {
    const random = seeded(Math.floor(performance.now() * 31 + x * 3 + y));
    const count = smallScreen ? 5 : 9;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = (0.8 + random() * 2.8) * strength;
      sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, size: 1.5 + random() * 2.5 });
    }
  };

  const onPointer = (event) => {
    const x = event.clientX;
    const y = event.clientY;
    const speed = Math.hypot(x - cursor.tx, y - cursor.ty);
    cursor.energy = Math.max(cursor.energy, clamp(speed / 28, 0, 1));
    cursor.tx = x;
    cursor.ty = y;
    if (speed > 35) addSparks(x, y, clamp(speed / 45, 0.5, 1.7));
  };
  const onDown = (event) => {
    const x = event.clientX;
    const y = event.clientY;
    ripples.push({ x, y, radius: 0, life: 1 });
    if (ripples.length > 5) ripples.shift();
  };
  const onVisibility = () => {
    if (document.hidden) {
      pausedAt = performance.now();
      cancelAnimationFrame(raf);
    } else if (pausedAt) {
      raf = requestAnimationFrame(draw);
      pausedAt = 0;
    }
  };

  function drawBloom(cx, cy, radius, time, formation, open, glow, scale = 1) {
    if (radius < 2) return;
    const rotate = time * settings.speed * (1 + scene.progress * 1.6) + cursor.tx / Math.max(width, 1) * 0.45;
    const breath = reducedMotion ? 1 : 1 + Math.sin(time / 6000) * 0.03;
    const openness = 0.65 + open * 0.42 + (cursor.y / Math.max(height, 1) - 0.5) * 0.14;
    const maxR = radius * scale * breath;
    const layerCount = Math.max(1, Math.ceil(layers * formation));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotate);
    ctx.globalCompositeOperation = 'lighter';

    // A quiet seven point outline remains visible while ribbons build in.
    ctx.beginPath();
    for (let p = 0; p <= settings.points * 2; p += 1) {
      const a = -Math.PI / 2 + (p * Math.PI) / settings.points;
      const r = p % 2 === 0 ? maxR : maxR * 0.38;
      if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.strokeStyle = `${settings.colors.purple}40`;
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let index = 0; index < layerCount; index += 1) {
      const ribbon = ribbons[index];
      const layer = (index + 1) / layers;
      const wave = reducedMotion ? 0 : Math.sin(time / 1400 + ribbon.phase) * 0.045;
      const petalRadius = maxR * (0.28 + layer * 0.7) * ribbon.reach;
      const base = maxR * (0.06 + layer * 0.2);
      const alpha = (0.011 + formation * 0.015) * (0.5 + ribbon.width * 0.5);
      const lineColor = ribbon.hue > 0.88 ? settings.colors.magenta : ribbon.hue > 0.52 ? settings.colors.purple : settings.colors.violet;

      for (let point = 0; point < settings.points; point += 1) {
        const angle = (point * Math.PI * 2) / settings.points + wave + ribbon.phase * 0.035;
        const tipAngle = angle + rotate + wave;
        const tipX = Math.cos(tipAngle) * petalRadius;
        const tipY = Math.sin(tipAngle) * petalRadius * openness;
        const cursorDX = tipX + cx - cursor.x;
        const cursorDY = tipY + cy - cursor.y;
        const cursorDist = Math.hypot(cursorDX, cursorDY);
        const cursorFactor = cursorDist < 200 ? (1 - cursorDist / 200) : 0;
        const bend = cursorFactor * 13 * settings.cursorStrength / 60;
        const bendAngle = Math.atan2(cursorDY, cursorDX) + Math.PI;
        const endX = tipX + Math.cos(bendAngle) * bend;
        const endY = tipY + Math.sin(bendAngle) * bend;
        const widthBase = (0.36 + ribbon.width * 0.9) * (smallScreen ? 0.68 : 1);

        ctx.beginPath();
        ctx.moveTo(Math.cos(angle - 0.12) * base, Math.sin(angle - 0.12) * base);
        ctx.quadraticCurveTo(Math.cos(angle - 0.25) * petalRadius * 0.56, Math.sin(angle - 0.25) * petalRadius * 0.56 * openness, endX, endY);
        ctx.quadraticCurveTo(Math.cos(angle + 0.25) * petalRadius * 0.56, Math.sin(angle + 0.25) * petalRadius * 0.56 * openness, Math.cos(angle + 0.12) * base, Math.sin(angle + 0.12) * base);
        ctx.closePath();
        ctx.fillStyle = `${lineColor}${Math.round(clamp(alpha * 255, 2, 13)).toString(16).padStart(2, '0')}`;
        ctx.fill();
        ctx.strokeStyle = `${cursorFactor > 0 ? settings.colors.magenta : lineColor}${Math.round(clamp((alpha * 1.15 + cursorFactor * 0.045) * 255, 4, 28)).toString(16).padStart(2, '0')}`;
        ctx.lineWidth = widthBase;
        ctx.stroke();
      }
    }

    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR * 0.22);
    core.addColorStop(0, `${settings.colors.violet}50`);
    core.addColorStop(1, `${settings.colors.violet}00`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, maxR * 0.22, 0, Math.PI * 2);
    ctx.fill();

    if (glow > 0.02) {
      ctx.strokeStyle = `${settings.colors.magenta}${Math.round(glow * 22).toString(16).padStart(2, '0')}`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, maxR * (0.86 + glow * 0.12), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function sceneFor(progress) {
    const keys = [
      { at: 0, x: 0.68, y: 0.52, r: 0.29, open: 0.1, count: 1, glow: 0.1 },
      { at: 0.28, x: 0.2, y: 0.43, r: 0.21, open: 0.8, count: 1, glow: 0.22 },
      { at: 0.57, x: 0.5, y: 0.52, r: 0.105, open: 0.65, count: 3, glow: 0.18 },
      { at: 0.78, x: 0.69, y: 0.52, r: 0.31, open: 0.98, count: 1, glow: 1 },
      { at: 1, x: 0.69, y: 0.52, r: 0.31, open: 0.98, count: 1, glow: 0.8 },
    ];
    let a = keys[0];
    let b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i += 1) {
      if (progress >= keys[i].at && progress <= keys[i + 1].at) {
        a = keys[i];
        b = keys[i + 1];
        break;
      }
    }
    const t = clamp((progress - a.at) / Math.max(0.001, b.at - a.at), 0, 1);
    return Object.fromEntries(['x', 'y', 'r', 'open', 'glow'].map((key) => [key, lerp(a[key], b[key], t)]).concat([['count', progress > 0.57 && progress < 0.72 ? 3 : 1]]));
  }

  function draw(now) {
    if (document.hidden) return;
    const dt = Math.min(34, now - lastTime);
    lastTime = now;
    cursor.x = lerp(cursor.x, cursor.tx, 0.08);
    cursor.y = lerp(cursor.y, cursor.ty, 0.08);
    cursor.energy *= 0.94;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(17,16,15,0.13)';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';

    const formation = reducedMotion ? 0.9 : clamp((now - started) / 10000 + scene.progress * 0.12, 0.045, 1);
    const state = sceneFor(scene.progress);
    const driftX = (cursor.x / Math.max(1, width) - 0.5) * settings.cursorStrength;
    const driftY = (cursor.y / Math.max(1, height) - 0.5) * settings.cursorStrength;
    const centers = state.count === 3
      ? [0.22, 0.5, 0.78].map((x, i) => ({ x: width * x, y: height * (0.52 + Math.sin(now / 1100 + i) * 0.035), r: Math.min(width, height) * state.r, s: 0.88 }))
      : [{ x: width * state.x + driftX, y: height * state.y + driftY, r: Math.min(width, height) * state.r, s: 1 }];
    for (const center of centers) drawBloom(center.x, center.y, center.r, now, formation, state.open, state.glow + cursor.energy * 0.35, center.s);

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const ripple = ripples[i];
      ripple.radius += dt * 0.12;
      ripple.life -= dt / 950;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(245,75,255,${Math.max(0, ripple.life) * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (ripple.life <= 0) ripples.splice(i, 1);
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const spark = sparks[i];
      spark.x += spark.vx;
      spark.y += spark.vy;
      spark.vx *= 0.97;
      spark.vy *= 0.97;
      spark.life -= dt / 720;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245,75,255,${Math.max(0, spark.life) * 0.72})`;
      ctx.fill();
      if (spark.life <= 0) sparks.splice(i, 1);
    }
    if (!reducedMotion) raf = requestAnimationFrame(draw);
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  if (reducedMotion) draw(started + 10000);
  else raf = requestAnimationFrame(draw);

  return {
    update(progress) { scene.progress = clamp(progress, 0, 1); },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, width, height);
    },
  };
}
