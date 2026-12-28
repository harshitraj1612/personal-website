import { catalog } from './catalog.js';
import { formText } from './fall.js';

const groups = [...new Set(catalog.map(object => object.group))];
const image = (item, thumb = false) => '/astronomy/atlas/' + item.id + (thumb ? '-small' : '') + '.webp';
const number = n => String(n).padStart(2,'0');

export function setupAtlas() {
  const launch = document.querySelector('#open-atlas');
  const dialog = document.createElement('dialog');
  dialog.className = 'atlas';
  dialog.setAttribute('aria-label', 'Space atlas');
  dialog.innerHTML = `
    <div class="atlas-bar">
      <div class="atlas-brand"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/><ellipse cx="16" cy="16" rx="5" ry="12" transform="rotate(35 16 16)"/><path d="M6 9l20 14"/></svg> Space atlas</div>
      <input type="search" placeholder="Search ${catalog.length} objects" aria-label="Search space atlas">
      <button class="atlas-close" autofocus aria-label="Close atlas">×</button>
    </div>
    <div class="atlas-groups" role="group" aria-label="Collections"></div>
    <div class="atlas-empty" hidden>No matches. Try a planet, galaxy or spacecraft.</div>
    <div class="atlas-view">
      <div class="atlas-stage">
        <div class="atlas-picture">
          <button class="atlas-zoom" title="Enlarge image"><img alt=""></button>
          <div class="atlas-orbits" hidden></div>
          <div class="atlas-caption"><span></span> · <a target="_blank" rel="noopener noreferrer">Original image ↗</a></div>
        </div>
        <div class="atlas-info">
          <div class="atlas-type"></div>
          <div class="atlas-title" role="heading" aria-level="2"></div>
          <div class="atlas-metric"></div>
          <p></p>
          <div class="atlas-links"><a target="_blank" rel="noopener noreferrer">NASA field notes ↗</a>
            <button class="atlas-model" hidden>Orbit view</button></div>
        </div>
      </div>
      <div class="atlas-controls">
        <div aria-live="polite"></div>
        <button aria-label="Previous object">←</button><button aria-label="Next object">→</button>
      </div>
      <div class="atlas-strip" role="group" aria-label="Objects"></div>
    </div>`;
  document.body.append(dialog);
  const $ = query => dialog.querySelector(query);
  const input = $('input');
  const strip = $('.atlas-strip');
  const info = $('.atlas-info');
  const zoom = $('.atlas-zoom');
  const orbits = $('.atlas-orbits');
  const model = $('.atlas-model');
  const seen = new Set();
  let items, selected, stop, group = groups[0];

  function button(text, click, parent) {
    const el = document.createElement('button');
    el.textContent = text;
    el.onclick = click;
    parent.append(el);
    return el;
  }

  function expand(on) {
    dialog.classList.toggle('enlarged', on);
    zoom.title = on ? 'Return to details' : 'Enlarge image';
    zoom.setAttribute('aria-pressed', String(on));
    dialog.scrollTop = 0;
  }
  function orbitMode(on) {
    orbits.hidden = !on;
    zoom.hidden = on;
    $('.atlas-caption').hidden = on;
    model.textContent = on ? 'Image view' : 'Orbit view';
    if (!on || orbits.childElementCount) return;
    // Circular diagram with approximate relative periods. Radii and phase
    // offsets are chosen for readability, not an ephemeris.
    const periods = [0, .241, .615, 1, 1.88, 11.86, 29.46, 84, 164.8];
    const planets = catalog.filter(o => o.group === 'Solar System').slice(1);
    const disk = document.createElement('div');
    disk.className = 'orbit-disk';
    orbits.append(disk);
    planets.forEach((planet, i) => {
      const ring = document.createElement('div');
      ring.className = 'orbit-track';
      ring.style.setProperty('--inset', (i ? 47 - i * 5.7 : 50) + '%');
      ring.style.setProperty('--period', periods[i] * 60 + 's');
      ring.style.setProperty('--phase', -periods[i] * 60 * ((i * .382) % 1) + 's');
      const point = button('', () => select(items.indexOf(planet)), ring);
      point.title = planet.name;
      point.setAttribute('aria-label', planet.name);
      point.style.backgroundImage = 'url(' + image(planet, true) + ')';
      disk.append(ring);
    });
    button('Pause orbits', event => {
      const paused = disk.classList.toggle('still');
      event.currentTarget.textContent = paused ? 'Play orbits' : 'Pause orbits';
    }, orbits);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) orbits.lastChild.click();
    const note = document.createElement('span');
    note.textContent = '1 min per Earth year · Positions illustrative · Sizes and distances compressed';
    orbits.append(note);
  }
  function select(index) {
    if (!items.length) return;
    index = (index + items.length) % items.length;
    const item = items[index];
    expand(false);
    orbitMode(false);
    model.hidden = item.id !== 'solar' || Boolean(input.value.trim());
    for (const [i, tile] of [...strip.children].entries()) tile.setAttribute('aria-pressed', String(i === index));
    const tile = strip.children[index];
    strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.offsetWidth) / 2;
    $('.atlas-controls div').textContent = number(index + 1) + ' / ' + number(items.length) + '   ·   ' + item.group;
    if (selected === item) return;
    stop?.();
    stop = undefined;
    selected = item;
    const img = $('.atlas-zoom img');
    img.alt = item.name + ' · ' + item.format;
    img.src = image(item);
    $('.atlas-caption span').textContent = item.format + ' · ' + item.credit;
    $('.atlas-caption a').href = item.media;
    $('.atlas-type').textContent = item.type;
    $('.atlas-title').textContent = item.name;
    $('.atlas-metric').textContent = item.metric;
    $('.atlas-info p').textContent = item.description;
    $('.atlas-links a').href = item.page;
    if (!seen.has(item)) {
      seen.add(item);
      stop = formText(info, '.atlas-title, .atlas-metric, p', { header: $('.atlas-bar') });
    }
  }
  function populate() {
    const query = input.value.trim().toLowerCase();
    items = catalog.filter(item => query
      ? [item.name,item.type,item.group,item.id].join(' ').toLowerCase().includes(query)
      : item.group === group);
    for (const tab of $('.atlas-groups').children) tab.setAttribute('aria-pressed', String(!query && tab.textContent === group));
    $('.atlas-empty').hidden = !!items.length;
    $('.atlas-view').hidden = !items.length;
    strip.replaceChildren();
    items.forEach((item,i) => {
      const tile = button(item.name, () => select(i), strip);
      const img = new Image();
      img.alt = '';
      img.src = image(item,true);
      tile.prepend(img);
    });
    select(0);
  }

  for (const category of groups) button(category, () => {
    group = category;
    input.value = '';
    populate();
  }, $('.atlas-groups'));
  const step = delta => select(items.indexOf(selected) + delta);
  $('.atlas-controls button').onclick = () => step(-1);
  $('.atlas-controls button:last-child').onclick = () => step(1);
  input.oninput = populate;
  zoom.onclick = () => expand(!dialog.classList.contains('enlarged'));
  model.onclick = () => orbitMode(orbits.hidden);
  $('.atlas-close').onclick = () => dialog.close();
  dialog.onkeydown = e => {
    if (e.target === input || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Escape' && dialog.classList.contains('enlarged')) {
      e.preventDefault();
      expand(false);
    }
  };
  function notify() { document.dispatchEvent(new Event('atlaschange')); }
  launch.onclick = () => {
    dialog.showModal();
    notify();
    if (!items) populate();
  };
  dialog.onclose = () => {
    expand(false);
    notify();
  };
}
