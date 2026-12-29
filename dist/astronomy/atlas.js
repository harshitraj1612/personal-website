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
          <div class="space-3d">
            <div class="space-stage">
              <div class="space-markers"></div>
              <div class="space-status" role="status"></div>
              <button class="space-expand" aria-label="Expand 3D view" title="Expand 3D view">⛶</button>
            </div>
            <div class="space-toolbar">
              <select class="space-angle" aria-label="Camera view"></select>
              <button class="space-play">Pause</button>
              <button class="space-reset" title="Reset camera">Reset</button>
              <div class="space-time" hidden></div>
            </div>
            <div class="atlas-caption"><span class="space-note"></span> · <a class="space-credit" target="_blank" rel="noopener noreferrer">Model notes ↗</a></div>
          </div>
          <div class="atlas-caption photo-caption"><span></span> · <a target="_blank" rel="noopener noreferrer">Original image ↗</a></div>
        </div>
        <div class="atlas-info">
          <div class="atlas-type"></div>
          <div class="atlas-title" role="heading" aria-level="2"></div>
          <div class="atlas-metric"></div>
          <p></p>
          <div class="atlas-links"><a target="_blank" rel="noopener noreferrer">NASA field notes ↗</a>
            <button class="atlas-model">Image view</button></div>
          <div class="atlas-path"></div>
          <div class="atlas-error" role="status" hidden>3D unavailable. Showing the original image.</div>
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
  const space = $('.space-3d');
  const status = $('.space-status');
  const enlarge = $('.space-expand');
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
    enlarge.textContent = on ? '↙' : '⛶';
    enlarge.title = on ? 'Return to details' : 'Expand 3D view';
    enlarge.setAttribute('aria-label',enlarge.title);
    dialog.scrollTop = 0;
  }
  const modulePath = '/assets/universe.js';
  let viewer, request=0, use3D=true;
  function navigate(id) {
    const item=catalog.find(o=>o.id===id);
    group=item.group;
    input.value='';
    use3D=true;
    populate(item);
    const tab=$('.atlas-groups [aria-pressed=true]');
    tab.parentElement.scrollLeft=tab.offsetLeft-tab.parentElement.offsetLeft;
  }
  function display(on) {
    space.hidden=!on;
    zoom.hidden=on;
    $('.photo-caption').hidden=on;
    model.textContent=on ? 'Image view' : '3D view';
    if(!on && selected) $('.atlas-zoom img').src=image(selected);
  }
  function note({id,group}) {
    if(id==='solar') return 'JPL approximate orbits · UTC simulation · Sizes enlarged. AU spacing preserves relative distances.';
    if(id==='sgra') return 'Illustrative thin disk with light bending around a non-spinning black hole.';
    if(group==='Galaxies' || group==='Deep space') return 'Illustrative 3D reconstruction · Drag to orbit and scroll or pinch to zoom';
    if(group==='Other systems') return 'Artist’s model · Surface features are hypothetical';
    if(id==='moon'||id==='sun') return 'Solar System Scope texture · CC BY 4.0';
    return 'NASA 3D model'+(id==='apollo'?' · Lunar module':'')+' · Drag to rotate and scroll or pinch to zoom';
  }
  // The sky preview borrows the atlas canvas. Keep one WebGL context and
  // one active model even when moving between the two ways to explore.
  let inspectId;
  async function showObject(item,ticket) {
    const {createViewer}=await import(modulePath);
    if(ticket!==request) return;
    viewer ||= createViewer(space,id=>inspectId ? inspectId(id) : navigate(id));
    await viewer.show(item);
    if(ticket===request) status.textContent='';
  }
  async function renderView() {
    const ticket=++request;
    const item=selected;
    $('.atlas-error').hidden=true;
    viewer?.clear();
    display(use3D);
    if(!use3D || !item) return;
    status.textContent='Loading 3D view…';
    $('.space-note').textContent=note(item);
    $('.space-credit').href=item.id==='solar' ? 'https://ssd.jpl.nasa.gov/planets/approx_pos.html' : '/astronomy/models/credits.txt';
    try {
      await showObject(item,ticket);
    } catch(error) {
      if(ticket!==request) return;
      console.warn('3D model unavailable',error);
      viewer?.clear();
      expand(false);
      display(false);
      $('.atlas-error').hidden=false;
    }
  }
  function select(index) {
    if (!items.length) return;
    index = (index + items.length) % items.length;
    const item = items[index];
    expand(false);

    for (const [i, tile] of [...strip.children].entries()) tile.setAttribute('aria-pressed', String(i === index));
    const tile = strip.children[index];
    strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.offsetWidth) / 2;
    $('.atlas-controls div').textContent = number(index + 1) + ' / ' + number(items.length) + '   ·   ' + item.group;
    if (selected === item) { renderView(); return; }
    stop?.();
    stop = undefined;
    selected = item;
    const img = $('.atlas-zoom img');
    img.alt = item.name + ' · ' + item.format;
    const links=$('.atlas-path');
    links.replaceChildren();
    const related=item.id==='milky'?['solar','sgra']:item.id==='solar'||item.id==='sgra'?['milky']:
      ['Solar System','Moons & dwarfs'].includes(item.group)?['solar']:[];
    for(const id of related) button(catalog.find(o=>o.id===id).name+' →',()=>navigate(id),links);
    renderView();
    $('.photo-caption span').textContent = item.format + ' · ' + item.credit;
    $('.photo-caption a').href = item.media;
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
  function populate(target) {
    const query = input.value.trim().toLowerCase();
    items = catalog.filter(item => query
      ? [item.name,item.type,item.group,item.id,item.id==='sgra'?'Sgr A*':''].join(' ').toLowerCase().includes(query)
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
    if(items.length) select(Math.max(0,items.indexOf(target)));
    else { request++; viewer?.clear(); }
  }

  for (const category of groups) button(category, () => {
    group = category;
    input.value = '';
    populate();
  }, $('.atlas-groups'));
  const step = delta => select(items.indexOf(selected) + delta);
  $('.atlas-controls button').onclick = () => step(-1);
  $('.atlas-controls button:last-child').onclick = () => step(1);
  input.oninput = () => populate();
  zoom.onclick = () => expand(!dialog.classList.contains('enlarged'));
  model.onclick = () => { use3D=space.hidden; renderView(); };
  enlarge.onclick = () => expand(!dialog.classList.contains('enlarged'));
  $('.atlas-close').onclick = () => dialog.close();
  dialog.onkeydown = e => {
    if (e.key !== 'Escape' && e.target.matches('canvas,select')) return;
    if (e.target === input || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Escape' && dialog.classList.contains('enlarged')) {
      e.preventDefault();
      expand(false);
    }
  };
  function notify() { document.dispatchEvent(new Event('atlaschange')); }
  function open(id) {
    dialog.showModal();
    notify();
    if(id) navigate(id);
    else if(!items?.length) navigate('milky');
    else renderView();
  }
  launch.onclick = () => open();
  dialog.onclose = () => {
    request++;
    viewer?.clear();
    expand(false);
    notify();
  };
  return {
    open,
    async preview(host,item,onSelect) {
      inspectId=onSelect;
      host.append(space);
      space.hidden=false;
      status.textContent='Loading 3D view…';
      const ticket=++request;
      try { await showObject(item,ticket); }
      catch(error) {
        if(ticket!==request) return;
        viewer?.clear();
        status.textContent='3D unavailable. Open Space Atlas for the image.';
      }
    },
    restore() {
      request++;
      viewer?.clear();
      inspectId=undefined;
      zoom.after(space);
    }
  };
}
