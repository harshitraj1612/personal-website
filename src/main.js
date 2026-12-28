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

function createContactReveals() {
  const definitions = [
    {
      button: document.querySelector('#phone-reveal'),
      value: document.querySelector('#phone-value'),
      link: document.querySelector('#phone-link'),
      parts: ['9955', '115', '728'],
      mask: '99XXXXXXXX',
      hrefPrefix: 'tel:',
      showLabel: 'Show phone number',
      hideLabel: 'Hide phone number',
    },
    {
      button: document.querySelector('#email-reveal'),
      value: document.querySelector('#email-value'),
      link: document.querySelector('#email-link'),
      parts: ['harshit', 'raj', '5278', '@gmail', '.com'],
      mask: 'h•••••••••@gmail.com',
      hrefPrefix: 'mailto:',
      showLabel: 'Show email address',
      hideLabel: 'Hide email address',
    },
  ];

  for (const item of definitions) {
    if (!item.button || !item.value || !item.link) continue;
    let hideTimer = 0;
    const hide = () => {
      window.clearTimeout(hideTimer);
      item.link.removeAttribute('href');
      item.link.textContent = '';
      item.link.hidden = true;
      item.value.textContent = item.mask;
      item.value.hidden = false;
      item.button.setAttribute('aria-label', item.showLabel);
      item.button.setAttribute('aria-pressed', 'false');
    };

    item.button.addEventListener('click', () => {
      if (!item.link.hidden) {
        hide();
        return;
      }
      const address = item.parts.join('');
      item.value.textContent = '';
      item.value.hidden = true;
      item.link.textContent = address;
      item.link.href = `${item.hrefPrefix}${address}`;
      item.link.hidden = false;
      item.button.setAttribute('aria-label', item.hideLabel);
      item.button.setAttribute('aria-pressed', 'true');
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(hide, 10000);
    });
  }
}

reduceMotion.addEventListener?.('change', ({ matches }) => {
  background.setReducedMotion(matches);
});

createThemeToggle();
createContactReveals();
