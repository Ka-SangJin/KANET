import {createAdvancedNetworkUI} from './advanced-network-ui.mjs';
import {createSwitchingUI} from './switching-ui.mjs';
import {
  COURSES,QUESTION_IDS,createQuestion,
  createPractice,createAcademyStore,createMockExam,getAcademyLesson,createTypedMockExam,getMissionStudyPlan,WIRE_COLORS
} from './academy-system.mjs';
import {createPracticalUI} from './practical-ui.mjs';
import {createCertificationUI} from './certification-ui.mjs';

export function installAcademy({canOpen,onOpen,atDesk=()=>false,getMission=()=>null,onCareerReward=()=>{}}) {
  const store=createAcademyStore(localStorage);

  const dialog=document.createElement('dialog');
  dialog.id='academy-panel';

  const style=document.createElement('style');
  style.textContent=`
    #academy-panel{
      box-sizing:border-box;
      width:min(920px,96vw);
      max-height:92dvh;
      background:#142637;color:#e1edf6;
      border:1px solid #52738c;
      border-radius:12px;padding:18px;
      font:14px system-ui,sans-serif;
      overflow:auto;
    }
    #academy-panel::backdrop{background:#07111ddd}
    #academy-panel button{
      background:#294b65;color:#edf6ff;
      border:1px solid #52738c;
      border-radius:6px;padding:10px;
      cursor:pointer;margin:3px;
    }
    #academy-panel button:disabled{opacity:.45}
    #academy-panel h2{margin:0 0 10px}
    #academy-panel pre{
      background:#091722;color:#a6e8bc;
      padding:12px;white-space:pre-wrap;
      overflow-wrap:anywhere;
      max-height:220px;overflow:auto;
      font:13px monospace;
    }
    #academy-panel input{
      min-width:0;flex:1;
      padding:12px;background:#091722;
      color:white;border:1px solid #52738c;
      font:14px monospace;
    }
    #academy-panel form{
      display:flex;gap:6px;align-items:center;
      flex-wrap:wrap;
    }
    .academy-question{
      display:block;width:100%;text-align:left;
    }
    .academy-header{
      display:flex;justify-content:space-between;
      align-items:center;gap:8px;
    }
    #academy-open{
      position:fixed;bottom:18px;
      left:calc(50% + 155px);
      transform:translateX(-50%);
      z-index:30;background:#294b65;
      color:white;border:1px solid #52738c;
      border-radius:6px;padding:9px;
    }
    #academy-open[hidden]{display:none!important}
    @media(max-width:600px){
      #academy-open{
        bottom:155px;left:50%;
        font-size:11px;
      }
    }
  `;

  document.head.appendChild(style);

  const button=document.createElement('button');
  button.id='academy-open';
  button.textContent='교육센터 [K]';
  button.hidden=true;

  dialog.innerHTML=`
    <div class="academy-header">
      <h2>KANET NETWORK ACADEMY</h2>
      <button id="academy-close">닫기</button>
    </div>
    <div id="academy-content"></div>
  `;

  document.body.append(button,dialog);

  const content=dialog.querySelector('#academy-content');

  let practice=null;
  let exam=null;
  let timer=null;
  let graded=false;
  let hintLevel=0;

  function stopTimer(){
    if(timer!==null) clearInterval(timer);
    timer=null;
  }

  function add(tag,text,parent=content){
    const el=document.createElement(tag);
    el.textContent=text;
    parent.appendChild(el);
    return el;
  }

  function action(text,fn,parent=content){
    const b=add('button',text,parent);
    b.type='button';
    b.onclick=fn;
    return b;
  }

  const advancedNetworkUI=createAdvancedNetworkUI({
    content,
    storage:localStorage,
    onHome:()=>home()
  });

  const switchingUI=createSwitchingUI({
    content,
    storage:localStorage,
    onHome:()=>home()
  });

  const practicalUI=createPracticalUI({content,legacyStore:store,storage:localStorage,onHome:()=>home()});

  const certUI=createCertificationUI({
    content,
    storage:localStorage,
    legacyStore:store,
    onNetwork:()=>home(),
    onCareerReward,
    getMissionPlan:()=>getMissionStudyPlan(getMission()),

    getNetworkAreas:()=>COURSES.map(course=>{
      const ids=QUESTION_IDS.filter(id=>
        createQuestion(id).category===course.id
      );

      const records=ids.map(id=>store.get(id));

      return {
        name:course.name,
        total:ids.length,
        completed:records.filter(r=>r.correct>0).length,
        attempts:records.reduce((n,r)=>n+r.attempts,0),
        correct:records.reduce((n,r)=>n+r.correct,0)
      };
    })
  });

  function home(wrongOnly=false){
    certUI.reset();
    practicalUI.reset();
    stopTimer();
    exam=null;
    practice=null;
    content.replaceChildren();

    const s=store.summary();

    add('p',`학습 완료 ${s.completed}/${s.total} · 정답 ${s.correct}/${s.attempts}`);

    action('전체 문제',()=>home());
    action('오답노트',()=>home(true));
    action('실기 실습실 / 통합시험',()=>practicalUI.open());

    action('통합 자격증 학습센터',()=>certUI.open());
    action('스위치 / VLAN / DHCP 실습실',()=>switchingUI.open());
    action('ACL / NAT / PAT / OSPF 심화 실습실',()=>advancedNetworkUI.open());

    const examMode=add('select','');

    examMode.setAttribute('aria-label','모의시험 유형');

    examMode.style.cssText=
      'max-width:100%;padding:10px;background:#091722;color:white';

    for(const [value,label] of [
      ['balanced','균형 모의시험 (10문제)'],
      ['mixed','전체 랜덤 (10문제)'],
      ['cli','라우터 CLI'],
      ['windows','Windows Server'],
      ['tcpip','TCP/IP 및 서브넷'],
      ['short','단답형'],
      ['cable','랜 케이블 제작']
    ]){
      const option=add('option',label,examMode);
      option.value=value;
    }

    action('모의시험 시작',()=>{

      const ids=createTypedMockExam(examMode.value);

      if(!ids.length) return;

      exam={
        ids,index:0,correct:0,
        deadline:Date.now()+ids.length*2*60*1000,
        results:[]
      };

      start(ids[0]);
    });

    if(!wrongOnly){

      const plan=getMissionStudyPlan(getMission());

      if(plan){

        add('h3','현재 업무 연계 학습');
        add('p',plan.title);

        if(!plan.matched){
          add('p','업무 유형 미확인: 공통 네트워크 실습');
        }

        for(const id of plan.ids){
          const q=createQuestion(id);
          action(q.title,()=>start(id));
        }
      }
    }

    add('p','※ 자체 제작 기출 유형 문제입니다. 공식 기출 원문이 아닙니다.');

    for(const course of COURSES){
      const ids=(wrongOnly?store.wrong():QUESTION_IDS)
        .filter(id=>createQuestion(id).category===course.id);

      if(!ids.length) continue;

      add('h3',course.name);

      for(const id of ids){
        const q=createQuestion(id);
        const r=store.get(id);

        const b=action(
          `${q.title} · ${r.correct>0?'학습 완료':'미완료'}`,
          ()=>start(id)
        );

        b.className='academy-question';
      }
    }

    if(wrongOnly&&!store.wrong().length){
      add('p','현재 오답이 없습니다.');
    }
  }

  function finishExam(){
    stopTimer();

    const result=exam;
    exam=null;
    practice=null;

    content.replaceChildren();

    add('h2','모의시험 결과');
    add('h3',`점수: ${Math.round(result.correct/result.ids.length*100)}점`);
    add('p',`정답 ${result.correct}/${result.ids.length}`);

    for(const r of result.results){
      add('p',`${r.correct?'정답':'오답'} · ${r.title}`);
      if(!r.correct) add('pre',r.solution);
    }

    add('p','미제출 문제는 0점 처리됩니다.');
    action('교육센터로 돌아가기',()=>home());
    action('오답노트',()=>home(true));
  }

  function start(id){
    stopTimer();

    practice=createPractice(
      id,10+Math.floor(Math.random()*191)
    );

    graded=false;
    hintLevel=0;

    content.replaceChildren();

    const q=practice.question;

    if(exam){
      add('p',`모의시험 ${exam.index+1}/${exam.ids.length}`);

      const clock=add('p','');

      function tick(){
        const left=Math.max(0,
          Math.ceil((exam.deadline-Date.now())/1000));

        clock.textContent=
          `남은 시간 ${Math.floor(left/60)}분 ${left%60}초`;

        if(left===0) finishExam();
      }

      timer=setInterval(tick,250);
      tick();
      if(!exam) return;
    }else{
      action('문제 목록',()=>home());
    }

    add('h3',q.title);

    if(q.difficulty==='advanced'){
      add('p','난이도: 심화 / 복합 실습');
    }

    add('p',q.source);
    add('p',q.task);

    const output=add('pre',
      q.category==='cable'?'RJ45 커넥터의 핀 번호별 색상을 선택하세요.':
      q.fields?'실제 PC 설정에 영향을 주지 않는 가상 실습입니다.':
      practice.lab?'교육용 라우터 R1 연결 완료':'답안을 입력하세요.');

    const form=add('form','');
    const label=add('span',practice.getPrompt(),form);
    const input=add('input','',form);

    input.autocomplete='off';
    input.spellcheck=false;
    input.setAttribute('aria-label','CLI 명령어 또는 답안');

    const enter=add('button','입력',form);
    enter.type='submit';

    form.onsubmit=e=>{
      e.preventDefault();

      if(graded||!input.value.trim()) return;

      const command=input.value.trim();
      const lines=practice.run(command);

      output.textContent=(
        output.textContent+'\n'+label.textContent+' '+
        command+'\n'+lines.join('\n')
      ).slice(-18000);

      label.textContent=practice.getPrompt();
      output.scrollTop=output.scrollHeight;
      input.value='';
      input.focus();
    };

    const virtualInputs=[];

    if(q.fields){
      form.style.display='none';

      const settings=add('div','');
      const cable=q.category==='cable';

      settings.setAttribute(
        'aria-label',
        cable?'RJ45 결선':'Windows Server 가상 설정'
      );

      const groups={};

      if(cable){

        settings.style.cssText=
          'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px';

        for(const side of ['a','b']){

          groups[side]=add('div','',settings);

          groups[side].style.cssText=
            'background:#091722;padding:8px;border-radius:6px;min-width:0';

          add(
            'h3',
            side.toUpperCase()+' 단자',
            groups[side]
          );
        }
      }

      for(const f of q.fields){
        const row=add('label','',cable?groups[f.key[0]]:settings);

        row.style.cssText=
          'display:block;margin:10px 0';

        add('span',f.label,row);

        const control=add(
          cable?'select':'input','',row
        );

        if(cable){

          const blank=add('option','색상 선택',control);

          blank.value='';

          for(const [name] of WIRE_COLORS){

            const option=add('option',name,control);

            option.value=name;
          }

          control.value=practice.getState()[f.key]||'';

          const swatch=add('span','',row);

          swatch.style.cssText=
            'display:block;height:13px;margin-top:3px;border:1px solid #9cabb6;border-radius:3px';

          const paint=()=>{

            const wire=WIRE_COLORS.find(
              w=>w[0]===control.value
            );

            swatch.style.background=wire
              ?wire[2]
                ?'repeating-linear-gradient(135deg,#fff 0 8px,'+wire[1]+' 8px 14px)'
                :wire[1]
              :'#253849';
          };

          control.onchange=()=>{
            practice.setField(f.key,control.value);
            paint();
          };

          paint();

        }else{

          control.type='text';
          control.autocomplete='off';
          control.spellcheck=false;
          control.maxLength=100;
        }

        control.style.cssText='display:block;width:100%;box-sizing:border-box;margin-top:4px;background:#102433;color:white;padding:8px';

        control.setAttribute('aria-label',f.label);

        if(f.type==='ip'){
          control.inputMode='decimal';
        }

        control.oninput=()=>
          practice.setField(f.key,control.value);

        virtualInputs.push({
          field:f,
          control
        });
      }
    }

    const feedback=add('div','');

    if(!exam){
      action('단계별 학습 가이드',()=>{
        feedback.replaceChildren();

        add('h3','명령어 학습 순서',feedback);

        for(const lesson of getAcademyLesson(q)){
          if(lesson.command){
            add('pre',
              `${lesson.step}. ${lesson.command}`,
              feedback
            );
          }

          add('p',lesson.explanation,feedback);
        }
      });

      action('단계별 힌트',()=>{
        hintLevel++;

        feedback.textContent=hintLevel===1
          ?q.explanation
          :q.commands
            ?q.commands.slice(0,hintLevel-1).join(' → ')
            :q.explanation;
      });

      action('정답 및 해설',()=>{
        feedback.replaceChildren();

        add('pre',q.commands
          ?q.commands.join('\n')
          :q.answer,feedback);

        add('p',q.explanation,feedback);
      });

      action('다시 풀기',()=>start(id));
    }

    const submit=action('채점하기',()=>{
      if(graded) return;

      if(exam&&Date.now()>=exam.deadline){
        finishExam();
        return;
      }

      if(q.fields){
        for(const {field,control} of virtualInputs){
          practice.setField(field.key,control.value);
        }
      }else if(!practice.lab&&input.value.trim()){
        practice.run(input.value);
      }

      graded=true;

      const correct=practice.grade();
      const saved=store.record(id,correct);

      if(saved){
        certUI.recordNetworkStudy(id);
      }

      submit.disabled=true;
      input.disabled=true;
      enter.disabled=true;
      for(const {control} of virtualInputs) control.disabled=true;

      if(exam){
        if(correct) exam.correct++;

        exam.results.push({
          title:q.title,correct,
          solution:(q.commands
            ?q.commands.join('\n'):q.answer)+
            '\n'+q.explanation
        });

        exam.index++;

        if(exam.index>=exam.ids.length){
          finishExam();
        }else{
          start(exam.ids[exam.index]);
        }

        return;
      }

      feedback.replaceChildren();

      add('h3',correct?'정답입니다!':'오답입니다.',feedback);
      add('p',q.explanation,feedback);

      if(!correct){
        add('pre',q.commands
          ?q.commands.join('\n'):q.answer,feedback);
      }

      if(!saved) add('p','학습 기록 저장 실패',feedback);
    });

    if(virtualInputs.length) virtualInputs[0].control.focus();
    else input.focus();
  }

  function open(){
    if(dialog.open||!canOpen()) return false;

    onOpen();
    home();
    dialog.showModal();

    return true;
  }

  function close(){
    if(exam&&!confirm('모의시험을 종료하시겠습니까?')) return;

    if(!practicalUI.close()) return;
    if(!certUI.close()) return;
    stopTimer();
    exam=null;
    dialog.close();
  }

  button.onclick=open;
  dialog.querySelector('#academy-close').onclick=close;

  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    close();
  });

  window.addEventListener('keydown',e=>{
    if(dialog.open){
      e.stopImmediatePropagation();
      if(e.code==='Escape'){
        e.preventDefault();
        close();
      }
      return;
    }

    if(e.code==='KeyK'&&!e.repeat&&
       !e.ctrlKey&&!e.altKey&&!e.metaKey&&
       !e.isComposing&&
       !e.target?.matches?.('input,textarea,select,[contenteditable="true"]')){
      if(open()){
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }
  },true);

  return {
    open,close,
    isOpen:()=>dialog.open,
    update(){
      button.hidden=!canOpen()||dialog.open;

      const label=atDesk()
        ?'교육용 컴퓨터 실습 [E]'
        :'교육센터 [K]';

      if(button.textContent!==label){
        button.textContent=label;
      }
    }
  };
}