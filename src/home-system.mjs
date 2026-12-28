import {payDailySalary} from './economy-system.mjs';

export const SLEEP_OPTIONS=Object.freeze([
  ['morning','아침 08:00',8],
  ['noon','점심 12:00',12],
  ['afternoon','오후 15:00',15],
  ['evening','저녁 18:00',18],
  ['night','밤 22:00',22],
  ['tomorrow','다음 날 아침 08:00',8]
].map(([id,label,hour])=>
  Object.freeze({id,label,hour})
));

export function planSleep(time,id){

  const o=SLEEP_OPTIONS.find(o=>o.id===id);

  if(
    !o||
    !Number.isSafeInteger(time?.day)||
    time.day<1||time.day>10000000||
    !Number.isInteger(time.hour)||
    time.hour<0||time.hour>23||
    !Number.isInteger(time.minute)||
    time.minute<0||time.minute>59
  ) return null;

  const from=
    (time.day-1)*1440+
    time.hour*60+time.minute;

  const day=time.day+(
    id==='tomorrow'||
    o.hour*60<=time.hour*60+time.minute
      ?1:0
  );

  const to=(day-1)*1440+o.hour*60;

  const duration=to-from;

  const salaryDays=[];

  for(let d=time.day;d<=day;d++){

    if((d-1)*1440+9*60<=to){
      salaryDays.push(d);
    }
  }

  return {
    day,
    hour:o.hour,
    minute:0,
    duration,
    salaryDays
  };
}

export function sleepAtHome({
  id,mapId,nearBed,time,
  conditionStore,career,economyStore,save
}){

  if(mapId!=='home'||nearBed!==true){
    return {
      success:false,
      reason:'wrong-location'
    };
  }

  const plan=planSleep(time,id);

  if(!plan||typeof save!=='function'){
    return {
      success:false,
      reason:'invalid-state'
    };
  }

  const beforeTime={...time};
  const beforeCondition=conditionStore.serialize();
  const beforeEconomy=economyStore.serialize();
  const beforeMoney=career.money;
  const state=conditionStore.getState();

  try{

    // Eight game hours provide full recovery.
    const fraction=Math.min(1,plan.duration/480);

    const energy=Math.min(
      100,
      state.energy+(100-state.energy)*fraction
    );

    const fatigue=Math.max(
      0,
      state.fatigue*(1-fraction)
    );

    conditionStore.restore({
      ...beforeCondition,
      energy,
      fatigue
    });

    const next=conditionStore.getState();

    if(
      !Number.isFinite(next.energy)||
      !Number.isFinite(next.fatigue)||
      Math.abs(next.energy-energy)>1||
      Math.abs(next.fatigue-fatigue)>1
    ){
      throw Error('Condition restore failed');
    }

    Object.assign(time,{
      day:plan.day,
      hour:plan.hour,
      minute:0,
      elapsed:0
    });

    const paid=[];

    // Preserve existing daily salary rules.
    for(const day of plan.salaryDays){

      if(!economyStore.canReceiveSalary(day)){
        continue;
      }

      const result=payDailySalary({
        career,
        economyStore,
        salary:career.salary,
        day,
        save:()=>true
      });

      if(!result.success){
        throw Error('Salary settlement failed');
      }

      paid.push(day);
    }

    // Save the clock, condition and salary together.
    if(save()!==true){
      throw Error('Sleep save failed');
    }

    return {
      success:true,
      plan,
      paid,
      condition:conditionStore.getState()
    };

  }catch(error){

    Object.assign(time,beforeTime);

    conditionStore.restore(beforeCondition);
    economyStore.restore(beforeEconomy);

    career.money=beforeMoney;

    let rollbackSaved=false;

    try{
      rollbackSaved=save()===true;
    }catch{}

    return {
      success:false,
      reason:'save-failed',
      rollbackSaved
    };
  }
}

export function installHomeSleepUI({
  canOpen,onOpen,getTime,onSleep
}){

  const dialog=document.createElement('dialog');

  dialog.id='home-sleep-panel';

  dialog.style.cssText=
    'background:#142637;color:#eff6fa;border:1px solid #7594a5;border-radius:12px;padding:18px;width:min(380px,90vw);max-height:85dvh;overflow:auto;box-sizing:border-box';

  const style=document.createElement('style');

  style.textContent=
    '#home-sleep-panel::backdrop{background:#07121bd9}'+
    '#home-bed-open[hidden]{display:none!important}';

  document.head.append(style);

  const openButton=document.createElement('button');

  openButton.id='home-bed-open';
  openButton.textContent='침대 이용 [E]';
  openButton.hidden=true;

  openButton.style.cssText=
    'position:fixed;left:50%;bottom:24%;transform:translateX(-50%);z-index:35;padding:12px;color:white;background:#254c67;border:1px solid #82a9c1;border-radius:8px';

  document.body.append(openButton,dialog);

  let busy=false;

  function add(tag,text){

    const el=document.createElement(tag);

    el.textContent=text;

    dialog.append(el);

    return el;
  }

  function close(){

    if(busy) return;

    if(dialog.open){
      dialog.close();
    }
  }

  function open(){

    if(dialog.open||!canOpen()){
      return false;
    }

    onOpen();

    dialog.replaceChildren();

    add('h2','침대 이용');

    const title=add(
      'p','원하는 기상 시각을 선택하세요.'
    );

    title.id='home-sleep-title';

    dialog.setAttribute(
      'aria-labelledby',
      title.id
    );

    const feedback=add(
      'p','수면 시간에 따라 컨디션이 회복됩니다.'
    );

    for(const o of SLEEP_OPTIONS){

      const p=planSleep(getTime(),o.id);

      if(!p) continue;

      const button=add(
        'button',
        o.label+' · '+p.day+'일차 · '+
        Math.floor(p.duration/60)+'시간 '+
        p.duration%60+'분'
      );

      button.type='button';

      button.style.cssText=
        'display:block;width:100%;padding:10px;margin:5px 0;background:#294b65;color:white;border:1px solid #52738c;border-radius:6px';

      button.onclick=()=>{

        if(busy||!dialog.open) return;

        busy=true;

        try{

          const result=onSleep(o.id);

          if(result.success){

            dialog.close();

          }else{

            feedback.textContent=
              '수면 처리 실패. 저장 상태를 확인해 주세요.';
          }

        }finally{
          busy=false;
        }
      };
    }

    add('button','취소').onclick=close;

    dialog.showModal();

    return true;
  }

  openButton.onclick=open;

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

    }else if([
      'KeyW','KeyA','KeyS','KeyD','KeyE',
      'ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
      'KeyM','KeyK'
    ].includes(e.code)){

      e.preventDefault();
    }

  },true);

  return {
    open,
    close,
    isOpen:()=>dialog.open,

    update(){
      openButton.hidden=
        dialog.open||!canOpen();
    }
  };
}