import test from 'node:test';
import assert from 'node:assert/strict';

import {
  NPC_SCHEDULES,
  getNPCSchedule,
  getNextNPCSchedule,
  formatScheduleTime
} from '../src/npc-schedule.mjs';

import {
  getNPCDailyTopic,
  getNPCScheduleDialogue,
  getDialogueChoices,
  resolveDialogueChoice,
  getTechnicalTip,
  createContextualDialogue
} from '../src/npc-dialogue.mjs';

import {
  createAffinityStore
} from '../src/npc-affinity.mjs';

for(const id of Object.keys(NPC_SCHEDULES)){

  test(id+': daily conversation rotation',()=>{
    const topics=Array.from({length:4},(_,i)=>
      getNPCDailyTopic(id,i+1)
    );

    assert.equal(new Set(topics).size,4);

    assert.ok(topics.every(t=>
      typeof t==='string'&&t.length>0
    ));

    assert.equal(
      getNPCDailyTopic(id,1),
      getNPCDailyTopic(id,5)
    );
  });

  test(id+': invalid day fallback',()=>{
    for(const day of [0,-1,NaN,Infinity,1.5]){
      assert.equal(
        getNPCDailyTopic(id,day),
        getNPCDailyTopic(id,1)
      );
    }
  });

  for(let hour=0;hour<24;hour+=0.5){

    test(id+': next schedule at '+hour,()=>{
      const current=getNPCSchedule(id,hour);
      const next=getNextNPCSchedule(id,hour);

      assert.ok(next);

      assert.ok(next.afterHours>0);
      assert.ok(next.afterHours<=24);

      assert.ok(
        next.activity!==current.activity||
        next.mapId!==current.mapId
      );

      const actual=getNPCSchedule(id,hour+next.afterHours);

      assert.equal(actual.activity,next.activity);
      assert.equal(actual.mapId,next.mapId);
    });
  }

  test(id+': schedule dialogue',()=>{
    const npc=getNPCSchedule(id,9);

    const line=getNPCScheduleDialogue(npc,9);

    assert.match(line,/다음 일정/);
    assert.match(line,/\d{2}:\d{2}/);

    const work=resolveDialogueChoice({
      npc,
      choice:'work',
      hour:9
    });

    assert.ok(work.lines.includes(line));
    assert.equal(work.reward,'work');
  });

  test(id+': daily topic appears in casual dialogue',()=>{
    const npc={id,activity:'break'};

    const result=resolveDialogueChoice({
      npc,
      choice:'casual',
      day:3
    });

    assert.ok(result.lines.includes(
      getNPCDailyTopic(id,3)
    ));

    assert.equal(result.reward,'casual');
  });

  test(id+': trusted conversation expands',()=>{
    const npc={id,activity:'break'};

    const low=resolveDialogueChoice({
      npc,choice:'casual',affinity:0
    });

    const high=resolveDialogueChoice({
      npc,choice:'casual',affinity:80
    });

    assert.ok(high.lines.length>low.lines.length);

    assert.equal(high.reward,low.reward);
  });

  test(id+': travel restrictions preserved',()=>{
    const npc={id,activity:'travel'};

    assert.deepEqual(
      getDialogueChoices(npc).map(c=>c.id),
      ['close']
    );

    assert.equal(
      getNPCScheduleDialogue(npc,9),
      null
    );
  });

  test(id+': outdated schedule not displayed',()=>{
    const npc={
      id,
      activity:'invalid-activity'
    };

    assert.equal(
      getNPCScheduleDialogue(npc,9),
      null
    );

    const current=getNPCSchedule(id,9);

    assert.equal(
      getNPCScheduleDialogue({
        ...current,
        mapId:'invalid-map'
      },9),
      null
    );
  });
}

test('Midnight skips identical standby state',()=>{
  const next=getNextNPCSchedule(
    'infra_engineer',23
  );

  assert.equal(next.dayOffset,1);
  assert.equal(next.hour,9);
  assert.equal(next.afterHours,10);
});

test('Half-hour schedule formatting',()=>{
  assert.equal(formatScheduleTime(10.5),'10:30');
  assert.equal(formatScheduleTime(0),'00:00');
  assert.equal(formatScheduleTime(24),'00:00');
  assert.equal(formatScheduleTime(NaN),'');
});

test('Invalid and inherited NPC identifiers',()=>{
  for(const id of ['unknown','constructor','toString','__proto__']){
    assert.equal(getNPCSchedule(id,9),null);
    assert.equal(getNextNPCSchedule(id,9),null);
    assert.equal(getNPCDailyTopic(id,1),null);
    assert.equal(getTechnicalTip(id,1,9),null);
  }
});

test('Invalid schedule hours',()=>{
  for(const hour of [NaN,Infinity,undefined,null]){
    assert.equal(
      getNextNPCSchedule('colleague',hour),
      null
    );
  }
});

test('Unknown activity fallback remains safe',()=>{
  const lines=createContextualDialogue({
    npc:{id:'unknown',activity:'constructor'},
    fallback:['Fallback']
  });

  assert.ok(lines.includes('Fallback'));
});

for(const id of [
  'ceo',
  'infra_engineer',
  'colleague',
  'project_manager',
  'security'
]){
  test(id+': expanded technical advice',()=>{
    const tips=new Set();

    for(let day=1;day<=30;day++){
      tips.add(getTechnicalTip(id,day,9));
    }

    assert.ok(tips.size>=6);
  });
}

test('Dialogue cannot exceed daily affinity limit',()=>{
  const store=createAffinityStore();
  const npc={id:'colleague',activity:'break'};

  for(let i=0;i<100;i++){
    const result=resolveDialogueChoice({
      npc,
      choice:'casual',
      day:1
    });

    store.gain(npc.id,result.reward,1);
  }

  assert.equal(store.get(npc.id).score,5);
});

test('Legacy affinity save remains compatible',()=>{
  const store=createAffinityStore();

  assert.equal(store.restore({
    version:1,
    records:{
      colleague:{
        score:60,
        day:12,
        earnedToday:3
      }
    }
  }),true);

  assert.equal(store.get('colleague').score,60);
  assert.equal(store.gain('colleague','casual',12),2);
});

test('Quest NPC choices unchanged',()=>{
  for(const id of ['sales','developer','manager']){
    assert.deepEqual(getDialogueChoices({id}),[]);
  }
});