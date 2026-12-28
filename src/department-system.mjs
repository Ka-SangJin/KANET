import {RANKS,getRank} from './career.mjs';
import {OFFICE_DESKS} from './office-expansion.mjs';

const definitions=[
 ['ops_support','한지민','사원','operations','네트워크 운영팀','link',4,26,[[368,130],[392,130]],'인터페이스 상태와 사내 연결 장애를 점검해요.'],
 ['ops_routing','최도현','대리','operations','네트워크 운영팀','routing',1,29,[[536,240],[536,310]],'지사 간 연결과 정적 라우팅을 관리해요.'],
 ['infra_server','정유나','사원','infrastructure','인프라 관리팀','address',6,25,[[1008,130],[1032,130]],'서버망 주소와 기본 게이트웨이를 관리해요.'],
 ['infra_lead','강현우','과장','infrastructure','인프라 관리팀','multi-4',0,27,[[1168,240],[1168,310]],'여러 라우터를 사용하는 인프라 구간의 장애를 복구해요.'],
 ['soc_analyst','윤서진','대리','security','보안 관제팀','complex',7,24,[[184,438],[216,438],[216,608],[184,608]],'통신 이상 징후를 감시하고 복합 연결 장애의 원인을 찾아요.'],
 ['soc_lead','오준호','과장','security','보안 관제팀','multi-3',2,28,[[536,438],[536,608]],'여러 네트워크 구간에서 발생한 경로 이상을 분석해요.'],
 ['academy_tutor','서하늘','강사','academy','사내 교육센터',null,5,23,[[1008,438],[1032,438],[1032,608],[1008,608]],'교육용 컴퓨터와 집 컴퓨터에서 단계별 네트워크 실습을 할 수 있어요.']
];
export const DEPARTMENT_STAFF=Object.freeze(definitions.map(
 ([id,name,rank,zone,department,template,avatar,speed,points,advice])=>Object.freeze({
  id,name,rank,zone,department,template,avatar,speed,advice,
  route:Object.freeze(points.map(([x,y])=>Object.freeze({x,y})))
 })
));
export function getDepartmentRequester(template){
  return DEPARTMENT_STAFF.find(s=>s.template!==null&&s.template===template)??null;
}
export function createDepartmentNPCs(){
  return DEPARTMENT_STAFF.map(s=>({
    ...s,...s.route[0],direction:'down',hasQuest:false,
    route:s.route.map(p=>({...p}))
  }));
}
export function getDepartmentDialogue(id,nickname){
  const staff=DEPARTMENT_STAFF.find(s=>s.id===id);
  return staff?[nickname+' 씨, 안녕하세요.',staff.advice,
    staff.template?'관련 업무가 배정되면 연락할게요.':'K키 또는 교육용 컴퓨터를 사용해 보세요.']:null;
}
const workspaceLevels=[
 ['신입 교육 좌석','#929ba6',1],
 ['개인 업무 좌석','#64ad83',1],
 ['듀얼 모니터','#5d9bdc',2],
 ['네트워크 운영 콘솔','#a28ad9',2],
 ['선임 관제 콘솔','#d5a647',3],
 ['수석 엔지니어 워크스테이션','#e47e61',3],
 ['아키텍트 설계 워크스테이션','#d5a647',3]
];
export function getWorkspace(xp=0){
  const rank=getRank(xp);
  const tier=RANKS.findIndex(r=>r.id===rank.id);
  const [name,color,monitors]=workspaceLevels[tier];
  const desk=OFFICE_DESKS.find(d=>d.zone==='operations'&&d.x===248&&d.y===150);
  return {rankId:rank.id,tier,name,color,monitors,desk};
}
export function drawWorkspaceUpgrade(ctx,desk,xp){
  const w=getWorkspace(xp);
  if(!w.desk||desk.x!==w.desk.x||desk.y!==w.desk.y)return false;
  const {x,y}=desk;
  ctx.save();
  try{
    ctx.fillStyle='#253744';ctx.fillRect(x+4,y+33,88,12);
    ctx.fillStyle=w.color;ctx.fillRect(x+4,y+33,88,2);
    ctx.font='bold 9px sans-serif';ctx.textAlign='center';
    ctx.fillStyle='#e7f0f8';ctx.fillText('MY DESK · '+(w.tier+1),x+48,y+43,84);
    if(w.monitors>1){
      ctx.fillStyle='#263745';ctx.fillRect(x+58,y+1,32,21);
      ctx.fillStyle=w.color;ctx.fillRect(x+61,y+4,26,15);
      ctx.fillStyle='#263745';ctx.fillRect(x+71,y+22,6,4);
    }
    if(w.monitors>2){
      ctx.fillStyle='#182c3b';ctx.fillRect(x+58,y+26,32,5);
      ctx.fillStyle='#8ce2b7';
      for(let i=0;i<5;i++)ctx.fillRect(x+61+i*6,y+27,3,3);
    }
  }finally{ctx.restore();}
  return true;
}