import './style.css';
import { createFlower } from './flower.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flower = createFlower(document.querySelector('#flower-canvas'), { reducedMotion: reduceMotion.matches });

function setupThemeToggle() {
  const root = document.documentElement;
  const button = document.querySelector('.theme-toggle');
  if (!button) return;

  let transitioning = false;
  const currentTheme = () => root.dataset.theme === 'light' ? 'light' : 'dark';
  const syncButton = () => {
    const light = currentTheme() === 'light';
    button.setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} theme`);
    button.setAttribute('aria-pressed', String(light));
  };
  const applyTheme = (theme) => {
    root.dataset.theme = theme;
    syncButton();
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme === 'dark' ? '#140f1f' : '#fdf9f3';
    try { localStorage.setItem('on-me-theme', theme); } catch {}
  };
  const polygonAt = (x, y, radius, phase = 0) => {
    const count = 72;
    const points = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const ripple = 1 + 0.035 * Math.sin(angle * 7 + phase) + 0.018 * Math.sin(angle * 13 - phase * 0.7);
      const r = radius * ripple;
      points.push(`${x + Math.cos(angle) * r}px ${y + Math.sin(angle) * r}px`);
    }
    return `polygon(${points.join(',')})`;
  };

  const animateWave = async (theme) => {
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.2;
    const duration = reduceMotion.matches ? 160 : 2000;
    const transition = document.startViewTransition(() => applyTheme(theme));
    try {
      await transition.ready;
      if (reduceMotion.matches) {
        const animation = document.documentElement.animate([{ opacity: 0.4 }, { opacity: 1 }], {
          pseudoElement: '::view-transition-new(root)', duration, easing: 'ease-out', fill: 'both',
        });
        await animation.finished.catch(() => {});
        animation.cancel();
      } else {
        const mask = theme === 'light' ? '::view-transition-new(root)' : '::view-transition-old(root)';
        const frames = theme === 'light'
          ? [
              { clipPath: polygonAt(x, y, 0, 0), filter: 'drop-shadow(0 0 18px #f3c9c9)' },
              { clipPath: polygonAt(x, y, reach, Math.PI / 2), filter: 'drop-shadow(0 0 0 transparent)' },
            ]
          : [
              { clipPath: polygonAt(x, y, reach, Math.PI / 2), filter: 'drop-shadow(0 0 0 transparent)' },
              { clipPath: polygonAt(x, y, 0, 0), filter: 'drop-shadow(0 0 18px #8b0f26)' },
            ];
        const animation = document.documentElement.animate(frames, {
          pseudoElement: mask, duration, easing: 'ease-in-out', fill: 'both',
        });
        await animation.finished.catch(() => {});
        animation.cancel();
      }
    } catch {
      root.classList.add('theme-fallback');
    }
    try { await transition.finished; } catch {}
    root.classList.remove('theme-fallback');
  };

  button.addEventListener('click', async () => {
    if (transitioning) return;
    transitioning = true;
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    if (document.startViewTransition) {
      await animateWave(next);
    } else {
      root.classList.add('theme-fallback');
      applyTheme(next);
      await new Promise((resolve) => setTimeout(resolve, reduceMotion.matches ? 160 : 2000));
      root.classList.remove('theme-fallback');
    }
    transitioning = false;
  });
  syncButton();
};

function createPortraitShatter() {
  const canvas = document.querySelector('#portrait-tiles');
  const figure = document.querySelector('.portrait');
  const photo = figure?.querySelector('.portrait-inner img');
  if (reduceMotion.matches || !canvas || !figure || !photo) return;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const source = document.createElement('canvas');
  const sourceCtx = source.getContext('2d');
  if (!sourceCtx) return;

  const randomFrom = (seed) => {
    let value = seed >>> 0;
    return () => ((value = (value * 1664525 + 1013904223) >>> 0) / 0x100000000);
  };
  let width = innerWidth;
  let height = innerHeight;
  let dpr = 1;
  let progress = 0;
  let columns = 25;
  let rows = 40;
  let tiles = [];

  const makeTiles = () => {
    const random = randomFrom(20261225);
    tiles = Array.from({ length: columns * rows }, (_, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const dx = (column + 0.5) / columns - 0.5;
      const dy = (row + 0.5) / rows - 0.5;
      return {
        column,
        row,
        angle: Math.atan2(dy, dx) + (random() - 0.5) * 0.42,
        distance: 90 + random() * 270 + Math.hypot(dx, dy) * 110,
        rotation: (random() - 0.5) * 2.2,
        fadeStart: random() * 0.22,
      };
    });
  };

  const resize = () => {
    width = innerWidth;
    height = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const mobile = matchMedia('(max-width: 760px)').matches;
    columns = mobile ? 16 : 25;
    rows = mobile ? 25 : 40;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeTiles();
    render();
  };

  const paintPortrait = () => {
    const box = figure.getBoundingClientRect();
    const imageBox = figure.querySelector('.portrait-inner').getBoundingClientRect();
    const captionBox = figure.querySelector('figcaption').getBoundingClientRect();
    if (!box.width || !box.height) return null;
    source.width = Math.max(1, Math.round(box.width * dpr));
    source.height = Math.max(1, Math.round(box.height * dpr));
    sourceCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sourceCtx.clearRect(0, 0, box.width, box.height);
    sourceCtx.fillStyle = '#1e172b';
    sourceCtx.fillRect(0, 0, box.width, box.height);

    const scale = Math.max(imageBox.width / photo.naturalWidth, imageBox.height / photo.naturalHeight);
    const sw = imageBox.width / scale;
    const sh = imageBox.height / scale;
    const sx = (photo.naturalWidth - sw) * 0.5;
    const sy = (photo.naturalHeight - sh) * 0.42;
    sourceCtx.drawImage(photo, sx, sy, sw, sh, imageBox.left - box.left, imageBox.top - box.top, imageBox.width, imageBox.height);

    const isLight = document.documentElement.dataset.theme === 'light';
    sourceCtx.fillStyle = isLight ? '#ffffff' : '#100e0df0';
    sourceCtx.fillRect(captionBox.left - box.left, captionBox.top - box.top, captionBox.width, captionBox.height);
    sourceCtx.font = getComputedStyle(figure.querySelector('figcaption')).font;
    sourceCtx.textBaseline = 'middle';
    sourceCtx.fillStyle = isLight ? '#9b0d22' : '#ff5a6e';
    const caption = figure.querySelector('figcaption');
    const dot = caption.querySelector('span');
    const captionText = caption.firstChild?.textContent?.trim() || 'Ideas into code · curiosity into motion';
    sourceCtx.fillText(captionText, captionBox.left - box.left + 10, captionBox.top - box.top + captionBox.height / 2);
    if (dot) {
      sourceCtx.fillStyle = isLight ? '#9b0d22' : '#a30f26';
      sourceCtx.fillText(dot.textContent.trim(), captionBox.right - box.left - 15, captionBox.top - box.top + captionBox.height / 2);
    }

    sourceCtx.strokeStyle = isLight ? '#e6dccd' : '#a30f26';
    sourceCtx.lineWidth = 1;
    sourceCtx.strokeRect(0.5, 0.5, box.width - 1, box.height - 1);
    return box;
  };

  const render = () => {
    ctx.clearRect(0, 0, width, height);
    if (progress <= 0.0001) {
      canvas.classList.remove('is-active');
      figure.classList.remove('shatter-hidden');
      return;
    }
    figure.classList.add('shatter-hidden');
    canvas.classList.add('is-active');
    if (progress >= 0.9999) {
      canvas.classList.remove('is-active');
      return;
    }

    const box = paintPortrait();
    if (!box) return;
    const tileWidth = box.width / columns;
    const tileHeight = box.height / rows;
    for (const tile of tiles) {
      const fadeProgress = Math.max(0, Math.min(1, (progress - tile.fadeStart) / (1 - tile.fadeStart)));
      const dx = Math.cos(tile.angle) * tile.distance * progress;
      const dy = Math.sin(tile.angle) * tile.distance * progress;
      const x = box.left + tile.column * tileWidth + dx;
      const y = box.top + tile.row * tileHeight + dy;
      const sx = tile.column * tileWidth * dpr;
      const sy = tile.row * tileHeight * dpr;
      const sw = Math.ceil(tileWidth * dpr) + 1;
      const sh = Math.ceil(tileHeight * dpr) + 1;
      ctx.save();
      ctx.globalAlpha = 1 - fadeProgress;
      ctx.translate(x + tileWidth / 2, y + tileHeight / 2);
      ctx.rotate(tile.rotation * progress);
      ctx.drawImage(source, sx, sy, sw, sh, -tileWidth / 2, -tileHeight / 2, tileWidth + 0.35, tileHeight + 0.35);
      ctx.restore();
    }
  };

  const setProgress = (value) => {
    progress = Math.max(0, Math.min(1, value));
    render();
  };

  const onMotionChange = (event) => {
    if (!event.matches) return;
    ScrollTrigger.getById('portrait-shatter')?.kill();
    ctx.clearRect(0, 0, width, height);
    canvas.classList.remove('is-active');
    figure.classList.remove('shatter-hidden');
  };

  photo.decode().then(() => {
    resize();
    ScrollTrigger.create({
      id: 'portrait-shatter',
      trigger: '#home',
      start: 'top top',
      end: () => `+=${Math.round(innerHeight * 0.9)}`,
      scrub: true,
      invalidateOnRefresh: true,
      onUpdate: (self) => setProgress(self.progress),
      onLeave: () => setProgress(1),
      onEnterBack: (self) => setProgress(self.progress),
      onLeaveBack: () => setProgress(0),
    });
    ScrollTrigger.refresh();
  }).catch(() => {
    canvas.classList.remove('is-active');
    figure.classList.remove('shatter-hidden');
  });

  window.addEventListener('resize', resize, { passive: true });
  reduceMotion.addEventListener?.('change', onMotionChange);
}

function updateFlowerFromScroll() {
  const maxScroll = document.documentElement.scrollHeight - innerHeight;
  flower.update(maxScroll > 0 ? scrollY / maxScroll : 0);
}

let scrollFrame = 0;
window.addEventListener('scroll', () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    updateFlowerFromScroll();
    scrollFrame = 0;
  });
}, { passive: true });

const sections = [...document.querySelectorAll('main section')];
if (reduceMotion.matches || !('IntersectionObserver' in window)) {
  sections.forEach((section) => section.classList.add('is-visible'));
} else {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
  sections.forEach((section) => observer.observe(section));
}

reduceMotion.addEventListener?.('change', ({ matches }) => {
  document.documentElement.classList.toggle('reduce-motion', matches);
  if (matches) sections.forEach((section) => section.classList.add('is-visible'));
});

updateFlowerFromScroll();
createPortraitShatter();
setupThemeToggle();
