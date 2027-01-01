
const staff=[
  {
    id:'hq-cloud-engineer',
    mapId:'hq-cloud',
    name:'이서준',rank:'과장',
    department:'서버·클라우드팀',
    avatar:0,
    activity:'cloud-operations',
    activityLabel:'클라우드 운영 중',
    dialogue:[
      '서버 서비스와 클라우드 인프라를 관리하고 있어요.',
      '서비스 상태를 확인한 다음 설정을 변경하는 습관이 중요합니다.'
    ],
    tips:[
      '서비스를 복구한 뒤 재부팅 시 자동 시작되는지도 확인하세요.',
      '백업 생성만으로 충분하지 않아요. 복구 테스트도 필요합니다.',
      '접근 정책은 필요한 서비스만 허용하도록 구성하세요.'
    ],
    casual:[
      '오늘도 서버 상태를 점검하면서 하루를 시작했어요.',
      '자동화할 수 있는 반복 업무를 찾아보고 있어요.'
    ],
    daily:[
      '오늘은 백업 복구 결과를 확인했어요.',
      '새로운 클라우드 운영 기술을 공부하고 있어요.',
      '서비스 장애 대응 자료를 정리하고 있어요.'
    ],
    trusted:'다음 인프라 개선 작업도 함께 진행해 보고 싶네요.'
  },
  {
    id:'hq-developer',
    mapId:'hq-development',
    name:'박지민',rank:'대리',
    department:'소프트웨어 개발팀',
    avatar:2,
    activity:'software-development',
    activityLabel:'소프트웨어 개발 중',
    dialogue:[
      '애플리케이션 개발과 CI/CD를 담당하고 있어요.',
      '개발팀 업무 콘솔에서 Git과 배포 과정을 연습할 수 있습니다.'
    ],
    tips:[
      '작업 목적에 맞는 브랜치를 생성하고 변경 사항을 커밋하세요.',
      '병합 충돌은 양쪽 변경 의도를 확인한 다음 해결해야 해요.',
      '테스트가 통과한 변경 사항만 검토하고 배포하는 절차를 지키세요.'
    ],
    casual:[
      '오늘은 코드 리뷰를 진행하고 있어요.',
      '작은 변경 사항도 테스트를 작성하면 유지보수가 편해요.'
    ],
    daily:[
      '오늘은 빌드 과정을 개선하고 있어요.',
      '팀원과 코드 리뷰를 했어요.',
      '이번 배포의 테스트 결과를 기록하고 있어요.'
    ],
    trusted:'나중에 새로운 기능을 함께 설계해 봐요.'
  },
  {
    id:'hq-data-engineer',
    mapId:'hq-data',
    name:'김채원',rank:'대리',
    department:'데이터베이스·AI팀',
    avatar:5,
    activity:'data-operations',
    activityLabel:'데이터 처리 및 분석 중',
    dialogue:[
      '데이터베이스와 AI 학습 데이터를 관리하고 있어요.',
      '데이터의 정확성과 일관성을 확인하는 업무가 중요합니다.'
    ],
    tips:[
      '인덱스는 조회 성능을 높일 수 있지만 쓰기 비용도 고려해야 해요.',
      '데이터베이스 변경 전에는 복구 가능한 백업을 확인하세요.',
      'AI 모델을 평가할 때 학습 데이터와 평가 데이터를 구분하세요.'
    ],
    casual:[
      '오늘은 데이터 품질을 검사했어요.',
      '분석 결과를 팀원들이 이해하기 쉽게 정리하고 있어요.'
    ],
    daily:[
      '중복 레코드를 확인하는 작업을 했어요.',
      '새로운 데이터 처리 방법을 검토 중이에요.',
      '데이터 구조를 문서로 정리하고 있어요.'
    ],
    trusted:'좋은 데이터가 좋은 시스템을 만든다고 생각해요.'
  },
  {
    id:'hq-security-engineer',
    mapId:'hq-security',
    name:'정도윤',rank:'과장',
    department:'정보보안팀',
    avatar:3,
    activity:'security-monitoring',
    activityLabel:'보안 관제 중',
    dialogue:[
      '서비스 로그와 접근 권한을 점검하고 있습니다.',
      '이상 징후는 확인된 사실과 추측을 구분해서 보고해야 해요.'
    ],
    tips:[
      '업무에 필요한 최소한의 접근 권한만 부여하세요.',
      '보안 정책 변경 후 정상적인 서비스 접근도 검증해야 합니다.',
      '중요한 설정의 변경 기록을 보존하고 검토하세요.'
    ],
    casual:[
      '오늘은 접근 권한 목록을 검토하고 있어요.',
      '작은 이상 징후라도 기록해 두는 게 중요합니다.'
    ],
    daily:[
      '오늘은 보안 로그를 분석했어요.',
      '서비스 접근 정책을 점검하고 있어요.',
      '보안 점검 결과를 보고서로 정리했어요.'
    ],
    trusted:'안전한 서비스 운영을 함께 만들어 갑시다.'
  }
];

export const HQ_STAFF=Object.freeze(staff.map(s=>
  Object.freeze({
    id:s.id,mapId:s.mapId,name:s.name,
    rank:s.rank,department:s.department,avatar:s.avatar,
    x:672,y:360,direction:'left',
    dialogue:Object.freeze([...s.dialogue])
  })
));

function dictionary(key){
  return Object.freeze(Object.fromEntries(staff.map(s=>[
    s.id,Array.isArray(s[key])
      ?Object.freeze([...s[key]]):s[key]
  ])));
}

export const HQ_STAFF_TIPS=dictionary('tips');
export const HQ_STAFF_CASUAL=dictionary('casual');
export const HQ_STAFF_DAILY=dictionary('daily');
export const HQ_STAFF_TRUSTED=dictionary('trusted');

export const HQ_ACTIVITY_LABELS=Object.freeze(
  Object.fromEntries(staff.map(s=>[s.activity,s.activityLabel]))
);

export const HQ_ACTIVITY_DIALOGUES=Object.freeze(
  Object.fromEntries(staff.map(s=>[
    s.activity,Object.freeze([...s.dialogue])
  ]))
);

export const HQ_STAFF_SCHEDULES=Object.freeze(
  Object.fromEntries(staff.map(s=>[
    s.id,Object.freeze([
      [0,'standby'],
      [9,s.activity],
      [12,'break'],
      [13,s.activity],
      [17,'reporting'],
      [18,'standby']
    ].map(([hour,activity])=>Object.freeze({
      hour,mapId:s.mapId,activity
    })))
  ]))
);

export const HQ_CAMPUS_SCHEDULES=Object.freeze(
  Object.fromEntries(staff.map((s,index)=>{
    const offset=index*0.25;

    const entries=[
      [0,'lobby','standby'],
      [7.5,'lobby','commuting'],
      [8+offset,s.mapId,s.activity],
      [11.5+offset,'cafeteria','lunch'],
      [12.5+offset,s.mapId,s.activity],
      [14.5+offset,index%2?'lounge':'meeting-room',
        index%2?'break':'meeting'],
      [15.25+offset,s.mapId,s.activity],
      [17,s.mapId,'reporting'],
      [18+offset,'lobby','commuting'],
      [20,'lobby','standby']
    ];

    return [
      s.id,
      Object.freeze(entries.map(([hour,mapId,activity])=>
        Object.freeze({hour,mapId,activity})
      ))
    ];
  }))
);

export const HQ_SCHEDULE_PLACES=Object.freeze(
  Object.fromEntries(staff.map(s=>[s.mapId,s.department]))
);
