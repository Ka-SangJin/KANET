import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORY_CHAPTERS,STORY_CHOICES,
  normalizeMainStory,getMainStory,
  getStoryEvidence,getStoryEnding,
  getMainStoryProgress,performStoryAdvance
} from '../src/main-story.mjs';

import {
  createLifeStore,performLifeAction,
  getShopPrice,getShopProduct
} from '../src/life-system.mjs';

import {
  CITY_EVENTS,CITY_ERRANDS,getCityMarketPromotion,
  performCityActivity
} from '../src/city-activity-system.mjs';

import {
  HQ_WORK_STORAGE_KEY,HQ_WORK_LABS,
  createHQWorkProgress
} from '../src/hq-work-system.mjs';

import {HQ_PROJECTS} from '../src/hq-project-system.mjs';
import {initialProgress} from '../src/engine.mjs';

import {
  captureSnapshot,restoreSnapshot
} from '../src/cloud-schema.mjs';

function memory(){
  const values=new Map([
    ['router-academy-profile',JSON.stringify({nickname:'Tester'})],
    ['router-academy-v1',JSON.stringify(initialProgress())]
  ]);

  return {
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>values.set(k,String(v)),
    removeItem:k=>values.delete(k)
  };
}

function fixture(){
  return {
    storage:memory(),
    lifeStore:createLifeStore(),
    time:{day:1,hour:14},
    save:()=>true
  };
}

function advance(f,index,choice='technical',extra={}){
  const chapter=STORY_CHAPTERS[index];

  return performStoryAdvance({
    ...f,
    id:{chapter:chapter.id,choice},
    station:chapter.station,
    ...extra
  });
}

function history(count,choice='technical'){
  return {
    version:1,
    history:STORY_CHAPTERS.slice(0,count).map(chapter=>({
      id:chapter.id,day:1,choice
    }))
  };
}

function completeEvidence(f){
  const ids=HQ_WORK_LABS.map(l=>l.id);

  f.storage.setItem('router-academy-v1',JSON.stringify({
    ...initialProgress(),
    xp:1000,
    completed:['link','address','routing'],
    hqWorkRewards:ids
  }));

  f.storage.setItem(HQ_WORK_STORAGE_KEY,JSON.stringify({
    version:1,
    profiles:[{
      nickname:'Tester',
      completed:ids,
      started:ids,
      projects:HQ_PROJECTS.slice(0,2).map(p=>({
        id:p.id,
        stage:p.stages.length,
        attempts:p.stages.map(()=>1)
      }))
    }]
  }));

  assert.ok(createHQWorkProgress(f.storage,'Tester')
    .recordCareerReview({
      day:1,mapId:'hq-cloud',npcId:'hq-cloud-engineer'
    }).success);

  // Existing valid weekly community and passport history.
  const state=f.lifeStore.serialize();

  assert.ok(f.lifeStore.restore({
    ...state,
    community:{
      version:1,
      seminarWeek:0,
      seminars:1,
      seminarXP:20,
      expoWeek:-1,
      expoVisits:0,
      lastRestDay:0,
      lastGalleryDay:0,
      galleryVisits:0,
      viewed:[]
    },
    passport:{
      version:1,
      total:1,
      lastWeek:0,
      collected:['culture'],
      recent:[{week:0,day:1,plan:'culture'}]
    }
  }));

  const event=CITY_EVENTS[0];

  assert.ok(performCityActivity({
    ...f,
    action:'cityEvent',
    id:{id:event.id,choice:event.correct},
    station:event.station
  }).success);

  for(const quest of CITY_ERRANDS.slice(0,3)){
    assert.ok(performCityActivity({
      ...f,
      action:'cityErrandStart',
      id:quest.id,
      station:quest.start
    }).success);

    for(const step of quest.steps){
      assert.ok(performCityActivity({
        ...f,
        action:'cityErrandStep',
        id:quest.id,
        station:step.station
      }).success);
    }
  }
}

test('Seven sequential story chapters',()=>{
  assert.equal(STORY_CHAPTERS.length,7);
  assert.equal(new Set(STORY_CHAPTERS.map(c=>c.id)).size,7);
  assert.equal(STORY_CHOICES.length,3);
});

test('Legacy save starts with no story record',()=>{
  const f=fixture();

  assert.equal(getMainStory(f.lifeStore.serialize()).history.length,0);

  const state=getMainStoryProgress(f.lifeStore.serialize(),{});

  assert.equal(state.current.id,'new-start');
  assert.equal(state.percent,0);
});

test('First chapter has no prerequisites',()=>{
  const f=fixture();

  assert.ok(advance(f,0).success);
  assert.equal(getMainStory(f.lifeStore.serialize()).history.length,1);
});

test('First chapter uses actual community station interaction',()=>{
  const f=fixture();

  const result=performLifeAction({
    ...f,
    action:'cityStoryAdvance',
    id:{chapter:'new-start',choice:'technical'},
    mapId:'plaza',
    player:{x:120,y:112}
  });

  assert.equal(result.success,true,result.reason);
});

test('Future chapter cannot be skipped',()=>{
  const f=fixture();
  assert.equal(advance(f,1).reason,'story-locked');
});

test('Completed chapter cannot be repeated',()=>{
  const f=fixture();

  assert.ok(advance(f,0).success);

  assert.equal(advance(f,0).reason,'story-locked');
});

test('Required evidence must actually exist',()=>{
  const f=fixture();

  advance(f,0);

  assert.equal(advance(f,1).reason,'story-incomplete');
});

test('Remote completion rejected',()=>{
  const f=fixture();

  assert.equal(advance(f,0,'technical',{
    station:'unknown'
  }).reason,'wrong-location');
});

test('Closed location prevents story progress',()=>{
  const f=fixture();

  assert.equal(advance(f,0,'technical',{
    time:{day:1,hour:23}
  }).reason,'closed');
});

test('Unknown choice rejected',()=>{
  assert.equal(advance(fixture(),0,'invalid').reason,'invalid-choice');
});

for(const chapter of STORY_CHAPTERS){
  test(chapter.id+': all requirements checked',()=>{
    const index=STORY_CHAPTERS.indexOf(chapter);

    const state={mainStory:history(index)};

    const missing=getMainStoryProgress(state,{});

    assert.equal(
      missing.current.ready,
      chapter.requirements.length===0
    );

    const evidence=Object.fromEntries(
      chapter.requirements.map(r=>[r.key,r.count])
    );

    assert.ok(getMainStoryProgress(state,evidence).current.ready);
  });
}

test('Complete story with recorded game evidence',()=>{
  const f=fixture();

  completeEvidence(f);

  const evidence=getStoryEvidence(f.lifeStore.serialize(),f.storage);

  assert.ok(evidence.network>=3);
  assert.ok(evidence.departments>=2);
  assert.ok(evidence.reports>=6);
  assert.ok(evidence.projects>=2);
  assert.ok(evidence.reviews>=1);
  assert.ok(evidence.seminars>=1);
  assert.ok(evidence.errands>=3);
  assert.ok(evidence.events>=1);
  assert.ok(evidence.passport>=1);

  for(let index=0;index<STORY_CHAPTERS.length;index++){
    const result=advance(f,index);

    assert.equal(
      result.success,true,
      STORY_CHAPTERS[index].id+': '+result.reason
    );
  }

  const final=getMainStoryProgress(f.lifeStore.serialize(),evidence);

  assert.equal(final.percent,100);
  assert.equal(final.finished,7);
  assert.ok(final.ending);
  assert.equal(final.current,null);
  assert.equal(advance(f,6).reason,'story-completed');
});

for(const choice of STORY_CHOICES){
  test(choice.id+': distinct ending',()=>{
    const ending=getStoryEnding(history(7,choice.id).history);
    assert.ok(ending.title);
    assert.ok(ending.text);
  });
}

test('Three different ending titles',()=>{
  const titles=STORY_CHOICES.map(choice=>
    getStoryEnding(history(7,choice.id).history).title
  );

  assert.equal(new Set(titles).size,3);
});

test('No ending before all chapters completed',()=>{
  assert.equal(getStoryEnding(history(6).history),null);
});

test('Story choices persist after restore',()=>{
  const f=fixture();

  advance(f,0,'learning');

  const restored=createLifeStore();

  assert.ok(restored.restore(f.lifeStore.serialize()));

  assert.equal(
    getMainStory(restored.serialize()).history[0].choice,
    'learning'
  );
});

test('Failed save rolls back story',()=>{
  const f=fixture();
  const before=f.lifeStore.serialize();

  assert.equal(advance(f,0,'technical',{
    save:()=>false
  }).reason,'save-failed');

  assert.deepEqual(f.lifeStore.serialize(),before);
});

test('Invalid chapter sequence rejected',()=>{
  const data=history(2);

  data.history[0].id=STORY_CHAPTERS[3].id;

  assert.equal(normalizeMainStory(data),null);
});

test('Invalid choice and date rejected by normalization',()=>{
  const data=history(1);

  data.history[0].choice='invalid';

  assert.equal(normalizeMainStory(data),null);

  data.history[0].choice='technical';
  data.history[0].day=0;

  assert.equal(normalizeMainStory(data),null);
});

test('Story still available after ordinary city activities',()=>{
  const f=fixture();

  advance(f,0);

  const event=CITY_EVENTS[0];

  assert.ok(performCityActivity({
    ...f,
    action:'cityEvent',
    station:event.station,
    id:{id:event.id,choice:event.correct}
  }).success);

  assert.equal(getMainStory(f.lifeStore.serialize()).history.length,1);
});

test('Story backup included in existing office snapshot',()=>{
  const f=fixture();

  advance(f,0);

  f.storage.setItem('router-academy-office-v1',JSON.stringify({
    nickname:'Tester',
    player:{x:100,y:100},
    gameTime:{day:1,hour:14,minute:0},
    life:f.lifeStore.serialize()
  }));

  const snapshot=captureSnapshot(f.storage);
  const restored=memory();

  restoreSnapshot(restored,snapshot);

  const office=JSON.parse(
    restored.getItem('router-academy-office-v1')
  );

  const life=createLifeStore();

  assert.ok(life.restore(office.life));

  assert.equal(getMainStory(life.serialize()).history.length,1);
});

test('New game clears story history',()=>{
  const f=fixture();

  advance(f,0);
  f.lifeStore.reset();

  assert.equal(getMainStory(f.lifeStore.serialize()).history.length,0);
});

test('Story progression does not grant duplicate XP',()=>{
  const f=fixture();
  const career=f.storage.getItem('router-academy-v1');

  assert.ok(advance(f,0).success);

  assert.equal(f.storage.getItem('router-academy-v1'),career);
});

test('No implicit discount without date or event record',()=>{
  const state=createLifeStore().serialize();

  assert.equal(getCityMarketPromotion(state,undefined),null);
  assert.equal(getCityMarketPromotion(state,6),null);

  assert.equal(
    getShopPrice(state,getShopProduct('sandwich')),
    3200
  );
});