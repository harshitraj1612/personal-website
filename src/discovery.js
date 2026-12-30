import { catalog } from '../public/astronomy/catalog.js';
import './discovery.css';

// These are navigation markers, not celestial bodies in a shared physical
// system. Use the disk's projected orientation and a time-compressed drift.
const placements = [
  // id, starting angle, radius, image width, inclination in the thumbnail
  ['milky', -1.95, .96, 76, -14],
  ['m31', -1.01, 1, 62, -22],
  ['sgra', .66, .90, 75, 14],
  ['voyager', 1.83, 1.07, 86, 18],
  ['m51', 3.09, .92, 60, 28],
  ['m104', -.38, 1.30, 47, -28],
  ['m87', 2.48, 1.55, 34, 8],
  ['trappist', -2.70, 1.12, 36, -8],
  ['kepler', 1.18, 1.32, 39, 12],
  ['m42', -.15, .70, 52, 23],
  ['crab', -2.32, 1.36, 43, -17],
  ['hubble', 2.13, 1.43, 42, 30]
];

export function skyDiscovery(atlas) {
  const header=document.querySelector('.top');
  const layer=document.createElement('div');
  layer.className='sky-discover';
  layer.setAttribute('role','group');
  layer.setAttribute('aria-label','Explore objects in the sky');
  const preview=document.createElement('aside');
  preview.className='sky-inspector';
  preview.hidden=true;
  preview.setAttribute('aria-label','In-place 3D preview');
  preview.innerHTML=`
    <div class="inspect-header">
      <strong aria-live="polite"></strong>
      <button type="button" class="inspect-atlas">Space Atlas ↗</button>
      <button type="button" class="inspect-close" aria-label="Close preview">×</button>
    </div>`;
  header.after(layer,preview);
  const close=preview.querySelector('.inspect-close');
  let selected, trigger, originY;
  function inspect(id) {
    const opening=preview.hidden;
    selected=catalog.find(o=>o.id===id);
    preview.querySelector('strong').textContent=selected.name;
    preview.hidden=false;
    document.body.classList.add('sky-inspecting');
    if(opening) {
      document.dispatchEvent(new Event('atlaschange'));
      // Expand the model out of the selected point in the sky.
      const {x,y,width,height}=trigger.getBoundingClientRect();
      preview.style.transformOrigin=(x+width/2-preview.offsetLeft)+'px '+(y+height/2-preview.offsetTop)+'px';
    }
    originY=window.scrollY;
    atlas.preview(preview,selected,inspect);
    close.focus({preventScroll:true});
  }
  function dismiss(focus=true) {
    if(preview.hidden) return;
    atlas.restore();
    preview.hidden=true;
    document.body.classList.remove('sky-inspecting');
    document.dispatchEvent(new Event('atlaschange'));
    if(focus) trigger?.focus({preventScroll:true});
  }
  close.onclick=()=>dismiss();
  preview.querySelector('.inspect-atlas').onclick=()=>{
    dismiss();
    atlas.open(selected.id);
  };
  document.addEventListener('keydown',event=>{
    if(preview.hidden || event.key!=='Escape') return;
    event.preventDefault();
    dismiss();
  });
  function outside(event) {
    if(!preview.hidden && !preview.contains(event.target)) dismiss(false);
  }
  document.addEventListener('pointerdown',outside);
  document.addEventListener('focusin',outside);
  let width, height, bar, introTop, small, areas=[], angle=0, pinned=false, scroll=window.scrollY;
  const objects=placements.map(([id,start,radius,size,angle])=>{
    const {name}=catalog.find(o=>o.id===id);
    const el=document.createElement('button');
    el.className='sky-object sky-'+id;
    el.setAttribute('aria-label','Explore '+name+' in 3D');
    if(!['milky','sgra','voyager','m51'].includes(id)) el.classList.add('sky-distant');
    el.innerHTML='<img alt="" draggable="false" src="/astronomy/'+(['milky','sgra','voyager','m51'].includes(id)?'sky-objects/'+id:'atlas/'+id+'-small')+'.webp"><span>'+name+' ↗</span>';
    el.style.setProperty('--tilt',angle+'deg');
    el.onclick=()=>{trigger=el; inspect(id);};
    layer.append(el);
    return {el,start,radius,size};
  });
  layer.onpointerenter=event=>{pinned=event.pointerType==='mouse';};
  layer.onpointerleave=()=>{pinned=false;};

  function measure() {
    scroll=window.scrollY;
    bar=header.offsetHeight;
    introTop=document.querySelector('.hero .eyebrow').getBoundingClientRect().top+scroll;
    // Use the final layout boxes, never the transient positions of falling letters.
    areas=[...document.querySelectorAll('.hero :is(.eyebrow,.hello,h1>span,.role,.actions,.stats),.intro-tools,.section-head,.about-copy,.project,.netra-feature,.skills-grid,.milestone-list,.contact-row,footer,.section-links')]
      .map(el=>{
        const r=el.getBoundingClientRect();
        let right=r.right;
        // Both intro lines fill their column but the right-hand space is
        // empty. Measure the text so tablets keep the adjacent shortcuts.
        if(el.matches('.eyebrow,.hello')) {
          const line=document.createRange();
          line.selectNodeContents(el);
          right=line.getBoundingClientRect().right;
        }
        return [r.left,r.top+scroll,right,r.bottom+scroll];
      });
    checkContent();
  }
  new ResizeObserver(measure).observe(document.querySelector('main'));
  document.fonts.ready.then(measure);
  function checkContent() {
    scroll=window.scrollY;
    if(!preview.hidden && Math.abs(scroll-originY)>20) dismiss(false);
    hideCovered();
  }
  function hideCovered() {
    const shown=[];
    const atTop=scroll<1;
    for(const o of objects) {
      const x=o.x, y=o.y+scroll, pad=o.hit/2+5;
      const crowded=shown.some(other=>Math.hypot(o.x-other.x,o.y-other.y)<(o.hit+other.hit)/2+18);
      const covered=crowded || o.x<28 || o.x>width-28 || o.y<bar+28 || o.y>height-30 || o.eclipsed || areas.some(([l,t,r,b])=>x+pad>l && x-pad<r && y+pad>t && y-pad<b);
      // Scrolled content crosses fixed sky markers repeatedly. Hold each
      // covered marker out until the user returns to the top of the page.
      o.scrollHidden=atTop ? false : o.scrollHidden || covered;
      const blocked=covered || o.scrollHidden;
      if(!blocked)shown.push(o);
      if(blocked!==o.blocked) {
        o.blocked=blocked;
        o.el.classList.toggle('occluded',blocked);
        o.el.inert=blocked;
      }
    }
  }
  function resize(w,h) {
    width=w; height=h; small=w<720 && h>w;
    for(const o of objects) {
      const size=o.size*.65*Math.min(1,Math.max(.62,width/1290));
      o.hit=Math.max(48,size*.84);
      o.el.style.setProperty('--hit',o.hit+'px');
      o.el.style.setProperty('--size',size+'px');
    }
    measure();
    place(width*(small?.68:.73),height*(small?.24:.41),angle,0);
  }
  function place(cx,cy,phase,dt,planetX,planetY,planetRadius=0) {
    if(!preview.hidden) return;
    const focused=layer.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    if(dt && (pinned || focused)) return;
    // A held target is easy to click. Rejoin the common phase without a
    // jump when the pointer leaves or the in-place preview closes.
    const gap=Math.atan2(Math.sin(phase-angle),Math.cos(phase-angle));
    angle=dt ? angle+Math.max(-dt*.12,Math.min(dt*.12,gap)) : phase;
    const dx=Math.min(width*.23,height*.36,(width-cx-29)/1.04);
    let dy=Math.max(20,Math.min(height*.25,width*.19,(cy-bar-30)/.96));
    if(small) {
      // On short phones fit the projected ellipse into the sky above the
      // intro, leaving a full touch target clear of the title and toolbar.
      const bottom=introTop-31;
      dy=Math.min(dy,(bottom-bar-28)/1.8);
      cy=Math.min(cy,bottom-.84*dy);
    }
    for(const o of objects) {
      // Keep the five hit targets separated even after many revolutions.
      const a=o.start+angle + (.96-o.radius)*Math.sin(angle);
      const u=Math.cos(a)*o.radius, v=Math.sin(a)*o.radius;
      const depth=1/(1+.085*v);
      o.x=cx+(.874*u+.25*v)*dx*depth;
      o.y=cy+(-.486*u+.67*v)*dy*depth;
      // These distant targets pass behind the foreground sphere, especially
      // in the compact phone layout. Never draw a galaxy on its surface.
      if(planetRadius) {
        const clearance=Math.hypot(o.x-planetX,o.y-planetY)-planetRadius;
        const fade=Math.max(0,Math.min(1,clearance/(o.hit*.45)));
        o.eclipsed=fade<.1;
        const exposure=fade.toFixed(2);
        if(exposure!==o.exposure) {
          o.el.style.setProperty('--exposure',exposure);
          o.exposure=exposure;
        }
      }
      o.el.style.transform='translate3d('+o.x.toFixed(2)+'px,'+o.y.toFixed(2)+'px,0) scale('+depth.toFixed(3)+')';
    }
    hideCovered();
  }
  function lens() {
    const hole=objects.find(o=>o.el.classList.contains('sky-sgra'));
    return !preview.hidden || hole.blocked ? [0,0,0] : [hole.x,hole.y,hole.hit*.62];
  }
  return {resize,place,checkContent,lens};
}
