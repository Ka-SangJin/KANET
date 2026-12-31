import {DESKTOP_APPLICATIONS} from './practical-desktop-system.mjs';

export function installPracticalDesktopStyle(doc=document){
  if(doc.getElementById('kanet-practical-desktop-style'))return;

  const style=doc.createElement('style');

  style.id='kanet-practical-desktop-style';

  style.textContent=`
    #academy-panel .pd-desktop{
      display:grid;gap:18px;padding:18px;
      min-height:320px;border-radius:12px;
      background:linear-gradient(145deg,#193e53,#102533 72%);
      border:1px solid #55788b;
    }
    #academy-panel .pd-heading{
      display:flex;flex-wrap:wrap;align-items:center;
      justify-content:space-between;gap:8px;
    }
    #academy-panel .pd-apps{
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(112px,1fr));
      gap:12px;
    }
    #academy-panel .pd-app{
      display:flex;flex-direction:column;
      align-items:center;justify-content:flex-start;
      gap:10px;min-width:0;min-height:108px;
      padding:12px 6px;margin:0;
      color:#eaf4ff;background:#ffffff08;
      border:1px solid #819eae55;
      border-radius:9px;text-align:center;
    }
    #academy-panel .pd-app:hover,
    #academy-panel .pd-app:focus-visible{
      background:#ffffff19;border-color:#a9d6df;
    }
    #academy-panel .pd-icon{
      display:grid;place-items:center;
      width:48px;height:48px;border-radius:11px;
      font-size:13px;font-weight:800;
      box-shadow:0 4px 0 #0003;color:white;
    }
    #academy-panel .pd-label{
      font-size:12px;line-height:1.4;
      overflow-wrap:anywhere;
    }
    #academy-panel .pd-breadcrumb{
      display:flex;flex-wrap:wrap;gap:6px;
      color:#a8c6d8;font-size:12px;
    }
    #academy-panel .pd-window-title{
      display:flex;align-items:center;justify-content:space-between;
      gap:8px;flex-wrap:wrap;padding:10px;
      background:#244152;border:1px solid #4c748b;
      border-radius:8px;
    }
    @media(max-width:580px){
      #academy-panel .pd-desktop{padding:12px}
      #academy-panel .pd-apps{
        grid-template-columns:repeat(2,minmax(0,1fr))
      }
      #academy-panel .pd-app{min-height:92px;padding:10px 4px}
    }
  `;

  doc.head.append(style);
}

export function renderPracticalDesktop(parent,onOpen){
  const doc=parent.ownerDocument;

  function add(tag,text,parent,className=''){
    const n=doc.createElement(tag);
    n.textContent=text;
    if(className)n.className=className;
    parent.append(n);
    return n;
  }

  const desktop=add('section','',parent,'pd-desktop');

  desktop.setAttribute('aria-label','가상 실기시험 바탕화면');

  const heading=add('div','',desktop,'pd-heading');

  add('strong','KANET Practice Desktop',heading);
  add('small','가상 작업 환경',heading);

  const grid=add('div','',desktop,'pd-apps');

  for(const app of DESKTOP_APPLICATIONS){
    const button=add('button','',grid,'pd-app');

    button.type='button';
    button.setAttribute('aria-label',app.label);
    button.dataset.application=app.id;

    const icon=add('span',app.icon,button,'pd-icon');

    icon.style.background=app.color;
    icon.setAttribute('aria-hidden','true');

    add('span',app.label,button,'pd-label');

    button.onclick=()=>onOpen(app.id);
  }

  return desktop;
}
