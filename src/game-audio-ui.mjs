
import {
  AUDIO_KEY,
  readAudioSettings,
  saveAudioSettings,
  createGameAudio,
  createSoundEventTracker,
  getMusicZone
} from './game-audio.mjs';

export function installGameAudio({getState,onOpen,frame}){
  let storage=null;

  try{storage=window.localStorage;}catch{}

  const audio=createGameAudio({
    AudioContext:window.AudioContext||window.webkitAudioContext,
    settings:readAudioSettings(storage)
  });

  const tracker=createSoundEventTracker();

  const style=document.createElement('link');
  style.rel='stylesheet';
  style.href=new URL('./game-audio.css',import.meta.url).href;
  document.head.append(style);

  const dialog=document.createElement('dialog');
  dialog.className='kanet-audio-dialog';

  dialog.innerHTML=
    '<h2>사운드 설정</h2>'+
    '<label><input type="checkbox" data-enabled> 사운드 사용</label>'+
    '<label>배경음악 <output data-music-value></output>'+
    '<input type="range" min="0" max="100" data-music></label>'+
    '<label>효과음 <output data-effects-value></output>'+
    '<input type="range" min="0" max="100" data-effects></label>'+
    '<div class="kanet-audio-buttons">'+
    '<button type="button" data-preview>효과음 듣기</button>'+
    '<button type="button" data-close>닫기</button>'+
    '</div><p data-status role="status"></p>';

  document.body.append(dialog);

  const enabled=dialog.querySelector('[data-enabled]');
  const music=dialog.querySelector('[data-music]');
  const effects=dialog.querySelector('[data-effects]');
  const status=dialog.querySelector('[data-status]');
  const buttons=[];

  function refresh(){
    const config=audio.getSettings();

    enabled.checked=config.enabled;
    music.value=String(Math.round(config.music*100));
    effects.value=String(Math.round(config.effects*100));

    dialog.querySelector('[data-music-value]').textContent=
      music.value+'%';

    dialog.querySelector('[data-effects-value]').textContent=
      effects.value+'%';

    for(const button of buttons){
      button.textContent=config.enabled
        ?'🔊 사운드':'🔇 사운드';
    }
  }

  function change(){
    const config=audio.configure({
      enabled:enabled.checked,
      music:Number(music.value)/100,
      effects:Number(effects.value)/100
    });

    const saved=saveAudioSettings(storage,config);
    refresh();

    status.textContent=saved
      ?'설정 저장됨'
      :'이 기기에서 설정을 저장할 수 없습니다.';

    if(config.enabled){
      audio.unlock().then(ok=>{
        if(!ok)status.textContent='오디오 재생을 시작할 수 없습니다.';
      });
    }
  }

  function open(){
    onOpen?.();
    refresh();

    if(!dialog.open)dialog.showModal();
  }

  function addButton(parent){
    if(!parent)return;

    const button=document.createElement('button');
    button.type='button';
    button.className='kanet-audio-button';
    button.addEventListener('click',open);

    parent.append(button);
    buttons.push(button);
  }

  addButton(document.getElementById('main-menu'));

  const hud=document.getElementById('compact-hud-hide');

  addButton(hud?.parentElement);

  enabled.addEventListener('change',change);
  music.addEventListener('input',change);
  effects.addEventListener('input',change);

  dialog.querySelector('[data-close]').onclick=
    ()=>dialog.close();

  dialog.querySelector('[data-preview]').onclick=async()=>{
    if(await audio.unlock()){
      if(!audio.play('success')){
        status.textContent='효과음 볼륨을 확인하세요.';
      }
    }else{
      status.textContent='사운드를 먼저 켜 주세요.';
    }
  };

  const stopGameKeys=event=>event.stopPropagation();

  dialog.addEventListener('keydown',stopGameKeys);
  dialog.addEventListener('keyup',stopGameKeys);

  window.addEventListener('pointerdown',()=>{
    audio.unlock();
  },true);

  window.addEventListener('keydown',()=>{
    audio.unlock();
  },true);

  function typing(event){
    const target=event.target;

    if(!target?.matches?.(
      'textarea,input:not([type]),input[type=text],input[type=search]'
    ))return;

    if(event.key?.length===1||
       event.key==='Backspace'){
      audio.play('typing');
    }
  }

  document.addEventListener('keydown',typing,true);

  function attachFrame(){
    try{
      frame?.contentDocument?.addEventListener(
        'keydown',typing,true
      );
    }catch{
      // A different-origin document is never accessed.
    }
  }

  frame?.addEventListener('load',attachFrame);
  attachFrame();

  document.addEventListener('visibilitychange',()=>{
    audio.setVisible(!document.hidden);
  });

  window.addEventListener('pagehide',()=>{
    audio.setVisible(false);
  });

  window.addEventListener('pageshow',()=>{
    audio.setVisible(!document.hidden);
  });

  window.addEventListener('storage',event=>{
    if(event.key===AUDIO_KEY){
      audio.configure(readAudioSettings(storage));
      refresh();
    }
  });

  setInterval(()=>{
    if(document.hidden)return;

    const state=getState();

    audio.setZone(state.active
      ?getMusicZone(state.map):null);

    for(const event of tracker.update(state)){
      audio.play(event);
    }

    audio.tick();
  },80);

  if(!audio.supported()){
    enabled.disabled=true;
    status.textContent='이 브라우저는 Web Audio를 지원하지 않습니다.';
  }

  refresh();

  return audio;
}
