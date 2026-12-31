# KANET

**Network Engineer Simulator** · v0.6.0 Alpha

네트워크 엔지니어의 실무와 일상생활을 경험하는 2D 픽셀 그래픽 RPG입니다. 신입 엔지니어로 입사하여 NPC의 업무 요청을 받고, 가상 네트워크 장애를 해결하며 경력을 쌓습니다.

**Play:** [KANET 웹 게임](https://kanet-pied.vercel.app/)

## 주요 기능

### 네트워크 실무
- Cisco IOS 스타일 가상 CLI 및 명령어 약어 지원
- 인터페이스 상태, IPv4 주소와 서브넷, 정적·기본 경로 설정
- 네트워크 토폴로지 시각화, 경로 및 양방향 연결 검증, 설정 저장 검증
- 고정 업무와 난이도별 동적 미션, 다중 라우터 복합 장애, 장비 상태 모니터링
- 장비 상태 기반 업무 평가, 보고서, 보상 및 Gemini 기반 학습 지원
- 인터넷 연결이 없을 때 로컬 힌트 제공

### 사내 교육센터 및 실기 연습
- 명령어 매뉴얼, 검색, 즐겨찾기, 교육 과정, 단계별 힌트 및 해설
- 라우터 콘솔, Windows Server 가상 설정, TCP/IP·서브넷 계산, 단답·서술형, 랜 케이블 제작 연습
- 문제에 맞는 실습 도구를 선택하는 연습과 상태 기반 자동 채점
- 18문제·60분 KANET 자체 구성 모의시험, 오답 및 학습 기록

교육센터는 네트워크관리사 2급 실기 대비를 위한 비공식 학습 환경입니다. 자체 제작 문제와 출처가 있는 문제는 구분하며, 실제 시험 UI·출제 비율·공식 채점 기준을 그대로 재현하지 않습니다.

### 자격증 학습 및 네트워크 심화 실습

- 네트워크관리사 2급, 정보처리기사, SQLD 학습 지원
- 자격증별 학습 과정, 문제 풀이, 오답 기록 및 Gemini 기반 학습 지원
- 문제에 적합한 가상 애플리케이션과 실습 도구 선택
- 라우터 콘솔 및 서버 관리 환경을 활용한 실기형 학습
- VLAN, 트렁크, DHCP 및 인터 VLAN 라우팅 실습
- 심화 네트워크 설정 및 장애 진단 연습
- SQLD 이론 및 문제 풀이 지원 (별도 SQL 실행 엔진은 제공하지 않음)

### 회사 및 도시 생활
- 네트워크 운영팀, 인프라 관리팀, 보안 관제팀, 교육센터로 구성된 대형 사무실
- 직원별 일정, 대화, 친밀도, 직급, 경험치, 승진, 급여, 컨디션 및 미니게임
- 회사 내부 시설, 도시, 카페, 주거 공간, 방문 장소 워프
- 시간대별 도시 조명, 차량·시민 이동, 침대 수면 및 시간 선택
- 식사, 생활비, 의상·가구 구매 및 인테리어
- 확장된 주택과 도시 상업 시설, 편의점, 의류 매장 및 레스토랑
- 은행 입출금 및 저축, 호텔 예약과 숙박
- 스카이타워 및 커뮤니티 시설
- NPC와 가구의 깊이 정렬, 좌석 및 시설별 상호작용
- 타일맵, 카메라 및 4방향 캐릭터 애니메이션

### 저장 및 모바일
- LocalStorage 자동 저장과 이어하기
- 복구 코드를 사용하는 선택적 암호화 백업 파일 및 Upstash Redis 클라우드 백업
- AES-GCM 기반 클라이언트 암호화, 백업 버전 검증, 요청 제한 및 API 운영 지표
- 반응형 화면, 모바일 터치 조작, 서비스 워커 기반 PWA 및 오프라인 플레이

클라우드 백업은 수동으로 실행하며 계정 로그인이나 자동 동기화 기능은 제공하지 않습니다. 복구 코드를 잃어버리면 백업을 복호화할 수 없습니다. 클라우드 백업의 보관 기간은 마지막 업로드 후 180일이며, 오프라인 상태에서도 로컬 플레이와 백업 파일 이용이 가능합니다.

## 기술 스택

- HTML5, CSS3, JavaScript (ES Modules), Canvas API
- Node.js, esbuild, Playwright
- LocalStorage, Web Crypto API, Service Worker / PWA
- Gemini API, Upstash Redis
- GitHub, Vercel

## 로컬 실행 (Windows PowerShell)

~~~powershell
npm.cmd install
npm.cmd start
~~~

[http://127.0.0.1:5173/](http://127.0.0.1:5173/)에 접속합니다.

AI 및 클라우드 기능을 사용하려면 프로젝트 루트에 개인용 **.env.local** 파일을 만들고 필요한 환경 변수를 설정한 뒤 아래 명령으로 실행합니다.

~~~dotenv
GEMINI_API_KEY=
GEMINI_MODEL=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
~~~

~~~powershell
npm.cmd run start:ai
~~~

API 키와 Redis 토큰은 서버에서만 사용해야 하며, 비밀값이 포함된 환경 파일을 GitHub에 올리지 않습니다.

- [모바일 미리보기](http://127.0.0.1:5173/?mobilePreview=1)
- [CLI 실습](http://127.0.0.1:5173/lab.html)

## 테스트 및 빌드

브라우저 테스트를 처음 실행하는 환경에서는 Chromium을 설치합니다.

~~~powershell
npx.cmd playwright install chromium
~~~

~~~powershell
npm.cmd test
npm.cmd run test:e2e
npm.cmd run build:deploy
~~~

브라우저 테스트는 Playwright Chromium을 사용하며, 일반 게임 테스트와 배포용 PWA 테스트를 분리합니다. E2E 실행 전 배포용 에셋이 자동으로 생성됩니다.

~~~powershell
npm.cmd run test:e2e -- --project=pwa
~~~

### 자동화 검증

- 단위 및 통합 회귀 테스트
- 게임 브라우저 E2E 테스트
- PWA 설치 및 오프라인 회귀 테스트
- API 운영 지표 및 개인정보 노출 방지 검증
- GitHub Actions 기반 자동 검증 구성
- 소스 지문 기반 검증 결과 기록

2026년 12월 31일 STEP 320-321 로컬 검증 결과:

| 검증 영역 | 통과 |
|---|---:|
| 단위 및 통합 테스트 | 5,513 / 5,513 |
| 게임 브라우저 E2E | 97 / 97 |
| PWA 테스트 | 10 / 10 |
| 로컬 운영 검증 시나리오 | 7 / 7 |
| 합계 | 5,627 / 5,627 |

오프라인 배포 리소스: 169개.

운영 검증은 외부 API를 호출하지 않는 로컬 테스트를 포함합니다.
실제 Gemini 및 Redis 서비스, 배포 환경과 실제 모바일 기기 검증은 별도로 수행합니다.

### 릴리스 검증 실행

~~~powershell
node tools/verify-release.mjs ops
node tools/verify-release.mjs unit
node tools/verify-release.mjs pwa
node tools/verify-release.mjs game
node tools/verify-release.mjs --summary
~~~

### 코드 구조 및 리소스 관리

- 사무실 렌더링, 이동, NPC 상호작용, 시간 및 저장 모듈 분리
- HTML 내장 스타일을 기능별 CSS 모듈로 분리
- 타일맵 스키마 및 렌더러 분리
- 공개 배포 리소스 허용 목록 관리
- 비공개 구매 에셋과 서버 환경 변수의 Git 및 배포 제외
- 기존 저장 데이터와의 호환성 유지


## 프로젝트 문서

- [릴리스 검증 절차](./docs/KANET-verification.md)
- [릴리스 검증 증빙](./docs/KANET-315-318-verification.json)
- [공개 리소스 관리 정책](./docs/KANET-public-assets.md)

- [클라우드 저장 API 및 운영 지표](./docs/KANET-cloud-operations.md)
- [클라우드 검증 결과](./docs/KANET-102-107-verification.json)

## 안내

KANET은 교육용 가상 네트워크 시뮬레이터로 실제 네트워크 장비나 Windows Server에 연결하지 않습니다. Cisco, Microsoft 또는 자격시험 주관 기관의 공식 제품이 아닙니다.

## Developer

Ka-Sang-Jin

## License

Copyright (c) 2026 Ka Sang Jin.
All rights reserved.

Unauthorized copying, modification, redistribution,
or commercial use is prohibited without prior written permission.

See [LICENSE](./LICENSE) for details.
Third-party components retain their respective licenses.

## Third-Party Licenses

Third-party software remains subject to its respective licenses.

- [Third-party software notices](./THIRD_PARTY_NOTICES.txt)

The proprietary license of KANET does not override
the licenses of third-party components.