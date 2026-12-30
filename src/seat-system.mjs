export function findNearbySeat({
  seats,player,occupied=[],blocked=()=>false,range=28
}){
  if(
    !Number.isFinite(player?.x)||
    !Number.isFinite(player?.y)||
    blocked(player.x,player.y)
  )return null;

  const x=player.x+16;
  const y=player.y+44;
  const unavailable=new Set(occupied);

  return seats
    .filter(s=>!unavailable.has(s.id))
    .map(s=>({
      seat:s,
      distance:Math.hypot(
        x-Math.max(s.x,Math.min(x,s.x+s.width)),
        y-Math.max(s.y,Math.min(y,s.y+s.height))
      )
    }))
    .filter(s=>s.distance<=range)
    .sort((a,b)=>a.distance-b.distance)[0]?.seat??null;
}

export function getSeatedPose(seat){
  return {
    x:Math.round(seat.x+seat.width/2-16),
    y:Math.round(seat.y+seat.height-48),
    direction:seat.direction||'down'
  };
}

export function createSeatSession(){
  let current=null;

  function sync(mapId,player){
    if(current&&(
      current.mapId!==mapId||
      current.origin.x!==player?.x||
      current.origin.y!==player?.y
    )){
      current=null;
    }

    return current?.seat??null;
  }

  function sit({
    mapId,player,seats,occupied=[],blocked
  }){
    if(sync(mapId,player)){
      return {success:false,reason:'already-seated'};
    }

    const seat=findNearbySeat({
      player,seats,occupied,blocked
    });

    if(!seat)return {
      success:false,reason:'seat-unavailable'
    };

    current={
      mapId,
      seat,
      origin:{x:player.x,y:player.y}
    };

    return {success:true,seat};
  }

  return Object.freeze({
    sync,sit,
    stand(){
      const seated=Boolean(current);
      current=null;
      return {success:seated};
    },
    reset(){
      current=null;
    }
  });
}