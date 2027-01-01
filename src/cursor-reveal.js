import gsap from 'gsap';

const SPEED = .75;
const active = new Set();
const completed = new WeakSet();
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined,{granularity:'grapheme'}) : null;
const glyphs = text => segmenter ? [...segmenter.segment(text)].map(p=>p.segment) : [...text];
const colors={blue:'#60a5fa',coral:'#ffadac',green:'#34d399',orange:'#fb923c',violet:'#a78bfa',amber:'#fbbf24'};

// Keep original elements, links and listeners. Layout containers use display:
// contents so their grid/flex children retain exactly the same relationship.
function createBox(box,{tag='UI',color='coral',mode='fast',delay=0,layout=false,splits,done=()=>{}}={}){
  let timeline,finished=false,started=false,frame,cursor;
  const originals=[],children=[...box.childNodes];
  const inner=document.createElement('span');inner.className='anim-inner'+(layout?' layout':'');
  inner.append(...children);box.append(inner);
  box.classList.add('anim-box');box.classList.remove('state-done','state-text-in','state-drawing');
  box.dataset.tag=tag;box.dataset.splitMode=mode;box.dataset.delay=String(delay);
  box.style.setProperty('--box-color',colors[color]||colors.coral);
  const controller={play,finish,destroy:finish,isStarted:()=>started};active.add(controller);
  box.addEventListener('focusin',finish);
  function finish(){
    if(finished)return;finished=true;timeline?.kill();frame?.remove();cursor?.remove();
    for(const [wrapper,node] of originals)wrapper.replaceWith(node);
    box.classList.remove('state-drawing','state-text-in');box.classList.add('state-done');
    const unwrap=()=>{
      box.removeEventListener('click',afterInteraction);box.removeEventListener('focusout',afterInteraction);
      if(inner.isConnected)inner.replaceWith(...children);
    };
    const afterInteraction=()=>setTimeout(unwrap,0);
    // A focused summary/button must remain attached through its click's default
    // action. Moving it during focusin cancels native accordion/link activation.
    if(layout&&inner.contains(document.activeElement)){
      box.addEventListener('click',afterInteraction,{once:true});
      box.addEventListener('focusout',afterInteraction,{once:true});
    }else unwrap();
    box.removeEventListener('focusin',finish);active.delete(controller);completed.add(box);done();
  }
  function split(element,splitMode){
    const chars=[],walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT),nodes=[];
    while(walker.nextNode())if(walker.currentNode.data.trim())nodes.push(walker.currentNode);
    for(const node of nodes){
      const fragment=document.createElement('span');fragment.className='char-text';
      let offset=0;
      for(const token of node.data.split(/(\s+)/)){
        const start=offset;offset+=token.length;
        if(!token.trim()){fragment.append(token);continue}
        const range=document.createRange();range.setStart(node,start);range.setEnd(node,offset);
        const width=range.getBoundingClientRect().width;
        const word=document.createElement('span');word.className='char-word';
        if(width)word.style.width=width+'px';
        for(const glyph of glyphs(token)){const char=document.createElement('span');char.className='char';char.textContent=glyph;word.append(char);chars.push(char)}
        fragment.append(word);
      }
      node.replaceWith(fragment);originals.push([fragment,node]);
    }
    return {chars,mode:splitMode};
  }
  function play(){
    if(started||finished)return;started=true;
    if(preference.matches){finish();return}
    const groups=[];
    if(splits){for(const [selector,splitMode] of splits)for(const element of inner.querySelectorAll(selector))groups.push(split(element,splitMode))}
    else if(mode!=='box')groups.push(split(inner,mode));
    frame=document.createElement('span');frame.className='wf-frame';frame.setAttribute('aria-hidden','true');
    frame.innerHTML='<span class="handle h-tl"></span><span class="handle h-tr"></span><span class="handle h-bl"></span><span class="handle h-br"></span>';
    cursor=document.createElement('span');cursor.className='wf-cursor';cursor.setAttribute('aria-hidden','true');
    cursor.innerHTML='<svg width="18" height="20" viewBox="0 0 18 20" fill="none"><path d="M2 1.5L15.5 10.2L9.4 11.4L6.2 17.5L2 1.5Z" fill="currentColor" stroke="#030815" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    const label=document.createElement('span');label.className='wf-cursor-tag';label.textContent=tag;cursor.append(label);box.append(frame,cursor);
    // Place the tag inward when the box is near the viewport's right edge.
    if(box.getBoundingClientRect().right>innerWidth-100)cursor.classList.add('tag-inward');
    const arrow=.85/SPEED,hold=.36/SPEED,fade=.45/SPEED,startDelay=delay*1.45/1000/SPEED;
    timeline=gsap.timeline({delay:startDelay,onComplete:finish});
    timeline.call(()=>box.classList.add('state-drawing'),[],0);
    timeline.fromTo(frame,{opacity:0,scaleX:.02,scaleY:.02},{opacity:1,scaleX:1,scaleY:1,duration:arrow,ease:'power3.out'},0);
    timeline.fromTo(cursor,{opacity:0,x:0,y:0},{opacity:1,x:()=>box.offsetWidth+14,y:()=>box.offsetHeight+10,duration:arrow,ease:'power3.out'},0);
    // This label is the single phase boundary: no character can begin sooner.
    timeline.addLabel('letters',arrow).call(()=>box.classList.add('state-text-in'),[],'letters');
    let end=arrow+.75/SPEED;
    for(const {chars,mode:splitMode}of groups){
      const step=({hero:68,heading:38,fast:22,body:12}[splitMode]||22)/1000/SPEED;
      chars.forEach((char,i)=>{
        const at=arrow+i*step;
        timeline.to(char,{opacity:1,y:0,scale:1,filter:'blur(0px)',duration:.38/SPEED,ease:'power3.out'},at);
        timeline.call(()=>char.classList.add('in','flash'),[],at);
        timeline.call(()=>char.classList.remove('flash'),[],at+.22/SPEED);
      });
      if(chars.length)end=Math.max(end,arrow+(chars.length-1)*step+.38/SPEED);
    }
    timeline.call(()=>{box.classList.remove('state-drawing','state-text-in');box.classList.add('state-done')},[],end+hold);
    timeline.to([frame,cursor],{opacity:0,duration:fade,ease:'power2.out'},end+hold);
  }
  if(preference.matches)finish();
  return controller;
}

preference.addEventListener('change',()=>{if(preference.matches)for(const item of [...active])item.finish()});
// Navigation away leaves no active timelines or temporarily hidden content.
window.addEventListener('pagehide',()=>{for(const item of [...active])item.finish()});
let viewportWidth=innerWidth;
window.addEventListener('resize',()=>{if(innerWidth===viewportWidth)return;viewportWidth=innerWidth;for(const item of [...active])if(item.isStarted())item.finish()});

export function revealHero(scope,_selectors,{done}={}){
  const config=[['.eyebrow','EYEBROW','blue','heading',0],['.hello','TYPE','blue','heading',90],['h1 > span','HERO','coral','hero',180],['.role','ROLE','green','fast',310],['.actions','CTA','green','box',400,true],['.stats','STATS','green','box',520,true]];
  const entries=config.filter(([selector])=>scope.querySelector(selector));
  let left=entries.length;
  const items=entries.map(([selector,tag,color,mode,delay,layout])=>createBox(scope.querySelector(selector),{tag,color,mode,delay,layout,done(){if(--left===0)done?.()}}));
  for(const item of items)item.play();
  if(!entries.length)done?.();
  return ()=>items.forEach(item=>item.finish());
}

export function setupCursorSections(){
  document.documentElement.style.setProperty('--speed',String(SPEED));
  const items=[];
  const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){const item=items.find(([box])=>box===entry.target);item?.[1].play();observer.unobserve(entry.target)}},{threshold:.16});
  function add(selector,options){for(const [index,box]of [...document.querySelectorAll(selector)].entries()){
    if(completed.has(box))continue;
    const config=typeof options==='function'?options(index):options;
    const item=createBox(box,config);items.push([box,item]);observer.observe(box);
  }}
  add('main section:not(.hero) .section-num',{tag:'SECTION',mode:'heading'});
  add('#about .about-copy h3',{tag:'HEADING',color:'green',mode:'heading'});
  add('#about .about-copy p',i=>({tag:'COPY',color:'green',mode:'body',delay:120+i*120}));
  add('.netra-feature',{tag:'FEATURED',color:'orange',layout:true,delay:120,splits:[['.netra-copy h3','hero'],['.netra-copy p','body'],['.netra-copy > strong,.netra-copy .label,.tags span','fast']]});
  add('#work .project',i=>({tag:i?'CHAT':'DEV',color:'violet',layout:true,delay:280+i*100,splits:[['h3','heading'],['p','body'],['.label,.tags span,.project-link','fast']]}));
  add('.skills-grid article',i=>({tag:['CODE','WEB','AI','TOOLS','MATH'][i],color:'amber',mode:'box',layout:true,delay:100+i*90}));
  add('.milestone-list article',i=>({tag:i?'DEGREE':'PITCH',color:'blue',layout:true,delay:120+i*140,splits:[['h3,.milestone-type,strong','fast'],['p','body']]}));
  add('.contact-title',{tag:'CTA',mode:'heading'});
  add('.contact-row > div > p',{tag:'COPY',mode:'body',delay:120});
  add('.contact-card',i=>({tag:i?'EMAIL':'PHONE',mode:'box',layout:true,delay:240+i*140}));
  return ()=>{observer.disconnect();items.forEach(([,item])=>item.destroy())};
}
