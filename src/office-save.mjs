export function readOfficeSnapshot(
  storage,key,nickname
){
  const saved=JSON.parse(storage.getItem(key));

  if(
    !saved||
    typeof saved!=='object'||
    saved.nickname!==nickname
  )return null;

  return saved;
}

export function persistOfficeSnapshot({
  storage,officeKey,profileKey,
  data,playerProfile,career,gameTime
}){
  storage.setItem(
    officeKey,
    JSON.stringify(data)
  );

  playerProfile.money=career.money;
  playerProfile.day=gameTime.day;

  storage.setItem(
    profileKey,
    JSON.stringify(playerProfile)
  );

  return true;
}

export function normalizeOfficePosition(
  position,spawn
){
  return {
    x:Number.isFinite(position?.x)
      ?position.x:spawn.x,

    y:Number.isFinite(position?.y)
      ?position.y:spawn.y,

    direction:['up','down','left','right']
      .includes(position?.direction)
        ?position.direction:spawn.direction
  };
}

export function restoreOfficeTimeAndMoney(
  saved,gameTime,career
){
  if(
    saved.gameTime&&
    typeof saved.gameTime==='object'&&
    !Array.isArray(saved.gameTime)
  ){
    for(const key of Object.keys(gameTime)){
      const value=saved.gameTime[key];

      if(Number.isFinite(value)&&value>=0){
        gameTime[key]=value;
      }
    }
  }

  if(Number.isFinite(saved.money)&&saved.money>=0){
    career.money=saved.money;
  }
}
