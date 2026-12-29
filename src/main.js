import './sky.css';
import '../public/astronomy/atlas.css';
import { setupAtlas } from '../public/astronomy/atlas.js';
import { startSky } from './sky.js';
import { setupIntro } from './intro.js';
import { skyDiscovery } from './discovery.js';
import { setupProfile } from './profile.js';

import { playJourney } from './journey.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const atlas = setupAtlas();
setupProfile();
setupIntro(reduceMotion);
startSky(document.querySelector('#background-canvas'), reduceMotion, skyDiscovery(atlas));

function createThemeToggle() {
  const root = document.documentElement;
  const button = document.querySelector('.theme-toggle');
  if (!button) return;

  const lightLayer = document.querySelector('.starlight');
  const prefersReduced = () => reduceMotion.matches;
  const currentTheme = () => (root.dataset.theme === 'glow' ? 'glow' : 'dark');
  const syncButton = () => {
    const light = currentTheme() === 'glow';
    button.title = light ? 'Return to night sky' : 'Turn on starlight';
    button.setAttribute('aria-label', button.title);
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
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = next === 'dark' ? '#030815' : '#171932';
    try { localStorage.setItem('on-me-theme', next); } catch {}
  };

  // Reveal only the illumination layer so the moving sky and text never freeze.
  let ripple;
  button.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'glow' : 'dark';
    if (prefersReduced() || !lightLayer.animate) {
      applyTheme(next);
      return;
    }
    if (ripple?.playState === 'running') {
      ripple.reverse();
      return;
    }
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.1;
    const frames = Array.from({ length: 31 }, (_, i) => ({
      clipPath: wave(radius * i / 30, x, y, i / 3), opacity: 1
    }));
    const animation = ripple = lightLayer.animate(frames, {
      duration: 1550, fill: 'both', direction: next === 'dark' ? 'reverse' : 'normal', easing: 'ease-in-out'
    });
    // Transfer the final visible frame to CSS before dropping the clip.
    animation.onfinish = () => {
      if (ripple !== animation) return;
      if (animation.playbackRate > 0) applyTheme(next);
      animation.cancel();
      ripple = null;
    };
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

// Paint and initialize the portfolio behind the intro. The journey overlay
// then crossfades away instead of revealing an uninitialized/black frame.
playJourney(reduceMotion);
