import {
  AI_TOPICS,
  AI_STUDY_LIMIT
} from './ai-study-schema.mjs';

import {
  createAIStudyStore,
  createAIQuestionService,
  getStaticFallback
} from './ai-study-system.mjs';

import {
  CERTIFICATIONS,
  createCertificationStore
} from './certification-system.mjs';

export function createAIStudyUI({
  content,storage,onHome,onNetwork
}){
  const store=createAIStudyStore(storage);
  const base=createCertificationStore(storage);
  const service=createAIQuestionService();

  let cert='engineer';
  let topic=0;
  let difficulty='normal';
  let epoch=0;

  function reset(){
    epoch++;
  }

  function clear(){
    content.replaceChildren();
  }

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

  function select(label,options,value,change){
    const node=document.createElement('select');

    node.setAttribute('aria-label',label);

    node.style.cssText=
      'display:block;width:100%;box-sizing:border-box;'+
      'background:#091722;color:white;padding:10px;margin:8px 0';

    for(const [key,text] of options){
      const option=add('option',text,node);
      option.value=String(key);
    }

    node.value=String(value);
    node.onchange=()=>change(node.value);

    content.append(node);

    return node;
  }

  function open(id=cert){
    reset();

    if(Object.hasOwn(AI_TOPICS,id)){
      cert=id;
    }

    topic=0;
    home();
  }

  function home(message=''){
    clear();

    add('h2','AI 맞춤 자격증 학습');
    add('p','AI 생성 문제는 공식 기출이 아니며 정답이나 해설에 오류가 있을 수 있습니다.');

    button('자격증 목록',()=>{
      reset();
      onHome();
    });

    select('자격증',
      CERTIFICATIONS.map(c=>[c.id,c.name]),
      cert,
      value=>{
        reset();
        cert=value;
        topic=0;
        home();
      }
    );

    select('학습 영역',
      AI_TOPICS[cert].map((name,i)=>[i,name]),
      topic,
      value=>{
        reset();
        topic=Number(value);
        home();
      }
    );

    select('난이도',[
      ['basic','기초'],
      ['normal','일반'],
      ['advanced','심화']
    ],difficulty,value=>{
      reset();
      difficulty=value;
      home();
    });

    const total=store.list().length;

    add('p',`AI 문제 보관함 ${total}/${AI_STUDY_LIMIT}`);

    if(message) add('p',message);

    const status=add('p','');

    status.setAttribute('role','status');

    const generate=button('Gemini 문제 생성',async()=>{
      if(total>=AI_STUDY_LIMIT){
        status.textContent='보관함이 가득 찼습니다. 불필요한 문제를 삭제하세요.';
        return;
      }

      const token=epoch;
      const context={cert,topic,difficulty};

      generate.disabled=true;

      status.textContent='AI 문제 생성 중입니다...';

      const result=await service.generate(context);

      if(token!==epoch) return;

      generate.disabled=false;

      if(!result.ok){
        const messages={
          offline:'오프라인 상태입니다.',
          cooldown:'호출 간격 제한 중입니다.',
          pending:'이미 생성 요청을 처리하고 있습니다.',
          'rate-limit':'AI 사용량 한도에 도달했습니다.',
          'invalid-response':'AI 응답 형식 검증에 실패했습니다.'
        };

        status.textContent=
          (messages[result.reason]??'AI 연결 실패')+
          (result.retryAfter?` ${result.retryAfter}초 후 재시도.`:'')+
          ' 저장 문제 또는 기본 문제를 이용하세요.';

        return;
      }

      const saved=store.add(context,result.question);

      if(!saved.ok){
        status.textContent=saved.reason==='duplicate'
          ?'기존 문제와 중복되어 저장하지 않았습니다.'
          :'문제 저장에 실패했습니다.';

        return;
      }

      showQuestion(saved.question);
    });

    button('오프라인 / 기본 문제 풀기',()=>{
      reset();

      const cached=store.list(cert,topic,difficulty)
        .filter(q=>!q.flagged)
        .sort((a,b)=>a.attempts-b.attempts)[0];

      if(cached){
        showQuestion(cached);
        return;
      }

      const fallback=getStaticFallback(cert,topic,storage);

      if(fallback){
        showQuestion(fallback,true);
      }else if(cert==='network'){
        onNetwork();
      }else{
        home('이 영역의 기본 문제가 없습니다.');
      }
    });

    button('AI 문제 오답노트',()=>bank(true));
    button('AI 문제 관리',()=>bank(false));

    add('h3','영역별 학습 분석');

    for(const area of store.weaknesses(cert)){
      add('p',`${area.name} · `+
        (area.accuracy===null
          ?'미학습'
          :`정답률 ${area.accuracy}% (${area.attempts}회)`));
    }

    const recommendation=store.recommend(cert);

    if(recommendation){
      button(`추천 학습: ${recommendation.name}`,()=>{
        reset();
        topic=recommendation.topic;
        home('추천 학습 영역을 선택했습니다.');
      });
    }
  }

  function bank(wrongOnly){
    reset();
    clear();

    add('h2',wrongOnly?'AI 오답노트':'AI 문제 관리');

    button('AI 학습 메뉴',()=>home());

    const questions=store.list(cert).filter(q=>
      !wrongOnly||(!q.flagged&&q.attempts>0&&!q.lastCorrect)
    );

    if(!questions.length){
      add('p','저장된 대상 문제가 없습니다.');
    }

    for(const q of questions){
      const section=add('section','');

      section.style.cssText=
        'padding:8px;border-bottom:1px solid #52738c';

      add('p',q.title,section);

      add('p',
        `${AI_TOPICS[q.cert][q.topic]} · ${q.attempts}회`+
        (q.flagged?' · 오류 의심 문제':''),
        section
      );

      if(!q.flagged){
        button('문제 풀기',()=>showQuestion(q),section);
      }

      button(q.flagged?'학습 대상으로 복구':'오류 의심 표시',()=>{
        if(store.flag(q.id,!q.flagged)){
          bank(wrongOnly);
        }else{
          add('p','저장 실패',section);
        }
      },section);

      button('삭제',()=>{
        if(!confirm('이 문제와 해당 학습 기록을 삭제할까요?')) return;

        if(store.remove(q.id)) bank(wrongOnly);
        else add('p','삭제 실패',section);
      },section);
    }
  }

  function showQuestion(q,local=false){
    reset();
    clear();

    add('h2',local?'기본 문제':'AI 생성 연습 문제');

    add('p',local
      ?'KANET 자체 제작 문제'
      :'Gemini 생성 · 공식 기출 및 검증된 정답 아님');

    add('h3',q.title);

    const answerArea=add('div','');
    const feedback=add('div','');

    let answered=false;
    const controls=[];

    q.options.forEach((option,index)=>{
      const b=button(`${index+1}. ${option}`,()=>{
        if(answered) return;

        const result=local
          ?base.record(q.id,option)
          :store.answer(q.id,index);

        if(!result){
          feedback.textContent='채점에 실패했습니다.';
          return;
        }

        answered=true;

        for(const item of controls) item.disabled=true;

        add('h3',result.correct?'정답입니다.':'오답입니다.',feedback);
        add('p',`정답: ${q.options[q.correctIndex]}`,feedback);
        add('p',q.explanation,feedback);

        if(!result.saved){
          add('p','학습 기록 저장 실패',feedback);
        }
      },answerArea);

      b.className='academy-question';
      controls.push(b);
    });

    if(!local){
      button('문제 오류 의심',()=>{
        if(!confirm('이 문제를 AI 복습 및 분석 대상에서 제외할까요?')) return;

        if(store.flag(q.id,true)){
          home('오류 의심 문제로 표시했습니다.');
        }else{
          add('p','저장 실패',feedback);
        }
      });
    }

    button('AI 학습 메뉴',()=>home());
  }

  return {open,reset};
}