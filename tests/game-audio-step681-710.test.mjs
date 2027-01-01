import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
  AUDIO_KEY,
  AUDIO_EFFECTS,
  DEFAULT_AUDIO,
  normalizeAudio,
  readAudioSettings,
  saveAudioSettings,
  getMusicZone,
  noteFrequency,
  makeMusicBar,
  createGameAudio,
  createSoundEventTracker
} from '../src/game-audio.mjs';

import {
  filterSignLights
} from '../src/scene-polish.mjs';

function memory(){
  const data=new Map();

  return {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value)
  };
}

test('Audio is disabled by default',()=>{
  assert.equal(DEFAULT_AUDIO.enabled,false);
  assert.deepEqual(readAudioSettings(memory()),DEFAULT_AUDIO);
});

test('Volume constrained to safe range',()=>{
  assert.deepEqual(
    normalizeAudio({enabled:true,music:2,effects:-1}),
    {enabled:true,music:1,effects:0}
  );
});

test('Malformed settings recover',()=>{
  const storage=memory();
  storage.setItem(AUDIO_KEY,'broken');

  assert.deepEqual(
    readAudioSettings(storage),DEFAULT_AUDIO
  );
});

test('Audio settings survive restart',()=>{
  const storage=memory();
  const settings={enabled:true,music:.3,effects:.6};

  assert.equal(saveAudioSettings(storage,settings),true);
  assert.deepEqual(readAudioSettings(storage),settings);
});

test('Storage failure reported safely',()=>{
  assert.equal(saveAudioSettings({
    setItem(){throw Error('quota');}
  },DEFAULT_AUDIO),false);
});

for(const [map,zone] of [
  ['office','office'],
  ['hq-elevator','office'],
  ['outside','city'],
  ['home','home'],
  ['research-district','research'],
  ['tech-library','research'],
  ['cafe','leisure']
]){
  test(map+' music selection',()=>{
    assert.equal(getMusicZone(map),zone);
  });
}

for(const zone of [
  'office','city','home','research','leisure'
]){
  test(zone+' procedural soundtrack',()=>{
    for(let i=0;i<16;i++){
      const phrase=makeMusicBar(zone,i);

      assert.ok(phrase.seconds>0);
      assert.ok(phrase.tones.length>0);

      for(const t of phrase.tones){
        assert.ok(t.duration>0);
        assert.ok(t.offset>=0);
        assert.ok(t.offset+t.duration<=phrase.seconds);
        assert.ok(t.gain>0&&t.gain<=0.1);
        assert.ok(Number.isFinite(noteFrequency(t.note)));
      }
    }
  });
}

test('Unknown soundtrack rejected',()=>{
  assert.equal(makeMusicBar('invalid',0),null);
});

test('Unsupported audio is safe',async()=>{
  const audio=createGameAudio({
    settings:{enabled:true,music:1,effects:1}
  });

  assert.equal(await audio.unlock(),false);
  assert.equal(audio.play('door'),false);
  assert.equal(audio.tick(),false);
});

test('Effect library contains required events',()=>{
  for(const effect of [
    'footstep','door','elevator','typing',
    'device','success','promotion'
  ]){
    assert.ok(AUDIO_EFFECTS.includes(effect));
  }
});

const state={
  active:true,map:'office',x:0,y:0,
  moving:false,device:false,reward:false,promotion:false
};

test('Initial load never plays a door sound',()=>{
  const tracker=createSoundEventTracker();
  assert.deepEqual(tracker.update(state),[]);
});

test('Walking requires actual movement',()=>{
  const tracker=createSoundEventTracker();

  tracker.update(state);

  assert.deepEqual(
    tracker.update({...state,moving:true}),[]
  );

  assert.deepEqual(
    tracker.update({...state,moving:true,x:24}),
    ['footstep']
  );
});

test('Blocked movement does not create repeated footsteps',()=>{
  const tracker=createSoundEventTracker();

  tracker.update(state);

  for(let i=0;i<20;i++){
    assert.deepEqual(
      tracker.update({...state,moving:true}),[]
    );
  }
});

test('Map changes play once',()=>{
  const tracker=createSoundEventTracker();

  tracker.update(state);

  const next={...state,map:'hallway'};

  assert.deepEqual(tracker.update(next),['door']);
  assert.deepEqual(tracker.update(next),[]);
});

test('Elevator transitions use distinct sound',()=>{
  const tracker=createSoundEventTracker();
  tracker.update(state);

  assert.deepEqual(
    tracker.update({...state,map:'hq-elevator'}),
    ['elevator']
  );
});

for(const [flag,event] of [
  ['reward','success'],
  ['promotion','promotion'],
  ['device','device']
]){
  test(event+' sound only on opening',()=>{
    const tracker=createSoundEventTracker();

    tracker.update(state);

    const next={...state,[flag]:true};

    assert.deepEqual(tracker.update(next),[event]);
    assert.deepEqual(tracker.update(next),[]);
  });
}

test('Title screen resets sound tracker',()=>{
  const tracker=createSoundEventTracker();

  tracker.update(state);
  tracker.update({active:false});

  assert.deepEqual(
    tracker.update({...state,map:'home'}),[]
  );
});

class FakeAudioContext{
  constructor(){
    this.state='suspended';
    this.currentTime=1;
    this.destination={};
  }

  async resume(){
    this.state='running';
  }

  createGain(){
    return {
      gain:{
        value:1,
        setValueAtTime(){},
        linearRampToValueAtTime(){},
        exponentialRampToValueAtTime(){}
      },
      connect(){},
      disconnect(){}
    };
  }

  createOscillator(){
    return {
      frequency:{value:0},
      connect(){},
      disconnect(){},
      start(){},
      stop(){}
    };
  }
}

test('No autoplay before user activation',()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:1,effects:1}
  });

  assert.equal(audio.play('door'),false);
  assert.equal(audio.getVoiceCount(),0);
});

test('Unlocked engine schedules procedural sound',async()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:1,effects:1}
  });

  assert.equal(await audio.unlock(),true);
  assert.equal(audio.play('success'),true);
  assert.ok(audio.getVoiceCount()>0);

  audio.setZone('city');
  assert.equal(audio.tick(),true);
  assert.equal(audio.tick(),false);

  audio.setVisible(false);
  assert.equal(audio.getVoiceCount(),0);
  assert.equal(audio.play('door'),false);
});

test('Muted channels never schedule voices',async()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:0,effects:0}
  });

  await audio.unlock();
  audio.setZone('home');

  assert.equal(audio.play('typing'),false);
  assert.equal(audio.tick(),false);
  assert.equal(audio.getVoiceCount(),0);
});

test('Disabling audio clears all voices',async()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:1,effects:1}
  });

  await audio.unlock();
  audio.play('success');
  audio.configure(DEFAULT_AUDIO);

  assert.equal(audio.getVoiceCount(),0);
});

test('Audio voice count remains bounded',async()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:1,effects:1}
  });

  await audio.unlock();

  for(let i=0;i<100;i++)audio.play('success');

  assert.ok(audio.getVoiceCount()<=32);
});

test('Sign lights removed without removing distant lamps',()=>{
  const signs=[{x:10,y:20,width:84,height:24}];

  const lamps=[
    {type:'sign',x:200,y:200},
    {x:50,y:30},
    {x:120,y:30,type:'light'}
  ];

  assert.deepEqual(
    filterSignLights(lamps,signs),
    [lamps[2]]
  );
});

test('Lighting filter does not mutate scene arrays',()=>{
  const lamps=Object.freeze([
    Object.freeze({x:10,y:20,type:'sign'})
  ]);

  assert.deepEqual(filterSignLights(lamps,[]),[]);
  assert.equal(lamps.length,1);
});

test('Game audio connected to actual office state',()=>{
  const source=readFileSync('src/office.mjs','utf8');

  assert.ok(source.includes('installGameAudio({'));
  assert.ok(source.includes('reward:isRewardOpen'));
  assert.ok(source.includes('promotion:isPromotionOpen'));
});

test('Audio modules included in deployment',()=>{
  const source=readFileSync('tools/build.mjs','utf8');

  for(const file of [
    'game-audio.mjs',
    'game-audio-ui.mjs',
    'game-audio.css'
  ]){
    assert.ok(source.includes("'"+file+"'"));
  }
});