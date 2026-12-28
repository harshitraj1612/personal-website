// Observe each word's fixed destination. Its glyphs can move without changing visibility.
export function formText(scope, selectors, {hero = false, header, restored, done} = {}) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || !window.IntersectionObserver) {
    done?.();
    return () => {};
  }
  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter();
  const completed = new Set(restored);
  let index = 0;
  const originals = [];
  const remaining = new Set();
  const visible = new Set();
  let observer, finished = false;

  for (const element of scope.querySelectorAll(selectors)) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
    if (element.matches('h1 > span, .button')) element.classList.add('assembling');
    for (const node of nodes) {
      const wrapper = document.createElement('span');
      wrapper.className = 'fall-text';
      for (const token of node.data.split(/(\s+)/)) {
        if (!token.trim()) { wrapper.append(token); continue; }
        const word = document.createElement('span');
        word.className = 'fall-word';
        const chars = segmenter ? Array.from(segmenter.segment(token), part => part.segment) : [...token];
        for (const character of chars) {
          const glyph = document.createElement('span');
          glyph.className = 'falling-letter';
          glyph.textContent = character;
          word.append(glyph);
        }
        if (completed.has(index++)) word.classList.add('landed');
        else remaining.add(word);
        wrapper.append(word);
      }
      node.replaceWith(wrapper);
      originals.push([wrapper, node]);
    }
    if (!element.querySelector('.fall-word:not(.landed)')) element.classList.remove('assembling');
  }

  function finish() {
    if (finished) return;
    finished = true;
    observer?.disconnect();
    resize?.disconnect();
    motion.removeEventListener('change', finish);
    document.removeEventListener('visibilitychange', sync);
    document.removeEventListener('atlaschange', sync);
    scope.removeEventListener('animationend', landed);
    for (const [wrapper, node] of originals) wrapper.replaceWith(node);
    scope.querySelectorAll('.assembling').forEach(el => el.classList.remove('assembling'));
    done?.();
  }

  function landed(event) {
    const glyph = event.target;
    const word = glyph.parentElement;
    if (event.animationName !== 'puzzle-fall' || word.lastElementChild !== glyph || !remaining.delete(word)) return;
    observer.unobserve(word);
    visible.delete(word);
    word.className = 'fall-word landed';
    const group = word.closest('.assembling');
    if (group && !group.querySelector('.fall-word:not(.landed)')) group.classList.remove('assembling');
    if (!remaining.size) finish();
  }

  function sync() {
    const behindDialog = Boolean(document.querySelector('.atlas[open]')) !== Boolean(scope.closest('.atlas'));
    const paused = document.hidden || behindDialog || scope.closest('.immersive');
    for (const word of visible) word.classList.toggle('playing', !paused);
    if (paused) return;
    const rows = [];
    for (const word of visible) {
      if (word.classList.contains('started')) continue;
      const y = word.getBoundingClientRect().top;
      let row = rows.find(r => Math.abs(r.y - y) < 5);
      if (!row) { row = { y, words: [] }; rows.push(row); }
      row.words.push(word);
    }
    // Overlap long passages so readers don't have to wait for a whole paragraph.
    rows.sort((a,b) => a.y - b.y).forEach(({ words }, index) => {
      const count = words.reduce((n, word) => n + word.childElementCount, 0);
      const start = hero ? 550 + index * 1780 : index * 240;
      let i = 0;
      for (const word of words) {
        for (const glyph of word.children) {
          glyph.style.setProperty('--delay', (start + (hero ? 1640 : 1050) * i++ / Math.max(1,count-1)) + 'ms');
        }
        word.classList.add('started');
      }
    });
  }

  function observe() {
    observer?.disconnect();
    observer = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) {
        if (!remaining.has(target)) continue;
        if (intersectionRatio >= .6) visible.add(target);
        else {
          visible.delete(target);
          target.classList.remove('playing');
        }
      }
      sync();
    }, { threshold: .6, rootMargin: '-' + (header?.offsetHeight || 0) + 'px 0px 0px' });
    for (const word of remaining) observer.observe(word);
  }
  const resize = header && window.ResizeObserver ? new ResizeObserver(observe) : null;
  if (!remaining.size) { finish(); return finish; }
  scope.addEventListener('animationend', landed);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('atlaschange', sync);
  motion.addEventListener('change', finish);
  observe();
  if (resize) resize.observe(header);
  return finish;
}
