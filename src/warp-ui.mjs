export function installWarpUI({
  getDestinations,canOpen,onTravel,onOpen
}) {
  const style=document.createElement('style');

  style.textContent=`
    #warp-panel[hidden]{display:none!important}
    #warp-open{
      position:fixed;
      left:50%;
      right:auto;
      top:auto;
      bottom:18px;
      transform:translateX(-50%);
      z-index:30;
      padding:9px 16px;
      background:#203e59;
      color:#e5f2ff;
      border:1px solid #577b99;
      border-radius:6px;
      cursor:pointer;
      white-space:nowrap;
    }
    #warp-open[hidden]{display:none!important}
    #warp-panel{
      position:fixed;inset:0;z-index:10001;
      display:grid;place-items:center;
      background:#07111ddd;padding:12px;
      box-sizing:border-box;
      font-family:system-ui,sans-serif;
      color:#e1edf8;
    }
    .warp-window{
      width:min(660px,100%);
      max-height:88dvh;overflow:auto;
      background:#152638;
      border:1px solid #48647d;
      border-radius:12px;
      box-shadow:0 18px 60px #0009;
    }
    .warp-header{
      position:sticky;top:0;
      display:flex;align-items:center;
      justify-content:space-between;
      background:#20374c;padding:16px;
      z-index:1;
    }
    .warp-header strong{font-size:20px}
    .warp-header small{
      display:block;color:#a5bed3;margin-top:4px;
    }
    #warp-panel button{
      color:#e4effa;background:#284965;
      border:1px solid #4b6d89;
      border-radius:6px;padding:10px;
      cursor:pointer;
    }
    #warp-list{
      padding:14px;display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:10px;
    }
    #warp-list button{
      min-height:78px;text-align:left;
      overflow-wrap:anywhere;
    }
    #warp-list button:disabled{
      opacity:.45;cursor:default;
    }
    #warp-list small{
      display:block;margin-top:5px;
      color:#a5bed3;
    }
    .warp-footer{
      padding:14px;color:#a5bed3;font-size:12px;
    }
    @media(max-width:600px){
      #warp-open{top:auto;bottom:110px;font-size:11px}
      .warp-header strong{font-size:17px}
    }
  `;

  document.head.appendChild(style);

  const button=document.createElement('button');
  button.id='warp-open';
  button.textContent='빠른 이동 [M]';
  button.hidden=true;

  const panel=document.createElement('section');
  panel.id='warp-panel';
  panel.hidden=true;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-label','빠른 이동');

  panel.innerHTML=`
    <div class="warp-window">
      <header class="warp-header">
        <div>
          <strong>QUICK TRAVEL</strong>
          <small>빠른 이동 · 무료</small>
        </div>
        <button id="warp-close">닫기</button>
      </header>
      <div id="warp-list"></div>
      <div class="warp-footer">
        방문한 장소가 자동으로 해금됩니다. 외부 건물은 정문 앞으로 이동합니다.
      </div>
    </div>
  `;

  document.body.append(button,panel);

  function close() {
    panel.hidden=true;
  }

  function open() {
    if(!canOpen()) return false;

    const list=panel.querySelector('#warp-list');
    list.replaceChildren();

    for(const map of getDestinations()) {
      const item=document.createElement('button');

      const name=document.createElement('strong');
      name.textContent=map.name;

      const status=document.createElement('small');
      status.textContent=map.current
        ?'현재 위치'
        :map.unlocked?(map.exterior?'건물 정문으로 이동':'이동 가능'):'미방문 · 잠김';

      item.append(name,status);
      item.disabled=map.current||!map.unlocked;

      item.onclick=()=>{
        close();
        onTravel(map.id);
      };

      list.appendChild(item);
    }

    onOpen();
    panel.hidden=false;

    return true;
  }

  button.onclick=open;
  panel.querySelector('#warp-close').onclick=close;

  panel.addEventListener('click',e=>{
    if(e.target===panel) close();
  });

  window.addEventListener('keydown',e=>{
    if(!panel.hidden) {
      if(e.code==='Escape'||e.code==='KeyM') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
        return;
      }

      if(e.code!=='Tab'&&e.code!=='Enter'&&
         e.code!=='Space') {
        e.stopImmediatePropagation();
      }

      return;
    }

    if(e.code!=='KeyM'||e.repeat||
       e.ctrlKey||e.altKey||e.metaKey||
       e.isComposing||
       e.target?.matches?.(
         'input,textarea,select,[contenteditable="true"]'
       )) return;

    if(open()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);

  return Object.freeze({
    open,close,
    isOpen:()=>!panel.hidden,
    update() {
      const available=canOpen();
      button.hidden=!available;

      if(!available&&!panel.hidden) close();
    }
  });
}