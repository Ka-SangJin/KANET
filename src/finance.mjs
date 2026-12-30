import {CITY_BUILDINGS} from './city-world.mjs';
import {drawCharacter,avatars} from './character.mjs';
import {drawCompanyFloor} from './office-expansion.mjs';
import {applyTransaction} from './economy-system.mjs';

const freeze=a=>Object.freeze(a.map(Object.freeze));
const validMoney=n=>Number.isSafeInteger(n)&&n>=0;
const validDay=n=>Number.isSafeInteger(n)&&n>=1&&n<=10000000;

export const FINANCE_SPAWN=Object.freeze({
  x:304,y:236,direction:'up'
});

const building=CITY_BUILDINGS.find(b=>b.id==='finance');

export const FINANCE_OUTSIDE_DOOR=Object.freeze({
  id:'outside-finance',
  mapId:'outside',
  destination:'finance',
  x:building.x+building.width/2-24,
  y:building.y+building.height-32,
  width:48,height:32,
  interactionX:building.x+building.width/2,
  interactionY:building.y+building.height,
  range:42
});

export const FINANCE_DOORS=freeze([
  {
    id:'finance-outside',
    mapId:'finance',destination:'outside',
    x:288,y:320,width:64,height:20,
    interactionX:320,interactionY:326,
    range:42
  }
]);

export function getFinanceReturnSpawn(blocked=()=>false){
  for(const dy of [20,16,24,28,32]){
    for(const dx of [0,-8,8,-16,16]){
      const x=Math.round(building.x+building.width/2-16+dx);
      const y=Math.round(building.y+building.height+dy-44);

      if(!blocked(x,y))
        return {x,y,direction:'down'};
    }
  }
  return null;
}

export const BANK_FIXTURES=freeze([
  {id:'counter',type:'counter',x:72,y:118,width:320,height:38},
  {id:'atm1',type:'atm',x:464,y:94,width:48,height:54},
  {id:'atm2',type:'atm',x:536,y:94,width:48,height:54},
  {id:'bench1',type:'sofa',x:66,y:226,width:112,height:30},
  {id:'bench2',type:'sofa',x:66,y:282,width:112,height:30},
  {id:'bench3',type:'sofa',x:440,y:244,width:112,height:30},
  {id:'plant1',type:'plant',x:44,y:68,width:24,height:24},
  {id:'plant2',type:'plant',x:568,y:298,width:24,height:24}
]);

export const BANK_STAFF=freeze([
  {name:'이서연',x:126,y:68,avatar:5},
  {name:'박준호',x:292,y:68,avatar:2}
]);

export function checkFinanceCollision(x,y){
  if(
    !Number.isFinite(x)||!Number.isFinite(y)||
    x<32||x+32>608||
    y<44||y+48>340
  )return true;

  const staff=BANK_STAFF.map(n=>({
    x:n.x+8,y:n.y+40,width:16,height:8
  }));

  return [...BANK_FIXTURES,...staff].some(o=>
    x+8<o.x+o.width&&x+24>o.x&&
    y+40<o.y+o.height&&y+48>o.y
  );
}

export function getFinanceStation(player){
  if(checkFinanceCollision(player?.x,player?.y))
    return null;

  const x=player.x+16;
  const y=player.y+44;

  for(const o of BANK_FIXTURES){
    if(!['counter','atm'].includes(o.type))
      continue;

    if(
      x>=o.x&&x<=o.x+o.width&&
      y>=o.y+o.height&&
      y<=o.y+o.height+28
    ){
      return o.type==='atm'?'bank-atm':'bank-teller';
    }
  }
  return null;
}

export function isBankOpen(hour){
  return Number.isInteger(hour)&&hour>=9&&hour<16;
}

export const BANK_INSTALLMENT=10000;
export const BANK_TERM=7;

const actions=[
  'bankDeposit','bankWithdraw',
  'bankSavingOpen','bankSavingPay','bankSavingClose'
];

const emptyBank=()=>({
  version:1,balance:0,saving:null,history:[]
});

export function normalizeBank(value){
  if(
    value?.version!==1||
    !validMoney(value.balance)||
    !Array.isArray(value.history)||
    value.history.length>24
  )return null;

  const p=value.saving;

  if(p!==null&&(
    !p||
    !validDay(p.openedDay)||
    !validDay(p.lastPaidDay)||
    p.lastPaidDay<p.openedDay||
    p.lastPaidDay>=p.openedDay+BANK_TERM||
    !Number.isInteger(p.payments)||
    p.payments<1||p.payments>BANK_TERM||
    p.payments>p.lastPaidDay-p.openedDay+1||
    p.principal!==p.payments*BANK_INSTALLMENT
  ))return null;

  if(!value.history.every(r=>
    r&&actions.includes(r.action)&&
    validDay(r.day)&&validMoney(r.amount)&&r.amount>0
  ))return null;

  return {
    version:1,
    balance:value.balance,
    saving:p?{
      openedDay:p.openedDay,
      lastPaidDay:p.lastPaidDay,
      payments:p.payments,
      principal:p.principal
    }:null,
    history:value.history.map(r=>({
      action:r.action,day:r.day,amount:r.amount
    }))
  };
}

export function getBankState(state){
  return normalizeBank(state?.bank)||emptyBank();
}

export function getSavingInterest(plan,day){
  if(
    !plan||
    plan.payments!==BANK_TERM||
    day<plan.openedDay+BANK_TERM
  )return 0;

  return Math.floor(plan.principal/50);
}

export function performBankAction({
  action,id,mapId,player,time,
  lifeStore,economyStore,career,save
}){
  const fail=reason=>({success:false,reason});

  if(!actions.includes(action))
    return fail('unknown-action');

  const station=getFinanceStation(player);

  if(mapId!=='finance'||!station)
    return fail('wrong-location');

  if(
    !validDay(time?.day)||
    !Number.isInteger(time.hour)||
    time.hour<0||time.hour>23||
    !validMoney(career?.money)||
    typeof save!=='function'
  )return fail('invalid-state');

  if(station==='bank-teller'&&!isBankOpen(time.hour))
    return fail('closed');

  if(action.startsWith('bankSaving')&&station!=='bank-teller')
    return fail('bank-teller-only');

  const before=lifeStore.serialize();

  if(before.bank!==undefined&&!normalizeBank(before.bank))
    return fail('invalid-state');

  const bank=getBankState(before);
  const previousMoney=career.money;
  const previousEconomy=economyStore.serialize();

  let cash=previousMoney;
  let interest=0;
  let amount=0;

  if(action==='bankDeposit'||action==='bankWithdraw'){
    if(![10000,50000,100000].includes(id))
      return fail('bank-invalid-amount');

    amount=id;

    if(action==='bankDeposit'){
      if(cash<amount)return fail('insufficient-money');

      cash-=amount;
      bank.balance+=amount;
    }else{
      if(bank.balance<amount)
        return fail('bank-balance');

      bank.balance-=amount;
      cash+=amount;
    }

  }else if(action==='bankSavingOpen'){
    if(bank.saving)return fail('bank-plan-exists');
    if(cash<BANK_INSTALLMENT)
      return fail('insufficient-money');

    amount=BANK_INSTALLMENT;
    cash-=amount;

    bank.saving={
      openedDay:time.day,
      lastPaidDay:time.day,
      payments:1,
      principal:amount
    };

  }else if(action==='bankSavingPay'){
    const p=bank.saving;

    if(!p)return fail('bank-no-plan');

    if(time.day>=p.openedDay+BANK_TERM)
      return fail('bank-matured');

    if(time.day<=p.lastPaidDay||p.payments>=BANK_TERM)
      return fail('bank-paid');

    if(cash<BANK_INSTALLMENT)
      return fail('insufficient-money');

    amount=BANK_INSTALLMENT;
    cash-=amount;

    p.lastPaidDay=time.day;
    p.payments++;
    p.principal+=amount;

  }else{
    const p=bank.saving;

    if(!p)return fail('bank-no-plan');

    if(time.day<p.openedDay)
      return fail('invalid-state');

    interest=getSavingInterest(p,time.day);

    amount=p.principal+interest;
    cash+=p.principal;

    bank.saving=null;
  }

  if(
    !validMoney(cash)||
    !validMoney(cash+interest)||
    !validMoney(bank.balance)||
    !validMoney(
      cash+interest+bank.balance+(bank.saving?.principal||0)
    )
  )return fail('invalid-state');

  bank.history.push({
    action,day:time.day,amount
  });

  bank.history=bank.history.slice(-24);

  try{
    if(!lifeStore.restore({...before,bank}))
      throw Error('Bank restore failed');

    career.money=cash;

    // Principal transfers are not income or expenses.
    // Only earned game interest is recorded as income.
    if(interest){
      const result=applyTransaction({
        career,economyStore,
        type:'income',category:'bonus',
        amount:interest,day:time.day,
        description:'CENTRAL FINANCE 적금 보너스',
        save:()=>true
      });

      if(!result.success)
        throw Error('Interest transaction failed');
    }

    if(save()!==true)
      throw Error('Bank save failed');

    return {
      success:true,
      balance:career.money,
      bankBalance:bank.balance,
      interest
    };

  }catch{
    career.money=previousMoney;
    economyStore.restore(previousEconomy);
    lifeStore.restore(before);

    let rollbackSaved=false;
    try{rollbackSaved=save()===true;}catch{}

    return {
      success:false,
      reason:'save-failed',
      rollbackSaved
    };
  }
}

// Interior rendering with existing private licensed art.

const images=new Map();

function sprite(ctx,folder,name,source,x,y,w,h){
  if(
    typeof Image==='undefined'||
    typeof location==='undefined'||
    !['localhost','127.0.0.1'].includes(location.hostname)
  )return false;

  const key=folder+'/'+name;

  if(!images.has(key)){
    const image=new Image();
    image.src='./private-art/limezu/'+key+'.png';
    images.set(key,image);
  }

  const img=images.get(key);

  if(!img.complete||!img.naturalWidth)
    return false;

  ctx.drawImage(
    img,
    ...(source||[0,0,img.naturalWidth,img.naturalHeight]),
    x,y,w,h
  );

  return true;
}

function rect(ctx,x,y,w,h,c){
  ctx.fillStyle=c;
  ctx.fillRect(x,y,w,h);
}

function label(ctx,t,x,y,size=10,c='#edf3ef'){
  ctx.font='bold '+size+'px sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=c;
  ctx.fillText(t,x,y);
}

function drawBankFixture(ctx,o){
  const {x,y,width:w,height:h,type}=o;

  rect(ctx,x+2,y+h-3,w,5,'#25384230');

  if(type==='counter'){
    rect(ctx,x,y,w,h,'#53656e');
    rect(ctx,x+2,y+2,w-4,12,'#dce1df');
    rect(ctx,x+2,y+14,w-4,h-17,'#818f94');

    for(const px of [x+40,x+204]){
      if(!sprite(ctx,'shops','market-register',null,
        px,y-14,32,26)){
        rect(ctx,px,y-12,32,20,'#425460');
        rect(ctx,px+3,y-9,26,12,'#9ec4c5');
      }

      rect(ctx,px+40,y+1,22,11,'#f0eee3');
      rect(ctx,px+43,y+4,15,2,'#9aa3a6');
    }

    rect(ctx,x+156,y-8,4,h+8,'#60747a');
    label(ctx,'01',x+70,y+h-9);
    label(ctx,'02',x+234,y+h-9);

  }else if(type==='atm'){
    rect(ctx,x,y-17,w,h+17,'#3b4c59');
    rect(ctx,x+3,y-14,w-6,h+11,'#849ba5');
    rect(ctx,x+7,y-7,w-14,22,'#274455');
    rect(ctx,x+10,y-4,w-20,16,'#92d8cb');
    rect(ctx,x+10,y+21,w-20,12,'#d4dbd9');
    rect(ctx,x+9,y+39,w-18,4,'#26333a');
    label(ctx,'ATM',x+w/2,y-20,9,'#374950');

    for(let i=0;i<3;i++){
      for(let j=0;j<3;j++){
        rect(ctx,x+12+i*8,y+22+j*3,5,2,'#58646a');
      }
    }

  }else if(type==='sofa'){
    const half=w/2;

    for(let i=0;i<2;i++){
      if(!sprite(ctx,'home','generic',
        [96,176,32,26],
        x+i*half,y-21,half,h+21)){
        rect(ctx,x+i*half,y-13,half,h+13,'#455966');
        rect(ctx,x+i*half+3,y-10,half-6,17,'#839aa8');
        rect(ctx,x+i*half+3,y+9,half-6,h-12,'#a1b5bc');
      }
    }

  }else if(!sprite(ctx,'shops','cafe-plant',
    [7,9,18,31],x-4,y-24,w+8,h+24)){
    rect(ctx,x+4,y+8,w-8,h-8,'#9a7962');
    rect(ctx,x,y-16,w,30,'#55845e');
    rect(ctx,x+5,y-20,w-10,20,'#85ad7b');
  }
}

export function drawFinance(ctx,player,drawPlayer,hour=12){
  ctx.save();

  try{
    ctx.imageSmoothingEnabled=false;

    rect(ctx,0,0,640,360,'#263641');
    rect(ctx,32,20,576,320,'#dce2df');

    for(let y=56;y<330;y+=24){
      for(let x=36;x<604;x+=24){
        rect(ctx,x,y,23,23,'#c2cdd0');
        rect(ctx,x,y,23,1,'#edf0ef');
        rect(ctx,x,y,1,23,'#edf0ef');
      }
    }

    drawCompanyFloor(ctx,36,56,568,274,0,4);

    rect(ctx,32,20,576,36,'#e9edeb');
    rect(ctx,32,20,576,5,'#ffffff');
    rect(ctx,32,50,576,6,'#8da1a5');

    rect(ctx,100,26,280,20,'#385a67');
    label(ctx,'CENTRAL FINANCE',240,36,12);

    rect(ctx,450,26,138,20,'#4f6d78');
    label(ctx,'24H ATM',519,36);

    // Wall-mounted banking status sign.
    const bankOpen=isBankOpen(hour);

    rect(ctx,386,26,58,20,'#344b5c');

    rect(ctx,388,28,54,16,
      bankOpen?'#477b60':'#92585a'
    );

    label(ctx,bankOpen?'OPEN':'CLOSED',415,36,9);

    // Waiting zone rugs.
    rect(ctx,48,195,152,128,'#95a7aa');
    rect(ctx,52,199,144,120,'#b4c1bf');
    rect(ctx,420,212,160,92,'#98aaa9');
    rect(ctx,424,216,152,84,'#bdc7c3');

    // Waiting labels placed ahead of sofa sprite bounds.
    rect(ctx,90,196,68,8,'#526b70');
    label(ctx,'WAITING',124,200,8);

    rect(ctx,466,213,68,8,'#526b70');
    label(ctx,'WAITING',500,217,8);

    // Queue markings are flat floor details.
    for(const x of [118,264]){
      for(let y=164;y<194;y+=16){
        rect(ctx,x,y,44,3,'#e6d6a1');
      }
    }

    rect(ctx,32,330,256,10,'#87999e');
    rect(ctx,352,330,256,10,'#87999e');
    rect(ctx,288,320,64,20,'#4c6671');
    rect(ctx,292,323,56,14,'#b6d2d6');

    const layers=BANK_FIXTURES.map(o=>({
      depth:o.y+o.height,
      draw:()=>drawBankFixture(ctx,o)
    }));

    for(const n of BANK_STAFF){
      layers.push({
        depth:n.y+48,
        draw:()=>drawCharacter(
          ctx,n.x,n.y,avatars[n.avatar]||avatars[0],
          2,'down',0
        )
      });
    }

    if(player&&typeof drawPlayer==='function'){
      layers.push({
        depth:player.y+48,
        draw:drawPlayer
      });
    }

    layers.sort((a,b)=>a.depth-b.depth);

    for(const layer of layers)layer.draw();

    return true;

  }finally{
    ctx.restore();
  }
}