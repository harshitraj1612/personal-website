import './profile.css';

// Project use is based on source code and the NETRA prototype notes.
// Keep coursework and interests separate from demonstrated project work.
const skills = [
  {title:'Programming', icon:'M8 6 2 12l6 6m8-12 6 6-6 6M14 3l-4 18',
    groups:[['In projects','Python','JavaScript'],['Learning','C','C++']]},
  {title:'Web development', icon:'M3 4h18v16H3zM3 9h18M7 6.5h.1m3 0h.1',
    groups:[['In projects','HTML','CSS','JavaScript','React','Next.js','TypeScript']]},
  {title:'Artificial intelligence', icon:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m4-7h8v8H8z',
    groups:[['In projects','Computer Vision','Object Detection'],['Learning','Machine Learning','Edge AI']]},
  {title:'Developer tools', icon:'M5 5h14v14H5zM8 9l3 3-3 3m5 0h3',
    groups:[['In projects','Git','GitHub','Vercel'],['Editor','VS Code']]},
  {title:'Mathematics and computing', icon:'M19 7V4H5l8 8-8 8h14v-3',
    groups:[['Studying','Linear Algebra','Computational Mathematics','Problem Solving','Data Structures and Algorithms']]}
];

const marks={C:'c','C++':'cplusplus',HTML:'html5','Next.js':'nextdotjs'};
const milestones = [
  {
    kind:'Innovation & Entrepreneurship', date:'2026', level:'District-level pitch',
    title:'SEVA First Innovation Challenge',
    description:'I participated in the district-level pitch, presenting a real-world problem and explaining how my proposed solution could address it.',
    icon:'M3 4h18M5 4v12h14V4M12 16v5m-4 0h8M8 12l3-3 2 2 3-3'
  },
  {
    kind:'Academic milestone', date:'In progress', title:'B.Tech in Mathematics and Computing',
    description:'Supaul Engineering College, Bihar Engineering University.',
    icon:'M2 9l10-5 10 5-10 5L2 9Zm4 2v6l6 3 6-3v-6m4-2v7'
  }
];

function icon(path) {
  return '<svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
}

export function setupProfile() {
  const grid=document.querySelector('.skills-grid');
  for(const {title,icon:path,groups} of skills) {
    const card=document.createElement('article');
    card.innerHTML=icon(path)+'<h3>'+title+'</h3>';
    for(const [category,...names] of groups) {
      const label=document.createElement('div');
      label.className='skill-type';
      label.textContent=category;
      const list=document.createElement('ul');
      for(const name of names) {
        const entry=document.createElement('li');
        entry.textContent=name;
        if(!name.includes(' ')) {
          const img=new Image(16,16);
          img.alt='';
          img.loading='lazy';
          img.src='/portfolio/marks/'+(marks[name]||name.toLowerCase())+'.svg';
          entry.prepend(img);
        }
        list.append(entry);
      }
      card.append(label,list);
    }
    grid.append(card);
  }
  const timeline=document.querySelector('.milestone-list');
  for(const item of milestones) {
    const row=document.createElement('article');
    row.innerHTML=icon(item.icon)+'<div class="milestone-type">'+item.date+' · '+item.kind+'</div>'+
      '<div><h3>'+item.title+'</h3>'+(item.level?'<strong>'+item.level+'</strong>':'')+
      '<p>'+item.description+'</p></div>';
    timeline.append(row);
  }
}
