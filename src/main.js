import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './style.css';
import { createFlower } from './flower.js';

gsap.registerPlugin(ScrollTrigger);

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 760px)');
const flowerCanvas = document.querySelector('#flower-canvas');
const tileCanvas = document.querySelector('#portrait-tiles');
const heroPortrait = document.querySelector('.portrait');
const heroImage = heroPortrait?.querySelector('img');
const destination = document.querySelector('.about-portrait');
const destinationImage = destination?.querySelector('img');
const flower = createFlower(flowerCanvas, { reducedMotion: reduceMotion });
const clamp = gsap.utils.clamp(0, 1);

function pageProgress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  return max > 0 ? clamp(scrollY / max) : 0;
}

function addAccessibleWords(element, className) {
  const source = element.textContent;
  element.setAttribute('aria-label', source);
  const pieces = source.match(/\s+|[^\s]+/g) || [];
  element.replaceChildren(...pieces.map((piece) => {
    if (/^\s+$/.test(piece)) return document.createTextNode(piece);
    const span = document.createElement('span');
    span.className = className;
    span.setAttribute('aria-hidden', 'true');
    span.textContent = piece;
    return span;
  }));
}

function splitParagraph(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue;
    if (!text.trim()) return;
    const fragment = document.createDocumentFragment();
    for (const piece of text.match(/\s+|[^\s]+/g) || []) {
      if (/^\s+$/.test(piece)) fragment.append(document.createTextNode(piece));
      else {
        const span = document.createElement('span');
        span.className = 'reading-word';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = piece;
        fragment.append(span);
      }
    }
    node.replaceWith(fragment);
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || node.closest('svg,script,style,.sr-only')) return;
  [...node.childNodes].forEach(splitParagraph);
}

function enhanceCopy() {
  document.querySelectorAll('.hero h1 span').forEach((name) => {
    const word = name.textContent;
    name.setAttribute('aria-label', word);
    name.replaceChildren(...Array.from(word, (letter) => {
      const span = document.createElement('span');
      span.className = 'name-letter';
      span.setAttribute('aria-hidden', 'true');
      span.textContent = letter;
      return span;
    }));
  });
  document.querySelectorAll('h2').forEach((heading) => addAccessibleWords(heading, 'heading-word'));
  document.querySelectorAll('.hero .intro,.about-copy p,.project p,.contact p').forEach((paragraph) => {
    const text = paragraph.textContent;
    paragraph.setAttribute('aria-label', text);
    [...paragraph.childNodes].forEach(splitParagraph);
  });
}

function animatePage() {
  if (reduceMotion) {
    document.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
    return;
  }

  gsap.set('.hero .eyebrow,.hero .hello,.hero .role,.hero .intro,.hero .actions,.hero .stats', { autoAlpha: 0, y: 24 });
  gsap.to('.hero .eyebrow,.hero .hello,.hero .role,.hero .intro,.hero .actions,.hero .stats', {
    autoAlpha: 1, y: 0, duration: 0.78, stagger: 0.1, ease: 'power3.out', delay: 0.08,
  });
  gsap.fromTo('.name-letter', { yPercent: 110, rotate: 7, autoAlpha: 0 }, {
    yPercent: 0, rotate: 0, autoAlpha: 1, duration: 0.76, stagger: 0.045, ease: 'power3.out', delay: 0.06,
  });

  document.querySelectorAll('h2').forEach((heading) => {
    gsap.fromTo(heading.querySelectorAll('.heading-word'), { yPercent: 105, autoAlpha: 0 }, {
      yPercent: 0, autoAlpha: 1, duration: 0.76, stagger: 0.075, ease: 'power3.out',
      scrollTrigger: { trigger: heading, start: 'top 86%', once: true },
    });
  });
  document.querySelectorAll('.reading-word').forEach((word) => {
    gsap.to(word, {
      color: '#f3f0e9', ease: 'none',
      scrollTrigger: { trigger: word, start: 'top 88%', end: 'top 56%', scrub: 0.55 },
    });
  });
  gsap.fromTo('.quote', { scale: 0.88, autoAlpha: 0, filter: 'drop-shadow(0 0 0 transparent)' }, {
    scale: 1, autoAlpha: 1, filter: 'drop-shadow(0 0 22px #8a12f055)', duration: 0.85, ease: 'power3.out',
    scrollTrigger: { trigger: '.quote', start: 'top 83%', once: true },
  });
  gsap.fromTo('.fact', { x: (index) => index % 2 ? 30 : -30, autoAlpha: 0 }, {
    x: 0, autoAlpha: 1, duration: 0.68, stagger: 0.1, ease: 'power3.out',
    scrollTrigger: { trigger: '.facts', start: 'top 80%', once: true },
  });
  gsap.fromTo('.project', { y: 35, autoAlpha: 0 }, {
    y: 0, autoAlpha: 1, duration: 0.75, stagger: 0.13, ease: 'power3.out',
    scrollTrigger: { trigger: '.projects', start: 'top 84%', once: true },
  });
  const progressBar = document.querySelector('.scroll-progress');
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      progressBar.style.transform = `scaleX(${self.progress})`;
      flower.update(self.progress);
    },
  });

  const nav = document.querySelector('.top');
  let lastScroll = scrollY;
  ScrollTrigger.create({
    start: 8,
    end: 'max',
    onUpdate: (self) => {
      const direction = self.direction;
      const current = scrollY;
      if (Math.abs(current - lastScroll) > 5) {
        gsap.to(nav, { yPercent: direction > 0 && current > 90 ? -115 : 0, duration: 0.24, ease: 'power2.out', overwrite: true });
        lastScroll = current;
      }
    },
  });
  document.querySelectorAll('main section[id]').forEach((section) => {
    ScrollTrigger.create({
      trigger: section, start: 'top 45%', end: 'bottom 45%',
      onToggle: ({ isActive }) => {
        if (isActive) document.querySelectorAll('.nav a').forEach((link) => link.classList.toggle('is-current', link.hash === `#${section.id}`));
      },
    });
  });

  if (!mobile.matches) {
    const cards = gsap.utils.toArray('.project');
    gsap.timeline({
      scrollTrigger: { trigger: '#work', start: 'top top', end: '+=78%', pin: '.projects', scrub: 0.85, invalidateOnRefresh: true },
    })
      .to(cards[0], { rotateY: -7, z: 22, scale: 0.95, transformOrigin: 'center top' }, 0)
      .to(cards[1], { y: -18, rotateY: 4, z: 30, scale: 0.97, transformOrigin: 'center top' }, 0.24)
      .to(cards[2], { y: -34, rotateY: -3, z: 38, scale: 0.99, transformOrigin: 'center top' }, 0.48);
  }

  document.querySelectorAll('.project').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty('--spot-x', `${x * 100}%`);
      card.style.setProperty('--spot-y', `${y * 100}%`);
      if (!mobile.matches) gsap.to(card, { rotateX: (0.5 - y) * 5, rotateY: (x - 0.5) * 7, duration: 0.35, overwrite: true });
    });
    card.addEventListener('pointerleave', () => {
      if (!mobile.matches) gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.45, ease: 'power3.out', overwrite: true });
    });
  });

  document.querySelectorAll('.button,.contact-card').forEach((button) => {
    button.addEventListener('pointermove', (event) => {
      if (mobile.matches) return;
      const rect = button.getBoundingClientRect();
      gsap.to(button, {
        x: (event.clientX - rect.left - rect.width / 2) * 0.12,
        y: (event.clientY - rect.top - rect.height / 2) * 0.12,
        duration: 0.25, overwrite: true,
      });
    });
    button.addEventListener('pointerleave', () => gsap.to(button, { x: 0, y: 0, duration: 0.45, ease: 'elastic.out(1,0.45)', overwrite: true }));
  });
}

function createPortraitTiles() {
  if (reduceMotion || !tileCanvas || !heroImage || !destinationImage || !heroPortrait || !destination) return;
  const ctx = tileCanvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const image = new Image();
  image.src = heroImage.currentSrc || heroImage.src;
  image.alt = '';
  image.decode().then(() => {
    const small = mobile.matches;
    const cols = small ? 16 : 25;
    const rows = small ? 25 : 40;
    const count = cols * rows;
    const seed = (value) => {
      let x = value >>> 0;
      return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 0x100000000);
    };
    const random = seed(20261225);
    const tile = Array.from({ length: count }, (_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const nx = (col + 0.5) / cols - 0.5;
      const ny = (row + 0.5) / rows - 0.5;
      const outward = Math.atan2(ny, nx) + (random() - 0.5) * 1.3;
      const scatter = 24 + Math.hypot(nx, ny) * 105 + random() * 34;
      return {
        col, row, outward, scatter,
        twist: (random() - 0.5) * 2.7,
        phase: random() * Math.PI * 2,
        drift: (random() - 0.5) * 72,
        scale: 0.78 + random() * 0.4,
      };
    });
    const source = document.createElement('canvas');
    const sourceCtx = source.getContext('2d');
    if (!sourceCtx) return;

    let progress = 0;
    let dpr = 1;
    let viewW = innerWidth;
    let viewH = innerHeight;
    let drawRaf = 0;
    let pointer = { x: -1000, y: -1000 };
    let pointerTarget = { x: -1000, y: -1000 };

    const resize = () => {
      viewW = innerWidth;
      viewH = innerHeight;
      dpr = Math.min(devicePixelRatio || 1, 2);
      tileCanvas.width = Math.round(viewW * dpr);
      tileCanvas.height = Math.round(viewH * dpr);
      tileCanvas.style.width = `${viewW}px`;
      tileCanvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rect = heroPortrait.getBoundingClientRect();
      source.width = Math.max(1, Math.round(rect.width * dpr));
      source.height = Math.max(1, Math.round(rect.height * dpr));
      sourceCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
      const sw = rect.width / scale;
      const sh = rect.height / scale;
      const sx = (image.naturalWidth - sw) / 2;
      const sy = (image.naturalHeight - sh) * 0.42;
      sourceCtx.clearRect(0, 0, rect.width, rect.height);
      sourceCtx.drawImage(image, sx, sy, sw, sh, 0, 0, rect.width, rect.height);
      render();
    };

    const render = () => {
      if (progress <= 0.001 || progress >= 0.999) {
        tileCanvas.classList.remove('is-active');
        heroPortrait.classList.toggle('is-transferred', progress >= 0.999);
        destination.classList.toggle('is-transferred', progress >= 0.999);
        destination.style.setProperty('--frame-glow', progress >= 0.999 ? '1' : '0');
        ctx.clearRect(0, 0, viewW, viewH);
        return;
      }
      tileCanvas.classList.add('is-active');
      heroPortrait.classList.add('is-transferred');
      destination.classList.remove('is-transferred');
      ctx.clearRect(0, 0, viewW, viewH);
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;

      const start = heroPortrait.getBoundingClientRect();
      const end = destination.getBoundingClientRect();
      if (!start.width || !end.width) return;
      const explode = clamp(progress / 0.45);
      const gather = clamp((progress - 0.45) / 0.55);
      const cellW = start.width / cols;
      const cellH = start.height / rows;
      const targetW = end.width / cols;
      const targetH = end.height / rows;
      const blend = progress > 0.45 ? gather : 0;

      for (const item of tile) {
        const sx = item.col * (source.width / cols);
        const sy = item.row * (source.height / rows);
        const sw = source.width / cols + 1;
        const sh = source.height / rows + 1;
        const originalX = start.left + item.col * cellW;
        const originalY = start.top + item.row * cellH;
        const angle = item.outward;
        const scatterX = Math.cos(angle) * item.scatter * explode;
        const scatterY = (small ? Math.abs(Math.sin(angle)) + 0.25 : Math.sin(angle)) * item.scatter * explode;
        const displacedX = originalX + scatterX;
        const displacedY = originalY + scatterY;
        const targetX = end.left + item.col * targetW;
        const targetY = end.top + item.row * targetH;
        const swirl = Math.sin(gather * Math.PI * 2 + item.phase) * (1 - gather) * item.drift;
        const pointerX = pointer.x - (blend ? targetX : displacedX);
        const pointerY = pointer.y - (blend ? targetY : displacedY);
        const distance = Math.hypot(pointerX, pointerY);
        const push = distance < 115 ? (1 - distance / 115) * 13 : 0;
        const pushAngle = Math.atan2(-pointerY, -pointerX);
        const fromX = displacedX + Math.cos(pushAngle) * push;
        const fromY = displacedY + Math.sin(pushAngle) * push;
        const destX = targetX + swirl + Math.sin(item.phase) * item.drift * (1 - gather);
        const destY = targetY + swirl * (small ? 0.25 : 0.5);
        const x = fromX + (destX - fromX) * blend;
        const y = fromY + (destY - fromY) * blend;
        const w = cellW * (1 - explode * 0.15) * (1 - blend) + targetW * blend;
        const h = cellH * (1 - explode * 0.15) * (1 - blend) + targetH * blend;
        const turn = item.twist * explode * (1 - blend) + Math.sin(item.phase + gather * Math.PI) * (1 - gather) * 0.55;
        const opacity = progress < 0.45 ? 1 - explode * 0.06 : 1;

        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(turn);
        ctx.scale(item.scale + (1 - item.scale) * (1 - blend), item.scale + (1 - item.scale) * (1 - blend));
        ctx.drawImage(source, sx, sy, sw, sh, -w / 2, -h / 2, w + 0.45, h + 0.45);
        if (explode > 0.08 && progress < 0.48) {
          ctx.strokeStyle = `rgba(138,18,240,${0.2 * (1 - blend)})`;
          ctx.lineWidth = 0.55;
          ctx.strokeRect(-w / 2, -h / 2, w, h);
        }
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
      destination.style.setProperty('--frame-glow', `${Math.sin(gather * Math.PI) * 0.9}`);
    };

    const schedulePointerSpring = () => {
      if (drawRaf || progress <= 0.001 || progress >= 0.999) return;
      const tick = () => {
        pointer.x += (pointerTarget.x - pointer.x) * 0.14;
        pointer.y += (pointerTarget.y - pointer.y) * 0.14;
        render();
        if (Math.hypot(pointerTarget.x - pointer.x, pointerTarget.y - pointer.y) > 0.8) drawRaf = requestAnimationFrame(tick);
        else drawRaf = 0;
      };
      drawRaf = requestAnimationFrame(tick);
    };
    const update = (value) => { progress = clamp(value); render(); schedulePointerSpring(); };
    const onPointer = (event) => {
      pointerTarget = { x: event.clientX, y: event.clientY };
      if (progress > 0.001 && progress < 0.999) {
        schedulePointerSpring();
      }
    };
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    resize();

    ScrollTrigger.create({
      trigger: heroPortrait,
      start: 'top top',
      end: () => `+=${Math.round(innerHeight * (mobile.matches ? 0.95 : 1.35))}`,
      scrub: 0.7,
      pin: mobile.matches ? false : '#home',
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => update(self.progress),
      onLeave: () => update(1),
      onEnterBack: () => update(Math.max(progress, 0.001)),
      onLeaveBack: () => update(0),
    });
    mobile.addEventListener('change', () => ScrollTrigger.refresh());
  }).catch(() => {
    // Keep the original portrait visible when image decoding or canvas setup fails.
    tileCanvas.classList.remove('is-active');
    heroPortrait.classList.remove('is-transferred');
    destination.classList.remove('is-transferred');
  });
}

function cursorRing() {
  if (reduceMotion || matchMedia('(pointer: coarse)').matches) return;
  const ring = document.querySelector('.cursor-ring');
  if (!ring) return;
  let x = innerWidth / 2;
  let y = innerHeight / 2;
  let tx = x;
  let ty = y;
  const tick = () => {
    x += (tx - x) * 0.16;
    y += (ty - y) * 0.16;
    gsap.set(ring, { x, y });
    requestAnimationFrame(tick);
  };
  window.addEventListener('pointermove', (event) => { tx = event.clientX; ty = event.clientY; ring.classList.add('is-visible'); }, { passive: true });
  document.querySelectorAll('a,button').forEach((target) => {
    target.addEventListener('pointerenter', () => ring.classList.add('is-large'));
    target.addEventListener('pointerleave', () => ring.classList.remove('is-large'));
  });
  requestAnimationFrame(tick);
}

enhanceCopy();
animatePage();
cursorRing();
createPortraitTiles();
ScrollTrigger.refresh();
