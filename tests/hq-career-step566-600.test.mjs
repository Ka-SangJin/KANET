import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HQ_CAREER_TRACKS,getCareerTrack,
  getCareerWeek,getNetworkExperience,
  makeCareerPath,isValidCareerPath,
  getCareerGrade,makeCareerPlan,
  getCareerPortfolio,makeCareerReview
} from '../src/hq-career-system.mjs';

import {
  createHQWorkProgress,HQ_WORK_STORAGE_KEY,
  HQ_WORK_LABS,getHQWorkLab,
  makeHQWorkLab,executeHQWork,grantHQWorkXP
} from '../src/hq-work-system.mjs';

import {
  HQ_PROJECTS,getHQProject,getHQProjectOverview
} from '../src/hq-project-system.mjs';

import {HQ_STAFF} from '../src/hq-staff.mjs';
import {initialProgress} from '../src/engine.mjs';
import {getRank,getDailySalary} from '../src/career.mjs';

import {
  captureSnapshot,restoreSnapshot,validateSnapshot
} from '../src/cloud-schema.mjs';

const KEY='router-academy-v1';
const MISSION='router-academy-dynamic-missions-v1';

function memory(){
  const values=new Map([
    ['router-academy-profile',JSON.stringify({nickname:'Tester'})],
    [KEY,JSON.stringify(initialProgress())]
  ]);

  return {
    getItem:k=>values.get(k)??null,
    setItem:(k,v)=>values.set(k,String(v)),
    removeItem:k=>values.delete(k)
  };
}

function store(storage=memory()){
  return createHQWorkProgress(storage,'Tester');
}

function evidence(extra={}){
  return {
    completed:[],
    reported:[],
    network:[],
    projects:getHQProjectOverview(),
    ...extra
  };
}

function solveLinux(storage){
  const lab=makeHQWorkLab('linux-service');

  for(const command of [
    'systemctl start nginx',
    'systemctl enable nginx',
    'curl http://localhost'
  ]){
    executeHQWork(lab,command);
  }

  assert.ok(store(storage).complete(lab));
}

function reportLinux(storage){
  const report=grantHQWorkXP(storage,{
    nickname:'Tester',
    npcId:'hq-cloud-engineer',
    mapId:'hq-cloud',
    id:'linux-service'
  });

  assert.ok(report.success);
}

test('Five career specializations',()=>{
  assert.equal(HQ_CAREER_TRACKS.length,5);
  assert.equal(HQ_WORK_LABS.length,28);
  assert.equal(HQ_PROJECTS.length,4);
});

for(const track of HQ_CAREER_TRACKS){
  test(track.id+': real lab and project references',()=>{
    for(const id of track.labs)assert.ok(getHQWorkLab(id));
    for(const id of track.projects)assert.ok(getHQProject(id));
    assert.ok(HQ_STAFF.some(n=>n.mapId===track.mapId));
  });

  test(track.id+': selection persists',()=>{
    const storage=memory();

    assert.ok(store(storage).selectCareerTrack(track.id).success);

    assert.equal(
      store(storage).getCareerPortfolio({day:1}).track.id,
      track.id
    );
  });

  test(track.id+': progress based specialization score',()=>{
    const path={...makeCareerPath(),track:track.id};

    const empty=getCareerPortfolio(path,evidence(),0);

    assert.equal(empty.score,0);
    assert.equal(empty.grade,'D');

    const complete=getCareerPortfolio(
      path,
      evidence({
        completed:track.labs,
        reported:track.labs,
        projects:track.projects.map(id=>({
          id,status:'completed',finished:5
        })),
        network:['1','2','3','4','5']
      }),
      1000
    );

    assert.equal(complete.score,100);
    assert.equal(complete.grade,'S');
  });

  test(track.id+': daily and weekly planning',()=>{
    const path={...makeCareerPath(),track:track.id};

    const daily=makeCareerPlan(path,'daily',1,evidence());
    const weekly=makeCareerPlan(path,'weekly',1,evidence());

    assert.ok(daily.success);
    assert.ok(weekly.success);
    assert.equal(daily.plan.targets.length,1);
    assert.ok(weekly.plan.targets.length<=3);
  });

  test(track.id+': review requires actual department mentor',()=>{
    const storage=memory();
    const progress=store(storage);

    progress.selectCareerTrack(track.id);

    const mentor=HQ_STAFF.find(n=>n.mapId===track.mapId);

    assert.equal(
      progress.recordCareerReview({day:1,mapId:track.mapId}).reason,
      'wrong-supervisor'
    );

    assert.ok(progress.recordCareerReview({
      day:1,mapId:track.mapId,npcId:mentor.id
    }).success);
  });
}

test('Game week boundaries',()=>{
  assert.equal(getCareerWeek(1),1);
  assert.equal(getCareerWeek(7),1);
  assert.equal(getCareerWeek(8),2);
  assert.equal(getCareerWeek(14),2);
  assert.equal(getCareerWeek(0),null);
});

test('Career grades',()=>{
  assert.equal(getCareerGrade(90),'S');
  assert.equal(getCareerGrade(75),'A');
  assert.equal(getCareerGrade(55),'B');
  assert.equal(getCareerGrade(30),'C');
  assert.equal(getCareerGrade(29),'D');
});

test('Existing rank and salary preserved',()=>{
  const storage=memory();

  storage.setItem(KEY,JSON.stringify({...initialProgress(),xp:800}));

  const before=storage.getItem(KEY);

  const progress=store(storage);

  progress.selectCareerTrack('data');

  const portfolio=progress.getCareerPortfolio({day:1});

  assert.equal(portfolio.rank.id,getRank(800).id);
  assert.equal(getDailySalary(portfolio.xp),getDailySalary(800));
  assert.equal(storage.getItem(KEY),before);
});

test('Existing fixed and dynamic network missions recognized',()=>{
  const storage=memory();

  storage.setItem(MISSION,JSON.stringify({
    version:1,
    missions:{
      'dynamic-1':{
        id:'dynamic-1',
        status:'completed',
        working:{completed:true}
      },
      'dynamic-2':{
        id:'dynamic-2',
        status:'active',
        working:{completed:false}
      }
    }
  }));

  assert.deepEqual(
    getNetworkExperience({
      completed:['link','link','unknown']
    },storage),
    ['link','dynamic-1']
  );
});

test('Corrupt dynamic mission history handled',()=>{
  const storage=memory();
  storage.setItem(MISSION,'invalid');

  assert.deepEqual(
    getNetworkExperience({completed:['link']},storage),
    ['link']
  );
});

test('Network goal requires new mission completion',()=>{
  const storage=memory();

  storage.setItem(KEY,JSON.stringify({
    ...initialProgress(),
    completed:['link']
  }));

  const progress=store(storage);

  assert.ok(progress.assignCareerPlan('daily',1).success);

  assert.equal(
    progress.getCareerPortfolio({day:1}).daily.completed,
    0
  );

  storage.setItem(KEY,JSON.stringify({
    ...initialProgress(),
    completed:['link','address']
  }));

  assert.equal(
    progress.getCareerPortfolio({day:1}).daily.status,
    'completed'
  );
});

test('Lab completion alone does not satisfy report objective',()=>{
  const storage=memory();
  const progress=store(storage);

  progress.selectCareerTrack('cloud');
  assert.ok(progress.assignCareerPlan('daily',1).success);

  solveLinux(storage);

  assert.equal(
    progress.getCareerPortfolio({day:1}).daily.completed,0
  );

  reportLinux(storage);

  assert.equal(
    progress.getCareerPortfolio({day:1}).daily.status,'completed'
  );
});

test('Previously reported labs not assigned again',()=>{
  const storage=memory();
  const progress=store(storage);

  progress.selectCareerTrack('cloud');

  solveLinux(storage);
  reportLinux(storage);

  assert.ok(progress.assignCareerPlan('daily',1).success);

  const target=progress.getCareerPortfolio({day:1}).daily.targets[0];

  assert.notEqual(target.id,'linux-service');
  assert.equal(target.done,false);
});

test('Daily goal cannot be reassigned on same day',()=>{
  const progress=store();

  assert.ok(progress.assignCareerPlan('daily',1).success);

  assert.equal(
    progress.assignCareerPlan('daily',1).reason,
    'already-assigned'
  );
});

test('Daily plan expires on next day',()=>{
  const progress=store();

  progress.assignCareerPlan('daily',1);

  assert.equal(
    progress.getCareerPortfolio({day:2}).daily.status,
    'expired'
  );

  assert.ok(progress.assignCareerPlan('daily',2).success);
});

test('Weekly goal expires on next game week',()=>{
  const progress=store();

  assert.ok(progress.assignCareerPlan('weekly',1).success);

  assert.equal(
    progress.assignCareerPlan('weekly',7).reason,
    'already-assigned'
  );

  assert.equal(
    progress.getCareerPortfolio({day:8}).weekly.status,
    'expired'
  );

  assert.ok(progress.assignCareerPlan('weekly',8).success);
});

test('Changing specialization preserves existing plans',()=>{
  const progress=store();

  progress.selectCareerTrack('cloud');
  progress.assignCareerPlan('daily',1);
  progress.selectCareerTrack('data');

  const portfolio=progress.getCareerPortfolio({day:1});

  assert.equal(portfolio.track.id,'data');
  assert.equal(portfolio.daily.track,'cloud');

  assert.equal(
    progress.assignCareerPlan('daily',1).reason,
    'already-assigned'
  );
});

test('Weekly plan includes new project milestones',()=>{
  const path={...makeCareerPath(),track:'cloud'};

  const result=makeCareerPlan(path,'weekly',1,evidence());

  const target=result.plan.targets.find(t=>t.kind==='project');

  assert.ok(target);
  assert.equal(target.stage,1);
});

test('One personnel review per game week',()=>{
  const storage=memory();
  const progress=store(storage);

  const request={
    day:1,mapId:'hq-cloud',npcId:'hq-cloud-engineer'
  };

  assert.ok(progress.recordCareerReview(request).success);

  assert.equal(
    progress.recordCareerReview({...request,day:7}).reason,
    'already-reviewed'
  );

  assert.ok(progress.recordCareerReview({...request,day:8}).success);

  assert.equal(
    store(storage).getCareerPortfolio({day:8}).reviews.length,2
  );
});

test('Personnel review does not award additional XP',()=>{
  const storage=memory();
  const before=storage.getItem(KEY);

  assert.ok(store(storage).recordCareerReview({
    day:1,mapId:'hq-cloud',npcId:'hq-cloud-engineer'
  }).success);

  assert.equal(storage.getItem(KEY),before);
});

test('Schedule follows existing meeting system',()=>{
  const data=store().getCareerPortfolio({
    day:1,hour:10,minute:30
  });

  assert.equal(data.meeting.id,'morning');
  assert.equal(data.nextMeeting.id,'afternoon');
});

test('Career and project data coexist',()=>{
  const progress=store();

  assert.ok(progress.startProject(HQ_PROJECTS[0].id).success);
  assert.ok(progress.selectCareerTrack('cloud').success);
  assert.ok(progress.start('linux-service'));

  assert.equal(progress.getProjects()[0].status,'active');
  assert.equal(progress.getCareerPortfolio({day:1}).track.id,'cloud');
});

test('Old saves without career path remain compatible',()=>{
  const storage=memory();

  storage.setItem(HQ_WORK_STORAGE_KEY,JSON.stringify({
    version:1,
    profiles:[{nickname:'Tester',completed:[]}]
  }));

  assert.equal(
    store(storage).getCareerPortfolio({day:1}).track.id,'network'
  );
});

test('Invalid career paths rejected',()=>{
  assert.ok(getCareerTrack('network'));
  assert.ok(isValidCareerPath(makeCareerPath()));
  assert.equal(isValidCareerPath({track:'unknown',reviews:[]}),false);
  assert.equal(isValidCareerPath({track:'network',reviews:null}),false);
});

test('Invalid timestamps rejected',()=>{
  const progress=store();

  assert.equal(progress.assignCareerPlan('daily',0).success,false);
  assert.equal(progress.assignCareerPlan('weekly',NaN).success,false);
});

test('Career profile mismatch rejected',()=>{
  const progress=createHQWorkProgress(memory(),'Other');

  assert.equal(progress.selectCareerTrack('cloud').success,false);
});

test('Storage failure cannot save review',()=>{
  const storage=memory();

  storage.setItem=()=>{throw Error('quota');};

  assert.equal(store(storage).recordCareerReview({
    day:1,mapId:'hq-cloud',npcId:'hq-cloud-engineer'
  }).reason,'storage');
});

test('Career data included in existing cloud backup',()=>{
  const storage=memory();
  const progress=store(storage);

  progress.selectCareerTrack('cloud');
  progress.assignCareerPlan('daily',1);

  const snapshot=captureSnapshot(storage);

  const restored=memory();

  restoreSnapshot(restored,snapshot);

  assert.deepEqual(
    store(restored).getCareerPortfolio({day:1}),
    progress.getCareerPortfolio({day:1})
  );
});

test('Invalid saved career path rejected by cloud validation',()=>{
  const storage=memory();
  const progress=store(storage);

  progress.selectCareerTrack('cloud');

  const snapshot=captureSnapshot(storage);
  const data=JSON.parse(snapshot.entries[HQ_WORK_STORAGE_KEY]);

  data.profiles[0].careerPath.track='invalid';

  snapshot.entries[HQ_WORK_STORAGE_KEY]=JSON.stringify(data);

  assert.throws(()=>validateSnapshot(snapshot));
});