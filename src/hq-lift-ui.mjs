
import {
  HQ_LIFT_STOPS,
  getHQLiftStop
} from './hq-campus.mjs';

export function installHQLiftUI({onTravel,onOpen,onClose}={}){
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('./hq-lift.css',import.meta.url).href;
  document.head.append(css);

  const dialog=document.createElement('dialog');
  dialog.className='hq-lift-dialog';

  dialog.innerHTML=
    '<header><strong>엘리베이터</strong>'+
    '<button type="button" data-close>닫기</button></header>'+
    '<div class="hq-lift-display" aria-live="polite">'+
    '<strong data-floor>1F</strong><span data-status>층 선택</span></div>'+
    '<div class="hq-lift-doorframe"><div></div><div></div></div>'+
    '<div class="hq-lift-buttons"></div>';

  document.body.append(dialog);

  const floorLabel=dialog.querySelector('[data-floor]');
  const status=dialog.querySelector('[data-status]');
  const frame=dialog.querySelector('.hq-lift-doorframe');
  const buttons=dialog.querySelector('.hq-lift-buttons');
  const closeButton=dialog.querySelector('[data-close]');

  let current=1;
  let moving=false;
  let timer=null;

  function display(){
    floorLabel.textContent=current+'F';

    for(const button of buttons.querySelectorAll('button')){
      button.classList.toggle(
        'current',Number(button.dataset.floor)===current
      );
    }
  }

  function lock(value){
    moving=value;
    closeButton.disabled=value;

    for(const button of buttons.querySelectorAll('button')){
      button.disabled=value;
    }
  }

  function choose(number){
    const stop=getHQLiftStop(number);

    if(!dialog.open||moving||!stop)return false;

    lock(true);
    frame.classList.add('closed');
    status.textContent='문이 닫힙니다';

    function arrive(){
      status.textContent=number+'층 도착';
      frame.classList.remove('closed');

      timer=setTimeout(()=>{
        dialog.close();
        lock(false);
        onTravel?.(stop.id);
      },400);
    }

    function tick(){
      if(!dialog.open)return;

      if(current===number){
        arrive();
        return;
      }

      status.textContent=current<number?'상승 중':'하강 중';
      current+=current<number?1:-1;
      display();

      timer=setTimeout(tick,260);
    }

    timer=setTimeout(tick,350);
    return true;
  }

  for(const stop of [...HQ_LIFT_STOPS].reverse()){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.floor=String(stop.floor);

    const number=document.createElement('strong');
    number.textContent=String(stop.floor);

    const name=document.createElement('span');
    name.textContent=stop.name;

    button.append(number,name);
    button.onclick=()=>choose(stop.floor);

    buttons.append(button);
  }

  closeButton.onclick=()=>{
    if(!moving)dialog.close();
  };

  dialog.addEventListener('cancel',event=>{
    if(moving)event.preventDefault();
  });

  dialog.addEventListener('close',()=>{
    clearTimeout(timer);
    timer=null;
    lock(false);
    frame.classList.remove('closed');
    onClose?.();
  });

  window.addEventListener('keydown',event=>{
    if(!dialog.open)return;

    if(/^[1-5]$/.test(event.key)){
      event.preventDefault();
      event.stopImmediatePropagation();

      if(!event.repeat)choose(Number(event.key));
      return;
    }

    if(event.key==='Escape'){
      event.preventDefault();
      event.stopImmediatePropagation();

      if(!moving)dialog.close();
      return;
    }

    if(!['Tab','Enter',' '].includes(event.key)){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);

  dialog.addEventListener('keydown',event=>{
    event.stopPropagation();
  });

  return Object.freeze({
    isOpen:()=>dialog.open,

    open(number=1){
      if(dialog.open)return false;

      current=getHQLiftStop(number)?number:1;

      lock(false);
      status.textContent='층 선택';
      frame.classList.remove('closed');

      display();
      dialog.showModal();
      onOpen?.();

      return true;
    }
  });
}
