import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AUDIO_MIX,
  makeMusicBar,
  createGameAudio
} from '../src/game-audio.mjs';

const zones=[
  'city','office','home','research','leisure'
];

test('Music and effects output increased',()=>{
  assert.equal(AUDIO_MIX.music,2.2);
  assert.equal(AUDIO_MIX.effects,2);
});

for(const zone of zones){
  test(zone+' supports eight distinct bars',()=>{
    const bars=Array.from(
      {length:8},(_,i)=>makeMusicBar(zone,i)
    );

    assert.equal(
      new Set(bars.map(x=>JSON.stringify(x))).size,8
    );
  });

  test(zone+' melody repeats cleanly',()=>{
    assert.deepEqual(
      makeMusicBar(zone,0),makeMusicBar(zone,8)
    );
  });

  test(zone+' has melody, bass and accompaniment',()=>{
    for(let i=0;i<8;i++){
      const bar=makeMusicBar(zone,i);

      assert.ok(bar.tones.length>=12);
      assert.ok(
        bar.tones.some(t=>t.type==='triangle')
      );
      assert.ok(
        bar.tones.some(t=>t.note<60)
      );

      for(const t of bar.tones){
        assert.ok(t.duration>0);
        assert.ok(t.offset>=0);
        assert.ok(t.offset+t.duration<=bar.seconds);
        assert.ok(t.gain<=.1);
      }
    }
  });
}

test('Location themes differ',()=>{
  assert.equal(new Set(
    zones.map(zone=>JSON.stringify(makeMusicBar(zone,0)))
  ).size,5);
});

test('Invalid bar index handled',()=>{
  assert.deepEqual(
    makeMusicBar('city',Infinity),
    makeMusicBar('city',0)
  );
});

class FakeAudioContext{
  static last=null;

  constructor(){
    this.state='suspended';
    this.currentTime=1;
    this.destination={};
    this.gains=[];
    this.compressor=null;
    FakeAudioContext.last=this;
  }

  async resume(){
    this.state='running';
  }

  createGain(){
    const node={
      gain:{
        value:1,
        setValueAtTime(){},
        linearRampToValueAtTime(){},
        exponentialRampToValueAtTime(){}
      },
      connect(){},
      disconnect(){}
    };

    this.gains.push(node);
    return node;
  }

  createDynamicsCompressor(){
    this.compressor={
      threshold:{},
      knee:{},
      ratio:{},
      attack:{},
      release:{},
      connect(){}
    };

    return this.compressor;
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

test('Actual mixing channels apply amplification',async()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:1,effects:1}
  });

  assert.equal(await audio.unlock(),true);

  const ctx=FakeAudioContext.last;

  assert.equal(ctx.gains[0].gain.value,2.2);
  assert.equal(ctx.gains[1].gain.value,2);
  assert.equal(ctx.compressor.ratio.value,8);

  audio.configure({
    enabled:true,music:.5,effects:.25
  });

  assert.equal(ctx.gains[0].gain.value,1.1);
  assert.equal(ctx.gains[1].gain.value,.5);
});

test('Expanded music remains within voice budget',async()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:1,effects:1}
  });

  await audio.unlock();
  audio.setZone('city');

  assert.equal(audio.tick(),true);
  assert.ok(audio.getVoiceCount()>10);
  assert.ok(audio.getVoiceCount()<=32);

  audio.setZone('home');

  assert.equal(audio.getVoiceCount(),0);
  assert.equal(audio.tick(),true);
});

test('Mute remains effective with amplified audio',async()=>{
  const audio=createGameAudio({
    AudioContext:FakeAudioContext,
    settings:{enabled:true,music:1,effects:1}
  });

  await audio.unlock();

  audio.configure({
    enabled:true,music:0,effects:0
  });

  const ctx=FakeAudioContext.last;

  assert.equal(ctx.gains[0].gain.value,0);
  assert.equal(ctx.gains[1].gain.value,0);
  assert.equal(audio.play('success'),false);
});