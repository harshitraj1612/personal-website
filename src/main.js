import './style.css';
import { createFlower } from './flower.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flower = createFlower(document.querySelector('#flower-canvas'), { reducedMotion: reduceMotion.matches });

function createPortraitShatter() {
  const canvas = document.querySelector('#portrait-tiles');
  const figure = document.querySelector('.portrait');
  const image = figure?.querySelector('.portrait-inner img');
  const hero = document.querySelector('#home');
  if (!canvas || !figure || !image || !hero) return { update() {}, refreshTheme() {}, setReducedMotion() {} };

  const ctx = canvas.getContext('2d', { alpha: true });
  const source = document.createElement('canvas');
  const sourceCtx = source.getContext('2d', { alpha: true });
  if (!ctx || !sourceCtx) return { update() {}, refreshTheme() {}, setReducedMotion() {} };

  let width = innerWidth;
  let height = innerHeight;
  let dpr = 1;
  let columns = 20;
  let rows = 20;
  let progress = 0;
  let reduced = reduceMotion.matches;
  let tiles = [];

  const randomFrom = (seed) => {
    let value = seed >>> 0;
    return () => ((value = (value * 1664525 + 1013904223) >>> 0) / 0x100000000);
  };

  const makeTiles = () => {
    const mobile = matchMedia('(max-width: 760px)').matches;
    columns = mobile ? 10 : 20;
    rows = mobile ? 15 : 20;
    const random = randomFrom(20261225);
    tiles = Array.from({ length: columns * rows }, (_, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const dx = (column + 0.5) / columns - 0.5;
      const dy = (row + 0.5) / rows - 0.5;
      return {
        column,
        row,
        angle: Math.atan2(dy, dx) + (random() - 0.5) * 0.34,
        distance: 88 + random() * 240 + Math.hypot(dx, dy) * 90,
        rotation: (random() - 0.5) * 1.8,
        fadeStart: random() * 0.2,
      };
    });
  };

  const resize = () => {
    width = innerWidth;
    height = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeTiles();
    paintSource();
    render();
  };

  const paintSource = () => {
    if (!image.complete || !image.naturalWidth) return;
    const box = figure.getBoundingClientRect();
    const imageBox = figure.querySelector('.portrait-inner').getBoundingClientRect();
    const captionBox = figure.querySelector('figcaption').getBoundingClientRect();
    if (!box.width || !box.height) return;

    source.width = Math.max(1, Math.round(box.width * dpr));
    source.height = Math.max(1, Math.round(box.height * dpr));
    sourceCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sourceCtx.clearRect(0, 0, box.width, box.height);
    sourceCtx.fillStyle = getComputedStyle(figure).backgroundColor;
    sourceCtx.fillRect(0, 0, box.width, box.height);

    const scale = Math.max(imageBox.width / image.naturalWidth, imageBox.height / image.naturalHeight);
    const cropWidth = imageBox.width / scale;
    const cropHeight = imageBox.height / scale;
    const cropX = (image.naturalWidth - cropWidth) * 0.5;
    const cropY = (image.naturalHeight - cropHeight) * 0.42;
    sourceCtx.drawImage(
      image,
      cropX,
      cropY,
      cropWidth,
      cropHeight,
      imageBox.left - box.left,
      imageBox.top - box.top,
      imageBox.width,
      imageBox.height,
    );

    const caption = figure.querySelector('figcaption');
    const dot = caption.querySelector('span');
    const light = document.documentElement.dataset.theme === 'light';
    sourceCtx.fillStyle = light ? '#ffffff' : '#100e0df0';
    sourceCtx.fillRect(captionBox.left - box.left, captionBox.top - box.top, captionBox.width, captionBox.height);
    sourceCtx.font = getComputedStyle(caption).font;
    sourceCtx.textBaseline = 'middle';
    sourceCtx.fillStyle = light ? '#9b0d22' : '#ff5a6e';
    const captionText = caption.firstChild?.textContent?.trim() || 'Ideas into code · curiosity into motion';
    sourceCtx.fillText(captionText, captionBox.left - box.left + 10, captionBox.top - box.top + captionBox.height / 2);
    if (dot) {
      sourceCtx.fillStyle = light ? '#9b0d22' : '#a30f26';
      sourceCtx.fillText(dot.textContent.trim(), captionBox.right - box.left - 15, captionBox.top - box.top + captionBox.height / 2);
    }
    sourceCtx.strokeStyle = light ? '#e6dccd' : '#a30f26';
    sourceCtx.lineWidth = 1;
    sourceCtx.strokeRect(0.5, 0.5, box.width - 1, box.height - 1);
  };

  const render = () => {
    ctx.clearRect(0, 0, width, height);
    if (reduced || progress <= 0.0001) {
      canvas.classList.remove('is-active');
      figure.classList.remove('shatter-hidden');
      return;
    }
    figure.classList.add('shatter-hidden');
    if (progress >= 0.9999) {
      canvas.classList.remove('is-active');
      return;
    }
    canvas.classList.add('is-active');
    const box = figure.getBoundingClientRect();
    if (!box.width || !box.height || !source.width || !source.height) return;

    const tileWidth = box.width / columns;
    const tileHeight = box.height / rows;
    for (const tile of tiles) {
      const fade = clamp((progress - tile.fadeStart) / (1 - tile.fadeStart), 0, 1);
      const offsetX = Math.cos(tile.angle) * tile.distance * progress;
      const offsetY = Math.sin(tile.angle) * tile.distance * progress;
      const x = box.left + tile.column * tileWidth + offsetX;
      const y = box.top + tile.row * tileHeight + offsetY;
      const sourceX = tile.column * tileWidth * dpr;
      const sourceY = tile.row * tileHeight * dpr;
      const sourceWidth = Math.ceil(tileWidth * dpr) + 1;
      const sourceHeight = Math.ceil(tileHeight * dpr) + 1;
      ctx.save();
      ctx.globalAlpha = 1 - fade;
      ctx.translate(x + tileWidth / 2, y + tileHeight / 2);
      ctx.rotate(tile.rotation * progress);
      ctx.drawImage(source, sourceX, sourceY, sourceWidth, sourceHeight, -tileWidth / 2, -tileHeight / 2, tileWidth + 0.3, tileHeight + 0.3);
      ctx.restore();
    }
  };

  const update = (value) => {
    progress = clamp(value, 0, 1);
    render();
  };

  const onResize = () => {
    resize();
  };

  const onMotionChange = ({ matches }) => {
    reduced = matches;
    render();
  };

  image.decode().catch(() => {}).finally(() => {
    resize();
    update(0);
  });
  window.addEventListener('resize', onResize, { passive: true });
  reduceMotion.addEventListener?.('change', onMotionChange);

  return {
    update,
    refreshTheme() {
      paintSource();
      render();
    },
    setReducedMotion(value) {
      reduced = value;
      render();
    },
  };
}

function createThemeToggle() {
  const root = document.documentElement;
  const button = document.querySelector('.theme-toggle');
  if (!button) return;

  let transitioning = false;
  const prefersReduced = () => reduceMotion.matches;
  const currentTheme = () => (root.dataset.theme === 'light' ? 'light' : 'dark');
  const syncButton = () => {
    const light = currentTheme() === 'light';
    button.setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} theme`);
    button.setAttribute('aria-pressed', String(light));
  };

  const wave = (radius, x, y, phase) => {
    const points = [];
    for (let index = 0; index <= 90; index += 1) {
      const angle = (index / 90) * Math.PI * 2;
      const edge = Math.max(0, radius * (1 + 0.06 * Math.sin(angle * 12 + phase)));
      points.push(`${x + edge * Math.cos(angle)}px ${y + edge * Math.sin(angle)}px`);
    }
    return `polygon(${points.join(',')})`;
  };

  const applyTheme = (next) => {
    root.dataset.theme = next;
    syncButton();
    flower.setTheme(next);
    portrait.refreshTheme();
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = next === 'dark' ? '#000000' : '#fdf9f3';
    try { localStorage.setItem('on-me-theme', next); } catch {}
  };

  button.addEventListener('click', async () => {
    if (transitioning) return;
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    const startTransition = document.startViewTransition;
    if (prefersReduced() || typeof startTransition !== 'function') {
      applyTheme(next);
      return;
    }

    transitioning = true;
    let waveAnimation;
    root.classList.toggle('todark', next === 'dark');
    try {
      const transition = startTransition.call(document, () => applyTheme(next));
      await transition.ready;

      const buttonBox = button.getBoundingClientRect();
      const x = buttonBox.left + buttonBox.width / 2;
      const y = buttonBox.top + buttonBox.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.1;
      const frames = [];
      for (let index = 0; index <= 30; index += 1) {
        const progress = index / 30;
        const currentRadius = next === 'light' ? radius * progress : radius * (1 - progress);
        frames.push({ clipPath: wave(currentRadius, x, y, progress * 10) });
      }

      waveAnimation = root.animate(frames, {
        duration: 2000,
        easing: 'ease-in-out',
        fill: 'both',
        pseudoElement: `::view-transition-${next === 'light' ? 'new' : 'old'}(root)`,
      });
      await transition.finished;
    } catch {
      // The theme update callback still applies if a transition is interrupted.
    } finally {
      waveAnimation?.cancel();
      root.classList.remove('todark');
      transitioning = false;
    }
  });
  syncButton();
}

const portrait = createPortraitShatter();
let scrollFrame = 0;
const updateScrollEffects = () => {
  const heroTop = document.querySelector('#home').getBoundingClientRect().top;
  const progress = clamp(-heroTop / Math.max(innerHeight * 0.9, 1), 0, 1);
  flower.update(progress);
  portrait.update(progress);
};

window.addEventListener('scroll', () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    updateScrollEffects();
  });
}, { passive: true });

const sections = [...document.querySelectorAll('main section')];
const revealAll = () => sections.forEach((section) => section.classList.add('is-visible'));
if (reduceMotion.matches || !('IntersectionObserver' in window)) {
  revealAll();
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
  flower.setReducedMotion(matches);
  portrait.setReducedMotion(matches);
  if (matches) revealAll();
});

updateScrollEffects();
createThemeToggle();
