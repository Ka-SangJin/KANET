
import {
  getCommunityState,getCommunityAchievements,
  communityWeek,getSeminar,isSeminarOpen,
  isCommunityOpen,GALLERY_ART
} from './community.mjs';

import {
  HOTEL_PRICE,getHotelState,hasHotelBooking,canHotelSleep
} from './hotel.mjs';
import {
  getBankState,getSavingInterest,isBankOpen
} from './finance.mjs';
import {RESTAURANT_MENU,isRestaurantOpen} from './restaurant.mjs';
import {CONDITION_ACTIONS} from './condition-system.mjs';
import {drawCharacter,avatars} from './character.mjs';
import {
  MARKET_FOOD,OUTFITS,FURNITURE,
  MARKET_DEPARTMENT_NAMES,getStockCount,
  STATION_NAMES,WEEKLY_BILL,
  billDue,isShopOpen,
  getShoppingState,getShopProduct,getShopProducts,
  getShoppingShop,getCartTotal,isCheckoutStation,
  CITY_PASSPORT_PLANS,getCityPassportProgress
} from './life-system.mjs';


import {
  CITY_EVENTS,CITY_ERRANDS,CITY_WEEKDAYS,
  CITY_ACTIVITY_LOCATIONS,
  getCityEventStatus,getCityErrandStatus,
  getCityActivitySummary,getCityMarketPromotion,
  isCityStationOpen
} from './city-activity-system.mjs';

import {getShopPrice} from './life-system.mjs';
import {
  STORY_CHOICES,getMainStoryProgress
} from './main-story.mjs';

function effectText(item){
  const effect=CONDITION_ACTIONS[item.action];

  if(!effect)return '';

  return '체력 +'+effect.energy+
    ' · 피로도 '+effect.fatigue;
}

const errors={
  'story-completed':'메인 스토리를 이미 완료했습니다.',
  'story-locked':'이전 챕터부터 완료해 주세요.',
  'story-incomplete':'현재 챕터의 업무 목표를 완료해 주세요.',
  'city-event-completed':'이번 주 행사를 이미 완료했습니다.',
  'city-event-closed':'행사 운영 시간이 아닙니다.',
  'city-errand-started':'이미 수락한 의뢰입니다.',
  'city-errand-inactive':'진행 중인 의뢰가 아닙니다.',
  'city-trust-required':'담당 NPC와 친밀도를 올려 주세요.',
  'passport-already-claimed':'이미 스탬프를 받은 주간이거나 지난 주간입니다.',
  'passport-incomplete':'이번 주 탐방 활동을 모두 완료해 주세요.',
  'seminar-completed':'이번 주 세미나를 완료했습니다.',
  'incorrect-answer':'정답이 아닙니다. 내용을 다시 확인하세요.',
  'already-viewed':'이미 관람 기록이 있습니다.',
  'community-rest-used':'오늘 휴식을 이미 이용했습니다.',
  'hotel-already-booked':'이미 예약한 객실이 있습니다.',
  'hotel-no-booking':'유효한 객실 예약이 없습니다.',
  'hotel-sleep-unavailable':'이미 휴식했거나 체크아웃 시간을 초과합니다.',
  'bank-balance':'예금 잔액이 부족합니다.',
  'bank-plan-exists':'이미 가입한 적금이 있습니다.',
  'bank-no-plan':'가입한 적금이 없습니다.',
  'bank-paid':'오늘 납입을 완료했습니다.',
  'bank-matured':'만기일이 되었습니다.',
  'bank-teller-only':'은행 창구에서 이용해 주세요.',
  'bank-invalid-amount':'거래 금액을 확인해 주세요.',
  'invalid-quantity':'수량을 확인해 주세요.',
  'empty-cart':'장바구니가 비어 있습니다.',
  'checkout-required':'계산대에서 결제해 주세요.',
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
  getMoney,onOpen,onStudy,onAction,
  getAvatar=()=>avatars[0],getDepartment=()=>null,
  getRestaurantSeating=()=>null,getAffinity=()=>0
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

    #life-inventory{
      position:fixed;
      right:12px;
      top:45%;
      z-index:35;
      color:#e7f2f9;
      background:#193448;
      border:1px solid #7594a5;
      border-radius:8px;
      padding:9px 12px;
      cursor:pointer;
      font-size:13px;
    }

    #life-inventory[hidden]{
      display:none!important;
    }

    #life-panel button{
      min-height:40px;
    }

    @media(max-width:600px){
      #life-inventory{
        padding:8px;
        right:6px;
        font-size:12px;
      }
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

  const inventoryTrigger=document.createElement('button');

  inventoryTrigger.type='button';
  inventoryTrigger.id='life-inventory';
  inventoryTrigger.textContent='소지품 [I]';
  inventoryTrigger.hidden=true;

  document.body.append(trigger,inventoryTrigger,dialog);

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

      if(result.success&&[
        'restaurantSit','restaurantStand'
      ].includes(action)){
        dialog.close();
        return;
      }

      feedback=result.success
        ?['cartAdd','cartAddMany'].includes(action)?'장바구니에 담았습니다.'
        :action==='checkout'?'결제가 완료되었습니다.'
        :result.storyMessage?result.storyMessage
        :result.cityMessage?result.cityMessage+
          (result.affinityGained?' · 친밀도 +'+result.affinityGained:'')
        :result.passportAwarded?'도시 탐방 스탬프 획득! '+result.passportAwarded
        :result.xpAwarded?'세미나 완료! +'+result.xpAwarded+' XP'
        :'완료되었습니다.'
        :errors[result.reason]??'처리할 수 없습니다.';

      if(result.rollbackSaved===false){
        feedback+=' 복구 저장도 실패했습니다.';
      }

    }finally{
      busy=false;
    }

    paint();
  }


  function preview(item){
    const canvas=document.createElement('canvas');

    canvas.width=120;
    canvas.height=80;

    canvas.style.width='120px';
    canvas.style.height='80px';
    canvas.style.imageRendering='pixelated';
    canvas.style.background='#243b4d';
    canvas.style.borderRadius='6px';

    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',item.name+' 미리보기');

    dialog.append(canvas);

    const ctx=canvas.getContext('2d');
    if(!ctx)return;

    ctx.imageSmoothingEnabled=false;

    if(item.category==='clothing'){
      const avatar={
        ...getAvatar(),
        shirt:item.shirt,
        pants:item.pants
      };

      let direction=0;
      const directions=['down','right','up','left'];
      const names=['정면','오른쪽','후면','왼쪽'];

      function renderPreview(){
        ctx.clearRect(0,0,120,80);

        drawCharacter(
          ctx,44,13,avatar,2,directions[direction],0
        );
      }

      renderPreview();

      const rotate=button(
        '방향 변경 · '+names[direction],
        ()=>{
          direction=(direction+1)%directions.length;
          renderPreview();

          rotate.textContent=
            '방향 변경 · '+names[direction];
        }
      );
      return;
    }

    const r=(x,y,w,h,c)=>{
      ctx.fillStyle=c;
      ctx.fillRect(x,y,w,h);
    };

    r(8,8,104,64,'#c6b89e');

    if(item.id==='bed'){
      r(35,12,50,56,'#584e46');
      r(39,16,42,13,'#f9f1e5');
      r(39,31,42,32,item.color);

    }else if(item.id==='sofa'){
      r(16,22,88,44,'#5d4a42');
      r(20,25,80,14,item.color);
      r(26,43,68,18,item.color);
      r(18,39,7,23,item.color);
      r(95,39,7,23,item.color);

    }else if(item.id==='desk'){
      r(20,42,80,20,'#8d6b50');
      r(38,13,44,31,'#293747');
      r(42,17,36,23,item.color);

    }else{
      r(18,12,84,56,'#645144');
      r(22,16,76,48,item.color);
      r(28,22,64,36,'#d7c6a4');
      r(34,28,52,24,item.color);
    }

    el('small','가구 색상 미리보기');
  }

  function paintShopping(s,t){

    const shop=getShoppingShop(station);
    const shopping=getShoppingState(s);
    const cart=shopping.carts[shop];
    const total=getCartTotal(s,shop,t.day);
    const open=isShopOpen(station,t.hour);

    const promotion=getCityMarketPromotion(s,t.day);

    if(shop==='market'&&promotion){
      el('p','주말 행사 혜택 · 샌드위치, 샐러드, 주스 15% 할인');
    }

    el('p',
      (shop==='market'?'08:00–23:00':'10:00–20:00')+
      ' · '+(open?'영업 중':'영업 종료')
    );

    if(isCheckoutStation(station)){
      const staff={
        'market-checkout':'김하늘',
        'clothing-checkout':'윤서연',
        'furniture-checkout':'박준호'
      };

      el('h3',staff[station]+' 직원');
      el('p',open
        ?'어서 오세요! 장바구니 상품을 계산해 드릴게요.'
        :'죄송합니다. 영업시간이 아닙니다.');

    }else{
      const department=station==='market'
        ?getDepartment():null;

      if(department){
        el('h3',MARKET_DEPARTMENT_NAMES[department]);
      }

      const products=getShopProducts(
        station,station==='market'
          ?department||'all':null
      );

      for(const item of products){
        const count=cart.find(i=>i.id===item.id)?.qty||0;

        const groceries=item.category==='groceries';

        const owned=groceries?false:
          item.category==='clothing'
            ?s.outfits.includes(item.id)
            :s.owned.includes(item.id);

        const price=getShopPrice(s,item,t.day);

        el('h3',item.name+' · '+money(price));

        if(price<item.price){
          el('small','행사 할인 · 정상가 '+money(item.price));
        }

        if(!groceries)preview(item);

        if(groceries){
          el('p','보유 '+getStockCount(s,item.id)+'개');
          el('small',effectText(item));
        }

        button(
          owned?'이미 보유 중':
            '장바구니 담기 (+1) · '+count+'개',
          ()=>act('cartAdd',item.id),
          !open||owned||
          (groceries?getStockCount(s,item.id)+count>=99:count>0)
        );

        if(groceries){
          button(
            '5개 담기 · '+money(price*5),
            ()=>act('cartAddMany',{id:item.id,qty:5}),
            !open||getStockCount(s,item.id)+count+5>99
          );
        }
      }
    }

    el('h3','장바구니');

    if(!cart.length)
      el('p','아직 담은 상품이 없습니다.');

    for(const line of cart){
      const item=getShopProduct(line.id);

      el('p',item.name+' x'+line.qty+
        ' · '+money(getShopPrice(s,item,t.day)*line.qty));

      button('수량 줄이기 (-1)',
        ()=>act('cartRemove',line.id));

      if(line.qty>=5){
        button(
          '5개 빼기',
          ()=>act('cartRemoveMany',{id:line.id,qty:5})
        );
      }
    }

    el('h3','합계 '+money(total));

    button('장바구니 비우기',
      ()=>act('cartClear'),
      !cart.length
    );

    if(isCheckoutStation(station)){
      button('결제하기 · '+money(total),
        ()=>act('checkout'),
        !open||!cart.length||getMoney()<total
      );

      const receipts=shopping.receipts
        .filter(r=>r.shop===shop)
        .reverse();

      if(receipts.length){
        const details=el('details','');
        const summary=document.createElement('summary');

        summary.textContent='구매 영수증 ('+receipts.length+')';
        details.append(summary);

        for(const receipt of receipts){
          const p=document.createElement('p');

          p.textContent=receipt.day+'일차 · '+money(receipt.total)+
            ' / '+receipt.lines.map(line=>
              getShopProduct(line.id).name+' x'+line.qty
            ).join(', ');

          details.append(p);
        }
      }
    }else{
      el('p','상품을 모두 고른 후 계산대로 이동하세요.');
    }
  }


  function paintCityPassport(s,t,atInfo=false){
    const report=getCityPassportProgress(s,t.day);

    if(!report)return;

    el('h3','도시 탐방 패스포트');
    el('p','이번 주 · '+report.plan.title);

    el('p',
      '탐방 진행 '+report.completed+'/'+report.total
    );

    const bar=document.createElement('progress');
    bar.max=report.total;
    bar.value=report.completed;
    bar.style.width='100%';
    dialog.append(bar);

    for(const activity of report.activities){
      const line=el('p',
        (activity.completed?'완료 · ':'미완료 · ')+
        activity.label+' / '+activity.location
      );

      if(activity.completed)line.style.color='#65d5ab';
    }

    el('p','이번 주 스탬프: '+report.plan.stamp);

    if(report.claimed){
      el('p','이번 주 스탬프 발급 완료');
    }else if(atInfo){
      button(
        '도시 탐방 스탬프 발급',
        ()=>act('claimCityPassport'),
        !report.claimable||!isCommunityOpen('plaza',t.hour)
      );
    }else{
      el('p','완료 후 문화센터 안내 데스크에서 스탬프를 받으세요.');
    }

    el('h3','스탬프 수집 기록');

    el('p','누적 스탬프 '+report.passport.total+'개');

    el('p',
      '수집한 디자인 '+report.passport.collected.length+
      '/'+CITY_PASSPORT_PLANS.length+'종'
    );

    for(const plan of CITY_PASSPORT_PLANS){
      const earned=report.passport.collected.includes(plan.id);

      const badge=el('p',
        (earned?'획득 · ':'미획득 · ')+plan.stamp
      );

      badge.style.cssText=
        'border:1px solid #52738c;border-radius:6px;'+
        'padding:8px;color:'+(earned?'#f3cf81':'#a6b5c0');
    }

    if(report.passport.recent.length){
      const details=el('details','');
      const heading=document.createElement('summary');
      heading.textContent='최근 탐방 기록';
      details.append(heading);

      for(const entry of report.passport.recent.slice(-5).reverse()){
        const plan=CITY_PASSPORT_PLANS.find(
          p=>p.id===entry.plan
        );

        const row=document.createElement('p');

        row.textContent=
          'DAY '+entry.day+' · '+plan.stamp;

        details.append(row);
      }
    }

    el('small','스탬프는 게임 내 수집 기록이며 금전이나 경험치 보상을 중복 지급하지 않습니다.');
  }

  function paintCityGuide(t){
    el('h3','주요 시설 운영 안내');

    const places=[
      ['URBAN MARKET','08:00~23:00',isShopOpen('market',t.hour)],
      ['LIVING AVENUE','10:00~20:00',isShopOpen('shops',t.hour)],
      ['문화센터','09:00~20:00',isCommunityOpen('plaza',t.hour)],
      ['IT 기술 세미나','10:00~18:00',isSeminarOpen(t.hour)],
      ['CITY GALLERY','10:00~19:00',isCommunityOpen('gallery',t.hour)],
      ['은행 창구','09:00~16:00',isBankOpen(t.hour)],
      ['ATM','24시간',true],
      ['KANET BISTRO','07:00~22:00',isRestaurantOpen(t.hour,t.minute??0)],
      ['호텔 프런트','24시간',true]
    ];

    for(const [name,hours,open] of places){
      const row=el('p',
        name+' · '+hours+' · '+(open?'운영 중':'운영 종료')
      );

      if(open)row.style.color='#65d5ab';
    }
  }

  function paintMainStory(s,t){
    const progress=getMainStoryProgress(s);

    const current=progress.current;

    const board=station==='inventory'||station==='plaza-info';

    if(!board&&station!==current?.station&&
      !(progress.ending&&station==='gallery-career')){
      return;
    }

    const details=el('details','');

    details.open=!board;

    const heading=document.createElement('summary');

    heading.textContent='메인 스토리 · '+progress.finished+'/'+progress.total;

    details.append(heading);

    function row(tag,text){
      const element=document.createElement(tag);
      element.textContent=text;
      details.append(element);
      return element;
    }

    const bar=document.createElement('progress');
    bar.max=progress.total;
    bar.value=progress.finished;
    bar.style.width='100%';

    details.append(bar);

    if(progress.ending){
      row('h2',progress.ending.title);
      row('p',progress.ending.text);

      row('p','메인 스토리 완료 이후에도 모든 업무 및 도시 생활을 계속할 수 있습니다.');

      row('h3','최종 경력 기록');
      row('p','네트워크 미션 '+progress.evidence.network+'개');
      row('p','본사 업무 보고 '+progress.evidence.reports+'개');
      row('p','사내 프로젝트 '+progress.evidence.projects+'개');
      row('p','게임 내 자격증 '+progress.evidence.certificates+'개');
      row('p','도시 시민 의뢰 '+progress.evidence.errands+'개');
      row('p','도시 행사 참여 '+progress.evidence.events+'회');
    }else if(current){
      row('h3','현재 챕터: '+current.title);
      row('p',current.story);

      row('p','진행 장소: '+
        (CITY_ACTIVITY_LOCATIONS[current.station]??
          STATION_NAMES[current.station]??current.station));

      for(const requirement of current.requirements){
        const p=row('p',
          (requirement.complete?'✓ ':'○ ')+
          requirement.label+' · '+
          Math.min(requirement.current,requirement.count)+'/'+
          requirement.count
        );

        if(requirement.complete)p.style.color='#65d5ab';
      }

      if(station===current.station){
        for(const choice of STORY_CHOICES){
          const button=row('button',choice.text);

          button.type='button';
          button.disabled=!current.ready||
            !isCityStationOpen(station,t.hour);

          button.onclick=()=>act('cityStoryAdvance',{
            chapter:current.id,choice:choice.id
          });
        }
      }else{
        row('small','목표 완료 후 지정된 장소를 방문하세요.');
      }
    }

    row('h3','챕터 진행 기록');

    for(const chapter of progress.chapters){
      const label=chapter.status==='completed'?'완료':
        chapter.status==='active'?'현재':'잠금';

      const item=row('p',label+' · '+chapter.title);

      if(chapter.status==='completed'){
        item.style.color='#65d5ab';

        row('small','DAY '+chapter.record.day+' · '+
          STORY_CHOICES.find(c=>c.id===chapter.record.choice).text);
      }
    }
  }

  function paintCityActivities(s,t){
    const board=station==='inventory'||station==='plaza-info';

    const events=CITY_EVENTS.filter(e=>board||e.station===station);

    const errands=CITY_ERRANDS.filter(e=>
      board||e.start===station||e.steps.some(step=>step.station===station)
    );

    if(!events.length&&!errands.length)return;

    const summary=getCityActivitySummary(s);

    const details=el('details','');

    details.open=!board;

    const heading=document.createElement('summary');
    heading.textContent='도시 행사 및 시민 의뢰';
    details.append(heading);

    function row(tag,text){
      const element=document.createElement(tag);
      element.textContent=text;
      details.append(element);
      return element;
    }

    function action(text,callback,disabled=false){
      const b=row('button',text);
      b.type='button';
      b.disabled=disabled;
      b.onclick=callback;
      return b;
    }

    row('h3','주간 도시 행사');
    row('p','DAY '+t.day+' · '+CITY_WEEKDAYS[(t.day-1)%7]+'요일');

    for(const event of events){
      const status=getCityEventStatus(s,event,t);

      row('h3',event.title);

      row('p',
        CITY_WEEKDAYS[event.weekday]+'요일 · '+
        event.start+':00 ~ '+event.end+':00 · '+
        CITY_ACTIVITY_LOCATIONS[event.station]
      );

      row('p',status.claimed?'이번 주 참여 완료':
        status.available?'현재 운영 중':'참여 대기');

      if(station===event.station&&status.available){
        row('p',event.description);
        row('strong',event.question);

        event.options.forEach((option,choice)=>{
          action(option,()=>act('cityEvent',{id:event.id,choice}));
        });
      }

      if(event.id==='saturday-market'){
        row('small','행사 참여 당일 지정 상품 15% 할인');
      }
    }

    row('h3','시민 의뢰');
    row('p','진행 중 '+summary.active+'개 · 완료 '+summary.completed+'개');

    for(const definition of errands){
      const quest=getCityErrandStatus(s,definition.id);

      row('h3',definition.title);
      row('small',definition.requester);

      if(quest.status==='available'){
        row('p','수락 장소: '+CITY_ACTIVITY_LOCATIONS[definition.start]);

        const trusted=!definition.trust||
          getAffinity(definition.mentor)>=definition.trust;

        if(!trusted){
          row('p','친밀도 '+getAffinity(definition.mentor)+
            '/'+definition.trust+' 필요');
        }

        if(station===definition.start){
          action(
            '의뢰 수락',
            ()=>act('cityErrandStart',definition.id),
            !trusted||!isCityStationOpen(station,t.hour)
          );
        }
      }else if(quest.status==='active'){
        row('p','진행 '+quest.stage+'/'+quest.total);
        row('p',quest.current.text);
        row('p','이동 장소: '+CITY_ACTIVITY_LOCATIONS[quest.current.station]);

        if(station===quest.current.station){
          action(
            '현재 업무 진행',
            ()=>act('cityErrandStep',definition.id),
            !isCityStationOpen(station,t.hour)
          );
        }
      }else{
        row('p','의뢰 완료');
      }
    }

    row('h3','도시 생활 업적');
    row('p','누적 행사 '+summary.events+'회 / '+summary.eventKinds+'종');

    for(const item of summary.achievements){
      const badge=row('p',
        (item.earned?'획득 · ':'미획득 · ')+item.title
      );

      badge.style.color=item.earned?'#f3cf81':'#a6b5c0';
    }
  }

  function paintInventory(s,t){

    const bank=getBankState(s);
    const saving=bank.saving?.principal||0;

    el('h3','보유 금융 자산');
    el('p','현금 '+money(getMoney()));
    el('p','예금 '+money(bank.balance));
    el('p','적금 원금 '+money(saving));
    el('p','총 금융 자산 '+money(getMoney()+bank.balance+saving));

    const foods=MARKET_FOOD.filter(
      item=>getStockCount(s,item.id)>0
    );

    const count=foods.reduce(
      (n,item)=>n+getStockCount(s,item.id),0
    );

    el('h3','보유 음식 · '+count+'개');

    if(!foods.length)el('p','보유 음식 없음');

    for(const item of foods){
      el('p',item.name+' × '+getStockCount(s,item.id));
      el('small',effectText(item));
    }

    el('p','음식은 집 냉장고에서 사용할 수 있습니다.');

    el('h3','보유 의류 · '+s.outfits.length+'종');

    for(const item of OUTFITS.filter(
      i=>s.outfits.includes(i.id)
    )){
      el('p',item.name+
        (s.outfit===item.id?' · 착용 중':''));
    }

    el('h3','보유 가구 · '+s.owned.length+'종');

    if(!s.owned.length)el('p','보유 가구 없음');

    for(const item of FURNITURE.filter(
      i=>s.owned.includes(i.id)
    )){
      el('p',item.name+
        (s.decor.includes(item.id)?' · 설치됨':' · 보관 중'));
    }

    el('h3','장바구니');

    el('p','편의점 · '+money(getCartTotal(s,'market',t.day)));
    el('p','생활용품점 · '+money(getCartTotal(s,'shops',t.day)));

    el('h3','최근 구매 기록');

    for(const receipt of getShoppingState(s).receipts
      .slice(-5).reverse()){
      el('p',receipt.day+'일차 · '+money(receipt.total));

      el('small',receipt.lines.map(line=>
        getShopProduct(line.id).name+' × '+line.qty
      ).join(', '));
    }
  }

  function paint(){

    dialog.replaceChildren();

    const s=getState();
    const t=getTime();

    el('h2',station==='inventory'?'내 소지품':STATION_NAMES[station]);
    el('p','잔액 '+money(getMoney()));

    const status=el('p',feedback);

    status.setAttribute('role','status');

    if(station==='inventory'){

      paintInventory(s,t);
      paintCityPassport(s,t,false);

    }else if(getShoppingShop(station)){

      paintShopping(s,t);

    }else if(station.startsWith('plaza-')||
              station.startsWith('gallery-')){

      const community=getCommunityState(s);
      const week=communityWeek(t.day);
      const seminar=getSeminar(t.day);

      if(station==='plaza-info'){
        el('p','운영 시간 09:00 ~ 20:00');
        el('h3','이번 주 기술 행사');
        el('p',seminar.title);
        el('p','세미나 운영 10:00 ~ 18:00');
        el('p','누적 세미나 '+community.seminars+'회');
        el('p','획득 경험치 '+community.seminarXP+' XP');

        paintCityPassport(s,t,true);
        paintCityGuide(t);

      }else if(station==='plaza-seminar'){
        el('h3',seminar.title);
        el('p',seminar.text);
        el('p','보상 '+seminar.xp+' XP · 주 1회');
        el('h3',seminar.question);

        const completed=community.seminarWeek>=week;
        const open=isSeminarOpen(t.hour);

        if(completed)el('p','이번 주 참여 완료');
        if(!open)el('p','세미나 운영 시간 10:00 ~ 18:00');

        seminar.options.forEach((answer,index)=>{
          button(
            answer,
            ()=>act('communitySeminar',index),
            completed||!open
          );
        });

      }else if(station==='plaza-expo'){
        el('h3',seminar.topic);
        el('p',seminar.text);
        el('p','누적 관람 '+community.expoVisits+'회');

        button(
          '이번 주 기술 전시 관람',
          ()=>act('communityExpo'),
          community.expoWeek>=week||
            !isCommunityOpen('plaza',t.hour)
        );

      }else if(station==='plaza-rest'){
        el('p','휴식 공간 · 하루 한 번 이용');
        el('p','체력 +7.5 / 피로도 -12.5');

        button(
          '잠시 쉬기',
          ()=>act('communityRest'),
          community.lastRestDay>=t.day||
            !isCommunityOpen('plaza',t.hour)
        );

      }else if(station==='gallery-career'){
        const achievements=getCommunityAchievements();

        el('h3','나의 경력');
        el('p',achievements.rank+' · '+achievements.xp+' XP');
        el('p','완료한 교육 업무 '+achievements.trainingCompleted+'개');
        el('p','완료한 동적 업무 '+achievements.dynamicCompleted+'개');
        el('p','참여 세미나 '+community.seminars+'회');

        el('h3','게임 내 자격증');

        for(const cert of achievements.certificates){
          el('p',cert.name+' · '+(
            cert.earned?'획득 완료':'학습 중'
          ));
        }

        el('small','실제 국가자격증이 아닌 KANET 학습 업적입니다.');

      }else{
        const item=GALLERY_ART.find(
          a=>station==='gallery-'+a.id
        );

        if(item){
          el('h3',item.name);
          el('p',item.description);

          el('p','운영 시간 10:00 ~ 19:00');
          el('p','갤러리 방문 기록 '+community.galleryVisits+'회');
          el('p','감상한 작품 '+community.viewed.length+'/3');

          button(
            '작품 감상하기',
            ()=>act('communityView',item.id),
            !isCommunityOpen('gallery',t.hour)||
            (
              community.lastGalleryDay===t.day&&
              community.viewed.includes(item.id)
            )
          );
        }
      }

    }else if(station==='hotel-reception'){

      const hotel=getHotelState(s);
      const booked=hasHotelBooking(s,t);

      el('p','프런트 데스크 24시간 운영');
      el('p','누적 숙박 '+hotel.stays+'회');
      el('p','숙박비 '+money(HOTEL_PRICE));
      el('p','다음 날 오전 11시 체크아웃');

      if(booked){
        el('h3','객실 201호 예약 완료');
        el('p','DAY '+(hotel.booking.day+1)+' 11:00까지 이용 가능');
        el('p','오른쪽 객실 출입문을 이용해 주세요.');

        button('체크아웃',()=>act('hotelCheckout'));
      }else{
        button(
          '객실 예약',
          ()=>act('hotelBook'),
          getMoney()<HOTEL_PRICE
        );
      }

    }else if(station==='hotel-bed'){

      el('h3','객실에서 휴식하기');
      el('p','숙박당 한 번 휴식할 수 있습니다.');

      for(const [id,name] of [
        ['morning','아침 08:00'],
        ['noon','점심 12:00'],
        ['afternoon','오후 15:00'],
        ['evening','저녁 18:00'],
        ['night','밤 22:00']
      ]){
        button(
          name+'까지 휴식',
          ()=>act('hotelSleep',id),
          !canHotelSleep(s,t,id)
        );
      }

    }else if(['bank-atm','bank-teller'].includes(station)){

      const bank=getBankState(s);
      const teller=station==='bank-teller';
      const open=!teller||isBankOpen(t.hour);

      el('p',teller?'창구 영업시간 09:00 ~ 16:00':'ATM 24시간 이용 가능');
      el('h3','예금 잔액 '+money(bank.balance));

      for(const amount of [10000,50000,100000]){
        button(
          money(amount)+' 입금',
          ()=>act('bankDeposit',amount),
          !open||getMoney()<amount
        );

        button(
          money(amount)+' 출금',
          ()=>act('bankWithdraw',amount),
          !open||bank.balance<amount
        );
      }

      if(teller){
        el('h3','7일 적금');

        if(!bank.saving){
          el('p','매일 10,000원 · 7회 납입 · 만기 보너스 2%');

          button(
            '적금 가입',
            ()=>act('bankSavingOpen'),
            !open||getMoney()<10000
          );

        }else{
          const p=bank.saving;
          const matured=t.day>=p.openedDay+7;

          el('p','납입 '+p.payments+' / 7회');
          el('p','적금 원금 '+money(p.principal));
          el('p','만기일 DAY '+(p.openedDay+7));

          button(
            '오늘 적금 납입',
            ()=>act('bankSavingPay'),
            !open||matured||p.lastPaidDay>=t.day||
            p.payments>=7||getMoney()<10000
          );

          button(
            matured
              ?'만기 해지 · '+money(p.principal+getSavingInterest(p,t.day))
              :'중도 해지 · 원금만 반환',
            ()=>act('bankSavingClose'),
            !open
          );
        }
      }

      const names={
        bankDeposit:'입금',
        bankWithdraw:'출금',
        bankSavingOpen:'적금 가입',
        bankSavingPay:'적금 납입',
        bankSavingClose:'적금 해지'
      };

      el('h3','최근 거래 내역');

      for(const r of bank.history.slice(-5).reverse()){
        el('p','DAY '+r.day+' · '+names[r.action]+' · '+money(r.amount));
      }

    }else if(station==='restaurant-seat'){

      const seat=getRestaurantSeating();

      if(seat?.seated){
        el('p','현재 테이블에 앉아 있습니다.');

        if(seat.meal&&!seat.meal.finished){
          el('p','주문한 음식을 먹고 있습니다.');
        }

        button('일어나기',()=>act('restaurantStand'));

      }else{
        el('p',seat?.pending
          ?'앉으면 주문한 음식의 식사 연출이 시작됩니다.'
          :'잠시 앉아서 휴식할 수 있습니다.');

        button('의자에 앉기',()=>act('restaurantSit'));
      }

    }else if(station==='restaurant'){

      const open=isRestaurantOpen(t.hour,t.minute??0);

      el('p','영업시간 07:00 ~ 22:00');
      el('p','음식을 주문한 뒤 빈 테이블에 앉아 보세요.');
      el('p',open?'어서 오세요. 메뉴를 선택해 주세요.':'현재 영업시간이 아닙니다.');

      for(const i of RESTAURANT_MENU){
        button(
          i.name+' · '+money(i.price),
          ()=>act('dine',i.id),
          !open||getMoney()<i.price
        );

        el('small','체력 +'+i.energy+' · 피로도 '+i.fatigue);
      }

    }else if(station==='fridge'){

      for(const i of MARKET_FOOD){

        button(
          i.name+' 먹기 · '+getStockCount(s,i.id)+'개',
          ()=>act('eat',i.id),
          !getStockCount(s,i.id)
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

    paintMainStory(s,t);
    paintCityActivities(s,t);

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

  function openInventory(){
    if(dialog.open||!canOpen())return false;

    station='inventory';
    feedback='';

    onOpen();
    paint();
    dialog.showModal();

    return true;
  }

  inventoryTrigger.onclick=openInventory;
  trigger.onclick=open;

  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    close();
  });

  window.addEventListener('keydown',e=>{

    if(!dialog.open){
      const editable=e.target?.closest?.(
        'input,textarea,select,[contenteditable="true"]'
      );

      if(!editable&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&
         !e.repeat&&e.code==='KeyI'&&openInventory()){
        e.preventDefault();
        e.stopImmediatePropagation();
      }

      return;
    }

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

      const available=canOpen();

      inventoryTrigger.hidden=!available||dialog.open;

      const s=available?getStation():null;

      trigger.hidden=
        !s||s==='study'||dialog.open;

      if(!trigger.hidden){

        const department=s==='market'?getDepartment():null;

        const text=(
          MARKET_DEPARTMENT_NAMES[department]||
          STATION_NAMES[s]
        )+' [E]';

        if(trigger.textContent!==text){
          trigger.textContent=text;
        }
      }
    }
  };
}