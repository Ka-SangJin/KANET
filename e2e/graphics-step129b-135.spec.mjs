import {test,expect} from '@playwright/test';

test('Home PNG renders and character bitmap matches original',async({page})=>{
  await page.goto('/');

  const result=await page.evaluate(async()=>{
    const {loadHomeTiles,drawHomeTiles}=await import('/src/home-tiles.mjs');
    const {drawHome,HOME_SPAWN}=await import('/src/home.mjs');
    const {drawCharacter,avatars}=await import('/src/character.mjs');

    const ready=await loadHomeTiles();

    const canvas=document.createElement('canvas');

    canvas.width=640;
    canvas.height=360;

    const ctx=canvas.getContext('2d');

    let actor=0;

    drawHome(
      ctx,
      {...HOME_SPAWN,height:48},
      ()=>actor++
    );

    // Current expanded home rendering.
    const homePixel=Array.from(
      ctx.getImageData(40,50,1,1).data
    );

    // Independently verify the original PNG renderer.
    const tileCanvas=document.createElement('canvas');

    tileCanvas.width=640;
    tileCanvas.height=360;

    const tileCtx=tileCanvas.getContext('2d');

    tileCtx.imageSmoothingEnabled=false;

    const tileRendered=drawHomeTiles(tileCtx);

    const pixel=Array.from(
      tileCtx.getImageData(40,50,1,1).data
    );

    const a=document.createElement('canvas');
    const b=document.createElement('canvas');

    a.width=b.width=64;
    a.height=b.height=64;

    const ca=a.getContext('2d');
    const cb=b.getContext('2d');

    const direct={
      fillRect(...args){cb.fillRect(...args);},
      set fillStyle(color){cb.fillStyle=color;}
    };

    let matches=0;

    for(const d of ['up','down','left','right']){
      for(const f of [0,1,2,3]){
        ca.clearRect(0,0,64,64);
        cb.clearRect(0,0,64,64);

        drawCharacter(ca,4,4,avatars[0],2,d,f);
        drawCharacter(direct,4,4,avatars[0],2,d,f);

        const pa=ca.getImageData(0,0,64,64).data;
        const pb=cb.getImageData(0,0,64,64).data;

        if(pa.every((v,i)=>v===pb[i])) matches++;
      }
    }

    return {ready,actor,pixel,matches,homePixel,tileRendered};
  });

  expect(result.ready).toBe(true);
  expect(result.actor).toBe(1);
  expect(result.tileRendered).toBe(true);
  expect(result.homePixel[3]).toBe(255);
  expect(result.pixel).toEqual([212,174,126,255]);
  expect(result.matches).toBe(16);
});