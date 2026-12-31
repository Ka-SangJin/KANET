import {getIncidentDiagnostics,getIncidentRecoveryReport} from './mission-generator.mjs';
import {createObjectiveTrace,traceFromCommand,drawTraceOverlay,renderNetworkDetails} from './network-visual.mjs';
import { normalizeCareerProgress } from './meeting-system.mjs';

import {
  createMissionStore
} from './mission-store.mjs';

import {
  getRank,
  getNextRank,
  getRankProgress
} from './career.mjs';
import { MISSIONS, VERSION, initialProgress, makeLab, prompt, execute, evaluate, claim, linkStatus, upgradeLab } from './engine.mjs';
import {
  createCommandHistory
} from './command-history.mjs';

import {
  createMentorUI
} from './mentor-ui.mjs';

import {
  createReviewUI
} from './review-ui.mjs';

import {
  createReviewSessionStore
} from './review-session.mjs';

import {
  installMobileLabControls
} from './mobile-lab.mjs';

const $ = id => document.getElementById(id);

const mobileLab = installMobileLabControls();

const CAREER_KEY = 'router-academy-v1';
const PRACTICE_KEY = 'router-academy-practice-v1';

const missionStore = createMissionStore();

const missionParam = new URLSearchParams(
  window.location.search
).get('mission');

const dynamicRecord = missionParam
  ? missionStore.get(missionParam)
  : null;

const isDynamicMode =
  dynamicRecord?.status === 'active';

const isTrainingMode = MISSIONS.some(
  m => m.id === missionParam
);

const isWorkMode =
  isDynamicMode || isTrainingMode;

const storageKey = isWorkMode
  ? CAREER_KEY
  : PRACTICE_KEY;

let progress = initialProgress();
let selected = MISSIONS[0].id;

try {
  let stored = JSON.parse(
    localStorage.getItem(storageKey) || 'null'
  );

  if (isWorkMode && stored !== null) {
    stored = normalizeCareerProgress(stored);
  }

  if (
    stored?.version === VERSION &&
    Array.isArray(stored.completed) &&
    stored.labs
  ) {
    progress = stored;
    selected = stored.selected || selected;
  }
} catch (error) {
  console.error('진행 기록 불러오기 실패', error);
}

const allowed = idx => {
  if (isDynamicMode) return false;

  if (isTrainingMode) {
    return MISSIONS[idx]?.id === missionParam;
  }

  return idx === 0 ||
    progress.completed.includes(
      MISSIONS[idx - 1].id
    );
};

if (isWorkMode) {
  selected = missionParam;
} else if (
  !MISSIONS.some(
    (m, i) => m.id === selected && allowed(i)
  )
) {
  selected = MISSIONS[0].id;
}

let lab;
let routerId;
let hintsShown = 0;
let terminalLogs = {};
let commandHistory = [];
let historyIndex = 0;
let testMessage = null;
let topologyTrace = null;

let activeReviewId = null;

const reviewSessionStore =
  createReviewSessionStore();

const reviewSessionMode =
  isDynamicMode
    ? 'dynamic'
    : isTrainingMode
      ? 'training'
      : 'practice';

let reviewHistoryComplete = true;

const mentorCommandHistory =
  createCommandHistory();

const mentorUI = createMentorUI({
  getLab: () => lab,

  getRouterId: () => routerId,

  getCommandHistory: () =>
    mentorCommandHistory
});

const reviewUI = createReviewUI({
  getMissionTitle: missionId => {
    if (lab?.id === missionId) {
      return lab.title;
    }

    return MISSIONS.find(
      mission => mission.id === missionId
    )?.title ?? null;
  }
});

function restorePerformanceReview({
  scroll = false
} = {}) {
  try {
    if (!lab || !evaluate(lab).success) {
      return false;
    }

    const reviewId =
      reviewSessionStore.getReviewId(
        reviewSessionMode,
        lab.id
      );

    if (!reviewId) {
      return false;
    }

    const restored =
      reviewUI.showReview(
        reviewId,
        { scroll: false }
      );

    const record =
      reviewUI.getCurrentRecord();

    if (
      !restored ||
      !record ||
      record.missionId !== lab.id ||
      record.missionType !== (
        isDynamicMode
          ? 'dynamic'
          : 'training'
      )
    ) {
      reviewUI.hide();

      reviewSessionStore.remove(
        reviewSessionMode,
        lab.id,
        {
          expectedReviewId: reviewId
        }
      );

      activeReviewId = null;

      return false;
    }

    activeReviewId = reviewId;

    if (scroll) {
      reviewUI.showReview(
        reviewId,
        { scroll: true }
      );
    }

    return true;

  } catch (error) {
    activeReviewId = null;

    reviewUI.hide();

    console.warn(
      '업무 평가 복원 실패:',
      error
    );

    return false;
  }
}

function showPerformanceReview() {
  try {
    if (activeReviewId) {
      if (reviewUI.showReview(
        activeReviewId,
        { scroll: true }
      )) {
        return true;
      }

      activeReviewId = null;
    }

    if (restorePerformanceReview({
      scroll: true
    })) {
      return true;
    }

    const result = reviewUI.prepareReview({
      lab,

      routerId,

      commandHistory:
        mentorCommandHistory,

      basicHintsUsed:
        hintsShown,

      aiHintsUsed:
        mentorUI.getHintsUsed(),

      historyComplete:
        reviewHistoryComplete
    });

    if (result.success && result.record) {
      activeReviewId = result.record.id;

      try {
        reviewSessionStore.bind({
          mode: reviewSessionMode,

          missionId: lab.id,

          reviewId: activeReviewId
        });

      } catch (error) {
        console.warn(
          '평가 세션 저장 실패:',
          error
        );
      }

      return true;
    }

    console.warn(
      '업무 평가 생성 실패:',
      result.reason
    );

    return false;

  } catch (error) {
    console.error(
      '업무 평가 오류:',
      error
    );

    return false;
  }
}

function save() {
  try {
    if (isDynamicMode) {
      return missionStore.saveLab(lab.id, lab);
    }

    localStorage.setItem(
      storageKey,
      JSON.stringify({
        ...progress,
        selected
      })
    );

    return true;
  } catch (error) {
    console.error('저장 실패:', error);

    setText(
      'feedback',
      '저장에 실패했습니다.'
    );

    return false;
  }
}

function el(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
function setText(id,text){$(id).textContent=text;}
function openMission(id) {
  if (isWorkMode && id !== missionParam) {
    return;
  }

  selected = id;

  activeReviewId = null;

  reviewUI.hide();

  reviewHistoryComplete = isDynamicMode
    ? Boolean(
        missionStore.get(id)?.working &&
        JSON.stringify(
          missionStore.get(id).working
        ) === JSON.stringify(
          missionStore.get(id).original
        )
      )
    : !progress.labs[id];

  if (isDynamicMode) {
    const storedLab = missionStore.getLab(id);

    if (!storedLab) {
      throw new Error(
        '동적 미션을 불러올 수 없습니다.'
      );
    }

    lab = upgradeLab(storedLab);
  } else {
    lab = upgradeLab(
      progress.labs[id] || makeLab(id)
    );

    progress.labs[id] = lab;
  }

  routerId = lab.routers[0].id;

  hintsShown = 0;
  testMessage = null;
  topologyTrace = null;

  terminalLogs = Object.fromEntries(
    lab.routers.map(r => [
      r.id,
      [
        {
          text:
            'KANET virtual CLI — ' + r.id
        },
        {
          text: 'Type ? for available commands.'
        }
      ]
    ])
  );

  commandHistory = [];
  historyIndex = 0;

  mentorCommandHistory.clear();
  mentorUI.reset();

  setText('feedback', '');

  save();
  render();

  restorePerformanceReview();

  renderObjective();
}
function selectRouter(id) {
  routerId = id;

  renderTerminal();
  renderTopology();
  renderTabs();

  mentorUI.refresh();

  if (!mobileLab) {
    $('command').focus();
  }
}
function renderHeader() {
  const xp = progress.xp;

  const rank = getRank(xp);
  const nextRank = getNextRank(xp);

  setText('xp', xp + ' XP');
  setText('rank', rank.name);

  $('rank').style.color = rank.color;

  $('xp-bar').style.width =
    getRankProgress(xp) + '%';

  $('xp-bar').style.background =
    rank.color;

  $('xp-bar').title = nextRank
    ? `다음 승진까지 ${nextRank.xp - xp} XP`
    : '최고 직급 달성';

  const list = $('mission-list');

  list.replaceChildren();

  // 동적 미션 전용 목록
  if (isDynamicMode) {
    const stats = missionStore.getStats();

    setText(
      'completion-count',
      `동적 업무 ${stats.completed}건 완료`
    );

    const btn = el(
      'button',
      undefined,
      'mission active'
    );

    btn.append(
      el(
        'span',
        'DYNAMIC TASK',
        'mission-index'
      ),

      el(
        'span',
        lab.title,
        'mission-title'
      )
    );

    const row = el(
      'span',
      undefined,
      'mission-bottom'
    );

    row.append(
      el(
        'span',
        '★'.repeat(lab.difficulty)
      ),

      el(
        'span',
        '+' + lab.xp + ' XP'
      )
    );

    btn.append(row);

    list.append(btn);

    return;
  }

  // 기존 교육 및 연습 미션
  const completedCount = MISSIONS.filter(
    m => progress.completed.includes(m.id)
  ).length;

  setText(
    'completion-count',
    completedCount + '/' +
    MISSIONS.length + ' 완료'
  );

  MISSIONS.forEach((m, i) => {
    const complete =
      progress.completed.includes(m.id);

    const btn = el(
      'button',
      undefined,
      'mission' +
      (selected === m.id ? ' active' : '')
    );

    btn.disabled = !allowed(i);

    btn.setAttribute(
      'aria-current',
      selected === m.id ? 'step' : 'false'
    );

    btn.append(
      el(
        'span',
        'TASK ' +
        String(i + 1).padStart(2, '0'),
        'mission-index'
      ),

      el(
        'span',
        m.title,
        'mission-title'
      )
    );

    const row = el(
      'span',
      undefined,
      'mission-bottom'
    );

    row.append(
      el(
        'span',
        complete
          ? '완료'
          : allowed(i)
            ? m.level
            : '잠금'
      ),

      el(
        'span',
        '+' + m.xp + ' XP'
      )
    );

    btn.append(row);

    btn.onclick = () => openMission(m.id);

    list.append(btn);
  });
}
function svgEl(tag,attrs={},content){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(content!==undefined)e.textContent=content;return e;}
function renderTopology(){
 const container = $('topology');

const nodes = [
  lab.hosts[0],
  ...lab.routers,
  ...lab.hosts.slice(1)
];

const width = Math.max(
  760,
  nodes.length * 175
);

const svg = svgEl('svg', {
  viewBox: `0 0 ${width} 205`,
  role: 'img',
  'aria-label': '네트워크 토폴로지'
});

if (mobileLab) {
  svg.style.setProperty(
    '--topology-width',
    `${width}px`
  );
}

const positions = {};

nodes.forEach((n, i) => {
  positions[n.id] =
    85 + i * (
      (width - 170) /
      (nodes.length - 1)
    );
});
 const colors={up:'#49d7c1',down:'#f88484'};
 for(const link of lab.links){
  const [[a,ap],[b,bp]]=link,x1=positions[a],x2=positions[b],status=linkStatus(lab,link),color=colors[status];
  svg.append(svgEl('line',{x1:x1+38,y1:73,x2:x2-38,y2:73,stroke:color,'stroke-width':3,'stroke-dasharray':status==='down'?'8 6':'none'}));
  svg.append(svgEl('circle',{cx:(x1+x2)/2,cy:73,r:4,fill:color}));
  svg.append(svgEl('text',{x:(x1+x2)/2,y:55,fill:color,'text-anchor':'middle','font-size':11},status==='up'?'LINK UP':'LINK DOWN'));
  svg.append(svgEl('text',{x:x1+48,y:88,fill:'#91a3b8','font-size':10},ap),svgEl('text',{x:x2-48,y:88,fill:'#91a3b8','font-size':10,'text-anchor':'end'},bp));
 }
 drawTraceOverlay(svg,positions,topologyTrace);
 for(const n of nodes){
  const isRouter=!!n.ports,x=positions[n.id],active=routerId===n.id;
  const g=svgEl('g',{class:isRouter?'device':'host',transform:'translate('+x+' 73)',role:isRouter?'button':'img',tabindex:isRouter?0:-1,'aria-label':n.id});
  g.append(svgEl('rect',{x:-38,y:-29,width:76,height:58,rx:12,fill:active?'#214b4a':'#182b3d',stroke:active?'#49d7c1':'#3e5870','stroke-width':active?2:1.4}));
  if(isRouter){
   g.append(svgEl('path',{d:'M-17 0 H17 M0 -13 V13 M-17 0 l6 -5 M-17 0 l6 5 M17 0 l-6 -5 M17 0 l-6 5 M0 -13 l-5 6 M0 -13 l5 6 M0 13 l-5 -6 M0 13 l5 -6',fill:'none',stroke:'#a2f1e4','stroke-linecap':'round','stroke-width':2}));
   g.addEventListener('click',()=>selectRouter(n.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectRouter(n.id);}});
  }else if(n.id==='FILE-SRV'){
   for(let y=-17;y<17;y+=13){g.append(svgEl('rect',{x:-18,y,width:36,height:10,rx:2,fill:'none',stroke:'#a5bdd2','stroke-width':1.5}),svgEl('circle',{cx:11,cy:y+5,r:2,fill:'#49d7c1'}));}
  }else {
   g.append(svgEl('rect',{x:-19,y:-15,width:38,height:25,rx:3,fill:'none',stroke:'#a5bdd2','stroke-width':2}),svgEl('path',{d:'M0 10 v6 m-10 0 h20',stroke:'#a5bdd2','stroke-width':2}));
  }
  g.append(svgEl('text',{x:0,y:52,'text-anchor':'middle',fill:'#e7eef5','font-size':13,'font-weight':700},(isRouter?(n.hostname||n.id):n.id)));
  if(isRouter) n.ports.forEach((p,i)=>g.append(svgEl('text',{x:0,y:72+i*17,'text-anchor':'middle',fill:p.up?'#91a3b8':'#f88484','font-size':10},p.name+'  '+(p.ip||'unassigned'))));
  else g.append(svgEl('text',{x:0,y:72,'text-anchor':'middle',fill:'#91a3b8','font-size':11},n.ip),svgEl('text',{x:0,y:89,'text-anchor':'middle',fill:'#6e8aa4','font-size':10},'GW '+n.gateway));
  svg.append(g);
 }
 container.replaceChildren(svg);
 renderNetworkDetails(container,lab,routerId,topologyTrace);
}
function renderTabs(){const tabs=$('router-tabs');tabs.replaceChildren();for(const r of lab.routers){const b=el('button',r.hostname||r.id,'router-tab'+(routerId===r.id?' active':''));b.onclick=()=>selectRouter(r.id);tabs.append(b);}}
function renderTerminal(){const terminal=$('terminal');terminal.replaceChildren();for(const l of terminalLogs[routerId]||[]){terminal.append(el('div',l.text,l.type||''));}terminal.scrollTop=terminal.scrollHeight;setText('prompt',prompt(lab,routerId));
const isAuth = lab.sessions[routerId].mode === 'auth';

$('command').type = isAuth ? 'password' : 'text';
$('command').placeholder = isAuth ? '비밀번호 입력' : '명령어 입력';
$('cli-help').disabled = isAuth;
}

function renderIncidentDiagnostics(){
  let panel=document.getElementById('incident-diagnostics');

  if(!panel){
    panel=document.createElement('details');
    panel.id='incident-diagnostics';

    panel.style.cssText=
      'border:1px solid #52738c;border-radius:8px;'+
      'padding:12px;margin:12px 0;font-size:13px;'+
      'overflow-wrap:anywhere';

    document.getElementById('mission-brief')
      .insertAdjacentElement('afterend',panel);
  }

  const state=getIncidentDiagnostics(lab);

  panel.replaceChildren();

  const line=(text,color)=>{
    const node=document.createElement('p');

    node.textContent=text;
    node.style.margin='7px 0';

    if(color)node.style.color=color;

    panel.append(node);
  };

  const title=document.createElement('summary');

  title.style.cursor='pointer';
  title.textContent='실시간 장애 진단 · '+
    (state.success?'복구 완료':'점검 현황');

  panel.append(title);

  if(state.incident){
    line(
      state.incident.severity+' · '+state.incident.title
    );

    const phases={
      diagnose:'장애 구간 진단 및 복구',
      configuration:'통신 정상 · 필수 구성 추가 점검',
      save:'구성 완료 · 설정 저장 필요',
      verified:'복구 검증 완료 · 업무 보고 가능'
    };

    line('현재 단계: '+phases[state.phase]);
  }

  line(
    '활성 링크 '+state.activeLinks+'/'+state.links
  );

  for(const r of state.devices){
    line(
      r.hostname+
      ' · 인터페이스 '+r.active+'/'+r.interfaces+
      ' · 정적 경로 '+r.routes+
      ' · '+(r.saved?'저장 완료':'미저장')
    );
  }

  if(state.incident){
    line('구간별 연결 상태');

    for(const link of state.linkDetails){
      line(
        link.from+' ↔ '+link.to+
        ' · '+(link.status==='up'?'정상':'연결 이상'),
        link.status==='up'?'#55d7a0':'#f2a1a1'
      );
    }

    line('인터페이스 상세 정보');

    for(const device of state.devices){
      for(const port of device.ports){
        line(
          device.id+' '+port.name+
          ' · '+(port.ip??'미할당')+
          ' / '+(port.mask??'마스크 없음')+
          ' · '+(port.up?'UP':'DOWN'),
          port.up?'#55d7a0':'#f2a1a1'
        );
      }
    }
  }

  for(const [label,trace] of [
    ['PC → 서버',state.forward],
    ['서버 → PC',state.reverse]
  ]){
    line(
      label+' · '+(trace.ok?'경로 정상':'경로 실패'),
      trace.ok?'#55d7a0':'#f2a1a1'
    );

    if(trace.path?.length){
      line(trace.path.join(' → '));
    }

    if(!trace.ok&&trace.reason){
      line(trace.reason);
    }
  }

  line('양방향 통신: '+(state.connected?'정상':'실패'));
  line('필수 구성: '+(state.configOK?'충족':'미충족'));
  line('설정 저장: '+(state.saved?'완료':'미완료'));

  if(state.incident&&state.success&&isDynamicMode){
    const record=missionStore.get(lab.id);

    const report=getIncidentRecoveryReport(
      record?.original,lab
    );

    if(report){
      line('복구 전후 비교','#55d7a0');

      line(
        '양방향 통신: '+
        (report.before.connected?'정상':'장애')+
        ' → '+(report.after.connected?'정상':'장애')
      );

      line(
        '활성 링크: '+report.before.activeLinks+
        ' → '+report.after.activeLinks
      );

      line(
        '변경 인터페이스 '+report.changedInterfaces+
        ' · 경로 추가 '+report.addedRoutes+
        ' · 경로 제거 '+report.removedRoutes
      );

      line('네트워크 복구 검증을 완료했습니다. 기존 업무 평가 및 보고 절차를 진행하세요.');
    }
  }
}

function renderObjective() {
  const ev = evaluate(lab);

  const rewardClaimed = isDynamicMode
    ? missionStore.get(lab.id)?.status === 'completed'
    : progress.completed.includes(lab.id);

  const reviewCompleted =
    Boolean(activeReviewId);

  const done =
    ev.success && reviewCompleted;

  const taskLabel = isDynamicMode
    ? 'DYNAMIC TASK'
    : 'TASK ' + String(
        MISSIONS.findIndex(m => m.id === lab.id) + 1
      ).padStart(2, '0');

  setText(
    'mission-meta',
    taskLabel + ' · ' + lab.level
  );

  setText('mission-title', lab.title);
  setText('mission-brief', lab.brief);
  setText('objective-text', lab.objective);

  renderIncidentDiagnostics();
  setText('reward', '+' + lab.xp + ' XP');

  const pill = $('mission-status');

  pill.textContent = done
    ? '업무 완료'
    : ev.success
      ? isDynamicMode
        ? '보고 가능'
        : '완료 가능'
      : ev.connected
        ? '연결 복구'
        : '조치 필요';

  pill.classList.toggle(
    'ok',
    done || ev.connected
  );

  const list = $('checklist');

  list.replaceChildren();

  const conditions = [
    [
      'PC-A ↔ FILE-SRV 양방향 통신',
      ev.connected
    ],
    [
      '미션의 필수 구성 충족',
      ev.configOK
    ],
    [
      '필요한 라우터의 설정 저장',
      ev.saved
    ]
  ];

  for (const [label, ok] of conditions) {
    const li = el(
      'li',
      undefined,
      ok ? 'checked' : ''
    );

    li.append(
      el('span', ok ? '✓' : '', 'check'),
      el('span', label)
    );

    list.append(li);
  }

  $('claim-btn').disabled =
    !ev.success ||
    reviewCompleted ||
    (isDynamicMode && rewardClaimed);

  setText(
    'claim-btn',
    reviewCompleted
      ? '평가 완료'
      : isDynamicMode
        ? '업무 결과 확인'
        : rewardClaimed
          ? '재실습 완료'
          : '업무 완료'
  );

  const h = $('hints');

  h.replaceChildren();

  for (let i = 0; i < hintsShown; i++) {
    h.append(
      el('p', lab.hints[i], 'hint')
    );
  }

  $('hint-btn').disabled =
    hintsShown >= lab.hints.length;

  setText(
    'hint-btn',
    hintsShown >= lab.hints.length
      ? '모든 힌트 확인'
      : `힌트 보기 (${hintsShown}/${lab.hints.length})`
  );

  const path = $('path-result');

  path.className = '';

  if (testMessage) {
    path.textContent = testMessage.text;

    path.className = testMessage.ok
      ? 'path-good'
      : 'path-bad';
  } else {
    path.textContent =
      '통신 시험으로 PC-A ↔ FILE-SRV 연결을 확인하세요.';
  }
}
function render() {
  renderHeader();
  renderObjective();
  renderTopology();
  renderTabs();
  renderTerminal();

  mentorUI.refresh();
}
function submitCommand(cmd){
 const field=$('command');if(!cmd)return;
 const modeBefore =
   lab.sessions[routerId].mode;

 const isAuth = modeBefore === 'auth';
const isPasswordSetting =
  /^en\w*\s+(p\w*|s\w*)\s+/i.test(cmd) ||
  (lab.sessions[routerId].mode === 'line' &&
   /^p\w*\s+/i.test(cmd));

if (!isAuth && !isPasswordSetting) {
  commandHistory.push(cmd);
  historyIndex = commandHistory.length;
}

terminalLogs[routerId].push({
  text: isAuth
    ? 'Password:'
    : prompt(lab, routerId) + ' ' +
      (isPasswordSetting
        ? cmd.split(/\s+/).slice(0, -1).join(' ') + ' ********'
        : cmd),
  type: 'cmdline'
});
 const output = execute(
   lab,
   routerId,
   cmd
 );

 mentorCommandHistory.record({
   routerId,

   command: cmd,

   modeBefore,

   modeAfter:
     lab.sessions[routerId].mode,

   output
 });

 for (const text of output) {
   terminalLogs[routerId].push({
     text,

     type:
       text.startsWith('%') &&
       !text.startsWith('%LINK')
         ? 'error'
         : ''
   });
 }
 if(terminalLogs[routerId].length>300)terminalLogs[routerId].splice(0,terminalLogs[routerId].length-300);
 topologyTrace=traceFromCommand(lab,routerId,output);
 field.value='';testMessage=null;setText('feedback','');save();render();

 if (!mobileLab) {
   field.focus();
 }
}
$('command-form').addEventListener('submit',e=>{e.preventDefault();submitCommand($('command').value.trim());});
$('cli-help').onclick=()=>submitCommand('?');
$('command').addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();historyIndex=Math.max(0,Math.min(commandHistory.length,historyIndex+(e.key==='ArrowUp'?-1:1)));e.currentTarget.value=commandHistory[historyIndex]||'';}});
$('test-btn').onclick=()=>{topologyTrace=createObjectiveTrace(lab);const r=evaluate(lab).test;testMessage={ok:r.ok,text:r.ok?'PING 성공 (5/5) · '+r.path.map(id=>lab.routers.find(r=>r.id===id)?.hostname||id).join(' → '):'PING 실패 · '+r.reason};renderObjective();renderTopology();};
$('hint-btn').onclick=()=>{hintsShown++;renderObjective();};
$('claim-btn').onclick = () => {
  if (!evaluate(lab).success) {
    return;
  }

  if (activeReviewId) {
    return;
  }

  // 동적 업무
  if (isDynamicMode) {
    if (!save()) {
      return;
    }

    const reviewed =
      showPerformanceReview();

    render();

    setText(
      'feedback',
      reviewed
        ? '네트워크 복구 완료! 담당 NPC에게 보고하세요.'
        : '네트워크는 복구됐지만 평가 생성에 실패했습니다. 다시 시도하세요.'
    );

    return;
  }

  // 기존 보상 수령 여부 확인
  const alreadyClaimed =
    progress.completed.includes(lab.id);

  // 최초 완료에만 XP 지급
  if (!alreadyClaimed) {
    if (!claim(progress, lab)) {
      return;
    }
  }

  if (!save()) {
    return;
  }

  // 최초 완료 및 재실습 평가 생성
  const reviewed =
    showPerformanceReview();

  render();

  if (!reviewed) {
    setText(
      'feedback',
      '평가 생성에 실패했습니다. 다시 시도하세요.'
    );

    return;
  }

  if (alreadyClaimed) {
    setText(
      'feedback',
      '재실습 완료! 새로운 평가가 저장되었습니다. 추가 XP는 지급되지 않습니다.'
    );

    return;
  }

  setText(
    'feedback',
    isWorkMode
      ? `업무 완료! +${lab.xp} XP. 담당 NPC에게 보고하세요.`
      : `실습 완료! +${lab.xp} 실습 XP.`
  );
};
function confirmAction(title,message,action){const modal=$('modal');setText('modal-title',title);setText('modal-message',message);$('modal-cancel').onclick=()=>modal.close();$('modal-confirm').onclick=()=>{modal.close();action();};modal.showModal();}
$('reset-lab').onclick = () =>
  confirmAction(
    '업무를 다시 시작할까요?',
    '장비 설정과 현재 평가 세션이 초기화됩니다. 기존 XP와 과거 평가 기록은 유지됩니다.',
    () => {
      if (isDynamicMode) {
        if (!missionStore.resetLab(selected)) {
          return;
        }
      } else {
        delete progress.labs[selected];
      }

      reviewSessionStore.remove(
        reviewSessionMode,
        selected
      );

      openMission(selected);
    }
  );

$('reset-progress').onclick = () => {
  if (isWorkMode) return;

  confirmAction(
    '전체 실습 기록을 초기화할까요?',
    '자유 실습 기록과 실습 경험치가 초기화됩니다.',
    () => {
      progress = initialProgress();

      reviewSessionStore.clearMode(
        'practice'
      );

      openMission(MISSIONS[0].id);
    }
  );
};

if (isWorkMode) {
  $('reset-progress').hidden = true;
  $('reset-progress').disabled = true;
}
openMission(selected);
const modeBanner = document.createElement('div');

modeBanner.textContent = isDynamicMode
  ? 'DYNAMIC WORK | 실제 네트워크 장애 처리'
  : isTrainingMode
    ? 'TRAINING WORK | 신입 엔지니어 교육'
    : 'PRACTICE MODE | 자유 실습';

Object.assign(modeBanner.style, {
  padding: '10px 16px',
  background: isWorkMode ? '#173e39' : '#24354a',
  color: isWorkMode ? '#70e5bf' : '#a9c8ef',
  fontSize: '12px',
  fontWeight: 'bold',
  letterSpacing: '1px',
  textAlign: 'center',
  borderBottom: '1px solid #3e5870'
});

document.body.prepend(modeBanner);