import {
  getHQWorkLab,makeHQWorkLab,
  executeHQWork,gradeHQWork,
  createHQWorkProgress,getHQWorkDepartment,
  getHQWorkOverview,HQ_DEPARTMENTS,
  getHQSupervisor,getHQWorkRewarded,grantHQWorkXP,filterHQWorkTickets
} from './hq-work-system.mjs';

const STATUS={
  available:'미수락',
  'in-progress':'진행 중',
  completed:'완료'
};

export function installHQWorkUI({onOpen,onClose,onReported}={}){
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('./hq-work.css',import.meta.url).href;
  document.head.append(css);

  const dialog=document.createElement('dialog');
  dialog.className='hq-work-dialog hq-desktop';

  dialog.innerHTML=
    '<header class="hq-desktop-header">'+
      '<div><small>KANET WORKSTATION</small>'+
      '<h2 data-role="department"></h2></div>'+
      '<button data-role="close" type="button">로그아웃</button>'+
    '</header>'+
    '<nav class="hq-app-bar">'+
      '<button type="button" data-role="tickets">업무 관리</button>'+
      '<button type="button" data-role="skills">나의 역량</button>'+
      '<span data-role="employee"></span>'+
    '</nav>'+
    '<div data-role="notice" class="hq-work-notice" aria-live="polite"></div>'+
    '<section data-role="desk">'+
      '<div class="hq-dashboard" data-role="summary"></div>'+
      '<label class="hq-ticket-filter">업무 상태 '+
      '<select data-role="filter">'+
      '<option value="all">전체 업무</option>'+
      '<option value="available">미수락</option>'+
      '<option value="in-progress">진행 중</option>'+
      '<option value="report-pending">보고 대기</option>'+
      '<option value="reported">보고 완료</option>'+
      '</select></label>'+
      '<div class="hq-ticket-list" data-role="list"></div>'+
    '</section>'+
    '<section data-role="skill-screen" hidden>'+
      '<h3>부서별 숙련도</h3>'+
      '<div data-role="skill-list"></div>'+
    '</section>'+
    '<section data-role="terminal" hidden>'+
      '<button data-role="back" type="button">← 업무 목록</button>'+
      '<h2 data-role="title"></h2>'+
      '<p data-role="task"></p>'+
      '<div class="hq-console">'+
        '<div class="hq-console-bar">Virtual IT Terminal</div>'+
        '<pre data-role="output" aria-live="polite"></pre>'+
      '</div>'+
      '<form><span>$</span><input maxlength="180" autocomplete="off" '+
      'spellcheck="false" aria-label="가상 명령어" placeholder="help">'+
      '<button type="submit">실행</button></form>'+
      '<footer><button data-role="help" type="button">명령어 도움말</button>'+
      '<button data-role="reset" type="button">실습 초기화</button>'+
      '<button data-role="grade" type="button">업무 검증 및 제출</button></footer>'+
      '<div data-role="result" aria-live="polite"></div>'+
    '</section>'+
    '<p class="hq-desktop-note">가상 업무 환경 · 실제 시스템과 연결되지 않습니다.</p>';

  document.body.append(dialog);

  const role=name=>dialog.querySelector('[data-role="'+name+'"]');
  const input=dialog.querySelector('input');
  const output=role('output');
  const result=role('result');

  let mapId=null;
  let stationId=null;
  let progress=null;
  let current=null;
  let supervisor=null;
  let activeNickname=null;
  let progressStorage=null;

  const sessions=new Map();

  function node(tag,text,className){
    const element=document.createElement(tag);
    if(text!==undefined)element.textContent=text;
    if(className)element.className=className;
    return element;
  }

  function overview(id){
    return progress?.getOverview(id)??getHQWorkOverview(id);
  }

  function show(name){
    for(const screen of ['desk','skill-screen','terminal']){
      role(screen).hidden=screen!==name;
    }

    role('tickets').setAttribute(
      'aria-pressed',String(name!=='skill-screen')
    );

    role('skills').setAttribute(
      'aria-pressed',String(name==='skill-screen')
    );
  }

  function notice(message){
    role('notice').textContent=message;
  }

  function reportTicket(id){
    if(!supervisor||!progressStorage)return;

    const report=grantHQWorkXP(progressStorage,{
      nickname:activeNickname,
      npcId:supervisor.id,
      mapId,
      id
    });

    if(!report.success){
      notice('업무 보고 실패 · 완료 상태와 저장 데이터를 확인하세요.');
      return;
    }

    notice(report.granted
      ?'업무 보고 승인 · +'+report.xp+' XP'
      :'이미 보고를 완료한 업무입니다.');

    renderDesk();

    if(report.granted){
      try{
        onReported?.(report);
      }catch(error){
        console.error('[HQ] HUD refresh failed',error);
      }
    }
  }

  function renderDesk(){
    const data=overview(mapId);
    if(!data)return;

    const summary=role('summary');
    summary.replaceChildren();

    for(const [label,value] of [
      ['전체 업무',data.total],
      ['진행 중',data.active],
      ['완료',data.completed],
      ['숙련도',data.percent+'%']
    ]){
      const card=node('div',undefined,'hq-stat');
      card.append(node('small',label),node('strong',String(value)));
      summary.append(card);
    }

    const list=role('list');
    list.replaceChildren();

    const rewarded=getHQWorkRewarded(
      progressStorage,activeNickname
    );

    const visibleTickets=filterHQWorkTickets(
      data.tickets,role('filter').value,rewarded
    );

    if(!visibleTickets.length){
      list.append(node('p','해당 상태의 업무가 없습니다.'));
    }

    for(const ticket of visibleTickets){
      const card=node('article',undefined,'hq-ticket');

      if(ticket.id===stationId){
        card.classList.add('hq-current-station');
      }

      const meta=node('div',undefined,'hq-ticket-meta');
      meta.append(
        node('span',ticket.number),
        node('span',STATUS[ticket.status],'hq-status '+ticket.status)
      );

      let label=ticket.status==='completed'?'다시 실습':
        ticket.status==='in-progress'?'업무 열기':'업무 수락';

      const reported=rewarded.includes(ticket.id);

      if(supervisor){
        label=reported?'보고 완료':
          ticket.status==='completed'?'업무 보고하기':
          ticket.status==='in-progress'?'컴퓨터 실습 진행 중':
          '업무 배정받기';
      }

      const button=node('button',label);
      button.type='button';

      button.disabled=Boolean(
        supervisor&&(reported||ticket.status==='in-progress')
      );

      button.addEventListener('click',()=>{
        if(!supervisor){
          openTicket(ticket.id);
          return;
        }

        if(ticket.status==='completed'){
          reportTicket(ticket.id);
          return;
        }

        if(progress?.start(ticket.id)){
          notice('업무 배정 완료 · 부서 컴퓨터에서 실습하세요.');
          renderDesk();
        }else{
          notice('업무 배정 기록 저장 실패');
        }
      });

      card.append(
        meta,
        node('h3',ticket.title),
        node('p',ticket.task),
        node('small',
          '우선순위 '+ticket.priority+
          ' · 난이도 '+'★'.repeat(ticket.difficulty)+
          ' · 보고 보상 '+ticket.xp+' XP'
        ),
        node('small',
          reported?'보고 완료':
          ticket.status==='completed'?'담당자 보고 대기':''
        )
      );

      if(ticket.id===stationId){
        card.append(node('small','현재 PC에 연결된 업무'));
      }

      card.append(button);
      list.append(card);
    }

    show('desk');
  }

  function renderSkills(){
    const list=role('skill-list');
    list.replaceChildren();

    for(const department of HQ_DEPARTMENTS){
      const data=overview(department.id);
      const card=node('article',undefined,'hq-skill-card');

      const meter=node('progress');
      meter.max=data.total||1;
      meter.value=data.completed;
      meter.setAttribute('aria-label',department.title+' 숙련도');

      card.append(
        node('h3',department.floor+'F · '+department.title),
        node('p',data.level+' · '+data.completed+'/'+data.total+
          ' 완료 ('+data.percent+'%)'),
        meter
      );

      list.append(card);
    }

    show('skill-screen');
  }

  function append(message){
    if(!current)return;

    current.history.push(String(message));
    current.history=current.history.slice(-100);

    output.textContent=current.history.join('\n');
    output.scrollTop=output.scrollHeight;
  }

  function setResult(message){
    if(!current)return;
    current.result=message;
    result.textContent=message;
  }

  function openTicket(id){
    if(supervisor)return false;

    const data=overview(mapId);

    if(!data?.tickets.some(t=>t.id===id))return false;

    const definition=getHQWorkLab(id);
    if(!definition)return false;

    const saved=progress?.start(id)===true;

    if(!sessions.has(id)){
      sessions.set(id,{
        lab:makeHQWorkLab(id),
        history:[
          'KANET Virtual IT Environment',
          'help: 지원 명령어 확인'
        ],
        result:''
      });
    }

    current=sessions.get(id);

    role('title').textContent=definition.title;
    role('task').textContent=definition.task;

    show('terminal');

    output.textContent=current.history.join('\n');
    result.textContent=current.result;

    if(!saved){
      setResult('업무 기록을 저장할 수 없습니다. 실습은 계속할 수 있습니다.');
    }

    input.value='';
    input.focus();

    return true;
  }

  function execute(command){
    if(!current||!command.trim())return;

    if(command.trim()==='clear'){
      current.history=[];
      output.textContent='';
      return;
    }

    append('$ '+command);
    append(executeHQWork(current.lab,command));
    setResult('');
  }

  dialog.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    execute(input.value);
    input.value='';
    input.focus();
  });

  role('help').addEventListener('click',()=>{
    execute('help');
    input.focus();
  });

  role('reset').addEventListener('click',()=>{
    if(!current)return;

    current.lab=makeHQWorkLab(current.lab.id);
    current.history=[];
    output.textContent='';

    setResult('실습 환경을 초기화했습니다. 기존 완료 기록은 유지됩니다.');
    append('Virtual IT laboratory ready.');
    input.focus();
  });

  role('grade').addEventListener('click',()=>{
    if(!current)return;

    const grade=gradeHQWork(current.lab);

    const lines=grade.checks.map(c=>
      (c.passed?'✓ ':'✗ ')+c.label
    );

    if(grade.success){
      const saved=progress?.complete(current.lab)===true;

      lines.push(saved
        ?'실습 검증 완료 · 담당 NPC에게 업무를 보고하세요.'
        :'검증 성공 · 기록 저장 실패');
    }else{
      lines.push('미완료 항목을 해결하세요.');
    }

    setResult(lines.join('\n'));
  });

  role('filter').addEventListener('change',renderDesk);
  role('tickets').addEventListener('click',renderDesk);
  role('back').addEventListener('click',renderDesk);
  role('skills').addEventListener('click',renderSkills);
  role('close').addEventListener('click',()=>dialog.close());

  dialog.addEventListener('close',()=>{
    current=null;
    progress=null;
    mapId=null;
    stationId=null;
    supervisor=null;
    activeNickname=null;
    progressStorage=null;
    sessions.clear();
    onClose?.();
  });

  dialog.addEventListener('keydown',event=>{
    event.stopPropagation();
  });

  return Object.freeze({
    isOpen:()=>dialog.open,

    openSupervisor(npc,currentMap,nickname){
      if(dialog.open)return false;

      const assigned=getHQSupervisor(npc?.id,currentMap);

      if(!assigned)return false;

      supervisor=assigned;
      mapId=currentMap;
      stationId=null;
      current=null;
      activeNickname=nickname;
      sessions.clear();
      role('filter').value='all';

      try{
        progressStorage=window.localStorage;
        progress=createHQWorkProgress(progressStorage,nickname);
      }catch{
        progressStorage=null;
        progress=null;
      }

      role('department').textContent=
        assigned.name+' '+assigned.rank+' · 업무 배정 및 보고';

      role('employee').textContent=String(nickname??'직원').slice(0,80);

      notice('담당 업무를 배정받거나 완료한 실습을 보고하세요.');

      renderDesk();

      dialog.showModal();
      onOpen?.();

      return true;
    },

    open(station,nickname){
      if(dialog.open)return false;

      const definition=getHQWorkLab(station?.id);
      if(!definition)return false;

      mapId=definition.mapId??'hq-cloud';
      const department=getHQWorkDepartment(mapId);

      if(!department)return false;

      stationId=definition.id;
      current=null;
      supervisor=null;
      activeNickname=nickname;
      sessions.clear();
      role('filter').value='all';
      notice('');

      try{
        progressStorage=window.localStorage;
        progress=createHQWorkProgress(progressStorage,nickname);
      }catch{
        progressStorage=null;
        progress=null;
      }

      role('department').textContent=
        department.floor+'F · '+department.title;

      role('employee').textContent=
        String(nickname??'직원').slice(0,80);

      renderDesk();

      dialog.showModal();
      onOpen?.();

      return true;
    }
  });
}
