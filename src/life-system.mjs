import {
  HOME_FURNITURE,
  checkHomeCollision,
  isNearHomeBed
} from './home.mjs';

import {CITY_BUILDINGS} from './city-world.mjs';
import {checkOutsideCollision} from './outside.mjs';
import {applyTransaction} from './economy-system.mjs';

const catalog=rows=>Object.freeze(
  rows.map(row=>Object.freeze(row))
);

export const FOOD=catalog([
  {id:'meal',name:'도시락',price:4500,action:'meal'},
  {id:'snack',name:'간식',price:1500,action:'snack'}
]);

export const OUTFITS=catalog([
  {id:'original',name:'기본 의상',price:0},
  {
    id:'casual',name:'캐주얼',price:0,
    shirt:'#657e95',pants:'#393e4f'
  },
  {
    id:'formal',name:'출근복',price:28000,
    shirt:'#344e73',pants:'#252b3b'
  },
  {
    id:'sport',name:'스포츠웨어',price:18000,
    shirt:'#c77143',pants:'#374c52'
  }
]);

export const FURNITURE=catalog([
  {id:'bed',name:'프리미엄 침구',price:36000,color:'#826ca4'},
  {id:'sofa',name:'고급 소파',price:52000,color:'#b98473'},
  {id:'desk',name:'고급 모니터',price:68000,color:'#63bfaa'},
  {id:'rug',name:'디자인 러그',price:22000,color:'#bd9d60'}
]);

export const WEEKLY_BILL=14000;

const validDay=d=>
  Number.isSafeInteger(d)&&d>=1&&d<=10000000;

const find=(list,id)=>list.find(i=>i.id===id);

const clone=v=>JSON.parse(JSON.stringify(v));

const initial=()=>({
  version:1,
  stock:{meal:2,snack:2},
  outfit:'original',
  outfits:['original','casual'],
  owned:[],
  decor:[],
  startDay:null,
  paidWeeks:0
});

function validList(list,allowed){
  return Array.isArray(list)&&
    new Set(list).size===list.length&&
    list.every(id=>allowed.includes(id));
}

export function createLifeStore(){

  let state=initial();

  function restore(s){

    state=initial();

    if(
      s?.version!==1||
      !FOOD.every(i=>
        Number.isInteger(s.stock?.[i.id])&&
        s.stock[i.id]>=0&&
        s.stock[i.id]<=99
      )||
      !validList(s.outfits,OUTFITS.map(i=>i.id))||
      !s.outfits.includes('original')||
      !s.outfits.includes('casual')||
      !s.outfits.includes(s.outfit)||
      !validList(s.owned,FURNITURE.map(i=>i.id))||
      !validList(s.decor,s.owned)||
      !(s.startDay===null||validDay(s.startDay))||
      !Number.isSafeInteger(s.paidWeeks)||
      s.paidWeeks<0||
      s.paidWeeks>1428571||
      (s.startDay===null&&s.paidWeeks!==0)
    ) return false;

    state=clone({
      version:1,
      stock:{
        meal:s.stock.meal,
        snack:s.stock.snack
      },
      outfits:s.outfits,
      outfit:s.outfit,
      owned:s.owned,
      decor:s.decor,
      startDay:s.startDay,
      paidWeeks:s.paidWeeks
    });

    return true;
  }

  return Object.freeze({

    serialize:()=>clone(state),

    restore,

    reset(){
      state=initial();
    },

    start(day){
      if(state.startDay===null&&validDay(day)){
        state.startDay=day;
      }
    }

  });
}

export function billDue(state,day){

  if(!validDay(day)||!validDay(state.startDay)){
    return 0;
  }

  return Math.max(
    0,
    Math.floor((day-state.startDay)/7)-state.paidWeeks
  )*WEEKLY_BILL;
}

export function getLifeAvatar(avatar,state){

  const outfit=find(OUTFITS,state.outfit);

  return outfit?.shirt&&avatar
    ?{
      ...avatar,
      shirt:outfit.shirt,
      pants:outfit.pants
    }
    :avatar;
}

export function getHomeDecor(state){

  return Object.fromEntries(
    FURNITURE
      .filter(i=>state.decor.includes(i.id))
      .map(i=>[i.id,i.color])
  );
}

const HOME_STATIONS=Object.freeze({
  desk:'study',
  fridge:'fridge',
  wardrobe:'wardrobe',
  'coffee-table':'decor',
  'dining-table':'bills'
});

export const STATION_NAMES=Object.freeze({
  study:'가정용 컴퓨터',
  fridge:'냉장고',
  wardrobe:'옷장',
  decor:'인테리어',
  bills:'생활비 관리',
  market:'URBAN MARKET',
  shops:'LIVING AVENUE'
});

export function getLifeStation(mapId,player){

  if(
    !Number.isFinite(player?.x)||
    !Number.isFinite(player?.y)
  ) return null;

  const x=player.x+16;
  const y=player.y+44;

  if(mapId==='home'){

    if(
      checkHomeCollision(player.x,player.y)||
      isNearHomeBed(mapId,player)
    ) return null;

    return HOME_FURNITURE
      .filter(o=>Object.hasOwn(HOME_STATIONS,o.id))
      .map(o=>({
        id:HOME_STATIONS[o.id],
        d:Math.hypot(
          x-Math.max(o.x,Math.min(x,o.x+o.width)),
          y-Math.max(o.y,Math.min(y,o.y+o.height))
        )
      }))
      .filter(o=>o.d<=30)
      .sort((a,b)=>a.d-b.d)[0]?.id??null;
  }

  if(
    mapId==='outside'&&
    !checkOutsideCollision(player.x,player.y)
  ){

    return CITY_BUILDINGS
      .filter(b=>['market','shops'].includes(b.id))
      .find(b=>
        Math.abs(x-(b.x+b.width/2))<=40&&
        y>=b.y+b.height&&
        y<=b.y+b.height+42
      )?.id??null;
  }

  return null;
}

export function isShopOpen(id,hour){

  return Number.isFinite(hour)&&(
    id==='market'
      ?hour>=8&&hour<23
      :id==='shops'
        ?hour>=10&&hour<20
        :false
  );
}

export function performLifeAction({
  action,id,mapId,player,time,lifeStore,
  career,economyStore,conditionStore,save
}){

  const fail=reason=>({success:false,reason});

  const station=getLifeStation(mapId,player);

  const required={
    buyFood:'market',
    eat:'fridge',
    buyOutfit:'shops',
    wear:'wardrobe',
    buyFurniture:'shops',
    decorate:'decor',
    payBill:'bills'
  };

  if(
    !Object.hasOwn(required,action)||
    station!==required[action]
  ) return fail('wrong-location');

  if(
    !validDay(time?.day)||
    !Number.isInteger(time.hour)||
    time.hour<0||
    time.hour>23||
    !Number.isSafeInteger(career.money)||
    career.money<0||
    typeof save!=='function'
  ) return fail('invalid-state');

  if(
    action.startsWith('buy')&&
    !isShopOpen(station,time.hour)
  ) return fail('closed');

  const before=lifeStore.serialize();
  const next=clone(before);

  if(next.startDay===null){
    next.startDay=time.day;
  }

  const condition=conditionStore.serialize();
  const economy=economyStore.serialize();
  const money=career.money;

  let price=0;
  let category='';
  let description='';
  let effect=null;

  if(action==='buyFood'||action==='eat'){

    const item=find(FOOD,id);

    if(!item) return fail('unknown-item');

    if(action==='buyFood'){

      if(next.stock[id]>=99){
        return fail('stock-full');
      }

      next.stock[id]++;

      price=item.price;
      category='groceries';
      description=item.name+' 구매';

    }else{

      if(next.stock[id]===0){
        return fail('no-stock');
      }

      if(condition.energy>=100&&condition.fatigue<=0){
        return fail('fully-restored');
      }

      next.stock[id]--;
      effect=item.action;
    }

  }else if(action==='wear'||action==='buyOutfit'){

    const item=find(OUTFITS,id);

    if(!item) return fail('unknown-item');

    if(action==='buyOutfit'){

      if(next.outfits.includes(id)){
        return fail('already-owned');
      }

      next.outfits.push(id);

      price=item.price;
      category='clothing';
      description=item.name+' 구매';

    }else{

      if(!next.outfits.includes(id)){
        return fail('not-owned');
      }

      if(next.outfit===id){
        return fail('unchanged');
      }

      next.outfit=id;
    }

  }else if(
    action==='decorate'||action==='buyFurniture'
  ){

    const item=find(FURNITURE,id);

    if(!item) return fail('unknown-item');

    if(action==='buyFurniture'){

      if(next.owned.includes(id)){
        return fail('already-owned');
      }

      next.owned.push(id);

      price=item.price;
      category='furniture';
      description=item.name+' 구매';

    }else{

      if(!next.owned.includes(id)){
        return fail('not-owned');
      }

      next.decor=next.decor.includes(id)
        ?next.decor.filter(v=>v!==id)
        :[...next.decor,id];
    }

  }else{

    price=billDue(next,time.day);

    if(!price) return fail('no-bill');

    next.paidWeeks+=price/WEEKLY_BILL;

    category='living';
    description='주간 주거 관리비';
  }

  if(price>money){
    return fail('insufficient-money');
  }

  try{

    if(!lifeStore.restore(next)){
      throw Error('Invalid life state');
    }

    if(effect&&!conditionStore.apply(effect)){
      throw Error('Condition failed');
    }

    if(price){

      const result=applyTransaction({
        career,
        economyStore,
        type:'expense',
        category,
        amount:price,
        day:time.day,
        description,
        save:()=>true
      });

      if(!result.success){
        throw Error(result.reason);
      }
    }

    if(save()!==true){
      throw Error('Save failed');
    }

    return {
      success:true,
      balance:career.money
    };

  }catch{

    lifeStore.restore(before);
    conditionStore.restore(condition);
    economyStore.restore(economy);

    career.money=money;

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