import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

import { setupCursorSections } from './cursor-reveal.js';
export { revealHero } from './cursor-reveal.js';

function addMarquee() {
  const grid=document.querySelector('.skills-grid');
  if(!grid) return null;
  const names=[...new Set([...grid.querySelectorAll('li')].map(item=>item.textContent.trim()))].slice(0,12);
  const marquee=document.createElement('div');
  marquee.className='skills-marquee';
  marquee.setAttribute('aria-hidden','true');
  const track=document.createElement('div');
  track.className='skills-marquee-track';
  for(let copy=0;copy<2;copy++) {
    const group=document.createElement('div');
    group.className='skills-marquee-group';
    if(copy) group.setAttribute('aria-hidden','true');
    for(const name of names) {
      const item=document.createElement('span');
      item.className='skills-marquee-item';
      item.textContent=name;
      group.append(item);
    }
    track.append(group);
  }
  marquee.append(track);
  grid.before(marquee);
  return track;
}

export function setupKineticTypography(reducedMotion) {
  const root=document.documentElement;
  root.classList.add('kinetic-enabled');
  const track=addMarquee();
  const titles=['#about .about-copy h3','.netra-copy h3','#work .project h3','.skills-grid h3','.milestone-list h3','.contact-title'];
  const labels=['#about .section-num','#work .section-num','#skills .section-num','#achievements .section-num','#contact .section-num'];
  const mm=gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const cleanupReveals=setupCursorSections();
    for(const section of document.querySelectorAll('#work,#skills,#achievements')) {
      const n=Number(section.querySelector('.section-num')?.textContent.match(/\d+/)?.[0]);
      if(!n) continue;
      let outline=section.querySelector('.section-outline');
      if(!outline) {
        outline=document.createElement('span');
        outline.className='section-outline';
        outline.setAttribute('aria-hidden','true');
        section.prepend(outline);
      }
      outline.textContent='00';
      const counter={value:0};
      gsap.to(counter,{value:n,duration:1.2,ease:'power2.out',snap:{value:1},onUpdate:()=>{outline.textContent=String(counter.value).padStart(2,'0')},scrollTrigger:{trigger:section,start:'top 80%',once:true}});
    }
    if(track) {
      const group=track.firstElementChild;
      const tween=gsap.fromTo(track,{x:0},{x:()=>-group.getBoundingClientRect().width,duration:48,ease:'none',repeat:-1});
      tween.pause();
      ScrollTrigger.create({trigger:track,start:'top bottom',end:'bottom top',onEnter:()=>tween.resume(),onEnterBack:()=>tween.resume(),onLeave:()=>tween.pause(),onLeaveBack:()=>tween.pause()});
    }
    return cleanupReveals;
  });
  mm.add('(prefers-reduced-motion: reduce)', () => {
    for(const element of document.querySelectorAll('#work,#skills,#achievements')) {
      let outline=element.querySelector('.section-outline');
      if(!outline){outline=document.createElement('span');outline.className='section-outline';outline.setAttribute('aria-hidden','true');element.prepend(outline)}
      outline.textContent=element.querySelector('.section-num')?.textContent.match(/\d+/)?.[0]||'';
    }
  });
  document.fonts.ready.then(()=>ScrollTrigger.refresh(true));
  reducedMotion.addEventListener('change', () => ScrollTrigger.refresh(true));
}
