export function playJourney(reducedMotion, onFinish) {
  const root = document.documentElement;
  if (reducedMotion.matches) {
    root.classList.remove('journey-active');
    document.dispatchEvent(new Event('journeycomplete'));
    onFinish();
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'journey-overlay';
  const frame = document.createElement('iframe');
  frame.title = 'Space journey introduction';
  frame.src = '/astronomy/journey.html';
  const skip = document.createElement('button');
  skip.textContent = 'Skip intro';
  skip.className = 'journey-skip';
  overlay.append(frame, skip);

  // The preloaded panorama is also the visible fallback while WebGL warms up.
  const panorama = new Image();
  panorama.src = '/astronomy/sky-1600.webp';
  frame.homepageReady = Promise.allSettled([panorama.decode(), document.fonts.ready, document.querySelector('#background-canvas')?.skyReady])
    .then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  const content = [...document.body.children].filter(el => !el.inert && el.tagName !== 'SCRIPT');
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  function finish() {
    if (listeners.signal.aborted) return;
    listeners.abort();
    onFinish();
    overlay.remove();
    for (const element of content) element.inert = false;
    root.classList.remove('journey-active');
    document.dispatchEvent(new Event('journeycomplete'));
  }
  frame.addEventListener('journey-finished', finish, options);
  frame.addEventListener('journey-opening', () => { skip.hidden = true; }, options);
  frame.addEventListener('error', finish, options);
  const skipWhenReady = () => frame.homepageReady.then(() => {
    if (overlay.isConnected) finish();
  });
  skip.addEventListener('click', skipWhenReady, options);
  reducedMotion.addEventListener('change', finish, options);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') skipWhenReady();
  }, options);
  for (const element of content) element.inert = true;
  root.classList.add('journey-active');
  document.body.append(overlay);
  skip.focus({ preventScroll: true });
}
