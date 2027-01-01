import {createAIStudyUI} from './ai-study-ui.mjs';
import {
  CERTIFICATIONS,
  EXAM_COUNT,
  EXAM_MINUTES,
  PASS_SCORE,
  getQuestion,
  getCompleteQuestions,
  isAdvancedQuestion,
  makeCertificationExam,
  makeExpandedCertificationExam,
  createCertificationStore,
  CERTIFICATION_XP,
  certificationRewardStatus,
  claimCertificationXP
} from './certification-system.mjs';

export function createCertificationUI({
  content,storage,legacyStore,onNetwork,
  getMissionPlan=()=>null,
  getNetworkAreas=()=>[],
  onCareerReward=()=>{}
}){
  const store=createCertificationStore(storage);

  const aiUI=createAIStudyUI({
    content,
    storage,
    onHome:()=>home(),
    onNetwork
  });

  let exam=null;
  let timer=null;
  let clock=null;

  function add(tag,text,parent=content){
    const node=document.createElement(tag);
    node.textContent=text;
    parent.append(node);
    return node;
  }

  function button(text,fn,parent=content){
    const b=add('button',text,parent);
    b.type='button';
    b.onclick=fn;
    return b;
  }

  function stopTimer(){
    if(timer!==null) clearInterval(timer);
    timer=null;
    clock=null;
  }

  function reset(){
    aiUI.reset();
    stopTimer();
    exam=null;
  }

  function close(){
    if(exam&&!confirm('시험을 종료하시겠습니까? 진행 중인 시험은 저장되지 않습니다.')){
      return false;
    }

    reset();
    return true;
  }

  function clear(){
    content.replaceChildren();
  }

  function date(value){
    return new Date(value).toLocaleString('ko-KR');
  }

  function title(cert){
    return CERTIFICATIONS.find(c=>c.id===cert)?.name??cert;
  }


  function progressBar(value,max,parent=content){
    const bar=add('progress','',parent);
    bar.max=Math.max(1,max);
    bar.value=Math.max(0,value);
    bar.style.width='100%';
    return bar;
  }

  function card(parent=content){
    const section=add('section','',parent);

    section.style.cssText=
      'padding:12px;margin:10px 0;border:1px solid #52738c;'+
      'border-radius:8px;background:#102233';

    return section;
  }

  function reward(cert,parent){
    const status=certificationRewardStatus(storage,cert);
    const xp=CERTIFICATION_XP[cert];

    if(status==='claimed'){
      add('p','학습 보상 수령 완료 · '+xp+' XP',parent);
      return;
    }

    if(status!=='available'){
      add('p','학습 인증 보상 · '+xp+' XP',parent);
      return;
    }

    const claim=button('학습 보상 수령 · +'+xp+' XP',()=>{
      claim.disabled=true;

      const result=claimCertificationXP(storage,cert);

      if(!result.success){
        add('p','보상 처리 실패 또는 이미 수령한 보상',parent);
        return;
      }

      onCareerReward(result);
      claim.textContent='수령 완료 · +'+result.xp+' XP';
    },parent);
  }

  function activityPanel(){
    const panel=card();
    const activity=store.activity();

    add('h3','오늘의 학습 목표',panel);

    add('p',
      activity.today+' / '+activity.goal+'문제 · '+
      (activity.achieved?'목표 달성':'학습 진행 중'),panel
    );

    progressBar(activity.today,activity.goal,panel);

    add('p','연속 학습 '+activity.streak+'일',panel);

    const goal=add('input','',panel);

    goal.type='number';
    goal.min='1';
    goal.max='30';
    goal.value=String(activity.goal);
    goal.setAttribute('aria-label','일일 학습 목표');
    goal.style.maxWidth='100px';

    button('목표 저장',()=>{
      if(store.setDailyGoal(Number(goal.value)))home();
      else add('p','1~30문제 사이의 목표를 입력하세요.',panel);
    },panel);

    add('p','같은 문제를 반복해 풀어도 하루에 한 번만 집계합니다.',panel);
  }

  function dashboard(cert){
    clear();

    add('h2',title(cert)+' 학습 대시보드');
    button('자격증 목록',home);

    const activity=store.activity();

    add('p','오늘 이 과정에서 푼 문제: '+activity.byCert[cert]+'개');

    if(cert==='network'){
      const summary=legacyStore.summary();

      const overview=card();

      add('h3','네트워크 실습 진도',overview);
      add('p',summary.completed+' / '+summary.total+' 완료',overview);

      progressBar(summary.completed,summary.total,overview);

      for(const area of getNetworkAreas()){
        const panel=card();
        add('h3',area.name,panel);
        add('p',area.completed+' / '+area.total+' 학습 완료',panel);
        progressBar(area.completed,area.total,panel);
        add('p',area.attempts
          ?'정답률 '+Math.round(area.correct/area.attempts*100)+'%'
          :'미학습',panel);
      }

      reward(cert,overview);

      button('라우터·에뮬레이터·실기 실습',onNetwork);
      button('Gemini AI 학습',()=>aiUI.open());

      const plan=getMissionPlan();

      if(plan){
        const panel=card();
        add('h3','현재 업무 연계 학습',panel);
        add('p',plan.title,panel);
        button('업무 관련 실습 문제 확인',onNetwork,panel);
      }

      return;
    }

    const report=store.report(cert,true);

    if(!report)return home();

    const summary=card();

    add('h3','학습 진도',summary);
    add('p',report.completed+' / '+report.total+' 문제 완료',summary);
    progressBar(report.completed,report.total,summary);
    reward(cert,summary);

    add('h3','과목별 학습 분석');

    for(const area of report.areas){
      const panel=card();

      add('h3',area.name,panel);
      add('p',area.completed+'/'+area.total+' 문제 완료',panel);

      progressBar(area.completed,area.total,panel);

      add('p',
        area.accuracy===null
          ?'미학습'
          :'정답률 '+area.accuracy+'% · '+area.attempts+'회 응답',
        panel
      );

      add('p','복습 필요 문제 '+area.wrong+'개',panel);
    }

    if(report.weakest){
      add('p','우선 학습 권장 과목: '+report.weakest.name);
    }

    const review=card();

    add('h3','추천 복습 문제',review);

    for(const q of report.recommended){
      const record=store.snapshot().records[q.id];

      const label=!record?.attempts
        ?'미학습'
        :!record.lastCorrect?'오답':'복습';

      button(label+' · '+q.title,
        ()=>practice(q.id,false,()=>dashboard(cert)),
        review
      ).className='academy-question';
    }

    const scores=card();

    add('h3','모의시험 성적표',scores);

    if(report.latest===null){
      add('p','아직 모의시험 기록이 없습니다.',scores);
    }else{
      add('p','최근 '+report.latest+'점',scores);
      add('p','평균 '+report.average+'점 · 최고 '+report.best+'점',scores);

      if(report.change!==null){
        add('p',
          '직전 대비 '+(report.change>0?'+':'')+report.change+'점',
          scores
        );
      }

      for(const result of report.history.slice(0,5)){
        add('p',date(result.at)+' · '+result.score+'점'+(result.advancedCount?' · 심화':''),scores);
        progressBar(result.score,100,scores);
      }

      const latest=report.history[0];

      if(latest.topicScores){
        add('h3','최근 시험 과목별 성적',scores);

        for(const t of latest.topicScores){
          const name=report.areas[t.topic].name;

          add('p',name+' · '+t.correct+'/'+t.total,scores);
          progressBar(t.correct,t.total,scores);
        }
      }
    }

    button('전체 문제',()=>course(cert));
    button('심화 문제',()=>course(cert,false,true));
    button('오답노트',()=>course(cert,true));
    button('모의시험 시작',()=>beginExam(cert));
    button('심화 모의시험',()=>beginExam(cert,true));
    button('Gemini AI 학습',()=>aiUI.open());
  }

  function home(){
    reset();
    clear();

    add('h2','통합 자격증 학습센터');
    add('p','KANET 자체 학습 과정 및 게임 내 성취 기록입니다.');

    activityPanel();

    for(const cert of CERTIFICATIONS){
      const section=add('section','');

      section.style.cssText=
        'padding:12px;border:1px solid #52738c;'+
        'border-radius:9px;margin:10px 0';

      const s=cert.id==='network'
        ?legacyStore.summary()
        :store.summary(cert.id,null,true);

      add('h3',cert.name,section);
      add('p',`학습 완료 ${s.completed}/${s.total}`,section);

      if(s.total>0){
        const bar=add('progress','',section);
        bar.max=s.total;
        bar.value=s.completed;
        bar.style.width='100%';
      }

      if(cert.id==='network'){
        button('네트워크 교육 및 실기시험',onNetwork,section);

        if(s.total>0&&s.completed===s.total){
          button('학습 수료 기록 발급',()=>{
            if(store.completeNetwork(s)) home();
            else add('p','저장 실패',section);
          },section);
        }
      }else{
        button('학습 시작',()=>course(cert.id),section);
        button('오답노트',()=>course(cert.id,true),section);
        button('모의시험',()=>beginExam(cert.id),section);
        button('심화 모의시험',()=>beginExam(cert.id,true),section);
      }

      button('학습 대시보드',()=>dashboard(cert.id),section);

      reward(cert.id,section);

      const earned=store.snapshot().earned[cert.id];

      if(earned!==undefined){
        add('p',`게임 내 학습 인증 · ${date(earned)}`,section);
      }
    }

    button('Gemini AI 맞춤 학습',()=>aiUI.open());
    button('시험 기록 및 학습 인증서',history);
    button('기존 네트워크 교육센터',onNetwork);
  }

  function course(cert,wrongOnly=false,advancedOnly=false){
    clear();

    add('h2',title(cert));
    button('자격증 목록',home);
    button('전체 학습',()=>course(cert));
    button('심화 문제',()=>course(cert,false,true));
    button('오답노트',()=>course(cert,true));
    button('모의시험 시작',()=>beginExam(cert));
    button('심화 모의시험',()=>beginExam(cert,true));

    const definition=CERTIFICATIONS.find(c=>c.id===cert);
    const questions=(wrongOnly?
      store.wrong(cert,true):getCompleteQuestions(cert))
      .filter(q=>!advancedOnly||isAdvancedQuestion(q.id));
    const records=store.snapshot().records;

    for(let topic=0;topic<definition.topics.length;topic++){
      const list=questions.filter(q=>q.topic===topic);

      if(wrongOnly&&!list.length) continue;

      const s=advancedOnly?{
        total:list.length,
        completed:list.filter(q=>records[q.id]?.correct>0).length
      }:store.summary(cert,topic,true);

      add('h3',definition.topics[topic]);
      add('p',`학습 완료 ${s.completed}/${s.total}`);

      for(const q of list){
        const r=records[q.id];

        const mark=r?.lastCorrect
          ?'정답'
          :r?.attempts?'복습 필요':'미학습';

        const prefix=isAdvancedQuestion(q.id)?'[심화] ':'';

        const b=button(mark+' · '+prefix+q.title,()=>
          practice(q.id,wrongOnly,()=>course(cert,wrongOnly,advancedOnly))
        );

        b.className='academy-question';
      }
    }

    if(wrongOnly&&!questions.length){
      add('p','현재 오답이 없습니다.');
    }
  }

  function answerControl(q,value='',onChange=()=>{}){
    const control=document.createElement(
      q.type==='choice'?'select':'input'
    );

    control.setAttribute('aria-label','답안');

    control.style.cssText=
      'display:block;box-sizing:border-box;width:100%;'+
      'max-width:100%;padding:12px;margin:10px 0;'+
      'background:#091722;color:white;border:1px solid #52738c';

    if(q.type==='choice'){
      const empty=add('option','정답을 선택하세요',control);
      empty.value='';

      for(const option of q.options){
        const el=add('option',option,control);
        el.value=option;
      }

      control.addEventListener('change',()=>
        onChange(control.value)
      );
    }else{
      control.type='text';
      control.maxLength=200;
      control.placeholder='답안을 입력하세요';

      control.addEventListener('input',()=>
        onChange(control.value)
      );
    }

    control.value=value;

    content.append(control);

    return control;
  }

  function practice(id,wrongOnly=false,back=null){
    const q=getQuestion(id);

    if(!q) return home();

    clear();

    const returnTo=()=>back?back():course(q.cert,wrongOnly);

    button('문제 목록',returnTo);
    add('h2',title(q.cert));
    add('p',q.source);
    add('h3',q.title).style.whiteSpace='pre-wrap';

    const control=answerControl(q);
    const result=add('div','');

    const submit=button('정답 확인',()=>{
      if(!control.value.trim()){
        result.textContent='답안을 입력하세요.';
        return;
      }

      const graded=store.record(id,control.value);

      submit.disabled=true;
      control.disabled=true;

      result.replaceChildren();

      add('h3',graded.correct?'정답입니다.':'오답입니다.',result);
      add('p',`정답: ${q.answers[0]}`,result);
      add('p',q.explanation,result);

      if(!graded.saved){
        add('p','학습 기록 저장 실패',result);
      }

      button('다른 문제 풀기',returnTo,result);
    });
  }

  function beginExam(cert,advanced=false){
    reset();

    const ids=advanced?
      makeExpandedCertificationExam(cert):
      makeCertificationExam(cert);

    if(!ids.length) return home();

    exam={
      cert,
      advanced,
      ids,
      index:0,
      answers:ids.map(()=>''),
      deadline:Date.now()+EXAM_MINUTES*60000
    };

    renderExam();

    timer=setInterval(tick,250);
    tick();
  }

  function tick(){
    if(!exam) return;

    const remain=Math.max(0,
      Math.ceil((exam.deadline-Date.now())/1000)
    );

    if(remain===0){
      finishExam();
      return;
    }

    if(clock){
      const m=String(Math.floor(remain/60)).padStart(2,'0');
      const s=String(remain%60).padStart(2,'0');
      clock.textContent=`남은 시간 ${m}:${s}`;
    }
  }

  function renderExam(){
    if(!exam) return home();

    if(Date.now()>=exam.deadline){
      finishExam();
      return;
    }

    clear();

    const current=exam.index;
    const q=getQuestion(exam.ids[current]);

    add('h2',title(exam.cert)+(exam.advanced?' 심화':'')+' 모의시험');

    clock=add('h3','');

    add('p',
      `${current+1}/${exam.ids.length} · `+
      `답안 작성 ${exam.answers.filter(a=>a.trim()).length}개`
    );

    add('p',
      `자체 모의시험 · ${PASS_SCORE}점 이상 학습 인증`
    );

    add('h3',q.title).style.whiteSpace='pre-wrap';

    answerControl(q,exam.answers[current],value=>{
      if(exam) exam.answers[current]=value;
    });

    const previous=button('이전 문제',()=>{
      exam.index--;
      renderExam();
    });

    previous.disabled=current===0;

    const next=button('다음 문제',()=>{
      exam.index++;
      renderExam();
    });

    next.disabled=current===exam.ids.length-1;

    button('시험 제출',()=>{
      const unanswered=exam.answers.filter(a=>!a.trim()).length;

      if(unanswered&&!confirm(
        `미응답 ${unanswered}문제를 포함하여 제출하시겠습니까?`
      )) return;

      finishExam();
    });

    button('시험 취소',()=>{
      if(close()) home();
    });

    tick();
  }

  function finishExam(){
    if(!exam) return;

    const session=exam;
    reset();

    const result=store.finishExam(
      session.cert,
      session.ids,
      session.answers
    );

    clear();

    if(!result){
      add('p','시험 결과 처리 실패');
      button('자격증 목록',home);
      return;
    }

    add('h2',session.advanced?'심화 모의시험 결과':'모의시험 결과');
    add('h3',`${result.score}점`);
    add('p',`${result.correct}/${EXAM_COUNT} 정답`);

    add('p',result.passed
      ?'KANET 자체 모의시험 통과'
      :'추가 학습이 필요합니다.');

    if(!result.saved){
      add('p','시험 기록 저장 실패');
    }

    const definition=CERTIFICATIONS.find(c=>c.id===session.cert);

    for(let topic=0;topic<definition.topics.length;topic++){
      const scored=result.results.filter(
        r=>getQuestion(r.id).topic===topic
      );

      add('p',
        `${definition.topics[topic]}: `+
        `${scored.filter(r=>r.correct).length}/${scored.length}`
      );
    }

    for(const r of result.results){
      const q=getQuestion(r.id);

      add('h3',`${r.correct?'정답':'오답'} · ${q.title}`);

      if(!r.correct){
        add('p',`내 답안: ${r.answer||'미응답'}`);
        add('p',`정답: ${q.answers[0]}`);
        add('p',q.explanation);
      }
    }

    button('자격증 목록',home);
    button('오답 복습',()=>course(session.cert,true));
    button('시험 기록',history);
    button('학습 대시보드',()=>dashboard(session.cert));
  }

  function history(){
    clear();

    add('h2','학습 인증서 및 시험 기록');
    add('p',
      '이 기록은 KANET 게임 내부의 학습 성취이며 실제 국가자격증과 무관합니다.'
    );

    const data=store.snapshot();

    for(const cert of CERTIFICATIONS){
      const earned=data.earned[cert.id];

      add('p',`${cert.name} · `+
        (earned===undefined?'미취득':`학습 인증 ${date(earned)}`)
      );
    }

    add('h3','최근 모의시험 기록');

    if(!data.history.length){
      add('p','아직 시험 기록이 없습니다.');
    }

    for(const r of data.history){
      add('p',
        `${title(r.cert)} · ${r.score}점 · `+
        `${r.passed?'통과':'미통과'} · ${date(r.at)}`
      );
    }

    add('p','기존 네트워크 실기시험 기록은 기존 실기 실습실에서 확인할 수 있습니다.');

    button('자격증 목록',home);
  }

  return {
    open:home,
    recordNetworkStudy:(id)=>store.recordNetworkStudy(id),
    reset,
    close
  };
}