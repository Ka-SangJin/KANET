
import {
  isCommunityMap,getCommunityStation,
  normalizeCommunity,performCommunityAction,getCommunityState,communityWeek,isCommunityOpen
} from './community.mjs';

import {
  normalizeHotel,getHotelStation,performHotelAction
} from './hotel.mjs';
import {
  normalizeBank,getFinanceStation,performBankAction
} from './finance.mjs';
import {getRestaurantStation,purchaseRestaurantMeal} from './restaurant.mjs';
import {isShopMap,getShopStation,getMarketDepartment} from './shop-world.mjs';
import {
  HOME_FURNITURE,
  checkHomeCollision,
  isNearHomeBed
} from './home.mjs';

import {CITY_BUILDINGS} from './city-world.mjs';
import {checkOutsideCollision} from './outside.mjs';
import {applyTransaction} from './economy-system.mjs';
import {
  normalizeMainStory,performStoryAdvance
} from './main-story.mjs';
import {
  CITY_RESEARCH_STATION_NAMES,
  getCityResearchStation,normalizeCityActivities,
  getCityDiscountPrice,performCityActivity
} from './city-activity-system.mjs';

const catalog=rows=>Object.freeze(
  rows.map(row=>Object.freeze(row))
);

export const FOOD=catalog([
  {id:'meal',name:'도시락',price:4500,action:'meal'},
  {id:'snack',name:'간식',price:1500,action:'snack'}
]);


export const MARKET_DEPARTMENT_NAMES=Object.freeze({
  meals:'도시락 및 간편식',
  drinks:'음료',
  fresh:'신선식품',
  snacks:'과자 및 간식',
  pantry:'일반식품'
});

export const MARKET_FOOD=catalog([
  {...FOOD[0],department:'meals'},
  {...FOOD[1],department:'snacks'},

  {id:'sandwich',name:'샌드위치',price:3200,
   department:'meals',action:'market_sandwich'},

  {id:'kimbap',name:'김밥',price:3000,
   department:'meals',action:'market_kimbap'},

  {id:'salad',name:'샐러드',price:4200,
   department:'fresh',action:'market_salad'},

  {id:'yogurt',name:'요거트',price:1800,
   department:'fresh',action:'market_yogurt'},

  {id:'water',name:'생수',price:900,
   department:'drinks',action:'market_water'},

  {id:'milk',name:'우유',price:1600,
   department:'drinks',action:'market_milk'},

  {id:'juice',name:'과일주스',price:2200,
   department:'drinks',action:'market_juice'},

  {id:'coffee',name:'캔커피',price:1800,
   department:'drinks',action:'market_coffee'},

  {id:'chips',name:'감자칩',price:1700,
   department:'snacks',action:'market_chips'},

  {id:'bread',name:'크림빵',price:2300,
   department:'pantry',action:'market_bread'}
]);

export {getMarketDepartment};

export function getStockCount(state,id){
  return Number.isInteger(state?.stock?.[id])
    ?state.stock[id]:0;
}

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


const MAX_RECEIPTS=20;

const SHOP_PRODUCTS=Object.freeze([
  ...MARKET_FOOD.map(i=>({...i,category:'groceries',shop:'market',station:'market'})),
  ...OUTFITS.filter(i=>i.price>0)
    .map(i=>({...i,category:'clothing',shop:'shops',station:'clothing'})),
  ...FURNITURE.map(i=>({...i,category:'furniture',shop:'shops',station:'furniture'}))
].map(Object.freeze));

export const getShopProduct=id=>
  SHOP_PRODUCTS.find(i=>i.id===id)??null;

export function getShopProducts(station,department=null){
  return SHOP_PRODUCTS.filter(i=>{
    if(i.station!==station)return false;

    if(station!=='market')return true;

    if(department==='all')return true;

    if(department===null)
      return FOOD.some(food=>food.id===i.id);

    return i.department===department;
  });
}

export function getShoppingShop(station){
  if(['market','market-checkout'].includes(station))
    return 'market';

  if(['shops','clothing','furniture',
      'clothing-checkout','furniture-checkout'].includes(station))
    return 'shops';

  return null;
}

export function isCheckoutStation(station){
  return [
    'market-checkout',
    'clothing-checkout',
    'furniture-checkout'
  ].includes(station);
}

function emptyShopping(){
  return {
    version:1,
    carts:{market:[],shops:[]},
    receipts:[]
  };
}

function validLines(lines,shop,receipt=false){
  if(!Array.isArray(lines)||lines.length>16)
    return false;

  if(new Set(lines.map(i=>i?.id)).size!==lines.length)
    return false;

  return lines.every(line=>{
    const item=getShopProduct(line?.id);

    return item&&item.shop===shop&&
      Number.isInteger(line.qty)&&line.qty>=1&&
      line.qty<=(item.category==='groceries'?99:1)&&
      (!receipt||(
        Number.isSafeInteger(line.unitPrice)&&
        line.unitPrice>0&&line.unitPrice<=1000000000
      ));
  });
}

function normalizeShopping(value){
  if(value?.version!==1||
     !validLines(value.carts?.market,'market')||
     !validLines(value.carts?.shops,'shops')||
     !Array.isArray(value.receipts)||
     value.receipts.length>MAX_RECEIPTS)
    return null;

  for(const receipt of value.receipts){
    if(!receipt||
       !['market','shops'].includes(receipt.shop)||
       !validDay(receipt.day)||
       !validLines(receipt.lines,receipt.shop,true)||
       !receipt.lines.length||
       !Number.isSafeInteger(receipt.balance)||
       receipt.balance<0||
       !Number.isSafeInteger(receipt.total)||
       receipt.total!==receipt.lines.reduce(
         (n,i)=>n+i.unitPrice*i.qty,0
       ))
      return null;
  }

  return clone({
    version:1,
    carts:{
      market:value.carts.market.map(i=>({id:i.id,qty:i.qty})),
      shops:value.carts.shops.map(i=>({id:i.id,qty:i.qty}))
    },
    receipts:value.receipts.map(r=>({
      shop:r.shop,day:r.day,total:r.total,balance:r.balance,
      lines:r.lines.map(i=>({
        id:i.id,qty:i.qty,unitPrice:i.unitPrice
      }))
    }))
  });
}

export function getShoppingState(state){
  return normalizeShopping(state?.shopping)||emptyShopping();
}

export function getShopPrice(state,item,day){
  return getCityDiscountPrice(state,item,day);
}

export function getCartTotal(state,shop,day){
  const data=getShoppingState(state);

  return (data.carts[shop]||[]).reduce(
    (sum,line)=>sum+getShopPrice(
      state,getShopProduct(line.id),day
    )*line.qty,0
  );
}

export const CITY_PASSPORT_PLANS=catalog([
  {
    id:'culture',
    title:'문화 탐방 주간',
    stamp:'문화 탐험가',
    activities:Object.freeze(['seminar','expo','gallery'])
  },
  {
    id:'daily-life',
    title:'도시 생활 주간',
    stamp:'도시 생활가',
    activities:Object.freeze(['market','rest','gallery'])
  },
  {
    id:'career',
    title:'자기계발 주간',
    stamp:'성장하는 시민',
    activities:Object.freeze(['seminar','bank','expo'])
  },
  {
    id:'neighborhood',
    title:'우리 동네 탐방 주간',
    stamp:'우리 동네 탐험가',
    activities:Object.freeze(['market','bank','gallery'])
  }
]);

const PASSPORT_ACTIVITIES=Object.freeze({
  seminar:Object.freeze({
    label:'IT 기술 세미나 완료',
    location:'문화센터'
  }),
  expo:Object.freeze({
    label:'기술 전시 관람',
    location:'문화센터'
  }),
  gallery:Object.freeze({
    label:'갤러리 작품 감상',
    location:'CITY GALLERY'
  }),
  rest:Object.freeze({
    label:'문화센터 휴식',
    location:'문화센터 휴식 공간'
  }),
  market:Object.freeze({
    label:'상품 구매 및 계산대 결제',
    location:'URBAN MARKET'
  }),
  bank:Object.freeze({
    label:'은행 또는 ATM 이용',
    location:'은행'
  })
});

const PASSPORT_HISTORY_LIMIT=24;

function emptyCityPassport(){
  return {
    version:1,
    total:0,
    lastWeek:-1,
    collected:[],
    recent:[]
  };
}

export function normalizeCityPassport(data){
  if(data?.version!==1||
     !Number.isSafeInteger(data.total)||
     data.total<0||
     !Number.isSafeInteger(data.lastWeek)||
     data.lastWeek<-1||
     data.lastWeek>1428571||
     !validList(
       data.collected,
       CITY_PASSPORT_PLANS.map(p=>p.id)
     )||
     !Array.isArray(data.recent)||
     data.recent.length!==Math.min(
       data.total,PASSPORT_HISTORY_LIMIT
     )||
     data.collected.length>data.total){
    return null;
  }

  if(data.total===0){
    if(data.lastWeek!==-1||data.collected.length){
      return null;
    }
  }else{
    if(data.total>data.lastWeek+1||
       !data.collected.length||
       data.recent.at(-1)?.week!==data.lastWeek){
      return null;
    }
  }

  let previous=-1;

  for(const entry of data.recent){
    if(!entry||
       !Number.isSafeInteger(entry.week)||
       entry.week<=previous||
       !validDay(entry.day)||
       communityWeek(entry.day)!==entry.week||
       CITY_PASSPORT_PLANS[
         entry.week%CITY_PASSPORT_PLANS.length
       ]?.id!==entry.plan||
       !data.collected.includes(entry.plan)){
      return null;
    }

    previous=entry.week;
  }

  return clone({
    version:1,
    total:data.total,
    lastWeek:data.lastWeek,
    collected:[...data.collected],
    recent:data.recent.map(r=>({
      week:r.week,
      day:r.day,
      plan:r.plan
    }))
  });
}

export function getCityPassport(state){
  return normalizeCityPassport(state?.passport)||
    emptyCityPassport();
}

export function getCityPassportProgress(state,day){
  if(!validDay(day))return null;

  const week=communityWeek(day);

  const plan=CITY_PASSPORT_PLANS[
    week%CITY_PASSPORT_PLANS.length
  ];

  const passport=getCityPassport(state);
  const community=getCommunityState(state);
  const shopping=getShoppingState(state);
  const bank=normalizeBank(state?.bank);

  const thisWeek=d=>
    validDay(d)&&d<=day&&communityWeek(d)===week;

  const claimed=passport.recent.some(
    entry=>entry.week===week
  );

  const evidence={
    seminar:community.seminarWeek===week,
    expo:community.expoWeek===week,
    gallery:thisWeek(community.lastGalleryDay),
    rest:thisWeek(community.lastRestDay),
    market:shopping.receipts.some(
      r=>r.shop==='market'&&thisWeek(r.day)
    ),
    bank:(bank?.history??[]).some(
      r=>thisWeek(r.day)&&[
        'bankDeposit','bankWithdraw',
        'bankSavingOpen','bankSavingPay','bankSavingClose'
      ].includes(r.action)
    )
  };

  const activities=plan.activities.map(id=>({
    id,
    ...PASSPORT_ACTIVITIES[id],
    completed:claimed||Boolean(evidence[id])
  }));

  const completed=activities.filter(a=>a.completed).length;

  return {
    week,
    plan,
    activities,
    completed,
    total:activities.length,
    claimed,
    claimable:
      completed===activities.length&&
      passport.lastWeek<week,
    passport
  };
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
      !MARKET_FOOD.every(i=>
        s.stock?.[i.id]===undefined||
        (
          Number.isInteger(s.stock[i.id])&&
          s.stock[i.id]>=0&&
          s.stock[i.id]<=99
        )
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

    const hotel=normalizeHotel(s.hotel);

    if(s.hotel!==undefined&&!hotel)
      return false;

    const bank=normalizeBank(s.bank);

    if(s.bank!==undefined&&!bank)
      return false;

    state=clone({
      version:1,
      stock:Object.fromEntries(
        MARKET_FOOD
          .filter(i=>
            FOOD.some(f=>f.id===i.id)||
            getStockCount(s,i.id)>0
          )
          .map(i=>[i.id,getStockCount(s,i.id)])
      ),
      outfits:s.outfits,
      outfit:s.outfit,
      owned:s.owned,
      decor:s.decor,
      startDay:s.startDay,
      paidWeeks:s.paidWeeks
    });

    const shopping=normalizeShopping(s.shopping);

    if(shopping)
      state.shopping=shopping;

    if(bank)state.bank=bank;
    if(hotel)state.hotel=hotel;

    const community=normalizeCommunity(s.community);

    if(community)state.community=community;

    const passport=normalizeCityPassport(s.passport);

    if(passport)state.passport=passport;

    const cityActivities=normalizeCityActivities(s.cityActivities);

    if(cityActivities)state.cityActivities=cityActivities;

    const mainStory=normalizeMainStory(s.mainStory);

    if(mainStory)state.mainStory=mainStory;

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
  ...CITY_RESEARCH_STATION_NAMES,
  'plaza-info':'문화센터 안내 데스크',
  'plaza-seminar':'IT 기술 세미나',
  'plaza-expo':'기술 전시 부스',
  'plaza-rest':'문화센터 휴식 공간',
  'gallery-city':'도시의 연결',
  'gallery-forest':'고요한 숲',
  'gallery-ocean':'푸른 수평선',
  'gallery-career':'나의 경력 전시',
  'hotel-reception':'호텔 프런트',
  'hotel-bed':'호텔 침대',
  'bank-atm':'은행 ATM',
  'bank-teller':'은행 창구',
  'restaurant-seat':'식당 테이블',
  restaurant:'KANET BISTRO 식사 주문',
  study:'가정용 컴퓨터',
  fridge:'냉장고',
  wardrobe:'옷장',
  decor:'인테리어',
  bills:'생활비 관리',
  market:'URBAN MARKET',
  shops:'LIVING AVENUE',
  clothing:'의류 진열대',
  furniture:'가구 진열대',
  'market-checkout':'편의점 계산대',
  'clothing-checkout':'의류점 계산대',
  'furniture-checkout':'가구점 계산대'
});

export function getLifeStation(mapId,player,{allowOutdoor=true}={}){
  const researchStation=getCityResearchStation(mapId,player);

  if(researchStation)return researchStation;

  if(isCommunityMap(mapId))
    return getCommunityStation(mapId,player);
  if(['hotel','hotel-room'].includes(mapId))
    return getHotelStation(mapId,player);

  if(mapId==='finance')return getFinanceStation(player);
  if(mapId==='restaurant')return getRestaurantStation(player);
  if(isShopMap(mapId))return getShopStation(mapId,player);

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
    allowOutdoor&&mapId==='outside'&&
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
    ['market','market-checkout'].includes(id)
      ?hour>=8&&hour<23
      :['shops','clothing','furniture','clothing-checkout','furniture-checkout'].includes(id)
        ?hour>=10&&hour<20
        :false
  );
}

function claimCityPassport({
  mapId,player,time,lifeStore,save
}){
  const fail=reason=>({success:false,reason});

  if(mapId!=='plaza'||
     getCommunityStation(mapId,player)!=='plaza-info'){
    return fail('wrong-location');
  }

  if(!validDay(time?.day)||
     !Number.isInteger(time.hour)||
     time.hour<0||time.hour>23||
     typeof save!=='function'){
    return fail('invalid-state');
  }

  if(!isCommunityOpen('plaza',time.hour)){
    return fail('closed');
  }

  const before=lifeStore.serialize();

  const report=getCityPassportProgress(before,time.day);

  if(report.passport.lastWeek>=report.week){
    return fail('passport-already-claimed');
  }

  if(!report.claimable){
    return fail('passport-incomplete');
  }

  const passport=report.passport;

  passport.total++;
  passport.lastWeek=report.week;

  if(!passport.collected.includes(report.plan.id)){
    passport.collected.push(report.plan.id);
  }

  passport.recent.push({
    week:report.week,
    day:time.day,
    plan:report.plan.id
  });

  passport.recent=passport.recent.slice(
    -PASSPORT_HISTORY_LIMIT
  );

  try{
    if(!normalizeCityPassport(passport)||
       !lifeStore.restore({...before,passport})){
      throw Error('Invalid passport state');
    }

    if(save()!==true){
      throw Error('Passport save failed');
    }

    return {
      success:true,
      passportAwarded:report.plan.stamp,
      totalStamps:passport.total
    };
  }
  catch{
    lifeStore.restore(before);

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

export function performLifeAction({
  action,id,mapId,player,time,lifeStore,
  career,economyStore,conditionStore,save,allowOutdoor=true,storage,affinityStore
}){

  const fail=reason=>({success:false,reason});


  if(action==='cityStoryAdvance'){
    return performStoryAdvance({
      id,
      station:getLifeStation(mapId,player,{allowOutdoor:false}),
      time,lifeStore,storage,save
    });
  }

  if(['cityEvent','cityErrandStart','cityErrandStep'].includes(action)){
    return performCityActivity({
      action,id,
      station:getLifeStation(mapId,player,{allowOutdoor:false}),
      time,lifeStore,affinityStore,save
    });
  }

  if(action==='claimCityPassport'){
    return claimCityPassport({
      mapId,player,time,lifeStore,save
    });
  }

  if([
    'communitySeminar','communityExpo',
    'communityRest','communityView'
  ].includes(action)){
    return performCommunityAction({
      action,id,mapId,player,time,lifeStore,
      career,conditionStore,save,storage
    });
  }

  if(['cartAdd','cartRemove','cartAddMany','cartRemoveMany','cartClear','checkout'].includes(action)){
    return performShoppingAction({
      action,id,mapId,player,time,lifeStore,
      career,economyStore,save
    });
  }

  if([
    'bankDeposit','bankWithdraw',
    'bankSavingOpen','bankSavingPay','bankSavingClose'
  ].includes(action)){
    return performBankAction({
      action,id,mapId,player,time,
      lifeStore,career,economyStore,save
    });
  }

  if(['hotelBook','hotelCheckout','hotelSleep'].includes(action)){
    return performHotelAction({
      action,id,mapId,player,time,
      lifeStore,career,economyStore,conditionStore,save
    });
  }

  if(action==='dine'){
    return purchaseRestaurantMeal({
      id,mapId,player,time,career,
      economyStore,conditionStore,save
    });
  }

  const station=getLifeStation(mapId,player,{allowOutdoor});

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

    !(
      station===required[action]||
      (action==='buyOutfit'&&station==='clothing')||
      (action==='buyFurniture'&&station==='furniture')
    )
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


  if(!allowOutdoor&&isShopMap(mapId)&&action.startsWith('buy'))
    return fail('checkout-required');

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

    const item=find(MARKET_FOOD,id);

    if(!item) return fail('unknown-item');

    if(action==='buyFood'){

      if(getStockCount(next,id)>=99){
        return fail('stock-full');
      }

      next.stock[id]=getStockCount(next,id)+1;

      price=item.price;
      category='groceries';
      description=item.name+' 구매';

    }else{

      if(getStockCount(next,id)===0){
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

// ========================================
// STEP 169 - ATOMIC CHECKOUT
// ========================================

export function performShoppingAction({
  action,id,mapId,player,time,lifeStore,
  career,economyStore,save
}){
  const fail=reason=>({success:false,reason});

  if(!isShopMap(mapId))
    return fail('wrong-location');

  const station=getShopStation(mapId,player);
  const shop=getShoppingShop(station);

  if(shop!==mapId)
    return fail('wrong-location');

  if(!validDay(time?.day)||
     !Number.isInteger(time.hour)||
     time.hour<0||time.hour>23||
     !Number.isSafeInteger(career?.money)||
     career.money<0||typeof save!=='function')
    return fail('invalid-state');

  if(['cartAdd','cartAddMany','checkout'].includes(action)&&
     !isShopOpen(station,time.hour))
    return fail('closed');

  if(action==='checkout'&&!isCheckoutStation(station))
    return fail('checkout-required');

  const before=lifeStore.serialize();
  const previousEconomy=economyStore.serialize();
  const previousMoney=career.money;

  const next=clone(before);
  const shopping=getShoppingState(before);
  const cart=shopping.carts[shop];


  let quantity=1;

  if(action==='cartAddMany'||action==='cartRemoveMany'){
    if(
      !id||
      typeof id.id!=='string'||
      !Number.isInteger(id.qty)||
      id.qty<1||
      id.qty>20
    )return fail('invalid-quantity');

    quantity=id.qty;
    id=id.id;
  }

  let receipt=null;

  if(action==='cartAdd'||action==='cartAddMany'){
    const item=getShopProduct(id);

    if(!item||item.shop!==shop)
      return fail('unknown-item');

    if(item.station!==station)
      return fail('wrong-location');


    // New products must be collected from their actual department.
    // The original single-item API remains supported.
    if(shop==='market'&&(
      action==='cartAddMany'||
      !FOOD.some(i=>i.id===id)
    )){
      if(getMarketDepartment(mapId,player)!==item.department)
        return fail('wrong-location');
    }

    if(item.category!=='groceries'&&quantity!==1)
      return fail('invalid-quantity');

    const line=cart.find(i=>i.id===id);

    if(item.category==='groceries'){
      if(getStockCount(next,id)+(line?.qty||0)+quantity>99)
        return fail('stock-full');
    }else{
      const owned=item.category==='clothing'
        ?next.outfits:next.owned;

      if(owned.includes(id)||line)
        return fail('already-owned');
    }

    if(line)line.qty+=quantity;
    else cart.push({id,qty:quantity});

  }else if(action==='cartRemove'||action==='cartRemoveMany'){
    const line=cart.find(i=>i.id===id);

    if(!line)return fail('unknown-item');

    if(quantity>line.qty)
      return fail('invalid-quantity');

    line.qty-=quantity;

    if(line.qty===0)
      shopping.carts[shop]=cart.filter(i=>i.qty>0);

  }else if(action==='cartClear'){
    shopping.carts[shop]=[];

  }else if(action==='checkout'){
    if(!cart.length)
      return fail('empty-cart');

    const total=getCartTotal(before,shop,time.day);

    if(total>previousMoney)
      return fail('insufficient-money');

    for(const line of cart){
      const item=getShopProduct(line.id);

      if(item.category==='groceries'){
        if(getStockCount(next,item.id)+line.qty>99)
          return fail('stock-full');

        next.stock[item.id]=getStockCount(next,item.id)+line.qty;

      }else{
        const owned=item.category==='clothing'
          ?next.outfits:next.owned;

        if(owned.includes(item.id))
          return fail('already-owned');

        owned.push(item.id);
      }
    }

    receipt={
      shop,day:time.day,
      total,
      balance:previousMoney-total,
      lines:cart.map(line=>({
        id:line.id,
        qty:line.qty,
        unitPrice:getShopPrice(before,getShopProduct(line.id),time.day)
      }))
    };

    shopping.receipts.push(receipt);

    shopping.receipts=shopping.receipts.slice(-MAX_RECEIPTS);

    shopping.carts[shop]=[];

  }else{
    return fail('unknown-action');
  }

  if(next.startDay===null)
    next.startDay=time.day;

  next.shopping=shopping;

  try{
    if(!lifeStore.restore(next))
      throw Error('Life restore failed');

    if(receipt){
      // Separate categories preserve the existing economy reports,
      // while the entire checkout is committed as one operation.
      const groups=new Map();

      for(const line of receipt.lines){
        const item=getShopProduct(line.id);

        const group=groups.get(item.category)||{
          amount:0,names:[]
        };

        group.amount+=line.qty*line.unitPrice;
        group.names.push(item.name+' x'+line.qty);

        groups.set(item.category,group);
      }

      for(const [category,group] of groups){
        const result=applyTransaction({
          career,economyStore,category,
          type:'expense',
          amount:group.amount,
          day:time.day,
          description:group.names.join(', '),
          save:()=>true
        });

        if(!result.success)
          throw Error('Transaction failed');
      }
    }

    if(save()!==true)
      throw Error('Save failed');

    return {
      success:true,
      balance:career.money,
      receipt
    };

  }catch{
    lifeStore.restore(before);
    economyStore.restore(previousEconomy);

    career.money=previousMoney;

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
