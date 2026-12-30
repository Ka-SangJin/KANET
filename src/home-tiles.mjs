import {validateTilemap} from './tilemap-schema.mjs';
import {loadTileset,renderTileLayer} from './tilemap-renderer.mjs';

let assets=null;
let pending=null;

export function loadHomeTiles(){
  if(!pending){
    pending=Promise.all([
      fetch(new URL(
        '../maps/houses/home-v1.json',import.meta.url
      )).then(response=>{
        if(!response.ok) throw Error('Home map unavailable');
        return response.json();
      }),

      loadTileset(new URL(
        '../assets/tilesets/home-v1.png',import.meta.url
      ).href)
    ]).then(([map,image])=>{
      if(
        !validateTilemap(map) ||
        map.id!=='home-visual-v1' ||
        map.width!==20 ||
        map.height!==12 ||
        map.tileSize!==32 ||
        image.width!==160 ||
        image.height!==32
      ){
        throw Error('Invalid home assets');
      }

      assets={map,image};
      return true;
    }).catch(()=>false);
  }

  return pending;
}

export function renderHomeTiles(ctx,map,image){
  const clipped=(layer,x,y,w,h)=>{
    ctx.save();

    try{
      ctx.beginPath();
      ctx.rect(x,y,w,h);
      ctx.clip();
      ctx.translate(x,y);

      renderTileLayer(ctx,map,layer,image,{
        x,y,width:w,height:h
      });
    }finally{
      ctx.restore();
    }
  };

  clipped('ground',32,44,576,296);
  clipped('decoration',32,182,242,158);
  clipped('decoration',454,182,154,158);
  clipped('overhead',32,20,576,24);
}

export function drawHomeTiles(ctx){
  if(
    typeof window==='undefined' ||
    typeof Image==='undefined' ||
    typeof ctx.clip!=='function' ||
    typeof ctx.drawImage!=='function'
  ) return false;

  if(!assets){
    void loadHomeTiles();
    return false;
  }

  try{
    renderHomeTiles(ctx,assets.map,assets.image);
    return true;
  }catch{
    return false;
  }
}