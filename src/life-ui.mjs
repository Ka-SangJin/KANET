import {
  FOOD,OUTFITS,FURNITURE,
  STATION_NAMES,WEEKLY_BILL,
  billDue,isShopOpen
} from './life-system.mjs';

const errors={
  'wrong-location':'상호작용 위치를 확인해 주세요.',
  'closed':'영업 시간이 아닙니다.',
  'insufficient-money':'잔액이 부족합니다.',
  'stock-full':'보관함이 가득 찼습니다.',
  'no-stock':'냉장고에 음식이 없습니다.',
  'fully-restored':'이미 컨디션이 가득 찼습니다.',
  'already-owned':'이미 보유 중입니다.',
  'not-owned':'먼저 상점에서 구매하세요.',
  'unchanged':'이미 착용 중입니다.',
  'no-bill':'납부할 관리비가 없습니다.',
  'save-failed':'저장 실패. 변경을 취소했습니다.'
};

const money=n=>n.toLocaleString('ko-KR')+'원';

export function installLifeUI({
  getStation,canOpen,getState,getTime,
  getMoney,onOpen,onStudy,onAction
}){

  const dialog=document.createElement('dialog');

  dialog.id='life-panel';
  dialog.setAttribute('aria-label','생활 시스템');

  const style=document.createElement('style');

  style.textContent=`
    #life-panel{
      background:#142637;
      color:#edf6ff;
      border:1px solid #7594a5;
      border-radius:12px;
      padding:16px;
      width:min(480px,94vw);
      max-height:86dvh;
      overflow:auto;
      box-sizing:border-box;
      font:14px system-ui,sans-serif;
    }
    #life-panel::backdrop{
      background:#07121bd9;
    }
    #life-panel button,#life-open{
      color:white;
      background:#294b65;
      border:1px solid #7594a5;
      border-radius:6px;
      padding:10px;
      cursor:pointer;
    }
    #life-panel button{
      width:100%;
      margin:4px 0;
      text-align:left;
    }
    #life-panel button:disabled{
      opacity:.5;
      cursor:default;
    }
    #life-open{
      position:fixed;
      left:50%;
      bottom:24%;
      transform:translateX(-50%);
      z-index:35;
    }
    #life-open[hidden]{
      display:none!important;
    }
    #life-panel h2,#life-panel h3{
      margin:8px 0;
    }
  `;

  document.head.append(style);

  const trigger=document.createElement('button');

  trigger.type='button';
  trigger.id='life-open';
  trigger.hidden=true;

  document.body.append(trigger,dialog);

  let station=null;
  let busy=false;
  let feedback='';

  function el(tag,label){

    const element=document.createElement(tag);

    element.textContent=label;

    dialog.append(element);

    return element;
  }

  function button(text,action,disabled=false){

    const b=el('button',text);

    b.type='button';
    b.disabled=disabled;
    b.onclick=action;

    return b;
  }

  function close(){

    if(!busy&&dialog.open){
      dialog.close();
    }
  }

  function act(action,id){

    if(busy||!dialog.open) return;

    busy=true;

    try{

      const result=onAction(action,id);

      feedback=result.success
        ?'완료되었습니다.'
        :errors[result.reason]??'처리할 수 없습니다.';

      if(result.rollbackSaved===false){
        feedback+=' 복구 저장도 실패했습니다.';
      }

    }finally{
      busy=false;
    }

    paint();
  }

  function paint(){

    dialog.replaceChildren();

    const s=getState();
    const t=getTime();

    el('h2',STATION_NAMES[station]);
    el('p','잔액 '+money(getMoney()));

    const status=el('p',feedback);

    status.setAttribute('role','status');

    if(station==='market'||station==='shops'){

      const open=isShopOpen(station,t.hour);

      el(
        'p',
        (station==='market'?'08:00–23:00':'10:00–20:00')+
        ' · '+(open?'영업 중':'영업 종료')
      );

      if(station==='market'){

        for(const i of FOOD){

          button(
            i.name+' · '+money(i.price)+
            ' · 보유 '+s.stock[i.id],
            ()=>act('buyFood',i.id),
            !open||
            s.stock[i.id]>=99||
            getMoney()<i.price
          );
        }

      }else{

        el('h3','의류');

        for(const i of OUTFITS.filter(i=>i.price)){

          button(
            i.name+' · '+(
              s.outfits.includes(i.id)
                ?'보유 중':money(i.price)
            ),
            ()=>act('buyOutfit',i.id),
            !open||
            s.outfits.includes(i.id)||
            getMoney()<i.price
          );
        }

        el('h3','가구');

        for(const i of FURNITURE){

          button(
            i.name+' · '+(
              s.owned.includes(i.id)
                ?'보유 중':money(i.price)
            ),
            ()=>act('buyFurniture',i.id),
            !open||
            s.owned.includes(i.id)||
            getMoney()<i.price
          );
        }
      }

    }else if(station==='fridge'){

      for(const i of FOOD){

        button(
          i.name+' 먹기 · '+s.stock[i.id]+'개',
          ()=>act('eat',i.id),
          !s.stock[i.id]
        );
      }

      el('p','음식은 URBAN MARKET에서 구매할 수 있습니다.');

    }else if(station==='wardrobe'){

      for(const i of OUTFITS){

        button(
          i.name+(
            s.outfit===i.id
              ?' · 착용 중'
              :s.outfits.includes(i.id)
                ?'':' · 미보유'
          ),
          ()=>act('wear',i.id),
          s.outfit===i.id||
          !s.outfits.includes(i.id)
        );
      }

    }else if(station==='decor'){

      for(const i of FURNITURE){

        button(
          i.name+(
            s.decor.includes(i.id)
              ?' · 기본으로 변경'
              :s.owned.includes(i.id)
                ?' · 설치':' · 미보유'
          ),
          ()=>act('decorate',i.id),
          !s.owned.includes(i.id)
        );
      }

      el('p','가구는 LIVING AVENUE에서 구매합니다.');

    }else if(station==='bills'){

      const due=billDue(s,t.day);

      el('p','매 7일 관리비 '+money(WEEKLY_BILL));
      el('p','미납 '+money(due));

      el(
        'p',
        '자동 차감되지 않으며 잔액이 부족하면 나중에 납부할 수 있습니다.'
      );

      button(
        '관리비 납부',
        ()=>act('payBill'),
        !due||getMoney()<due
      );
    }

    button('닫기',close);
  }

  function open(){

    if(dialog.open||!canOpen()) return false;

    const next=getStation();

    if(!next) return false;

    if(next==='study'){
      return onStudy();
    }

    station=next;
    feedback='';

    onOpen();

    paint();

    dialog.showModal();

    return true;
  }

  trigger.onclick=open;

  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    close();
  });

  window.addEventListener('keydown',e=>{

    if(!dialog.open) return;

    e.stopImmediatePropagation();

    if(e.code==='Escape'){

      e.preventDefault();
      close();

    }else if(/^(Key[WASDEKM]|Arrow)/.test(e.code)){

      e.preventDefault();
    }

  },true);

  return {
    open,
    close,
    isOpen:()=>dialog.open,

    update(){

      const s=canOpen()?getStation():null;

      trigger.hidden=
        !s||s==='study'||dialog.open;

      if(!trigger.hidden){

        const text=STATION_NAMES[s]+' [E]';

        if(trigger.textContent!==text){
          trigger.textContent=text;
        }
      }
    }
  };
}