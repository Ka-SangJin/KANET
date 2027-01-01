import {isValidSwitchingState,evaluateSwitchingLab,SWITCHING_LABS} from './switching-system.mjs';
import {initialProgress} from './engine.mjs';
import {isValidAIStudyState} from './ai-study-schema.mjs';
export const CERTIFICATION_KEY='kanet-certification-v1';

export const EXAM_COUNT=10;
export const EXAM_MINUTES=20;
export const PASS_SCORE=70;

export const CERTIFICATIONS=Object.freeze([
  Object.freeze({
    id:'network',
    name:'네트워크관리사 2급',
    topics:Object.freeze(['기존 네트워크 교육과정'])
  }),
  Object.freeze({
    id:'engineer',
    name:'정보처리기사',
    topics:Object.freeze([
      '소프트웨어 설계',
      '소프트웨어 개발',
      '데이터베이스',
      '프로그래밍 언어',
      '정보시스템 구축'
    ])
  }),
  Object.freeze({
    id:'sqld',
    name:'SQLD',
    topics:Object.freeze([
      '데이터 모델링',
      'SQL 기본',
      'SQL 활용',
      'SQL 집계',
      '트랜잭션'
    ])
  })
]);

function mc(id,cert,topic,title,options,index,explanation){
  return Object.freeze({
    id,cert,topic,title,
    type:'choice',
    options:Object.freeze(options),
    answers:Object.freeze([options[index]]),
    explanation,
    source:'KANET 자체 제작'
  });
}

function short(id,cert,topic,title,answers,explanation){
  return Object.freeze({
    id,cert,topic,title,
    type:'short',
    options:Object.freeze([]),
    answers:Object.freeze(answers),
    explanation,
    source:'KANET 자체 제작'
  });
}

const E='engineer';
const S='sqld';

export const QUESTIONS=Object.freeze([

  mc('ip-01',E,0,
    '객체지향 설계에서 내부 구현을 외부로부터 숨기는 개념은?',
    ['상속','캡슐화','다형성','오버로딩'],1,
    '캡슐화는 데이터와 관련 동작을 묶고 내부 구현에 대한 접근을 통제한다.'),

  mc('ip-02',E,0,
    '소프트웨어 모듈 설계에서 바람직한 구조는?',
    ['높은 결합도와 낮은 응집도','높은 결합도와 높은 응집도',
     '낮은 결합도와 높은 응집도','낮은 결합도와 낮은 응집도'],2,
    '모듈 내부 기능은 밀접하게 구성하고 서로 다른 모듈의 의존성은 줄인다.'),

  mc('ip-03',E,0,
    '반복적인 개발과 사용자 피드백을 중시하는 개발 방식은?',
    ['애자일','워터폴','빅뱅','일괄 처리'],0,
    '애자일은 짧은 개발 주기와 지속적인 개선을 중시한다.'),

  mc('ip-04',E,0,
    '사용자와 시스템 사이의 기능적 상호작용을 표현하는 UML 다이어그램은?',
    ['클래스','배치','컴포넌트','유스케이스'],3,
    '유스케이스 다이어그램은 액터와 시스템 기능 사이의 관계를 보여 준다.'),

  short('ip-05',E,0,
    '모델, 뷰, 컨트롤러로 역할을 분리하는 디자인 패턴의 약어는?',
    ['MVC'],
    'MVC는 Model, View, Controller의 역할을 분리한다.'),

  mc('ip-06',E,1,
    'LIFO 방식으로 데이터를 관리하는 자료구조는?',
    ['큐','스택','트리','그래프'],1,
    '스택은 가장 최근에 삽입한 데이터를 먼저 꺼낸다.'),

  mc('ip-07',E,1,
    'FIFO 방식으로 동작하는 자료구조는?',
    ['스택','힙','큐','집합'],2,
    '큐는 먼저 입력된 데이터를 먼저 꺼낸다.'),

  short('ip-08',E,1,
    '정렬된 배열에서 이진 탐색의 일반적인 시간 복잡도는?',
    ['O(log n)','O(logn)','log n','logn'],
    '탐색 범위를 반복해서 절반으로 줄이므로 O(log n)이다.'),

  mc('ip-09',E,1,
    '프로그램 내부의 제어 흐름이나 코드 경로를 검사하는 테스트는?',
    ['화이트박스 테스트','블랙박스 테스트',
     '사용성 테스트','인수 테스트'],0,
    '화이트박스 테스트는 내부 구현 구조를 기반으로 검사한다.'),

  mc('ip-10',E,1,
    '정렬된 배열 [2,4,6,8]의 마지막 원소는?',
    ['2','4','6','8'],3,
    '배열의 마지막 위치에 저장된 값은 8이다.'),

  mc('ip-11',E,2,
    '테이블에서 각 행을 유일하게 식별하는 키는?',
    ['외래키','기본키','보조키','인덱스'],1,
    '기본키는 행을 유일하게 식별하며 NULL을 허용하지 않는다.'),

  mc('ip-12',E,2,
    '관계형 데이터베이스에서 이행적 함수 종속을 제거하는 정규형은?',
    ['1NF','2NF','3NF','4NF'],2,
    '제3정규형은 비주요 속성의 이행적 종속을 제거하는 것을 목표로 한다.'),

  mc('ip-13',E,2,
    '기존 행의 값을 변경하는 SQL 명령은?',
    ['UPDATE','CREATE','SELECT','DROP'],0,
    'UPDATE는 기존 데이터의 값을 수정한다.'),

  short('ip-14',E,2,
    '트랜잭션의 변경 내용을 취소하는 SQL 명령은?',
    ['ROLLBACK'],
    'ROLLBACK은 확정되지 않은 변경 내용을 취소한다.'),

  mc('ip-15',E,2,
    '데이터 검색 성능을 향상시키기 위해 사용하는 대표적인 구조는?',
    ['뷰','트리거','커서','인덱스'],3,
    '인덱스는 검색 대상 행을 효율적으로 찾도록 도와준다.'),

  short('ip-16',E,3,
    'JavaScript에서 7 % 3의 결과는?',
    ['1'],
    '나머지 연산 결과는 1이다.'),

  mc('ip-17',E,3,
    'JavaScript의 엄격한 동등 비교 연산자는?',
    ['=','===','!=','=>'],1,
    '===는 일반적인 암묵적 형 변환 없이 동등성을 비교한다.'),

  short('ip-18',E,3,
    'Python에서 len([10,20,30])의 출력값은?',
    ['3'],
    '리스트에 원소가 세 개 있으므로 길이는 3이다.'),

  mc('ip-19',E,3,
    '함수 내부에서 자신을 다시 호출하는 방식은?',
    ['반복문','캡슐화','재귀','상속'],2,
    '재귀 호출은 함수가 자기 자신을 호출하는 방식이다.'),

  mc('ip-20',E,3,
    '실행 중 발생하는 예외를 처리하는 대표적인 구문은?',
    ['try-catch','import','return','switch'],0,
    'try-catch 구문은 예외 상황을 처리하는 데 사용된다.'),

  mc('ip-21',E,4,
    'SQL 삽입 공격을 방지하는 적절한 방법은?',
    ['비밀번호를 화면에 표시','관리자 권한 부여',
     '입력값을 그대로 연결','매개변수화된 쿼리 사용'],3,
    '매개변수화된 쿼리는 SQL 코드와 입력 데이터를 분리한다.'),

  mc('ip-22',E,4,
    '통신 데이터의 기밀성을 보호하는 HTTPS의 기반 기술은?',
    ['ARP','TLS','DHCP','ICMP'],1,
    'HTTPS는 TLS를 이용하여 HTTP 통신을 보호한다.'),

  mc('ip-23',E,4,
    '대칭키 암호화 알고리즘에 해당하는 것은?',
    ['RSA','SHA-256','AES','ECC'],2,
    'AES는 암호화와 복호화에 같은 비밀키를 사용하는 대칭키 알고리즘이다.'),

  short('ip-24',E,4,
    '개발과 운영의 협업 및 자동화를 강조하는 문화와 방법론은?',
    ['DevOps','데브옵스'],
    'DevOps는 개발과 운영의 협업 및 지속적인 전달을 강조한다.'),

  mc('ip-25',E,4,
    '사용자에게 업무 수행에 필요한 최소한의 권한만 부여하는 원칙은?',
    ['최소 권한 원칙','무조건 허용','권한 상속 강제','공개 접근'],0,
    '최소 권한 원칙은 불필요한 접근 권한을 제한한다.'),

  mc('sql-01',S,0,
    '데이터 모델링에서 관리하려는 독립적인 대상은?',
    ['속성','엔터티','쿼리','함수'],1,
    '엔터티는 업무에서 관리하려는 사람, 사물, 사건 등의 대상이다.'),

  mc('sql-02',S,0,
    '한 엔터티의 인스턴스를 유일하게 구분하는 요소는?',
    ['중복값','NULL','식별자','정렬 순서'],2,
    '식별자는 개별 인스턴스를 유일하게 구별한다.'),

  short('sql-03',S,0,
    '하나의 부서에 여러 직원이 속하는 관계의 일반적인 표기는?',
    ['1:N','1:N 관계','1대다','일대다'],
    '하나의 부서와 여러 직원은 일대다 관계이다.'),

  mc('sql-04',S,0,
    '중복을 줄이고 데이터 이상 현상을 방지하는 설계 과정은?',
    ['정규화','암호화','압축','정렬'],0,
    '정규화는 함수 종속 등을 분석하여 관계 구조를 개선한다.'),

  mc('sql-05',S,1,
    '테이블에서 데이터를 조회하는 SQL 명령은?',
    ['DELETE','UPDATE','INSERT','SELECT'],3,
    'SELECT는 데이터를 검색하고 조회한다.'),

  mc('sql-06',S,1,
    '조회 결과에서 중복 행을 제거하는 키워드는?',
    ['ORDER BY','DISTINCT','HAVING','JOIN'],1,
    'DISTINCT는 선택한 열 조합이 중복되는 행을 제거한다.'),

  short('sql-07',S,1,
    'SQL에서 NULL 여부를 확인하는 조건은?',
    ['IS NULL'],
    'NULL은 일반적인 = 비교가 아니라 IS NULL로 확인한다.'),

  mc('sql-08',S,1,
    '결과를 내림차순으로 정렬하는 키워드는?',
    ['ASC','NULL','DESC','LIKE'],2,
    'DESC는 내림차순 정렬을 지정한다.'),

  mc('sql-09',S,2,
    '두 테이블에서 조인 조건을 만족하는 행만 반환하는 조인은?',
    ['INNER JOIN','LEFT JOIN','FULL JOIN','CROSS JOIN'],0,
    'INNER JOIN은 조인 조건이 참인 행의 조합을 반환한다.'),

  mc('sql-10',S,2,
    '왼쪽 테이블의 모든 행을 유지하는 조인은?',
    ['INNER JOIN','CROSS JOIN','RIGHT JOIN','LEFT JOIN'],3,
    'LEFT JOIN은 왼쪽 행을 유지하고 매칭되지 않는 오른쪽 값은 NULL로 표시한다.'),

  mc('sql-11',S,2,
    '중복 제거 없이 두 조회 결과를 합치는 연산은?',
    ['UNION','UNION ALL','INTERSECT','EXCEPT'],1,
    'UNION ALL은 두 결과를 합치면서 중복을 유지한다.'),

  short('sql-12',S,2,
    '서브쿼리 결과 행의 존재 여부를 검사하는 키워드는?',
    ['EXISTS'],
    'EXISTS는 서브쿼리가 한 행 이상 반환하는지 검사한다.'),

  mc('sql-13',S,3,
    '행을 그룹으로 묶는 SQL 절은?',
    ['WHERE','ORDER BY','GROUP BY','FROM'],2,
    'GROUP BY는 지정한 표현식을 기준으로 행을 그룹화한다.'),

  mc('sql-14',S,3,
    '집계된 그룹에 조건을 적용하는 절은?',
    ['HAVING','WHERE','SELECT','FROM'],0,
    'HAVING은 그룹화된 결과에 조건을 적용한다.'),

  short('sql-15',S,3,
    '값이 10, NULL, 20인 컬럼에 COUNT(컬럼)을 적용한 결과는?',
    ['2'],
    'COUNT(컬럼)은 NULL인 값을 제외하고 개수를 계산한다.'),

  short('sql-16',S,3,
    '값이 10, 20, 30인 컬럼에 AVG를 적용한 평균값은?',
    ['20','20.0'],
    '평균은 (10+20+30)/3으로 20이다.'),

  mc('sql-17',S,4,
    '트랜잭션의 변경을 확정하는 명령은?',
    ['ROLLBACK','SAVEPOINT','SELECT','COMMIT'],3,
    'COMMIT은 트랜잭션 변경을 확정한다.'),

  mc('sql-18',S,4,
    'ACID에서 모든 작업이 수행되거나 모두 취소되는 성질은?',
    ['지속성','원자성','격리성','일관성'],1,
    '원자성은 트랜잭션의 작업이 하나의 단위로 처리되는 성질이다.'),

  short('sql-19',S,4,
    '트랜잭션 중간에 복귀 지점을 설정하는 SQL 명령은?',
    ['SAVEPOINT'],
    'SAVEPOINT는 트랜잭션 내부에 복귀할 수 있는 지점을 설정한다.'),

  mc('sql-20',S,4,
    '일반적인 역할 기반 접근 제어에서 조회 권한을 부여하는 명령은?',
    ['REVOKE','DROP','GRANT','ROLLBACK'],2,
    'GRANT는 사용자 또는 역할에 권한을 부여한다.')
,

  // STEP 251-254: Information Processing Engineer

  mc('ip-26',E,0,
    '입력, 처리, 출력의 관점에서 시스템의 데이터 흐름을 표현하는 모델은?',
    ['DFD','ERD','B-tree','스택'],0,
    'DFD는 데이터가 프로세스와 저장소 사이에서 이동하는 흐름을 표현한다.'),

  mc('ip-27',E,0,
    '객체 생성 과정을 캡슐화하여 구체 클래스 선택을 분리하는 패턴은?',
    ['옵저버','팩토리 메서드','어댑터','데코레이터'],1,
    '팩토리 메서드는 구체 객체 생성 결정을 분리하는 생성 패턴이다.'),

  mc('ip-28',E,0,
    '요구사항 중 응답 시간과 보안 수준에 관한 요구사항은?',
    ['기능 요구사항','입력 요구사항','비기능 요구사항','출력 요구사항'],2,
    '비기능 요구사항은 성능, 보안, 신뢰성 등 시스템의 품질 특성을 정의한다.'),

  mc('ip-29',E,0,
    '여러 객체가 하나의 객체 상태 변화를 통지받는 디자인 패턴은?',
    ['싱글턴','프로토타입','빌더','옵저버'],3,
    '옵저버 패턴은 관찰 대상과 구독자 사이의 상태 변경 통지를 구현한다.'),

  short('ip-30',E,0,
    '객체의 속성과 메서드 및 클래스 사이의 관계를 표현하는 UML 다이어그램은?',
    ['클래스 다이어그램','class diagram'],
    '클래스 다이어그램은 시스템의 정적 구조를 표현한다.'),

  mc('ip-31',E,0,
    '서로 호환되지 않는 인터페이스를 연결하는 디자인 패턴은?',
    ['어댑터','싱글턴','상태','전략'],0,
    '어댑터는 기존 인터페이스를 클라이언트가 기대하는 형태로 변환한다.'),

  mc('ip-32',E,1,
    '그래프에서 너비 우선 탐색에 일반적으로 사용하는 자료구조는?',
    ['스택','큐','해시 테이블','힙'],1,
    'BFS는 먼저 발견한 정점부터 탐색하기 위해 큐를 사용한다.'),

  mc('ip-33',E,1,
    '버블 정렬의 평균 시간 복잡도는?',
    ['O(1)','O(log n)','O(n²)','O(n log n)'],2,
    '버블 정렬은 인접 원소 비교를 반복하므로 평균적으로 O(n²)이다.'),

  mc('ip-34',E,1,
    '검증 대상의 내부 구현을 보지 않고 입력과 출력만 검사하는 테스트는?',
    ['단위 테스트','화이트박스 테스트','경로 테스트','블랙박스 테스트'],3,
    '블랙박스 테스트는 외부에 드러나는 기능과 결과를 검증한다.'),

  short('ip-35',E,1,
    '서로 연결된 여러 모듈의 인터페이스와 상호작용을 확인하는 테스트는?',
    ['통합 테스트','통합테스트','integration test'],
    '통합 테스트는 결합된 모듈 사이의 데이터 전달과 동작을 확인한다.'),

  mc('ip-36',E,1,
    '스택에 10, 20, 30을 순서대로 넣고 두 번 꺼내면 남은 값은?',
    ['10','20','30','없음'],0,
    '30과 20이 순서대로 제거되므로 10이 남는다.'),

  mc('ip-37',E,1,
    '최악의 경우에도 O(n log n)을 보장하는 일반적인 정렬 알고리즘은?',
    ['버블 정렬','병합 정렬','삽입 정렬','선택 정렬'],1,
    '병합 정렬은 분할과 병합을 통해 O(n log n) 시간에 정렬한다.'),

  mc('ip-38',E,2,
    '다른 테이블의 기본키 등을 참조하여 관계를 설정하는 키는?',
    ['슈퍼키','후보키','외래키','대체키'],2,
    '외래키는 참조하는 테이블과 참조 대상 사이의 관계를 표현한다.'),

  mc('ip-39',E,2,
    '복합 후보키에 대한 부분 함수 종속 제거와 관련된 정규형은?',
    ['1NF','3NF','4NF','2NF'],3,
    '2NF는 비주요 속성이 후보키 전체에 완전 함수 종속되도록 한다.'),

  mc('ip-40',E,2,
    'SQL에서 테이블의 정의 자체를 제거하는 명령은?',
    ['DROP TABLE','UPDATE','SELECT','INSERT'],0,
    'DROP TABLE은 테이블의 구조와 데이터를 제거한다.'),

  short('ip-41',E,2,
    'ACID에서 확정된 트랜잭션의 결과가 유지되는 성질은?',
    ['지속성','영속성','durability'],
    '지속성은 커밋된 결과가 장애 발생 후에도 보존되는 성질이다.'),

  mc('ip-42',E,2,
    '하나 이상의 테이블에서 조회한 결과를 가상 테이블로 정의하는 객체는?',
    ['트리거','뷰','외래키','커서'],1,
    '뷰는 조회 쿼리를 기반으로 정의되는 가상 테이블이다.'),

  mc('ip-43',E,2,
    '데이터 조작어에 해당하는 SQL 명령은?',
    ['CREATE','ALTER','INSERT','GRANT'],2,
    'INSERT는 행을 추가하는 DML 명령이다.'),

  short('ip-44',E,3,
    'C 코드 int a=7; int b=2; printf("%d",a/b); 의 출력값은?',
    ['3'],
    '두 정수의 나눗셈이므로 소수 부분이 버려진다.'),

  short('ip-45',E,3,
    'Python 코드 print(sum(range(1,5)))의 출력값은?',
    ['10'],
    'range(1,5)는 1,2,3,4를 생성하며 합은 10이다.'),

  short('ip-46',E,3,
    'Java 코드 int a=3; System.out.print(a++); 의 출력값은?',
    ['3'],
    '후위 증가 연산자는 기존 값을 먼저 사용하고 값을 증가시킨다.'),

  short('ip-47',E,3,
    'C 코드 int a=5; printf("%d",a&3); 의 출력값은?',
    ['1'],
    '0101과 0011을 비트 AND하면 0001이다.'),

  short('ip-48',E,3,
    'Python 코드 print([10,20,30,40][1:3])의 출력값은?',
    ['[20, 30]','[20,30]'],
    '인덱스 1부터 인덱스 3 직전까지 선택한다.'),

  short('ip-49',E,3,
    'Java 코드 int s=0; for(int i=1;i<=4;i++){s+=i*i;} System.out.print(s); 의 출력값은?',
    ['30'],
    '1+4+9+16이므로 결과는 30이다.'),

  mc('ip-50',E,4,
    'IPv4 주소를 동일 네트워크의 MAC 주소로 확인하는 프로토콜은?',
    ['ARP','DNS','SMTP','FTP'],0,
    'ARP는 로컬 네트워크에서 IPv4 주소에 대응하는 링크 계층 주소를 확인한다.'),

  mc('ip-51',E,4,
    '운영체제에서 자원에 대한 순환 대기 등이 발생하여 진행하지 못하는 상태는?',
    ['페이징','교착 상태','캐싱','인터럽트'],1,
    '교착 상태에서는 프로세스들이 필요한 자원을 서로 기다리며 진행하지 못한다.'),

  mc('ip-52',E,4,
    '데이터의 변경 여부를 확인하는 데 적합한 기술은?',
    ['압축','NAT','해시','DHCP'],2,
    '신뢰할 수 있는 기존 해시값과 비교하여 데이터 변경 여부를 검사할 수 있다.'),

  mc('ip-53',E,4,
    '여러 서버로 요청을 분산시키는 구성 요소는?',
    ['컴파일러','스케줄러','DNS 캐시','로드 밸런서'],3,
    '로드 밸런서는 요청을 여러 서버로 분산한다.'),

  short('ip-54',E,4,
    '네트워크 트래픽을 규칙에 따라 허용하거나 차단하는 보안 시스템은?',
    ['방화벽','firewall'],
    '방화벽은 정의된 정책에 따라 네트워크 접근을 제어한다.'),

  mc('ip-55',E,4,
    '특정 시스템의 복구 목표 시간에 해당하는 지표는?',
    ['RTO','RPO','CPU','MTU'],0,
    'RTO는 장애 이후 서비스를 복구하기까지 허용되는 목표 시간이다.'),

  // STEP 255-256: SQLD

  mc('sql-21',S,0,
    '업무에서 관리하는 개별 데이터의 구체적인 값 또는 사례는?',
    ['인스턴스','관계','스키마','도메인'],0,
    '인스턴스는 엔터티에 속하는 구체적인 개별 사례를 의미한다.'),

  mc('sql-22',S,0,
    '직원 엔터티의 사번, 이름, 입사일에 해당하는 개념은?',
    ['정규형','속성','관계','인덱스'],1,
    '속성은 엔터티가 가진 특성이나 관리할 데이터 항목이다.'),

  mc('sql-23',S,0,
    '데이터 모델에서 속성이 가질 수 있는 값의 범위는?',
    ['트랜잭션','카디널리티','도메인','튜플'],2,
    '도메인은 속성에 허용되는 값의 집합 또는 범위를 의미한다.'),

  mc('sql-24',S,0,
    '다대다 관계를 관계형 데이터베이스로 구현할 때 사용하는 일반적인 방법은?',
    ['관계를 삭제한다','모든 데이터를 한 문자열로 저장한다',
     '기본키를 제거한다','연결 엔터티를 추가한다'],3,
    '연결 엔터티를 도입하여 다대다 관계를 일대다 관계로 분해할 수 있다.'),

  short('sql-25',S,0,
    '함수 종속을 나타내는 X -> Y에서 X에 해당하는 개념은?',
    ['결정자','determinant'],
    '결정자 X의 값에 의해 Y의 값이 결정된다.'),

  mc('sql-26',S,0,
    '기본키가 만족해야 하는 대표적인 조건은?',
    ['유일성과 NOT NULL','중복과 NULL 허용',
     '숫자형만 허용','항상 복합키'],0,
    '기본키는 중복값과 NULL 값을 허용하지 않는다.'),

  mc('sql-27',S,1,
    'WHERE salary BETWEEN 100 AND 200에 포함되는 값은?',
    ['99만 포함','100과 200 모두 포함',
     '100만 포함','200만 포함'],1,
    'BETWEEN은 일반적으로 시작값과 종료값을 포함한다.'),

  mc('sql-28',S,1,
    '문자열이 A로 시작하는 조건은?',
    ["LIKE '%A'","LIKE '_A'","LIKE 'A%'","LIKE '%A%'"],2,
    '퍼센트 기호는 0개 이상의 문자를 나타낸다.'),

  mc('sql-29',S,1,
    'NULL인 컬럼에 100을 더하면 일반적인 SQL 산술 연산 결과는?',
    ['100','0','오류','NULL'],3,
    'NULL이 포함된 일반적인 산술 연산의 결과는 NULL이다.'),

  short('sql-30',S,1,
    'COALESCE(NULL, NULL, 30, 50)의 결과는?',
    ['30'],
    'COALESCE는 처음으로 발견한 NULL이 아닌 값을 반환한다.'),

  mc('sql-31',S,1,
    'WHERE 조건에서 값이 목록에 포함되는지 검사하는 연산자는?',
    ['IN','AS','ORDER BY','GROUP BY'],0,
    'IN은 지정한 값 목록 또는 서브쿼리 결과에 대한 포함 여부를 검사한다.'),

  short('sql-32',S,1,
    'SELECT DISTINCT a FROM T에서 a의 값이 1,1,2,2,3이면 결과 행의 개수는?',
    ['3'],
    '중복된 행을 제거하면 1,2,3의 세 행이 남는다.'),

  short('sql-33',S,2,
    '3행 테이블과 4행 테이블을 CROSS JOIN하면 결과 행의 개수는?',
    ['12'],
    'CROSS JOIN은 모든 행의 조합을 생성하므로 3×4=12이다.'),

  mc('sql-34',S,2,
    'UNION과 UNION ALL의 차이로 옳은 것은?',
    ['두 연산은 완전히 동일하다','UNION은 중복을 제거한다',
     'UNION ALL은 반드시 정렬된다','UNION은 조인 연산이다'],1,
    'UNION은 결과의 중복을 제거하며 UNION ALL은 중복을 유지한다.'),

  mc('sql-35',S,2,
    '두 조회 결과에 공통으로 포함되는 행을 반환하는 집합 연산은?',
    ['UNION','CROSS JOIN','INTERSECT','UNION ALL'],2,
    'INTERSECT는 두 결과 집합의 교집합을 반환한다.'),

  short('sql-36',S,2,
    'A의 키가 1,2,3이고 B의 키가 1,3일 때 키 기준 INNER JOIN 결과 행 수는?',
    ['2'],
    '공통 키인 1과 3만 결과에 포함된다.'),

  short('sql-37',S,2,
    'A의 키가 1,2,3이고 B의 키가 1,3일 때 A LEFT JOIN B 결과 행 수는?',
    ['3'],
    '왼쪽 테이블의 모든 행이 유지된다.'),

  mc('sql-38',S,2,
    '서로 다른 테이블의 컬럼을 결합할 때 사용하는 대표적인 구문은?',
    ['JOIN','DELETE','SAVEPOINT','COMMIT'],0,
    'JOIN은 테이블 사이의 관계 또는 지정된 조건으로 행을 결합한다.'),

  short('sql-39',S,3,
    '값이 10,NULL,30,40인 컬럼에 SUM을 적용한 결과는?',
    ['80'],
    'SUM은 NULL을 제외한 숫자의 합을 계산한다.'),

  short('sql-40',S,3,
    '값이 10,NULL,20인 3개 행에 COUNT(*)를 적용한 결과는?',
    ['3'],
    'COUNT(*)는 NULL 값과 관계없이 결과 행 수를 센다.'),

  short('sql-41',S,3,
    '값이 10,20,20,30인 컬럼에 COUNT(DISTINCT 컬럼)을 적용한 결과는?',
    ['3'],
    '서로 다른 값은 10,20,30이다.'),

  mc('sql-42',S,3,
    '동점 순위 뒤에 순위 번호의 공백이 발생할 수 있는 윈도우 함수는?',
    ['DENSE_RANK','ROW_NUMBER','RANK','SUM'],2,
    'RANK는 동점에 같은 순위를 부여하고 이후 순위에서 공백이 발생할 수 있다.'),

  short('sql-43',S,3,
    '점수가 100,90,90,80일 때 내림차순 DENSE_RANK에서 80의 순위는?',
    ['3'],
    'DENSE_RANK는 1,2,2,3의 순위를 부여한다.'),

  short('sql-44',S,3,
    '부서 값이 A,A,B,B,B,C인 행들을 부서별 GROUP BY하면 그룹 수는?',
    ['3'],
    'A,B,C의 세 그룹으로 나뉜다.'),

  mc('sql-45',S,4,
    '다른 트랜잭션의 미확정 데이터를 읽는 현상은?',
    ['Dirty Read','Deadlock','Commit','Normalization'],0,
    'Dirty Read는 아직 커밋하지 않은 다른 트랜잭션의 값을 읽는 현상이다.'),

  mc('sql-46',S,4,
    '동일한 행을 두 번 읽었을 때 다른 트랜잭션 변경으로 값이 달라지는 현상은?',
    ['Dirty Write','Non-repeatable Read','Index Scan','Commit'],1,
    'Non-repeatable Read는 동일 행의 재조회 결과가 달라지는 현상이다.'),

  mc('sql-47',S,4,
    '사용자에게 부여된 권한을 회수하는 SQL 명령은?',
    ['GRANT','SELECT','REVOKE','ROLLBACK'],2,
    'REVOKE는 부여된 권한을 회수한다.'),

  mc('sql-48',S,4,
    'ACID에서 트랜잭션이 데이터의 무결성 조건을 유지해야 한다는 성질은?',
    ['원자성','격리성','지속성','일관성'],3,
    '일관성은 트랜잭션이 정의된 데이터 무결성 조건을 유지하는 성질이다.'),

  short('sql-49',S,4,
    '여러 트랜잭션이 동시에 실행될 때 서로의 영향을 제한하는 ACID 성질은?',
    ['격리성','고립성','독립성','isolation'],
    '격리성은 동시 트랜잭션 사이의 간섭을 제한한다.'),

  mc('sql-50',S,4,
    '아직 커밋하지 않은 변경을 취소하기 위한 명령은?',
    ['ROLLBACK','GRANT','CREATE','SELECT'],0,
    'ROLLBACK은 확정되지 않은 트랜잭션 변경을 취소한다.')

]);

export const ADVANCED_QUESTIONS=Object.freeze([
  // Information processing: software design
  mc('ip-56',E,0,
    '기존 코드를 수정하지 않고 새로운 결제 방식을 추가할 수 있도록 설계하는 SOLID 원칙은?',
    ['개방 폐쇄 원칙','단일 책임 원칙','리스코프 치환 원칙','인터페이스 분리 원칙'],0,
    '개방 폐쇄 원칙은 확장에는 열려 있고 변경에는 닫혀 있는 설계를 지향한다.'),

  mc('ip-57',E,0,
    '복잡한 서브시스템에 대해 단순한 통합 인터페이스를 제공하는 패턴은?',
    ['Observer','Facade','Iterator','Prototype'],1,
    'Facade 패턴은 복잡한 내부 시스템의 사용 방법을 단순화한다.'),

  mc('ip-58',E,0,
    '사용자 로그인 과정에서 객체 사이의 메시지 전달 순서를 표현하기 적절한 UML 다이어그램은?',
    ['배치 다이어그램','클래스 다이어그램','시퀀스 다이어그램','패키지 다이어그램'],2,
    '시퀀스 다이어그램은 시간 순서에 따른 객체 간 메시지 교환을 표현한다.'),

  mc('ip-59',E,0,
    '주문 객체가 결제 대기, 결제 완료, 취소 상태에 따라 서로 다르게 동작하도록 구성하는 패턴은?',
    ['Singleton','Builder','Adapter','State'],3,
    'State 패턴은 객체의 내부 상태에 따라 행동을 변경한다.'),

  // Software development
  mc('ip-60',E,1,
    '입력 허용 범위가 1부터 100까지일 때 경계값 분석에 가장 적합한 테스트 값은?',
    ['0,1,100,101','10,20,30,40','25,50,75,90','1,10,20,30'],0,
    '경계 바로 안쪽과 바깥쪽을 검증하여 범위 처리 오류를 확인한다.'),

  mc('ip-61',E,1,
    '기능 수정 이후 기존 기능에 새로운 결함이 발생하지 않았는지 확인하는 테스트는?',
    ['부하 테스트','회귀 테스트','설치 테스트','사용성 테스트'],1,
    '회귀 테스트는 변경이 기존 기능에 미치는 부작용을 검사한다.'),

  short('ip-62',E,1,
    '배열 [5,2,4,1]을 오름차순 삽입 정렬할 때 첫 번째 삽입 단계 이후 배열은?',
    ['[2,5,4,1]','[2, 5, 4, 1]'],
    '두 번째 원소 2를 앞의 정렬된 영역 [5]에 삽입하면 [2,5,4,1]이 된다.'),

  mc('ip-63',E,1,
    '모든 간선의 가중치가 같은 그래프에서 시작점으로부터 최소 간선 수 경로를 찾기 적합한 탐색은?',
    ['순차 탐색','깊이 우선 탐색','너비 우선 탐색','이진 탐색'],2,
    'BFS는 시작점과의 거리가 짧은 정점부터 탐색한다.'),

  // Database
  mc('ip-64',E,2,
    '부모 테이블의 행 삭제 시 이를 참조하는 자식 행도 자동으로 삭제하도록 지정하는 외래키 옵션은?',
    ['ON UPDATE SET NULL','ON DELETE CASCADE','ORDER BY','GROUP BY'],1,
    'ON DELETE CASCADE는 참조 관계에 따라 자식 행도 함께 삭제한다.'),

  short('ip-65',E,2,
    'A.key 값이 1,1,2이고 B.key 값이 1,1,1,2이다. key의 동등 조건으로 INNER JOIN한 결과 행 수는?',
    ['7'],
    '키 1은 2×3=6행, 키 2는 1×1=1행으로 총 7행이다.'),

  mc('ip-66',E,2,
    '인덱스를 추가할 때 발생할 수 있는 단점으로 가장 적절한 것은?',
    ['모든 SELECT가 실패한다','외래키가 삭제된다','INSERT 및 UPDATE 시 인덱스 유지 비용이 추가된다','트랜잭션이 항상 취소된다'],2,
    '인덱스는 조회를 도울 수 있지만 데이터 변경 시 저장 공간과 갱신 비용이 필요하다.'),

  mc('ip-67',E,2,
    '자식 테이블의 외래키가 존재하지 않는 부모 행을 참조하지 않도록 보장하는 제약은?',
    ['개체 무결성','도메인 무결성','정렬 무결성','참조 무결성'],3,
    '외래키를 통해 참조하는 부모 행의 존재 여부를 보장한다.'),

  // Programming language
  short('ip-68',E,3,
    'C 코드: int x=6; x <<= 1; printf("%d",x); 의 출력값은?',
    ['12'],
    '6의 이진 표현을 한 비트 왼쪽으로 이동하면 12가 된다.'),

  short('ip-69',E,3,
    'Python 코드: print(sum([x for x in range(1,7) if x%2==0]))의 출력값은?',
    ['12'],
    'range(1,7)의 짝수는 2,4,6이며 합은 12이다.'),

  short('ip-70',E,3,
    'Java 코드: int s=0; for(int i=1;i<=5;i++){if(i==3)continue; s+=i;} System.out.print(s); 의 출력값은?',
    ['12'],
    'continue로 3을 제외하면 1+2+4+5=12이다.'),

  short('ip-71',E,3,
    'C 코드: int n=3; int *p=&n; *p+=4; printf("%d",n); 의 출력값은?',
    ['7'],
    'p가 n을 가리키므로 역참조를 통한 변경은 n에 반영된다.'),

  // Information system
  short('ip-72',E,4,
    '일반적인 IPv4 /26 서브넷에서 네트워크 및 브로드캐스트 주소를 제외한 호스트 주소 수는?',
    ['62','62개','62대'],
    '호스트 비트가 6개이므로 전체 64개 주소 중 일반적인 호스트 주소는 62개이다.'),

  mc('ip-73',E,4,
    '두 디스크에 동일한 데이터를 기록하여 한쪽 디스크 장애에 대비하는 RAID 방식은?',
    ['RAID 0','RAID 1','JBOD','단일 디스크'],1,
    'RAID 1은 미러링을 통해 동일한 데이터 사본을 저장한다.'),

  short('ip-74',E,4,
    '재해 발생 시 허용할 수 있는 데이터 손실 시점을 나타내는 지표의 약어는?',
    ['RPO'],
    'RPO는 Recovery Point Objective로 복구할 데이터의 목표 시점을 의미한다.'),

  mc('ip-75',E,4,
    '네트워크를 통과하는 의심 트래픽을 탐지하고 정책에 따라 차단하는 시스템은?',
    ['DNS','DHCP','IPS','NTP'],2,
    'IPS는 침입 시도를 탐지하고 차단하는 기능을 제공한다.'),

  // SQLD: data modeling
  mc('sql-51',S,0,
    '부모 식별자가 자식 엔터티의 외래키이지만 기본키의 구성 요소에는 포함되지 않는 관계는?',
    ['식별 관계','비식별 관계','재귀 함수','집합 연산'],1,
    '비식별 관계에서는 부모의 식별자가 자식의 기본 식별자에 포함되지 않는다.'),

  mc('sql-52',S,0,
    '행을 유일하게 식별하면서 불필요한 속성을 제거할 수 없는 키는?',
    ['외래키','인덱스','후보키','뷰'],2,
    '후보키는 유일성과 최소성을 모두 만족해야 한다.'),

  mc('sql-53',S,0,
    '주문 수량과 단가로 계산 가능한 주문 금액은 속성 유형 중 무엇에 해당하는가?',
    ['기본 속성','독립 엔터티','관계 차수','파생 속성'],3,
    '파생 속성은 다른 속성의 값이나 연산으로 산출된다.'),

  mc('sql-54',S,0,
    '수강 테이블의 기본키가 (학생ID,과목ID)이고 과목명은 과목ID에만 종속된다. 어떤 정규화 문제인가?',
    ['부분 함수 종속','이행적 함수 종속','트랜잭션 격리','외부 조인'],0,
    '복합키의 일부에 비주요 속성이 종속하므로 제2정규형의 조건을 위반한다.'),

  // SQL basics
  short('sql-55',S,1,
    'T의 x 값은 1,2,3이다.\nSELECT COUNT(*) FROM T WHERE x NOT IN (1,NULL);\n결과는?',
    ['0'],
    'NULL이 포함된 NOT IN 조건에서 2와 3의 비교 결과는 UNKNOWN이며 1은 거짓이다. WHERE는 참인 행만 선택한다.'),

  short('sql-56',S,1,
    'SELECT CASE WHEN NULL = NULL THEN 1 ELSE 0 END의 결과는?',
    ['0'],
    'NULL과 NULL의 일반 동등 비교 결과는 UNKNOWN이므로 ELSE가 선택된다.'),

  short('sql-57',S,1,
    'NULLIF(5,5)의 결과는?',
    ['NULL'],
    'NULLIF는 두 표현식이 같으면 NULL을 반환한다.'),

  mc('sql-58',S,1,
    "T의 name 값이 AB, A, AX, ABC이다. WHERE name LIKE 'A_' 조건을 만족하는 값은?",
    ['A, ABC','AB, AX','A, AB, AX, ABC','ABC'],1,
    'LIKE의 밑줄은 정확히 한 문자를 의미한다.'),

  // SQL applications
  short('sql-59',S,2,
    'A.key는 1,1,2이고 B.key는 1,1,3이다.\nA LEFT JOIN B ON A.key=B.key의 결과 행 수는?',
    ['5'],
    '키 1은 2×2=4행이고, 일치하지 않는 A의 키 2도 한 행 유지되어 총 5행이다.'),

  mc('sql-60',S,2,
    "A LEFT JOIN B 이후 WHERE B.status='Y'를 적용하면 일치하지 않은 A의 행은 어떻게 되는가?",
    ['항상 유지된다','두 번 반환된다','제외된다','B에 삽입된다'],2,
    '매칭되지 않은 B의 status는 NULL이므로 WHERE 비교 조건을 만족하지 않는다.'),

  short('sql-61',S,2,
    'A.id는 1,2,3이고 B.id는 1,1,2이다.\nSELECT COUNT(*) FROM A WHERE EXISTS (SELECT 1 FROM B WHERE B.id=A.id)의 결과는?',
    ['2'],
    'EXISTS는 존재 여부만 확인하므로 B의 중복 행이 A의 개수를 늘리지 않는다.'),

  mc('sql-62',S,2,
    '표준 SQL의 EXCEPT 연산에서 첫 조회 결과가 1,1,2,3이고 두 번째 결과가 2,4라면 결과 집합은?',
    ['1,1,3','2,4','1,2,3,4','1,3'],3,
    'EXCEPT는 두 번째 결과에 없는 첫 번째 결과의 서로 다른 행을 반환한다.'),

  // SQL aggregation and window functions
  short('sql-63',S,3,
    'T의 dept 값이 A,A,NULL,NULL이다.\nSELECT dept, COUNT(*) FROM T GROUP BY dept의 결과 행 수는?',
    ['2'],
    'GROUP BY에서 NULL 값들은 하나의 그룹으로 묶이므로 A 그룹과 NULL 그룹이 생성된다.'),

  short('sql-64',S,3,
    '부서 A의 매출이 10,20이고 부서 B의 매출이 30이다. SUM(sales) OVER(PARTITION BY dept)를 적용하면 A의 첫 행에는 어떤 값이 표시되는가?',
    ['30'],
    '윈도우 집계는 행을 유지하면서 동일 부서의 합계 30을 각 행에 표시한다.'),

  short('sql-65',S,3,
    'id가 1,2,3이고 sales가 각각 10,20,30이다.\nSUM(sales) OVER(ORDER BY id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)의 id=2 결과는?',
    ['30'],
    '첫 번째 행부터 현재 행까지의 누적합이므로 10+20=30이다.'),

  short('sql-66',S,3,
    'T의 부서 값은 A,A,A,B,B,C이다.\nSELECT dept FROM T GROUP BY dept HAVING COUNT(*)>=2의 결과 행 수는?',
    ['2'],
    '행 수가 2 이상인 A와 B 두 그룹만 선택된다.'),

  // Transactions
  mc('sql-67',S,4,
    '같은 범위 조건으로 두 번 조회하는 사이 다른 트랜잭션의 삽입으로 결과 행이 증가하는 현상은?',
    ['Phantom Read','Dirty Read','Index Scan','Normalization'],0,
    'Phantom Read는 범위 조회의 결과 집합에 새로운 행이 나타나거나 사라지는 현상이다.'),

  short('sql-68',S,4,
    '트랜잭션에서 x를 10으로 변경한 후 SAVEPOINT S1을 설정하고 x를 20으로 변경했다. ROLLBACK TO SAVEPOINT S1 이후 x는?',
    ['10'],
    '저장점 이후의 변경만 취소하므로 x는 저장점 당시의 10으로 돌아간다.'),

  mc('sql-69',S,4,
    '트랜잭션 A와 B가 서로 상대방이 가진 잠금을 기다리며 진행하지 못하는 상황은?',
    ['Commit','Deadlock','Normalization','Full Scan'],1,
    '서로가 보유한 자원의 해제를 기다리는 순환 대기는 교착 상태를 발생시킬 수 있다.'),

  mc('sql-70',S,4,
    'SQL 표준의 READ COMMITTED 격리 수준에서 방지되는 현상은?',
    ['모든 잠금','모든 범위 조회 변화','Dirty Read','모든 교착 상태'],2,
    'READ COMMITTED는 커밋되지 않은 데이터를 읽는 Dirty Read를 방지한다.')
]);

export const COMPLETE_QUESTIONS=Object.freeze([
  ...QUESTIONS,
  ...ADVANCED_QUESTIONS
]);

const advancedIds=new Set(ADVANCED_QUESTIONS.map(q=>q.id));

const questionMap=new Map(
  COMPLETE_QUESTIONS.map(q=>[q.id,q])
);
const newCerts=['engineer','sqld'];

export function getQuestion(id){
  return questionMap.get(id)??null;
}

export function isAdvancedQuestion(id){
  return advancedIds.has(id);
}

export function getAdvancedQuestions(cert,topic=null){
  return ADVANCED_QUESTIONS.filter(q=>
    q.cert===cert&&(topic===null||topic===q.topic)
  );
}

export function getCompleteQuestions(cert,topic=null){
  return COMPLETE_QUESTIONS.filter(q=>
    q.cert===cert&&(topic===null||topic===q.topic)
  );
}

export function getQuestions(cert,topic=null){
  return QUESTIONS.filter(q=>
    q.cert===cert&&(topic===null||topic===q.topic)
  );
}

function normalize(value){
  return String(value??'')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g,' ')
    .toLowerCase();
}

export function gradeAnswer(id,answer){
  const q=getQuestion(id);

  if(!q||!normalize(answer)) return false;

  return q.answers.some(a=>
    normalize(a)===normalize(answer)
  );
}

function shuffle(values,random=Math.random){
  const a=[...values];

  for(let i=a.length-1;i>0;i--){
    const j=Math.max(0,Math.min(i,
      Math.floor(random()*(i+1))||0));

    [a[i],a[j]]=[a[j],a[i]];
  }

  return a;
}

export function makeCertificationExam(cert,random=Math.random){
  const questions=getQuestions(cert);

  if(questions.length<EXAM_COUNT)return [];

  const topics=[...new Set(questions.map(q=>q.topic))];

  const buckets=topics.map(topic=>
    shuffle(questions.filter(q=>q.topic===topic),random)
  );

  const selected=[];

  while(selected.length<EXAM_COUNT){
    let added=false;

    for(const bucket of buckets){
      if(bucket.length&&selected.length<EXAM_COUNT){
        selected.push(bucket.pop());
        added=true;
      }
    }

    if(!added)break;
  }

  return shuffle(selected,random).map(q=>q.id);
}


export function makeExpandedCertificationExam(cert,random=Math.random){
  if(!newCerts.includes(cert))return [];

  const selected=[];

  for(let topic=0;topic<5;topic++){
    const base=shuffle(getQuestions(cert,topic),random);
    const advanced=shuffle(getAdvancedQuestions(cert,topic),random);

    if(!base.length||!advanced.length)return [];

    selected.push(base.pop(),advanced.pop());
  }

  return shuffle(selected,random).map(q=>q.id);
}

export const CERTIFICATION_XP=Object.freeze({
  network:300,
  engineer:500,
  sqld:250
});

const STUDY_RETENTION=180;
const STUDY_LIMIT=300;

export function studyDay(at=Date.now()){
  const d=new Date(at);

  if(!Number.isFinite(d.getTime()))return null;

  return Math.floor(Date.UTC(
    d.getFullYear(),d.getMonth(),d.getDate()
  )/86400000);
}

function emptyStudy(){
  return {goal:5,days:{}};
}

export function isValidStudyState(value){
  if(!plain(value)||!plain(value.days)||
     !Number.isInteger(value.goal)||
     value.goal<1||value.goal>30)return false;

  const entries=Object.entries(value.days);

  if(entries.length>STUDY_RETENTION)return false;

  return entries.every(([day,ids])=>
    /^-?\d{1,9}$/.test(day)&&
    Array.isArray(ids)&&
    ids.length<=STUDY_LIMIT&&
    new Set(ids).size===ids.length&&
    ids.every(id=>typeof id==='string'&&
      /^(network|engineer|sqld):(static|ai|legacy):[a-zA-Z0-9_-]{1,120}$/.test(id)
    )
  );
}

export function noteStudy(
  state,cert,kind,id,at=Date.now()
){
  const day=studyDay(at);

  if(day===null||
     !Object.hasOwn(CERTIFICATION_XP,cert)||
     !['static','ai','legacy'].includes(kind)||
     typeof id!=='string'||
     !/^[a-zA-Z0-9_-]{1,120}$/.test(id)){
    return false;
  }

  state.study??=emptyStudy();

  if(!isValidStudyState(state.study))return false;

  const key=cert+':'+kind+':'+id;

  const list=state.study.days[day]??=[];

  if(!list.includes(key)&&list.length<STUDY_LIMIT){
    list.push(key);
  }

  const keys=Object.keys(state.study.days)
    .sort((a,b)=>Number(b)-Number(a));

  for(const old of keys.slice(STUDY_RETENTION)){
    delete state.study.days[old];
  }

  return true;
}

export function getStudyActivity(
  state,at=Date.now()
){
  const study=isValidStudyState(state?.study)
    ?state.study:emptyStudy();

  const day=studyDay(at);
  const today=study.days[day]??[];

  let streak=0;

  if(day!==null){
    let current=today.length?day:day-1;

    while(study.days[current]?.length){
      streak++;
      current--;
    }
  }

  return {
    goal:study.goal,
    today:today.length,
    streak,
    achieved:today.length>=study.goal,
    percent:Math.min(
      100,Math.round(today.length/study.goal*100)
    ),
    byCert:Object.fromEntries(
      Object.keys(CERTIFICATION_XP).map(cert=>[
        cert,today.filter(id=>id.startsWith(cert+':')).length
      ])
    )
  };
}

function topicScore(results,topic){
  const list=results.filter(r=>getQuestion(r.id)?.topic===topic);

  return {
    topic,
    total:list.length,
    correct:list.filter(r=>r.correct).length
  };
}

function validTopicScores(r){
  if(r.topicScores===undefined)return true;

  return Array.isArray(r.topicScores)&&
    r.topicScores.length===5&&
    r.topicScores.every((t,i)=>
      plain(t)&&t.topic===i&&
      count(t.total)&&count(t.correct)&&
      t.correct<=t.total
    )&&
    r.topicScores.reduce((n,t)=>n+t.total,0)===r.total&&
    r.topicScores.reduce((n,t)=>n+t.correct,0)===r.correct;
}

export function getCertificationReport(state,cert,includeAdvanced=false){
  const definition=CERTIFICATIONS.find(c=>c.id===cert);

  if(!definition||cert==='network')return null;

  const records=state?.records??{};
  const questions=includeAdvanced?
    getCompleteQuestions(cert):getQuestions(cert);

  const ai=(state?.ai?.questions??[])
    .filter(q=>q.cert===cert&&!q.flagged);

  const areas=definition.topics.map((name,topic)=>{
    const list=questions.filter(q=>q.topic===topic);
    const entries=list.map(q=>records[q.id]);
    const extra=ai.filter(q=>q.topic===topic);

    const attempts=[...entries,...extra]
      .reduce((n,r)=>n+(r?.attempts??0),0);

    const correct=[...entries,...extra]
      .reduce((n,r)=>n+(r?.correct??0),0);

    return {
      topic,name,
      total:list.length,
      completed:entries.filter(r=>r?.correct>0).length,
      wrong:entries.filter(r=>r?.attempts&&!r.lastCorrect).length,
      attempts,correct,
      accuracy:attempts
        ?Math.round(correct/attempts*100):null
    };
  });

  const priority=q=>{
    const r=records[q.id];

    if(!r?.attempts)return 1;
    if(!r.lastCorrect)return 0;
    return 2;
  };

  const recommended=[...questions].sort((a,b)=>
    priority(a)-priority(b)||
    ((records[b.id]?.attempts??0)-(records[b.id]?.correct??0))-
    ((records[a.id]?.attempts??0)-(records[a.id]?.correct??0))
  ).slice(0,5);

  const history=(state?.history??[])
    .filter(r=>r.cert===cert);

  const scores=history.map(r=>r.score);

  return {
    areas,
    recommended,
    history,
    total:questions.length,
    completed:areas.reduce((n,a)=>n+a.completed,0),
    weakest:[...areas].filter(a=>a.accuracy!==null)
      .sort((a,b)=>a.accuracy-b.accuracy)[0]??null,
    best:scores.length?Math.max(...scores):null,
    average:scores.length
      ?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length)
      :null,
    latest:scores[0]??null,
    change:scores.length>1?scores[0]-scores[1]:null
  };
}

export function certificationRewardStatus(storage,cert){
  if(!Object.hasOwn(CERTIFICATION_XP,cert))return 'invalid';

  try{
    const progress=JSON.parse(
      storage.getItem('router-academy-v1')||'null'
    );

    if(progress?.certificationRewards?.[cert]===true)
      return 'claimed';

    const state=createCertificationStore(storage).snapshot();

    return Object.hasOwn(state.earned,cert)
      ?'available':'locked';

  }catch{
    return 'invalid';
  }
}

export function claimCertificationXP(storage,cert){
  const fail=reason=>({success:false,reason});

  if(certificationRewardStatus(storage,cert)!=='available')
    return fail('unavailable');

  try{
    const key='router-academy-v1';
    const raw=storage.getItem(key);

    const progress=raw===null
      ?initialProgress():JSON.parse(raw);

    if(!plain(progress)||
       !Number.isSafeInteger(progress.xp)||
       progress.xp<0||
       !Array.isArray(progress.completed)||
       !plain(progress.labs)){
      return fail('invalid-progress');
    }

    if(progress.certificationRewards!==undefined&&
       (!plain(progress.certificationRewards)||
        !Object.entries(progress.certificationRewards)
          .every(([id,value])=>
            Object.hasOwn(CERTIFICATION_XP,id)&&value===true
          ))){
      return fail('invalid-progress');
    }

    const xp=CERTIFICATION_XP[cert];

    if(!Number.isSafeInteger(progress.xp+xp))
      return fail('invalid-progress');

    progress.certificationRewards??={};

    if(progress.certificationRewards[cert]===true)
      return fail('already-claimed');

    progress.xp+=xp;
    progress.certificationRewards[cert]=true;

    // Reward and duplicate-prevention marker use one atomic write.
    storage.setItem(key,JSON.stringify(progress));

    return {success:true,xp,totalXP:progress.xp};

  }catch{
    return fail('storage');
  }
}

function emptyState(){
  return {records:{},history:[],earned:{}};
}

const plain=v=>Boolean(
  v&&typeof v==='object'&&!Array.isArray(v)&&
  Object.getPrototypeOf(v)===Object.prototype
);

const count=v=>Number.isSafeInteger(v)&&v>=0;

export function isValidCertificationState(s){
  if(!plain(s)||!plain(s.records)||
     !Array.isArray(s.history)||!plain(s.earned)) return false;

  if(s.history.length>20) return false;

  if(s.switching!==undefined&&
     !isValidSwitchingState(s.switching))return false;

  if(s.study!==undefined&&!isValidStudyState(s.study))
    return false;

  if(s.ai!==undefined&&!isValidAIStudyState(s.ai)){
    return false;
  }

  if(!Object.entries(s.records).every(([id,r])=>
    questionMap.has(id)&&plain(r)&&
    count(r.attempts)&&count(r.correct)&&
    r.attempts>=r.correct&&
    typeof r.lastCorrect==='boolean'
  )) return false;

  if(!s.history.every(r=>
    plain(r)&&newCerts.includes(r.cert)&&
    count(r.at)&&count(r.correct)&&
    r.total===EXAM_COUNT&&r.correct<=r.total&&
    r.score===Math.round(r.correct/r.total*100)&&
    r.passed===(r.score>=PASS_SCORE)&&
    (r.advancedCount===undefined||
      (count(r.advancedCount)&&r.advancedCount<=r.total))&&
    validTopicScores(r)
  )) return false;

  return Object.entries(s.earned).every(([id,at])=>
    CERTIFICATIONS.some(c=>c.id===id)&&count(at)
  );
}

export function createCertificationStore(storage){
  function read(){
    try{
      const s=JSON.parse(storage.getItem(CERTIFICATION_KEY)||'null');
      return isValidCertificationState(s)?s:emptyState();
    }catch{
      return emptyState();
    }
  }

  function save(s){
    if(!isValidCertificationState(s)) return false;

    try{
      storage.setItem(CERTIFICATION_KEY,JSON.stringify(s));
      return true;
    }catch{
      return false;
    }
  }

  function append(s,id,correct){
    const old=s.records[id]??{
      attempts:0,correct:0,lastCorrect:false
    };

    s.records[id]={
      attempts:old.attempts+1,
      correct:old.correct+Number(correct),
      lastCorrect:correct
    };
  }

  return {
    snapshot:read,

    completeSwitchingLab(lab,at=Date.now()){
      if(!count(at)||
         !SWITCHING_LABS.some(l=>l.id===lab?.id)||
         !evaluateSwitchingLab(lab).success)return false;

      const s=read();

      s.switching??={completed:{}};

      if(!Object.hasOwn(s.switching.completed,lab.id)){
        s.switching.completed[lab.id]=at;
      }

      noteStudy(s,'network','legacy','switching-'+lab.id,at);

      return save(s);
    },

    activity(at=Date.now()){
      return getStudyActivity(read(),at);
    },

    report(cert,includeAdvanced=false){
      return getCertificationReport(read(),cert,includeAdvanced);
    },

    setDailyGoal(goal){
      if(!Number.isInteger(goal)||goal<1||goal>30)
        return false;

      const s=read();
      s.study??=emptyStudy();
      s.study.goal=goal;

      return save(s);
    },

    recordNetworkStudy(id,at=Date.now()){
      const s=read();

      if(!noteStudy(s,'network','legacy',id,at))
        return false;

      return save(s);
    },

    record(id,answer,at=Date.now()){
      if(!getQuestion(id)) return null;

      const s=read();
      const correct=gradeAnswer(id,answer);

      append(s,id,correct);

      if(normalize(answer)){
        noteStudy(s,getQuestion(id).cert,'static',id,at);
      }

      return {correct,saved:save(s)};
    },

    summary(cert,topic=null,includeAdvanced=false){
      const s=read();
      const questions=includeAdvanced?
        getCompleteQuestions(cert,topic):getQuestions(cert,topic);
      const records=questions.map(q=>s.records[q.id]);

      return {
        total:questions.length,
        completed:records.filter(r=>r?.correct>0).length,
        attempts:records.reduce((n,r)=>n+(r?.attempts??0),0),
        correct:records.reduce((n,r)=>n+(r?.correct??0),0)
      };
    },

    wrong(cert,includeAdvanced=false){
      const s=read();

      const questions=includeAdvanced?
        getCompleteQuestions(cert):getQuestions(cert);

      return questions.filter(q=>
        s.records[q.id]?.attempts>0&&
        !s.records[q.id].lastCorrect
      );
    },

    finishExam(cert,ids,answers,at=Date.now()){
      if(!newCerts.includes(cert)||!Array.isArray(ids)||
         ids.length!==EXAM_COUNT||new Set(ids).size!==ids.length||
         !ids.every(id=>getQuestion(id)?.cert===cert)||
         !Array.isArray(answers)||answers.length!==ids.length||
         !answers.every(a=>typeof a==='string')||!count(at)){
        return null;
      }

      const s=read();

      const results=ids.map((id,i)=>{
        const correct=gradeAnswer(id,answers[i]);
        append(s,id,correct);

        if(normalize(answers[i])){
          noteStudy(s,cert,'static',id,at);
        }

        return {id,correct,answer:answers[i]};
      });

      const correct=results.filter(r=>r.correct).length;
      const score=Math.round(correct/ids.length*100);
      const passed=score>=PASS_SCORE;

      const advancedCount=ids.filter(isAdvancedQuestion).length;

      s.history.unshift({
        cert,at,correct,total:ids.length,score,passed,
        ...(advancedCount?{advancedCount}:{}),
        topicScores:[0,1,2,3,4].map(topic=>
          topicScore(results,topic)
        )
      });

      s.history=s.history.slice(0,20);

      if(passed&&s.earned[cert]===undefined){
        s.earned[cert]=at;
      }

      return {
        score,correct,passed,results,
        saved:save(s)
      };
    },

    completeNetwork(summary,at=Date.now()){
      if(!count(at)||!count(summary?.total)||
         summary.total===0||
         summary.completed!==summary.total) return false;

      const s=read();

      if(s.earned.network!==undefined) return true;

      s.earned.network=at;

      return save(s);
    }
  };
}