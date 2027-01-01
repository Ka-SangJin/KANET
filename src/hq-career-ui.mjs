import {
  HQ_CAREER_TRACKS,getCareerTrack,getCareerGrade
} from './hq-career-system.mjs';

import {
  getHQWorkLab,getHQWorkDepartment
} from './hq-work-system.mjs';

import {getHQProject} from './hq-project-system.mjs';

function node(tag,text,className){
  const element=document.createElement(tag);

  if(text!==undefined)element.textContent=text;
  if(className)element.className=className;

  return element;
}

function button(text,action,disabled=false){
  const control=node('button',text);

  control.type='button';
  control.disabled=disabled;
  control.addEventListener('click',action);

  return control;
}

function card(title){
  const element=node('article',undefined,'hq-career-card');
  element.append(node('h3',title));
  return element;
}

function meter(value,max,label){
  const element=node('progress');

  element.max=max||1;
  element.value=value;
  element.setAttribute('aria-label',label);

  return element;
}

function targetLabel(target){
  if(target.kind==='lab'){
    const lab=getHQWorkLab(target.id);

    return lab.title+' · 완료 및 NPC 보고';
  }

  if(target.kind==='network'){
    return '네트워크 미션 신규 완료 1건';
  }

  return getHQProject(target.id).title+
    ' · '+target.stage+'단계 완료';
}

function timeLabel(minutes){
  const hour=Math.floor(minutes/60);
  const minute=minutes%60;

  return String(hour).padStart(2,'0')+':'+
    String(minute).padStart(2,'0');
}

const messages={
  selected:'전문 직무 변경 완료',
  assigned:'업무 목표 배정 완료',
  'already-assigned':'현재 기간에 이미 업무 목표를 배정받았습니다.',
  mastered:'현재 전문 직무의 남은 목표가 없습니다.',
  reviewed:'이번 주 인사평가가 등록되었습니다.',
  'already-reviewed':'이번 주 인사평가는 이미 완료했습니다.',
  'wrong-supervisor':'해당 전문 직무의 멘토에게 방문하세요.',
  'invalid-date':'게임 시간 정보를 확인하세요.',
  storage:'저장 데이터를 확인하세요.'
};

export function renderHQCareerPanel(container,{
  progress,clock,mapId,supervisor,notice,onRefresh
}){
  container.replaceChildren();

  const portfolio=progress?.getCareerPortfolio(clock);

  if(!portfolio){
    container.append(node('p','경력 정보를 불러올 수 없습니다.'));
    return;
  }

  function perform(action){
    const result=action();

    notice(messages[result?.reason]??'경력 정보 처리 실패');
    onRefresh();
  }

  const overview=card('개인 경력 포트폴리오');

  overview.append(
    node('small','DAY '+clock.day+' · '+portfolio.track.title),
    node('h2',portfolio.rank.name),
    node('strong',portfolio.xp.toLocaleString('ko-KR')+' XP'),
    node('p',portfolio.nextRank
      ?'다음 직급: '+portfolio.nextRank.name+
       ' · 필요 XP '+portfolio.requiredXP.toLocaleString('ko-KR')
      :'최고 직급 도달'),
    node('h3',portfolio.specialty+' · '+portfolio.grade+'등급'),
    meter(portfolio.score,100,'전문 직무 평가 점수'),
    node('p','직무 평가 '+portfolio.score+'/100'),
    node('p','전문 실습 '+portfolio.completed+'/'+portfolio.total+
      ' · 보고 '+portfolio.reported+'/'+portfolio.total),
    node('p','관련 프로젝트 '+portfolio.projects+'/'+portfolio.projectTotal),
    node('p','네트워크 미션 완료 '+portfolio.network+'건')
  );

  container.append(overview);

  const selection=card('전문 직무 선택');

  const controls=node('div',undefined,'hq-career-tracks');

  for(const track of HQ_CAREER_TRACKS){
    const selected=track.id===portfolio.track.id;

    const control=button(
      track.title,
      ()=>perform(()=>progress.selectCareerTrack(track.id)),
      selected
    );

    control.setAttribute('aria-pressed',String(selected));
    controls.append(control);
  }

  selection.append(
    controls,
    node('small','전문 직무는 자유롭게 변경할 수 있지만 기존 업무 목표는 유지됩니다.')
  );

  container.append(selection);

  const mentor=card('멘토링 및 성장 추천');

  const department=getHQWorkDepartment(portfolio.track.mapId);

  mentor.append(
    node('p','담당 멘토: '+department.floor+'F '+department.title),
    node('p',portfolio.advice)
  );

  if(portfolio.nextLab){
    const lab=getHQWorkLab(portfolio.nextLab);
    const assigned=getHQWorkDepartment(lab.mapId??'hq-cloud');

    mentor.append(
      node('strong',portfolio.reportPending?'보고 추천':'다음 실습 추천'),
      node('p',assigned.floor+'F · '+lab.title)
    );
  }else{
    mentor.append(node('p','전문 직무 실습의 보고를 모두 완료했습니다.'));
  }

  if(portfolio.track.id==='network'){
    mentor.append(node('p','기존 네트워크 업무 및 장애 복구 미션도 경력에 반영됩니다.'));
  }

  container.append(mentor);

  for(const type of ['daily','weekly']){
    const plan=portfolio[type];
    const section=card(type==='daily'?'일일 업무 목표':'주간 업무 목표');

    if(!plan||plan.status==='expired'){
      section.append(
        button('업무 목표 배정받기',()=>
          perform(()=>progress.assignCareerPlan(type,clock.day))
        )
      );
    }else{
      const assigned=getCareerTrack(plan.track);

      section.append(
        node('small','배정 직무: '+assigned.title),
        meter(plan.completed,plan.total,'업무 목표 진행률'),
        node('p',plan.completed+'/'+plan.total+' 완료')
      );

      for(const target of plan.targets){
        section.append(
          node('p',
            (target.done?'✓ ':'○ ')+targetLabel(target),
            target.done?'hq-project-done':''
          )
        );
      }

      if(plan.status==='completed'){
        section.append(node('strong','목표 달성 완료'));
      }
    }

    container.append(section);
  }

  const schedule=card('오늘의 회의 일정');

  if(portfolio.meeting){
    schedule.append(
      node('strong','현재 진행 중: '+portfolio.meeting.title),
      node('p','종료 '+timeLabel(portfolio.meeting.end))
    );
  }

  if(portfolio.nextMeeting){
    schedule.append(
      node('p',
        (portfolio.nextMeeting.tomorrow?'내일 ':'다음 회의 ')+
        timeLabel(portfolio.nextMeeting.start)+' · '+
        portfolio.nextMeeting.title
      ),
      node('small','기존 회사 회의실에서 참여할 수 있습니다.')
    );
  }

  container.append(schedule);

  const reviews=card('주간 인사평가');

  const canReview=Boolean(
    supervisor&&mapId===portfolio.track.mapId
  );

  reviews.append(
    node('p','직무 보고 실적 및 관련 프로젝트 이력을 평가합니다.'),
    button(
      '담당 멘토에게 인사평가 받기',
      ()=>perform(()=>progress.recordCareerReview({
        day:clock.day,mapId,npcId:supervisor?.id
      })),
      !canReview
    )
  );

  if(!canReview){
    reviews.append(node('small','담당 부서 NPC에게 방문해야 합니다.'));
  }

  reviews.append(node('small','기존 승진·급여 및 XP에는 영향을 주지 않습니다.'));

  for(const review of [...portfolio.reviews].reverse()){
    reviews.append(
      node('p',
        'DAY '+review.day+' · '+review.week+'주차 · '+
        getCareerTrack(review.track).title+' · '+
        getCareerGrade(review.score)+'등급 ('+review.score+'점)'
      )
    );
  }

  container.append(reviews);
}