
export const AUDIO_KEY='kanet-audio-settings-v1';

export const DEFAULT_AUDIO=Object.freeze({
  enabled:false,
  music:0.35,
  effects:0.55
});

function volume(value,fallback){
  return Number.isFinite(value)
    ?Math.max(0,Math.min(1,value))
    :fallback;
}

export function normalizeAudio(value){
  return {
    enabled:value?.enabled===true,
    music:volume(value?.music,DEFAULT_AUDIO.music),
    effects:volume(value?.effects,DEFAULT_AUDIO.effects)
  };
}

export function readAudioSettings(storage){
  try{
    return normalizeAudio(
      JSON.parse(storage?.getItem(AUDIO_KEY)??'null')
    );
  }catch{
    return {...DEFAULT_AUDIO};
  }
}

export function saveAudioSettings(storage,value){
  try{
    if(!storage)return false;

    storage.setItem(
      AUDIO_KEY,JSON.stringify(normalizeAudio(value))
    );

    return true;
  }catch{
    return false;
  }
}

export function getMusicZone(map){
  if(!map)return null;
  if(map==='home')return 'home';
  if(map==='outside')return 'city';

  if([
    'research-district','research-center',
    'education-center','tech-library'
  ].includes(map))return 'research';

  if([
    'cafe','restaurant','market','shops',
    'hotel','hotel-room','finance','gallery',
    'plaza','tower-lobby'
  ].includes(map))return 'leisure';

  return 'office';
}

// Original procedural ambient music.
// No third-party recordings or musical assets.

const ZONES=Object.freeze({
  city:{
    seconds:2.8,
    chords:[
      [50,57,61,64],
      [54,61,64,69],
      [55,62,66,69],
      [52,59,62,66],
      [47,54,57,62],
      [55,62,64,71],
      [52,59,62,69],
      [57,64,69,71]
    ],
    lead:[
      [69,null,73,76,74,73,69,null],
      [64,69,73,null,71,69,66,null],
      [71,74,78,76,74,null,69,71],
      [67,null,66,64,62,64,66,null],
      [66,69,74,null,73,71,69,null],
      [67,71,76,74,71,null,69,67],
      [66,null,69,74,76,74,69,null],
      [71,69,64,null,66,64,62,null]
    ]
  },
  office:{
    seconds:3.2,
    chords:[
      [48,55,59,64],
      [52,59,62,67],
      [53,60,64,69],
      [50,57,60,65],
      [45,52,55,60],
      [53,60,64,67],
      [55,62,65,69],
      [48,55,62,64]
    ],
    lead:[
      [64,null,67,71,69,null,67,64],
      [62,67,null,71,74,71,67,null],
      [69,null,72,76,74,72,69,null],
      [65,69,72,null,70,69,65,null],
      [60,64,67,null,69,67,64,null],
      [65,null,69,72,76,72,67,null],
      [67,71,74,null,72,71,69,null],
      [64,null,67,69,67,62,60,null]
    ]
  },
  home:{
    seconds:4.6,
    chords:[
      [43,55,59,62],
      [47,54,57,62],
      [48,55,59,64],
      [45,52,55,60],
      [50,57,60,66],
      [48,55,60,64],
      [50,57,62,67],
      [43,55,57,62]
    ],
    lead:[
      [67,null,null,71,74,null,71,null],
      [66,null,69,null,71,null,69,null],
      [64,null,67,71,72,null,67,null],
      [64,null,60,null,67,null,64,null],
      [66,null,69,72,74,null,69,null],
      [67,null,72,null,76,null,72,null],
      [69,null,67,66,62,null,66,null],
      [71,null,69,null,67,null,null,null]
    ]
  },
  research:{
    seconds:3.8,
    chords:[
      [46,53,57,60],
      [44,51,55,60],
      [51,58,62,65],
      [48,55,58,63],
      [41,53,57,60],
      [46,53,60,62],
      [43,55,58,62],
      [48,55,60,65]
    ],
    lead:[
      [60,null,65,69,72,null,69,65],
      [63,null,67,72,70,null,67,null],
      [62,65,70,null,74,null,70,65],
      [63,null,67,70,75,null,70,null],
      [65,null,69,72,77,null,72,69],
      [62,65,null,70,72,null,65,null],
      [67,null,70,74,72,70,67,null],
      [65,null,72,70,67,null,60,null]
    ]
  },
  leisure:{
    seconds:3.8,
    chords:[
      [53,60,64,69],
      [50,57,60,65],
      [58,65,69,72],
      [55,62,65,69],
      [48,55,59,64],
      [57,64,67,72],
      [58,65,69,74],
      [48,55,60,67]
    ],
    lead:[
      [69,null,72,76,74,null,72,69],
      [65,69,72,null,74,72,69,null],
      [70,null,74,77,76,74,72,null],
      [67,null,69,74,72,null,69,67],
      [64,67,71,null,72,71,67,null],
      [69,null,72,76,79,null,76,72],
      [65,69,74,null,77,74,69,null],
      [67,null,72,71,67,null,65,null]
    ]
  }
});

export const AUDIO_MIX=Object.freeze({
  music:2.2,
  effects:2.0
});

export function noteFrequency(note){
  return 440*Math.pow(2,(note-69)/12);
}

export function makeMusicBar(zone,index){
  const theme=ZONES[zone];

  if(!theme)return null;

  const n=Number.isFinite(index)
    ?Math.max(0,Math.floor(index)):0;

  const section=n%theme.chords.length;
  const chord=theme.chords[section];
  const melody=theme.lead[section];
  const seconds=theme.seconds;
  const beat=seconds/4;

  const tones=[];

  function add(note,offset,duration,gain,type){
    duration=Math.min(duration,seconds-offset-.02);

    if(duration<=0)return;

    tones.push({
      note,offset,duration,gain,type
    });
  }

  // Warm sustained harmony.
  chord.slice(1).forEach((note,i)=>{
    add(note,i*.045,seconds*.92,.042,'sine');
  });

  // Bass movement.
  add(chord[0],0,beat*1.45,.065,'sine');
  add(chord[0]+12,beat*2,beat*1.55,.048,'sine');

  // Soft accompaniment.
  for(let i=0;i<4;i++){
    const note=chord[1+(i%3)];

    add(
      note+12,
      beat*(i+.25),
      beat*.53,
      .038,
      'sine'
    );
  }

  // Original eight-bar melodic phrases.
  for(let i=0;i<melody.length;i++){
    if(melody[i]===null)continue;

    const longer=melody[i+1]===null;

    add(
      melody[i],
      i*beat/2,
      beat*(longer?.90:.44),
      .092,
      'triangle'
    );
  }

  return {seconds,tones};
}

const EFFECTS=Object.freeze({
  footstep:[
    [92,0,0.055,0.10,'triangle']
  ],
  door:[
    [115,0,0.09,0.12,'triangle'],
    [70,0.09,0.08,0.08,'sine']
  ],
  elevator:[
    [540,0,0.18,0.09,'sine'],
    [810,0.18,0.24,0.07,'sine']
  ],
  typing:[
    [280,0,0.025,0.045,'triangle']
  ],
  device:[
    [520,0,0.06,0.07,'sine'],
    [690,0.07,0.10,0.06,'sine']
  ],
  success:[
    [392,0,0.18,0.10,'triangle'],
    [523.25,0.12,0.18,0.10,'sine'],
    [587.33,0.29,0.24,0.08,'sine']
  ],
  promotion:[
    [440,0,0.19,0.10,'triangle'],
    [554.37,0.18,0.18,0.08,'triangle'],
    [659.25,0.36,0.20,0.08,'sine'],
    [880,0.56,0.45,0.07,'sine']
  ],
  click:[
    [620,0,0.04,0.04,'sine']
  ]
});

export const AUDIO_EFFECTS=Object.freeze(Object.keys(EFFECTS));

export function createGameAudio({
  AudioContext=null,
  settings=DEFAULT_AUDIO
}={}){
  let config=normalizeAudio(settings);
  let context=null;
  let channels=null;
  let visible=true;
  let zone=null;
  let bar=0;
  let nextBar=0;

  const voices=new Set();

  function clear(channel=null){
    for(const item of [...voices]){
      if(channel&&item.channel!==channel)continue;

      voices.delete(item);
      try{item.osc.stop();}catch{}
      try{item.osc.disconnect();}catch{}
      try{item.gain.disconnect();}catch{}
    }
  }

  function updateVolume(){
    if(!channels)return;

    channels.music.gain.value=
      config.enabled&&visible?config.music*AUDIO_MIX.music:0;

    channels.effects.gain.value=
      config.enabled&&visible?config.effects*AUDIO_MIX.effects:0;
  }

  async function unlock(){
    if(!config.enabled||!visible||!AudioContext)return false;

    try{
      if(!context){
        context=new AudioContext();

        const music=context.createGain();
        const effects=context.createGain();

        let destination=context.destination;

        if(typeof context.createDynamicsCompressor==='function'){
          const compressor=context.createDynamicsCompressor();

          compressor.threshold.value=-9;
          compressor.knee.value=18;
          compressor.ratio.value=8;
          compressor.attack.value=.006;
          compressor.release.value=.18;

          compressor.connect(context.destination);
          destination=compressor;
        }

        music.connect(destination);
        effects.connect(destination);

        channels={music,effects};
        updateVolume();
      }

      if(context.state!=='running')await context.resume();

      return context.state==='running'&&config.enabled;
    }catch{
      return false;
    }
  }

  function ready(channel){
    return Boolean(
      context&&channels&&context.state==='running'&&
      config.enabled&&visible&&config[channel]>0
    );
  }

  function tone(hz,start,duration,level,type,channel){
    if(!ready(channel)||voices.size>=32)return false;

    const osc=context.createOscillator();
    const gain=context.createGain();
    const end=start+duration;

    osc.type=type;
    osc.frequency.value=hz;

    const peak=Math.min(start+0.035,start+duration/3);

    gain.gain.setValueAtTime(0.0001,start);
    gain.gain.linearRampToValueAtTime(level,peak);
    if(channel==='music'){
      const decay=start+duration*.65;

      if(decay>peak){
        gain.gain.exponentialRampToValueAtTime(
          Math.max(.0002,level*.38),decay
        );
      }
    }

    gain.gain.exponentialRampToValueAtTime(0.0001,end);

    osc.connect(gain);
    gain.connect(channels[channel]);

    const item={osc,gain,channel};
    voices.add(item);

    osc.onended=()=>{
      voices.delete(item);
      try{osc.disconnect();}catch{}
      try{gain.disconnect();}catch{}
    };

    osc.start(start);
    osc.stop(end+0.01);

    return true;
  }

  function play(name){
    const effect=EFFECTS[name];

    if(!effect||!ready('effects'))return false;

    const now=context.currentTime+0.01;

    for(const [hz,offset,duration,level,type] of effect){
      tone(hz,now+offset,duration,level,type,'effects');
    }

    return true;
  }

  function setZone(next){
    if(next===zone)return;

    clear('music');
    zone=next;
    bar=0;
    nextBar=0;
  }

  function tick(){
    if(!zone||!ready('music'))return false;

    const now=context.currentTime;

    if(nextBar>now+0.10)return false;

    const phrase=makeMusicBar(zone,bar++);

    if(!phrase)return false;

    const start=Math.max(now+0.03,nextBar);

    for(const t of phrase.tones){
      tone(noteFrequency(t.note),start+t.offset,
        t.duration,t.gain,t.type,'music');
    }

    nextBar=start+phrase.seconds;
    return true;
  }

  function configure(value){
    config=normalizeAudio(value);
    updateVolume();

    if(!config.enabled){
      clear();
      nextBar=0;
    }else{
      if(config.music===0){
        clear('music');
        nextBar=0;
      }

      if(config.effects===0)clear('effects');
    }

    return {...config};
  }

  function setVisible(value){
    visible=Boolean(value);
    updateVolume();

    if(!visible){
      clear();
      nextBar=0;
    }
  }

  return {
    unlock,play,tick,setZone,configure,setVisible,
    getSettings:()=>({...config}),
    getVoiceCount:()=>voices.size,
    supported:()=>Boolean(AudioContext)
  };
}

export function createSoundEventTracker(){
  let previous=null;
  let distance=0;

  return {
    update(state){
      const events=[];

      if(!state?.active){
        previous=null;
        distance=0;
        return events;
      }

      const current={...state};

      if(!previous){
        previous=current;
        return events;
      }

      if(current.map!==previous.map){
        distance=0;

        events.push(
          current.map==='hq-elevator'||
          previous.map==='hq-elevator'
            ?'elevator':'door'
        );
      }else if(current.moving&&!current.transitioning){
        const moved=Math.hypot(
          current.x-previous.x,
          current.y-previous.y
        );

        if(Number.isFinite(moved)&&moved<70){
          distance+=moved;

          if(distance>=22){
            distance%=22;
            events.push('footstep');
          }
        }
      }else{
        distance=0;
      }

      if(current.device&&!previous.device){
        events.push('device');
      }

      if(current.reward&&!previous.reward){
        events.push('success');
      }

      if(current.promotion&&!previous.promotion){
        events.push('promotion');
      }

      previous=current;
      return events;
    }
  };
}
