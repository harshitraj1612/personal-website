
export function playJourney(reducedMotion) {
  if(reducedMotion.matches) return Promise.resolve();
  return new Promise(resolve=>{
    const root=document.documentElement;
    root.classList.add('journey-active');
    const overlay=document.createElement('div');
    overlay.className='journey-overlay';
    const frame=document.createElement('iframe');
    frame.title='Space journey introduction';
    frame.src='/astronomy/journey.html';
    const skip=document.createElement('button');
    skip.textContent='Skip intro';
    skip.className='journey-skip';
    overlay.append(frame,skip);
    document.body.append(overlay);
    const content=[...document.body.children].filter(el=>el!==overlay && el.tagName!=='SCRIPT');
    for(const el of content) el.inert=true;
    let finished=false;
    function finish(){
      if(finished)return;
      finished=true;
      clearTimeout(timeout);
      window.removeEventListener('message',message);
      window.removeEventListener('keydown',key);
      reducedMotion.removeEventListener('change',finish);
      overlay.remove();
      for(const el of content) el.inert=false;
      root.classList.remove('journey-active');
      root.classList.add('intro-pending');
      resolve();
    }
    function message(e){
      if(e.origin===location.origin && e.source===frame.contentWindow && e.data?.type==='space-journey-finished')finish();
    }
    function key(e){if(e.key==='Escape')finish();}
    window.addEventListener('message',message);
    window.addEventListener('keydown',key);
    reducedMotion.addEventListener('change',finish);
    skip.onclick=finish;
    frame.onerror=finish;
    const timeout=setTimeout(finish,35000);
    skip.focus();
  });
}
