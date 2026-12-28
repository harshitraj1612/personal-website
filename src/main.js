import './style.css';
import { createBackground } from './background.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const background = createBackground(document.querySelector('#background-canvas'), { reducedMotion: reduceMotion.matches });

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
  let columns = 25;
  let rows = 40;
  let progress = 0;
  let reduced = reduceMotion.matches;
  let tiles = [];
  let imageReady = false;
  let decodeRequested = false;
  let displayedSource = image.currentSrc || image.src;

  const randomFrom = (seed) => {
    let value = seed >>> 0;
    return () => ((value = (value * 1664525 + 1013904223) >>> 0) / 0x100000000);
  };

  const makeTiles = () => {
    const mobile = matchMedia('(max-width: 760px)').matches;
    columns = mobile ? 16 : 25;
    rows = mobile ? 25 : 40;
    const random = randomFrom(20261225);
    tiles = Array.from({ length: columns * rows }, (_, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const dx = (column + 0.5) / columns - 0.5;
      const dy = (row + 0.5) / rows - 0.5;
      return {
        column,
        row,
        angle: Math.atan2(dy, dx) + (random() - 0.5) * 1.2,
        distance: (0.3 + random() * 0.7) * Math.max(width, height) * 0.6,
        rotation: (random() - 0.5) * 6,
        delay: Math.hypot(dx, dy) * 0.25,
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
    if (!box.width || !box.height) return;

    source.width = Math.max(1, Math.round(box.width * dpr));
    source.height = Math.max(1, Math.round(box.height * dpr));
    sourceCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sourceCtx.clearRect(0, 0, box.width, box.height);
    sourceCtx.filter = 'none';
    const scale = Math.min(imageBox.width / image.naturalWidth, imageBox.height / image.naturalHeight);
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;
    sourceCtx.drawImage(
      image,
      0,
      0,
      image.naturalWidth,
      image.naturalHeight,
      imageBox.left - box.left + (imageBox.width - drawWidth) / 2,
      imageBox.top - box.top + (imageBox.height - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );
    sourceCtx.filter = 'none';

  };

  const render = () => {
    ctx.clearRect(0, 0, width, height);
    if (!imageReady) {
      canvas.classList.remove('is-active');
      figure.classList.add('is-loading');
      return;
    }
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
      let motion = clamp((progress - tile.delay) / (1 - 0.36), 0, 1);
      motion = motion * motion * (3 - 2 * motion);
      const offsetX = Math.cos(tile.angle) * tile.distance * motion;
      const offsetY = Math.sin(tile.angle) * tile.distance * motion;
      const x = box.left + tile.column * tileWidth + offsetX;
      const y = box.top + tile.row * tileHeight + offsetY;
      const sourceX = tile.column * tileWidth * dpr;
      const sourceY = tile.row * tileHeight * dpr;
      const sourceWidth = Math.ceil(tileWidth * dpr) + 1;
      const sourceHeight = Math.ceil(tileHeight * dpr) + 1;
      ctx.save();
      ctx.globalAlpha = 1 - motion * motion;
      ctx.translate(x + tileWidth / 2, y + tileHeight / 2);
      ctx.rotate(tile.rotation * motion);
      const tileScale = 1 - motion * 0.4;
      ctx.scale(tileScale, tileScale);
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

  const markImageReady = () => {
    if (imageReady || !image.naturalWidth) return;
    imageReady = true;
    figure.classList.remove('is-loading');
    resize();
    update(progress);
  };
  const decodeImage = () => {
    if (decodeRequested || !image.complete || !image.naturalWidth) return;
    decodeRequested = true;
    if (typeof image.decode !== 'function') {
      markImageReady();
      return;
    }
    image.decode().then(markImageReady).catch(() => {
      if (image.complete && image.naturalWidth) requestAnimationFrame(markImageReady);
    });
  };

  image.addEventListener('load', () => {
    imageReady = false;
    decodeRequested = false;
    displayedSource = image.currentSrc || image.src;
    decodeImage();
  });
  image.addEventListener('error', () => {
    figure.classList.add('is-loading');
  }, { once: true });
  // Allocate and clear the overlay immediately; image decode then paints the portrait
  // whether the file came from cache or finished loading after this module started.
  resize();
  decodeImage();
  window.addEventListener('resize', onResize, { passive: true });
  reduceMotion.addEventListener?.('change', onMotionChange);

  return {
    update,
    refreshTheme() {
      const nextSource = document.documentElement.dataset.theme === 'light' ? image.dataset.lightSrc : image.dataset.darkSrc;
      if (nextSource && new URL(nextSource, location.href).href !== displayedSource) {
        imageReady = false;
        figure.classList.add('is-loading');
        image.src = nextSource;
        displayedSource = image.currentSrc || image.src;
        decodeRequested = false;
        decodeImage();
      } else {
        paintSource();
        render();
      }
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
    background.setTheme(next);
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

function createPhoneReveal() {
  const button = document.querySelector('.phone-reveal');
  const value = document.querySelector('#phone-value');
  const link = document.querySelector('#phone-link');
  if (!button || !value || !link) return;
  const numberParts = ['9955', '115', '728'];
  let hideTimer = 0;
  const hide = () => {
    window.clearTimeout(hideTimer);
    link.removeAttribute('href');
    link.textContent = '';
    link.hidden = true;
    value.hidden = false;
    button.setAttribute('aria-label', 'Show phone number');
    button.setAttribute('aria-pressed', 'false');
  };
  button.addEventListener('click', () => {
    if (!link.hidden) {
      hide();
      return;
    }
    const number = numberParts.join('');
    value.hidden = true;
    link.textContent = number;
    link.href = `tel:${number}`;
    link.hidden = false;
    button.setAttribute('aria-label', 'Hide phone number');
    button.setAttribute('aria-pressed', 'true');
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, 10000);
  });
}

function createWritingReveal() {
  const pieces = [...document.querySelectorAll('.reveal-writing')];
  for (const element of pieces) {
    const text = element.textContent.trim().replace(/\s+/g, ' ');
    element.setAttribute('aria-label', text);
    element.replaceChildren(...text.split(' ').map((word, index) => {
      const span = document.createElement('span');
      span.className = 'writing-word';
      span.textContent = word;
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--word-index', index);
      return span;
    }));
  }
  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    pieces.forEach((element) => element.classList.add('is-written'));
    document.querySelectorAll('main section').forEach((section) => section.classList.add('is-visible'));
    return;
  }
  document.body.classList.add('has-reveal');
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-written');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.18, rootMargin: '0px 0px -4% 0px' });
  pieces.forEach((element) => observer.observe(element));
  const sections = [...document.querySelectorAll('main section')];
  const sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      sectionObserver.unobserve(entry.target);
    }
  }, { threshold: 0.08, rootMargin: '0px 0px -3% 0px' });
  sections.forEach((section) => sectionObserver.observe(section));
  reduceMotion.addEventListener?.('change', ({ matches }) => {
    if (!matches) return;
    pieces.forEach((element) => element.classList.add('is-written'));
    sections.forEach((section) => section.classList.add('is-visible'));
  });
}

const portrait = createPortraitShatter();
portrait.refreshTheme();
const updateScrollEffects = () => {
  const hero = document.querySelector('#home');
  const heroTop = hero.getBoundingClientRect().top;
  const progress = clamp(-heroTop / Math.max(hero.offsetHeight, 1), 0, 1);
  portrait.update(progress);
};

window.addEventListener('scroll', () => {
  updateScrollEffects();
}, { passive: true });
window.addEventListener('resize', updateScrollEffects, { passive: true });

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
  background.setReducedMotion(matches);
  portrait.setReducedMotion(matches);
  if (matches) revealAll();
});

updateScrollEffects();
createThemeToggle();
createPhoneReveal();
createWritingReveal();
