import {
  NETWORK_COMMANDS,
  MANUAL_CATEGORIES,
  searchCommands,
  createManualStore
} from './network-manual.mjs';

export function installNetworkManual() {
  if(document.getElementById('network-manual')) return;

  const store=createManualStore(localStorage);

  const style=document.createElement('style');

  style.textContent=`
    #network-manual[hidden]{display:none!important}
    #network-manual{
      position:fixed;inset:0;z-index:10000;
      background:#08111ddd;
      display:grid;place-items:center;
      padding:12px;box-sizing:border-box;
      font-family:system-ui,sans-serif;
      color:#dce8f5;
    }
    .nm-window{
      width:min(900px,100%);
      height:min(760px,90dvh);
      background:#142233;
      border:1px solid #435c75;
      border-radius:12px;
      display:flex;flex-direction:column;
      overflow:hidden;
      box-shadow:0 18px 70px #0008;
    }
    .nm-header{
      padding:16px;background:#1b3045;
      display:flex;justify-content:space-between;
      align-items:center;gap:10px;
    }
    .nm-header strong{font-size:19px}
    .nm-header small{
      display:block;color:#9bb4cd;margin-top:5px
    }
    .nm-tools{
      padding:12px;display:flex;
      gap:8px;flex-wrap:wrap;
    }
    #network-manual input,#network-manual select{
      background:#0e1a29;color:#e6eff9;
      border:1px solid #40566d;
      border-radius:6px;padding:10px;
      font-size:14px;min-width:0;
    }
    #nm-search{flex:1;min-width:120px!important}
    #network-manual button,#network-manual-open{
      background:#284966;color:#e7f1fc;
      border:1px solid #486b8b;
      border-radius:6px;padding:8px 12px;
      cursor:pointer;font-size:13px;
    }
    #network-manual-open{
      position:fixed;right:14px;top:100px;
      z-index:30;display:none;
    }
    #nm-results{
      overflow:auto;flex:1;padding:12px;
      overscroll-behavior:contain;
    }
    .nm-command{
      background:#1c2e42;border:1px solid #344d66;
      border-radius:8px;padding:14px;
      margin-bottom:10px;
    }
    .nm-command code{
      color:#8be3b5;overflow-wrap:anywhere;
      font-size:14px;
    }
    .nm-command p{
      font-size:14px;margin:8px 0;
    }
    .nm-command small{color:#a5bad0}
    .nm-command pre{
      background:#0b1724;padding:10px;
      white-space:pre-wrap;
      overflow-wrap:anywhere;
      border-radius:5px;color:#c9e4ff;
      user-select:text;
    }
    .nm-command-head{
      display:flex;justify-content:space-between;
      align-items:flex-start;gap:10px;
    }
    #nm-count{padding:0 14px;color:#a5bad0;font-size:12px}
    .nm-note{
      padding:10px 14px;color:#a5bad0;
      font-size:12px;border-top:1px solid #344d66;
    }
    @media(max-width:600px){
      .nm-header strong{font-size:16px}
      #network-manual-open{top:90px;font-size:11px}
      .nm-window{height:90dvh}
    }
  `;

  document.head.appendChild(style);

  const openButton=document.createElement('button');
  openButton.id='network-manual-open';
  openButton.textContent='교육 매뉴얼';

  const panel=document.createElement('section');
  panel.id='network-manual';
  panel.hidden=true;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-label','네트워크 교육 매뉴얼');

  panel.innerHTML=`
    <div class="nm-window">
      <header class="nm-header">
        <div>
          <strong>KANET NETWORK ACADEMY</strong>
          <small>사내 네트워크 명령어 매뉴얼</small>
        </div>
        <button id="nm-close">닫기</button>
      </header>
      <div class="nm-tools">
        <input id="nm-search"
          placeholder="명령어, 약어, 기능 검색"
          autocomplete="off">
        <select id="nm-category"></select>
        <button id="nm-favorites">☆ 즐겨찾기</button>
      </div>
      <div id="nm-count"></div>
      <div id="nm-results"></div>
      <div class="nm-note">
        Cisco IOS 기준 교육 자료입니다.
        일부 심화 명령어는 현재 게임 CLI에서
        지원하지 않을 수 있습니다.
      </div>
    </div>
  `;

  document.body.append(openButton,panel);

  const search=panel.querySelector('#nm-search');
  const category=panel.querySelector('#nm-category');
  const results=panel.querySelector('#nm-results');
  const favoriteButton=panel.querySelector('#nm-favorites');

  let favoritesOnly=false;

  for(const [id,label] of Object.entries(MANUAL_CATEGORIES)) {
    const option=document.createElement('option');
    option.value=id;
    option.textContent=label;
    category.appendChild(option);
  }

  function element(tag,text,className) {
    const node=document.createElement(tag);
    node.textContent=text;
    if(className) node.className=className;
    return node;
  }

  function render() {
    const items=searchCommands(
      search.value,category.value
    ).filter(c=>!favoritesOnly||store.has(c.id));

    results.replaceChildren();

    panel.querySelector('#nm-count').textContent=
      `${items.length} / ${NETWORK_COMMANDS.length}개 명령어`;

    favoriteButton.textContent=favoritesOnly
      ?'★ 즐겨찾기':'☆ 즐겨찾기';

    for(const item of items) {
      const card=element('article','','nm-command');
      const head=element('div','','nm-command-head');
      const command=element('code',item.command);

      const favorite=element(
        'button',store.has(item.id)?'★':'☆'
      );

      favorite.setAttribute(
        'aria-label',`${item.command} 즐겨찾기`
      );

      favorite.onclick=()=>{
        store.toggle(item.id);
        render();
      };

      head.append(command,favorite);

      card.append(
        head,
        element('p',item.description),
        element('small',
          `약어: ${item.abbreviation} | 모드: ${item.mode}`
        ),
        element('pre',item.example)
      );

      results.appendChild(card);
    }

    if(!items.length) {
      results.appendChild(
        element('p','검색 결과가 없습니다.')
      );
    }
  }

  function close() {
    panel.hidden=true;
    openButton.focus();
  }

  function open() {
    panel.hidden=false;
    render();
    search.focus();
  }

  search.addEventListener('input',render);
  category.addEventListener('change',render);

  favoriteButton.onclick=()=>{
    favoritesOnly=!favoritesOnly;
    render();
  };

  openButton.onclick=open;
  panel.querySelector('#nm-close').onclick=close;

  panel.addEventListener('click',event=>{
    if(event.target===panel) close();
  });

  return Object.freeze({
    open,close,
    isOpen:()=>!panel.hidden,

    setAvailable(value) {
      openButton.style.display=value?'block':'none';
      if(!value&&!panel.hidden) close();
    }
  });
}