import './style.css';
import { createBackground } from './background.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const background = createBackground(document.querySelector('#background-canvas'), { reducedMotion: reduceMotion.matches });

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
  if (matches) revealAll();
});

createThemeToggle();

function createContactRevealControls() {
  document.querySelectorAll('[data-reveal]').forEach((button) => {
    const kind = button.dataset.reveal;
    const label = kind === 'phone' ? 'phone number' : 'email address';
    const value = button.parentElement?.querySelector('[data-contact-value]');
    if (!value) return;
    button.addEventListener('click', () => {
      const visible = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${label}`);
      button.title = `${visible ? 'Hide' : 'Show'} ${label}`;
      value.textContent = visible ? value.dataset.privateValue : value.dataset.maskedValue;
    });
  });
}

createContactRevealControls();

function createCursorGlow() {
  if (reduceMotion.matches || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const glow = document.createElement('div');
  glow.className = 'cursor-glow';
  glow.setAttribute('aria-hidden', 'true');
  document.body.append(glow);
  let frame = 0;
  let x = 0;
  let y = 0;
  window.addEventListener('pointermove', (event) => {
    x = event.clientX;
    y = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      glow.style.left = `${x}px`;
      glow.style.top = `${y}px`;
      glow.classList.add('is-active');
      frame = 0;
    });
  }, { passive: true });
  document.addEventListener('pointerleave', () => glow.classList.remove('is-active'));
}

createCursorGlow();

function createIntroOverlay() {
  const overlay = document.getElementById('intro-overlay');
  if (!overlay) return;
  if (reduceMotion.matches) {
    overlay.remove();
    return;
  }

  const video = overlay.querySelector('.intro-video');
  const skip = overlay.querySelector('.intro-skip');
  let dismissed = false;
  let fallbackTimer;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(fallbackTimer);
    document.removeEventListener('keydown', onKeyDown);
    document.body.style.overflow = previousOverflow;
    overlay.classList.add('is-leaving');
    setTimeout(() => overlay.remove(), 800);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') dismiss();
  };

  document.addEventListener('keydown', onKeyDown);
  skip?.addEventListener('click', dismiss);
  video?.addEventListener('ended', dismiss);
  video?.addEventListener('error', dismiss);
  video?.play?.().catch(() => {});
  fallbackTimer = setTimeout(dismiss, 10000);
}

createIntroOverlay();
