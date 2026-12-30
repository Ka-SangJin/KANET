export const AI_STUDY_LIMIT=60;

export const AI_TOPICS=Object.freeze({
  network:Object.freeze([
    '네트워크 일반',
    'TCP/IP 및 서브넷',
    '라우터 명령어 이론',
    'Windows Server',
    '케이블 및 네트워크 보안'
  ]),
  engineer:Object.freeze([
    '소프트웨어 설계',
    '소프트웨어 개발',
    '데이터베이스',
    '프로그래밍 언어',
    '정보시스템 구축'
  ]),
  sqld:Object.freeze([
    '데이터 모델링',
    'SQL 기본',
    'SQL 활용',
    'SQL 집계',
    '트랜잭션'
  ])
});

export const DIFFICULTIES=Object.freeze([
  'basic','normal','advanced'
]);

const plain=v=>Boolean(
  v&&typeof v==='object'&&!Array.isArray(v)&&
  Object.getPrototypeOf(v)===Object.prototype
);

const count=v=>Number.isSafeInteger(v)&&v>=0;

function cleanText(value,max){
  return typeof value==='string'&&
    value.trim().length>0&&value.length<=max&&
    !/<script\b|<iframe\b|javascript\s*:/i.test(value);
}

export function questionFingerprint(text){
  return String(text??'')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g,'')
    .replace(/[?!.,。？！]/g,'');
}

export function validateAIStudyContext(value){
  if(!plain(value)) return null;

  if(!Object.keys(value).every(k=>
    ['cert','topic','difficulty'].includes(k)
  )) return null;

  const {cert,topic,difficulty}=value;

  if(!Object.hasOwn(AI_TOPICS,cert)||
     !Number.isInteger(topic)||
     topic<0||topic>=AI_TOPICS[cert].length||
     !DIFFICULTIES.includes(difficulty)) return null;

  return {cert,topic,difficulty};
}

export function validateAIQuestion(q){
  if(!plain(q)||
     !cleanText(q.title,350)||
     !Array.isArray(q.options)||
     q.options.length!==4||
     !q.options.every(v=>cleanText(v,150))||
     !Number.isInteger(q.correctIndex)||
     q.correctIndex<0||q.correctIndex>3||
     !cleanText(q.explanation,600)) return false;

  const options=q.options.map(v=>
    v.normalize('NFKC').trim().toLowerCase()
  );

  return new Set(options).size===4;
}

export function parseAIQuestion(text){
  if(typeof text!=='string'||text.length>2000) return null;

  try{
    const q=JSON.parse(text);

    if(!validateAIQuestion(q)||
       Object.keys(q).length!==4||
       !Object.keys(q).every(k=>[
         'title','options','correctIndex','explanation'
       ].includes(k))) return null;

    return {
      title:q.title.trim(),
      options:q.options.map(v=>v.trim()),
      correctIndex:q.correctIndex,
      explanation:q.explanation.trim()
    };
  }catch{
    return null;
  }
}

export function isValidAIStudyState(state){
  if(!plain(state)||!Array.isArray(state.questions)||
     state.questions.length>AI_STUDY_LIMIT) return false;

  const ids=new Set();
  const fingerprints=new Set();

  for(const q of state.questions){
    if(!plain(q)||
       !validateAIQuestion(q)||
       typeof q.id!=='string'||
       !/^ai-[a-z0-9-]{1,80}$/.test(q.id)||
       !validateAIStudyContext({
         cert:q.cert,
         topic:q.topic,
         difficulty:q.difficulty
       })||
       !count(q.createdAt)||
       !count(q.attempts)||
       !count(q.correct)||
       q.correct>q.attempts||
       typeof q.lastCorrect!=='boolean'||
       typeof q.flagged!=='boolean') return false;

    const fingerprint=q.cert+':'+questionFingerprint(q.title);

    if(ids.has(q.id)||fingerprints.has(fingerprint)) return false;

    ids.add(q.id);
    fingerprints.add(fingerprint);
  }

  return true;
}

export const AI_STUDY_SYSTEM_PROMPT=`
당신은 KANET 교육용 RPG의 자격증 학습 문제 제작자입니다.

주어진 자격증, 학습 영역과 난이도에 맞는
독창적인 한국어 객관식 연습 문제를 정확히 하나 만드세요.

basic은 기본 개념, normal은 적용,
advanced는 복합 개념 또는 결과 분석 문제입니다.

규칙:
- 실제 공식 기출문제를 복제하거나 기출이라고 주장하지 마세요.
- 시험 일정, 최신 법령, 최신 제품 버전은 문제로 만들지 마세요.
- 정답이 명확히 하나인 문제만 생성하세요.
- 네 개의 선택지와 정답의 0부터 3까지 인덱스를 사용하세요.
- 정답인 이유를 구체적으로 설명하세요.
- SQL은 텍스트 기반의 지식 및 결과 분석 문제만 사용하세요.
- 네트워크 문제는 이론형으로 제한하세요.
- 실제 시스템에 대한 명령 실행을 요구하지 마세요.
- 응답은 JSON 객체 하나만 작성하세요.
- 마크다운과 코드 블록을 사용하지 마세요.

형식:
{
  "title":"문제",
  "options":["선택지1","선택지2","선택지3","선택지4"],
  "correctIndex":0,
  "explanation":"정답 해설"
}
`;