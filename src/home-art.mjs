const BASE = './private-art/limezu/home/';

const cache = new Map();

const sprites = Object.freeze({
  bed: ['bed.png',0,0,32,38],
  premiumBed: ['bed-upgrade.png',0,0,32,38],
  wardrobe: ['wardrobe.png',2,4,27,39],
  desk: ['generic.png',53,711,22,15],
  premiumDesk: ['generic.png',53,711,22,15],
  deskTable: ['generic.png',85,104,38,21],
  bookshelf: ['bookshelf.png',0,6,32,34],
  chair: ['chair.png',1,2,14,23],
  plant: ['generic.png',133,905,22,30],
  armchair: ['generic.png',128,176,16,26],
  sofa: ['generic.png',96,176,32,26],
  coffeeTable: ['generic.png',85,104,38,21],
  tv: ['generic.png',53,711,22,15],
  counter: ['counter.png',2,6,29,14],
  drawers: ['counter-drawers.png',2,6,29,14],
  stove: ['stove.png',0,2,16,25],
  kitchenSink: ['kitchen-sink.png',5,1,24,14],
  fridge: ['fridge.png',0,7,16,36],
  diningTable: ['generic.png',13,81,38,37],
  sink: ['sink.png',1,7,31,34],
  shower: ['shower.png',4,2,24,35],
  toilet: ['toilet.png',1,7,14,35]
});

export function isLocalHomeArtEnabled(hostname){
  return hostname === 'localhost' ||
    hostname === '127.0.0.1';
}

export function getImage(name){
  if(typeof Image === 'undefined') return null;
  if(typeof location === 'undefined') return null;

  if(!isLocalHomeArtEnabled(location.hostname)){
    return null;
  }

  if(!cache.has(name)){
    const image = new Image();
    const entry = {image,failed:false};

    image.onerror = ()=>{
      entry.failed = true;
    };

    cache.set(name,entry);
    image.src = BASE + name;
  }

  const entry = cache.get(name);

  return !entry.failed &&
    entry.image.complete &&
    entry.image.naturalWidth > 0
      ? entry.image
      : null;
}

export function getHomeArtParts(id,decor={}){
  switch(id){
    case 'bed':
      return [[decor.bed?'premiumBed':'bed',0,0,1,1]];
    case 'wardrobe':
      return [['wardrobe',0,0,1,1]];
    case 'desk':
      return [
        ['deskTable',0,.40,1,.60],
        [decor.desk?'premiumDesk':'desk',.23,0,.54,.58]
      ];
    case 'sofa':
      return [['sofa',0,0,1,1]];
    case 'bookshelf':
      return [['bookshelf',0,0,1,1]];
    case 'chair':
    case 'dining-chair-left':
    case 'dining-chair-right':
      return [['chair',0,0,1,1]];
    case 'plant':
      return [['plant',0,0,1,1]];
    case 'armchair':
      return [['armchair',0,0,1,1]];
    case 'coffee-table':
      return [['coffeeTable',0,0,1,1]];
    case 'tv':
      return [['tv',0,0,1,1]];
    case 'kitchen':
      return [
        ['kitchenSink',0,0,1/3,1],
        ['drawers',1/3,0,1/3,1],
        ['stove',2/3,0,1/3,1]
      ];
    case 'fridge':
      return [['fridge',0,0,1,1]];
    case 'dining-table':
      return [['diningTable',0,0,1,1]];
    case 'sink':
      return [['sink',0,0,1,1]];
    case 'shower':
      return [['shower',0,0,1,1]];
    case 'toilet':
      return [['toilet',0,0,1,1]];
    default:
      return [];
  }
}

export function getHomeSpriteBounds(
  object,part,sourceWidth,sourceHeight
){
  const [,px,py,pw,ph] = part;

  const x = object.x + object.width*px;
  const y = object.y + object.height*py;
  const w = object.width*pw;
  const h = object.height*ph;

  const scale = Math.min(
    w/sourceWidth,
    h/sourceHeight
  );

  const width = Math.max(1,Math.floor(sourceWidth*scale));
  const height = Math.max(1,Math.floor(sourceHeight*scale));

  return {
    x:Math.round(x+(w-width)/2),
    y:Math.round(y+h-height),
    width,
    height
  };
}

export function drawHomeFurnitureArt(
  ctx,object,decor={},loadImage=getImage
){
  const parts = getHomeArtParts(object.id,decor);

  if(!parts.length) return false;

  const ready = [];

  for(const part of parts){
    const sprite = sprites[part[0]];
    const image = loadImage(sprite[0]);

    if(!image) return false;

    const sw = sprite[3] || image.naturalWidth;
    const sh = sprite[4] || image.naturalHeight;
    const sx = sprite[1] || 0;
    const sy = sprite[2] || 0;

    if(!sw || !sh ||
       sx+sw>image.naturalWidth ||
       sy+sh>image.naturalHeight){
      return false;
    }

    ready.push({
      image,sx,sy,sw,sh,
      dest:getHomeSpriteBounds(object,part,sw,sh)
    });
  }

  ctx.save();

  try {
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = 'rgba(25,30,35,0.18)';
    for(const {dest} of ready){
      ctx.fillRect(
        dest.x+2,dest.y+dest.height-3,
        Math.max(1,dest.width-4),4
      );
    }

    for(const item of ready){
      const {image,sx,sy,sw,sh,dest} = item;

      ctx.drawImage(
        image,sx,sy,sw,sh,
        dest.x,dest.y,dest.width,dest.height
      );
    }

    if(object.id==='desk'){
      const screen=ready[1].dest;

      ctx.fillStyle=decor.desk||'#416c91';
      ctx.fillRect(
        screen.x+Math.round(screen.width*.23),
        screen.y+Math.round(screen.height*.28),
        Math.round(screen.width*.54),
        Math.round(screen.height*.38)
      );

      ctx.fillStyle='#d3dce3';
      ctx.fillRect(
        object.x+Math.round(object.width*.30),
        object.y+Math.round(object.height*.72),
        Math.round(object.width*.4),6
      );

      ctx.fillStyle='#39434d';
      for(let i=0;i<7;i++){
        ctx.fillRect(
          object.x+Math.round(object.width*.32)+i*4,
          object.y+Math.round(object.height*.72)+2,2,2
        );
      }
    }

    if(object.id==='sofa' && decor.sofa){
      ctx.fillStyle = decor.sofa;

      for(const offset of [.21,.71]){
        ctx.fillRect(
          Math.round(object.x+object.width*offset),
          object.y+Math.round(object.height*.42),
          8,5
        );
      }
    }
  }finally{
    ctx.restore();
  }

  return true;
}