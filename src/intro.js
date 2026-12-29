import { formText } from '../public/astronomy/fall.js';

export function setupIntro(reducedMotion) {
  const root = document.documentElement;
  const header = document.querySelector('.top');
  const control = document.querySelector('#intro-control');
  const label = control.querySelector('span');
  const hero = document.querySelector('.hero');
  // Restoring a history entry should preserve completed text even if the
  // browser evicted the page from its back/forward cache. Reload starts fresh.
  const returning = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
  const saved = returning && history.state?.formed || {};
  const sections = [...document.querySelectorAll('main section, footer')];
  window.addEventListener('pagehide', () => {
    const formed = {};
    for (const section of sections) {
      const words = Array.from(section.querySelectorAll('.fall-word'));
      formed[section.id || 'footer'] = words.length
        ? words.flatMap((word, i) => word.classList.contains('landed') ? [i] : [])
        : true;
    }
    try { history.replaceState({ ...history.state, formed }, ''); } catch { /* Some browsers freeze history before pagehide. */ }
  });
  let stop;

  function start(restored) {
    label.textContent = 'Skip intro';
    root.classList.add('intro-revealing');
    stop = formText(hero, '.eyebrow, .hello, h1 > span, .role, .button, .stat strong, .stat > span', {
      hero: true, header, restored,
      done() {
        root.classList.remove('intro-revealing');
        label.textContent = 'Replay intro';
      }
    });
  }
  control.hidden = reducedMotion.matches || !window.IntersectionObserver;
  if (root.classList.contains('intro-pending')) {
    if (saved.home !== true) start(saved.home);
    for (const section of sections) {
      const restored = saved[section.id || 'footer'];
      if (section === hero || restored === true) continue;
      formText(section, 'h2, h3, p, .label, .tags > span, .project-link, small, .socials a, footer > *', { header, restored });
    }
    root.classList.remove('intro-pending');
    clearTimeout(window.introFallback);
  }

  control.onclick = () => {
    if (root.classList.contains('intro-revealing')) return stop();
    window.scrollTo({ top: 0, behavior: 'instant' });
    start();
  };
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('.atlas[open], .sky-inspecting')) stop?.();
  });
  reducedMotion.addEventListener('change', () => { control.hidden = reducedMotion.matches; });
}
