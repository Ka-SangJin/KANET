import {
  DATA_SECURITY_LABS,makeDataSecurityState,
  gradeDataSecurityChecks,executeDataSecurityWork
} from './hq-data-security-labs.mjs';
import {
  DEV_WORK_LABS,makeDevWorkState,
  gradeDevWorkChecks,executeDevWork
} from './hq-development-labs.mjs';

import {
  EXPANDED_WORK_LABS,makeExpandedWorkState,
  gradeExpandedWorkChecks,executeExpandedWork
} from './hq-expanded-labs.mjs';
import {HQ_STAFF} from './hq-staff.mjs';
import {
  getCareerTrack,makeCareerPath,isValidCareerPath,
  getNetworkExperience,getCareerPortfolio,
  makeCareerPlan,makeCareerReview
} from './hq-career-system.mjs';
import {
  isValidProjectRecords,makeProjectRecord,
  getHQProjectOverview,evaluateProjectSubmission
} from './hq-project-system.mjs';
import {normalizeCareerProgress} from './meeting-system.mjs';

const definitions=[
  {
    id:'linux-service',
    title:'Linux 웹 서비스 장애 복구',
    label:'Linux 서비스',
    task:'Nginx 서비스를 실행하고 자동 시작을 설정한 뒤 HTTP 응답을 확인하세요.',
    help:[
      'systemctl status nginx',
      'systemctl start|stop|enable|disable nginx',
      'journalctl -u nginx',
      'curl http://localhost'
    ],
    x:152,y:288
  },
  {
    id:'linux-permission',
    title:'Linux 파일 접근 권한 복구',
    label:'Linux 권한',
    task:'config.env의 소유자와 그룹을 app:app, 권한을 640으로 설정하고 app 계정의 읽기 접근을 검사하세요.',
    help:[
      'ls -l /srv/app/config.env',
      'chmod MODE /srv/app/config.env',
      'chown OWNER:GROUP /srv/app/config.env',
      'sudo -u app test -r /srv/app/config.env'
    ],
    x:312,y:288
  },
  {
    id:'cloud-firewall',
    title:'클라우드 접근 정책 수정',
    label:'클라우드 보안',
    task:'가상 보안 그룹에서 HTTPS 443을 허용하고 공개 SSH 22를 차단하세요. 두 포트의 접근 결과를 모두 검증해야 합니다.',
    help:[
      'cloud sg show',
      'cloud sg allow tcp PORT',
      'cloud sg revoke tcp PORT',
      'cloud probe PORT'
    ],
    x:800,y:288
  },
  {
    id:'cloud-backup',
    title:'클라우드 백업 및 복구 검증',
    label:'클라우드 백업',
    task:'스냅샷을 생성하고 7일 보존 정책을 설정한 뒤 테스트 복구와 데이터 무결성 검증을 완료하세요.',
    help:[
      'cloud backup status',
      'cloud backup create',
      'cloud backup retention DAYS',
      'cloud backup restore-test',
      'cloud backup verify'
    ],
    x:960,y:288
  }
];

export const HQ_WORK_LABS=Object.freeze(
  [...definitions,...DEV_WORK_LABS,...DATA_SECURITY_LABS,...EXPANDED_WORK_LABS].map(d=>Object.freeze({
    ...d,help:Object.freeze(d.help)
  }))
);

export const HQ_WORK_STATIONS=Object.freeze(
  HQ_WORK_LABS.map(d=>Object.freeze({
    id:d.id,
    mapId:d.mapId??'hq-cloud',
    label:d.label,
    interactionX:d.x,
    interactionY:d.y,
    desk:Object.freeze({
      x:d.x-48,y:d.y-96,width:96,height:44
    }),
    range:34
  }))
);

export function findNearbyHQWork(mapId,player){
  if(!Number.isFinite(player?.x)||
    !Number.isFinite(player?.y))return null;

  let best=null;
  let distance=Infinity;

  for(const s of HQ_WORK_STATIONS){
    if(s.mapId!==mapId)continue;

    const px=player.x+16;
    const py=player.y+44;

    const desk=s.desk;

    const closestX=Math.max(desk.x,
      Math.min(px,desk.x+desk.width));

    const closestY=Math.max(desk.y,
      Math.min(py,desk.y+desk.height));

    const d=Math.min(
      Math.hypot(px-s.interactionX,py-s.interactionY),
      Math.hypot(px-closestX,py-closestY)
    );

    if(d<=s.range&&d<distance){
      best=s;
      distance=d;
    }
  }

  return best;
}

export function getHQWorkstationAt(mapId,x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;

  return HQ_WORK_STATIONS.find(s=>
    s.mapId===mapId&&
    x>=s.desk.x&&x<=s.desk.x+s.desk.width&&
    y>=s.desk.y-25&&y<=s.desk.y+s.desk.height
  )??null;
}

export function getHQWorkLab(id){
  return HQ_WORK_LABS.find(l=>l.id===id)??null;
}

export function makeHQWorkLab(id){
  if(!getHQWorkLab(id))throw Error('Unknown lab');

  const initial={
    'linux-service':{
      active:false,enabled:false
    },
    'linux-permission':{
      owner:'root',group:'root',mode:'600'
    },
    'cloud-firewall':{
      ports:[22]
    },
    'cloud-backup':{
      source:['employee-101','employee-102','employee-103'],
      snapshot:null,restored:null,retention:1
    }
  };

  return {
    id,
    state:initial[id]??makeDevWorkState(id)??makeDataSecurityState(id)??makeExpandedWorkState(id),
    verified:false,
    probes:{},
    commands:0
  };
}

function equalData(a,b){
  return Array.isArray(a)&&Array.isArray(b)&&
    JSON.stringify(a)===JSON.stringify(b);
}

function permissionReadable(s){
  const index=s.owner==='app'?0:s.group==='app'?1:2;
  return (Number(s.mode[index])&4)!==0;
}

function invalidate(lab){
  lab.verified=false;
  lab.probes={};
}

export function gradeHQWork(lab){
  if(!getHQWorkLab(lab?.id)||!lab?.state){
    return {success:false,checks:[]};
  }

  const s=lab.state;
  let checks=gradeDevWorkChecks(lab)??gradeDataSecurityChecks(lab)??gradeExpandedWorkChecks(lab)??[];

  if(lab.id==='linux-service'){
    checks=[
      ['서비스 실행',s.active===true],
      ['자동 시작 설정',s.enabled===true],
      ['HTTP 응답 확인',lab.verified===true]
    ];
  }

  if(lab.id==='linux-permission'){
    checks=[
      ['소유자 app',s.owner==='app'],
      ['그룹 app',s.group==='app'],
      ['파일 권한 640',s.mode==='640'],
      ['app 읽기 접근 검증',lab.verified===true]
    ];
  }

  if(lab.id==='cloud-firewall'){
    checks=[
      ['HTTPS 허용',s.ports.includes(443)],
      ['공개 SSH 차단',!s.ports.includes(22)],
      ['HTTPS 연결 검증',lab.probes[443]===true],
      ['SSH 차단 검증',lab.probes[22]===false]
    ];
  }

  if(lab.id==='cloud-backup'){
    checks=[
      ['스냅샷 생성',equalData(s.source,s.snapshot)],
      ['7일 보존 설정',s.retention===7],
      ['테스트 복구',equalData(s.source,s.restored)],
      ['무결성 검증',lab.verified===true]
    ];
  }

  return {
    success:checks.length>0&&checks.every(c=>c[1]),
    checks:checks.map(([label,passed])=>({label,passed}))
  };
}

export function executeHQWork(lab,input){
  const definition=getHQWorkLab(lab?.id);

  if(!definition||!lab?.state){
    return '% Invalid laboratory';
  }

  const command=String(input??'').trim().replace(/\s+/g,' ');

  if(!command)return '';
  if(command.length>180)return '% Command too long';

  lab.commands++;

  if(command==='help'){
    return definition.help.join('\n');
  }

  const devResult=executeDevWork(lab,command);
  if(devResult!==null)return devResult;
  const extraResult=executeDataSecurityWork(lab,command);
  if(extraResult!==null)return extraResult;

  const expandedResult=executeExpandedWork(lab,command);

  if(expandedResult!==null)return expandedResult;

  const s=lab.state;

  if(lab.id==='linux-service'){
    const cmd=command.replace(/^sudo /,'');

    if(cmd==='systemctl status nginx'){
      return 'nginx.service\nActive: '+
        (s.active?'active (running)':'inactive (dead)')+
        '\nStartup: '+(s.enabled?'enabled':'disabled');
    }

    if(cmd==='journalctl -u nginx'){
      return s.active
        ?'nginx: Web server started successfully.'
        :'nginx: Service is stopped. HTTP unavailable.';
    }

    const match=cmd.match(
      /^systemctl (start|stop|enable|disable) nginx$/
    );

    if(match){
      invalidate(lab);

      if(match[1]==='start')s.active=true;
      if(match[1]==='stop')s.active=false;
      if(match[1]==='enable')s.enabled=true;
      if(match[1]==='disable')s.enabled=false;

      return 'OK: nginx '+match[1];
    }

    if(cmd==='curl http://localhost'){
      lab.verified=s.active===true;

      return s.active
        ?'HTTP/1.1 200 OK\nKANET Web Service'
        :'curl: Connection refused';
    }
  }

  if(lab.id==='linux-permission'){
    const cmd=command.replace(/^sudo /,'');

    if(cmd==='ls -l /srv/app/config.env'){
      return 'mode='+s.mode+' '+s.owner+' '+s.group+
        ' /srv/app/config.env';
    }

    const chmod=cmd.match(
      /^chmod ([0-7]{3}) \/srv\/app\/config\.env$/
    );

    if(chmod){
      invalidate(lab);
      s.mode=chmod[1];
      return 'OK: mode '+s.mode;
    }

    const chown=cmd.match(
      /^chown (app|root):(app|root) \/srv\/app\/config\.env$/
    );

    if(chown){
      invalidate(lab);
      s.owner=chown[1];
      s.group=chown[2];
      return 'OK: owner '+s.owner+':'+s.group;
    }

    if(command==='sudo -u app test -r /srv/app/config.env'){
      lab.verified=permissionReadable(s);
      return lab.verified
        ?'PASS: app can read config.env'
        :'FAIL: Permission denied';
    }
  }

  if(lab.id==='cloud-firewall'){
    if(command==='cloud sg show'){
      return 'Allowed inbound TCP: '+(s.ports.join(', ')||'none');
    }

    const rule=command.match(
      /^cloud sg (allow|revoke) tcp (22|443)$/
    );

    if(rule){
      invalidate(lab);
      const port=Number(rule[2]);

      if(rule[1]==='allow'){
        if(!s.ports.includes(port))s.ports.push(port);
      }else{
        s.ports=s.ports.filter(p=>p!==port);
      }

      return 'OK: '+rule[1]+' TCP '+port;
    }

    const probe=command.match(/^cloud probe (22|443)$/);

    if(probe){
      const port=Number(probe[1]);
      const reachable=s.ports.includes(port);
      lab.probes[port]=reachable;

      return 'TCP '+port+': '+(
        reachable?'REACHABLE':'BLOCKED'
      );
    }
  }

  if(lab.id==='cloud-backup'){
    if(command==='cloud backup status'){
      return [
        'Snapshot: '+(s.snapshot?'available':'missing'),
        'Retention: '+s.retention+' days',
        'Test restore: '+(s.restored?'available':'not run')
      ].join('\n');
    }

    if(command==='cloud backup create'){
      invalidate(lab);
      s.snapshot=[...s.source];
      s.restored=null;
      return 'OK: Snapshot created';
    }

    const retention=command.match(
      /^cloud backup retention (\d+)$/
    );

    if(retention){
      const days=Number(retention[1]);

      if(days<1||days>30){
        return '% Retention must be 1-30 days';
      }

      invalidate(lab);
      s.retention=days;
      return 'OK: Retention '+days+' days';
    }

    if(command==='cloud backup restore-test'){
      if(!s.snapshot)return '% Snapshot missing';

      invalidate(lab);
      s.restored=[...s.snapshot];
      return 'OK: Isolated test restore completed';
    }

    if(command==='cloud backup verify'){
      lab.verified=equalData(s.source,s.restored);

      return lab.verified
        ?'PASS: Restored data matches source'
        :'FAIL: Restore or data integrity incomplete';
    }
  }

  return '% Unknown or unsupported virtual command';
}

export const HQ_WORK_STORAGE_KEY='kanet-hq-work-progress-v1';

export const HQ_DEPARTMENTS=Object.freeze([
  Object.freeze({id:'hq-cloud',floor:2,title:'클라우드 인프라팀'}),
  Object.freeze({id:'hq-development',floor:3,title:'소프트웨어 개발팀'}),
  Object.freeze({id:'hq-data',floor:4,title:'데이터·AI팀'}),
  Object.freeze({id:'hq-security',floor:5,title:'정보보안팀'})
]);

export function getHQWorkDepartment(mapId){
  return HQ_DEPARTMENTS.find(d=>d.id===mapId)??null;
}

function normalizeWorkIds(value){
  return Array.isArray(value)
    ?[...new Set(value.filter(id=>typeof id==='string'&&getHQWorkLab(id)))]
    :[];
}

const WORK_REWARD_POLICY=Object.freeze({
  'linux-service':[3,50],
  'linux-permission':[1,25],
  'cloud-firewall':[2,40],
  'cloud-backup':[2,40],

  'git-branch':[1,25],
  'git-merge':[2,40],
  'ci-repair':[2,40],
  'deployment-recovery':[3,50],

  'sql-index':[1,25],
  'sql-transaction':[2,40],
  'ai-data-split':[2,40],
  'ai-model-release':[3,50],

  'security-rbac':[2,40],
  'security-audit':[2,40],
  'security-config':[2,40],
  'security-integrity':[3,50]
});

export function getHQWorkRewardPolicy(id){
  const definition=getHQWorkLab(id);
  if(!definition)return null;

  const [difficulty,xp]=WORK_REWARD_POLICY[id]??
    [definition.difficulty??1,definition.xp??25];

  return {
    difficulty,
    xp,
    priority:difficulty===3?'높음':difficulty===2?'보통':'낮음'
  };
}

export function getHQSupervisor(npcId,mapId){
  return HQ_STAFF.find(
    npc=>npc.id===npcId&&npc.mapId===mapId
  )??null;
}

function readHQCareer(storage,nickname){
  const name=String(nickname??'').trim().slice(0,80);

  const profile=JSON.parse(
    storage.getItem('router-academy-profile')??'null'
  );

  if(!name||
     String(profile?.nickname??'').trim().slice(0,80)!==name){
    throw Error('Profile mismatch');
  }

  const raw=storage.getItem('router-academy-v1');

  const career=normalizeCareerProgress(
    raw===null?null:JSON.parse(raw)
  );

  const rewards=career.hqWorkRewards??[];

  if(!Array.isArray(rewards)||
     !rewards.every(id=>typeof id==='string'&&getHQWorkLab(id))||
     new Set(rewards).size!==rewards.length){
    throw Error('Invalid HQ reward history');
  }

  return {career,rewards};
}

export function getHQWorkRewarded(storage,nickname){
  try{
    return [...readHQCareer(storage,nickname).rewards];
  }catch{
    return [];
  }
}

export function grantHQWorkXP(
  storage,{nickname,npcId,mapId,id}={}
){
  const supervisor=getHQSupervisor(npcId,mapId);
  const station=HQ_WORK_STATIONS.find(s=>s.id===id);

  if(!supervisor||!station||station.mapId!==mapId){
    return {success:false,reason:'wrong-department'};
  }

  try{
    const {career,rewards}=readHQCareer(storage,nickname);

    const progress=createHQWorkProgress(storage,nickname);

    if(!progress.getCompleted().includes(id)){
      return {success:false,reason:'incomplete'};
    }

    if(rewards.includes(id)){
      return {
        success:true,
        granted:false,
        xp:0,
        totalXP:career.xp
      };
    }

    const policy=getHQWorkRewardPolicy(id);
    const totalXP=career.xp+policy.xp;

    if(!Number.isSafeInteger(totalXP)){
      return {success:false,reason:'overflow'};
    }

    const updated={
      ...career,
      xp:totalXP,
      hqWorkRewards:[...rewards,id]
    };

    storage.setItem(
      'router-academy-v1',
      JSON.stringify(updated)
    );

    return {
      success:true,
      granted:true,
      xp:policy.xp,
      totalXP
    };
  }catch{
    return {success:false,reason:'storage'};
  }
}

export function getHQWorkOverview(mapId,progress={}){
  const department=getHQWorkDepartment(mapId);

  if(!department)return null;

  const completed=normalizeWorkIds(progress?.completed);
  const started=normalizeWorkIds(progress?.started);

  const tickets=HQ_WORK_STATIONS
    .filter(s=>s.mapId===mapId)
    .map((station,index)=>{
      const definition=getHQWorkLab(station.id);

      return {
        id:station.id,
        number:'IT-'+department.floor+'0'+(index+1),
        title:definition.title,
        task:definition.task,
        ...getHQWorkRewardPolicy(station.id),
        status:completed.includes(station.id)
          ?'completed'
          :started.includes(station.id)
            ?'in-progress'
            :'available'
      };
    });

  const done=tickets.filter(t=>t.status==='completed').length;
  const active=tickets.filter(t=>t.status==='in-progress').length;
  const total=tickets.length;

  return {
    department,
    tickets,
    total,
    completed:done,
    active,
    available:total-done-active,
    percent:total?Math.round(done/total*100):0,
    level:done===total&&total>0
      ?'부서 실습 마스터'
      :done>=2
        ?'실무 적응'
        :done>=1
          ?'기초 경험'
          :'입문'
  };
}

export function filterHQWorkTickets(tickets,filter='all',rewarded=[]){
  if(!Array.isArray(tickets))return [];

  const reports=new Set(normalizeWorkIds(rewarded));

  return tickets.filter(ticket=>{
    switch(filter){
      case 'available':return ticket.status==='available';
      case 'in-progress':return ticket.status==='in-progress';
      case 'report-pending':
        return ticket.status==='completed'&&!reports.has(ticket.id);
      case 'reported':
        return ticket.status==='completed'&&reports.has(ticket.id);
      default:return true;
    }
  });
}

export function isValidHQWorkProgress(data){
  if(!data||data.version!==1||!Array.isArray(data.profiles)){
    return false;
  }

  const validIds=ids=>
    Array.isArray(ids)&&
    ids.every(id=>typeof id==='string'&&getHQWorkLab(id))&&
    new Set(ids).size===ids.length;

  const names=new Set();

  for(const profile of data.profiles){
    if(!profile||
       typeof profile.nickname!=='string'||
       !profile.nickname.trim()||
       profile.nickname.length>80||
       names.has(profile.nickname)||
       !validIds(profile.completed)||
       (profile.started!==undefined&&!validIds(profile.started))||
       (profile.projects!==undefined&&!isValidProjectRecords(profile.projects))||
       (profile.careerPath!==undefined&&!isValidCareerPath(profile.careerPath))){
      return false;
    }

    names.add(profile.nickname);
  }

  return true;
}

export function createHQWorkProgress(storage,nickname){
  const profile=String(nickname??'').trim().slice(0,80);

  function load(){
    try{
      const data=JSON.parse(
        storage.getItem(HQ_WORK_STORAGE_KEY)||'{}'
      );

      if(data?.version===1&&Array.isArray(data.profiles)){
        return data;
      }
    }catch{}

    return {version:1,profiles:[]};
  }

  function readRecord(data=load()){
    const record=data.profiles.find(p=>p?.nickname===profile);

    return {
      nickname:profile,
      completed:normalizeWorkIds(record?.completed),
      started:normalizeWorkIds(record?.started),
      ...(record?.projects!==undefined?{projects:record.projects}:{}),
      ...(record?.careerPath!==undefined?{careerPath:record.careerPath}:{})
    };
  }

  function save(data,record){
    data.profiles=data.profiles.filter(p=>p?.nickname!==profile);
    data.profiles.push(record);

    try{
      storage.setItem(HQ_WORK_STORAGE_KEY,JSON.stringify(data));
      return true;
    }catch{
      return false;
    }
  }

  function getCompleted(){
    return readRecord().completed;
  }

  function getStarted(){
    return readRecord().started;
  }

  function readProjectData(){
    const raw=storage.getItem(HQ_WORK_STORAGE_KEY);

    const data=raw===null
      ?{version:1,profiles:[]}
      :JSON.parse(raw);

    if(!isValidHQWorkProgress(data)){
      throw Error('Invalid work progress');
    }

    return data;
  }

  function getProjects(){
    const record=readRecord();

    return getHQProjectOverview(
      record.projects??[],
      record.completed,
      getHQWorkRewarded(storage,profile)
    );
  }

  function startProject(id){
    const created=makeProjectRecord(id);

    if(!created)return {success:false,reason:'invalid-project'};

    try{
      readHQCareer(storage,profile);

      const data=readProjectData();
      const record=readRecord(data);
      const projects=record.projects??[];

      if(projects.some(p=>p.id===id)){
        return {success:true,reason:'already-started'};
      }

      record.projects=[...projects,created];

      return save(data,record)
        ?{success:true,reason:'started'}
        :{success:false,reason:'storage'};
    }catch{
      return {success:false,reason:'storage'};
    }
  }

  function submitProject(id,{choice,mapId,npcId}={}){
    try{
      const {rewards}=readHQCareer(storage,profile);
      const data=readProjectData();
      const record=readRecord(data);
      const projects=record.projects??[];

      const project=projects.find(p=>p.id===id);

      if(!project)return {success:false,reason:'not-started'};

      const result=evaluateProjectSubmission(project,{
        choice,mapId,
        supervisorApproved:Boolean(getHQSupervisor(npcId,mapId)),
        completed:record.completed,
        rewarded:rewards
      });

      if(!result.record)return result;

      record.projects=projects.map(p=>
        p.id===id?result.record:p
      );

      if(!save(data,record)){
        return {success:false,reason:'storage'};
      }

      const {record:updated,...outcome}=result;
      return outcome;
    }catch{
      return {success:false,reason:'storage'};
    }
  }

  function careerEvidence(record,career,rewards){
    const reported=rewards.filter(id=>record.completed.includes(id));

    return {
      completed:record.completed,
      reported,
      projects:getHQProjectOverview(
        record.projects??[],record.completed,reported
      ),
      network:getNetworkExperience(career,storage)
    };
  }

  function getPortfolio(clock={}){
    try{
      const {career,rewards}=readHQCareer(storage,profile);
      const data=readProjectData();
      const record=readRecord(data);

      return getCareerPortfolio(
        record.careerPath??makeCareerPath(),
        careerEvidence(record,career,rewards),
        career.xp,clock
      );
    }catch{
      return null;
    }
  }

  function updateCareerPath(action){
    try{
      const {career,rewards}=readHQCareer(storage,profile);
      const data=readProjectData();
      const record=readRecord(data);

      const careerPath=structuredClone(
        record.careerPath??makeCareerPath()
      );

      const evidence=careerEvidence(record,career,rewards);

      const result=action(careerPath,evidence,career);

      if(!result.success)return result;

      if(!isValidCareerPath(careerPath)){
        return {success:false,reason:'storage'};
      }

      record.careerPath=careerPath;

      return save(data,record)
        ?result
        :{success:false,reason:'storage'};
    }catch{
      return {success:false,reason:'storage'};
    }
  }

  function selectCareerTrack(id){
    if(!getCareerTrack(id)){
      return {success:false,reason:'invalid-track'};
    }

    return updateCareerPath(careerPath=>{
      careerPath.track=id;
      return {success:true,reason:'selected'};
    });
  }

  function assignCareerPlan(type,day){
    return updateCareerPath((careerPath,evidence)=>{
      const result=makeCareerPlan(careerPath,type,day,evidence);

      if(result.success)careerPath[type]=result.plan;

      return result;
    });
  }

  function recordCareerReview({day,mapId,npcId}={}){
    return updateCareerPath((careerPath,evidence,career)=>{
      const track=getCareerTrack(careerPath.track);

      if(track.mapId!==mapId||!getHQSupervisor(npcId,mapId)){
        return {success:false,reason:'wrong-supervisor'};
      }

      const portfolio=getCareerPortfolio(
        careerPath,evidence,career.xp,{day}
      );

      const result=makeCareerReview(careerPath,portfolio,day);

      if(result.success){
        careerPath.reviews=[
          ...careerPath.reviews,result.review
        ].slice(-20);
      }

      return result;
    });
  }

  return Object.freeze({
    getCompleted,
    getStarted,
    getCareerPortfolio:getPortfolio,
    selectCareerTrack,
    assignCareerPlan,
    recordCareerReview,
    getProjects,
    startProject,
    submitProject,

    getOverview(mapId){
      return getHQWorkOverview(mapId,readRecord());
    },

    start(id){
      if(!profile||!getHQWorkLab(id))return false;

      const data=load();
      const record=readRecord(data);

      if(record.completed.includes(id)||
         record.started.includes(id))return true;

      record.started.push(id);

      return save(data,record);
    },

    complete(lab){
      if(!profile||!gradeHQWork(lab).success)return false;

      const data=load();
      const record=readRecord(data);

      if(record.completed.includes(lab.id))return true;

      record.completed.push(lab.id);

      if(!record.started.includes(lab.id)){
        record.started.push(lab.id);
      }

      return save(data,record);
    }
  });
}
