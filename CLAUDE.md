# CLAUDE.md

하루설계: 매일 시스템 설계 문제 하나에 답하고 서로 비교하는 사이트. 기능 목록과 설정은 README.md 참고.

## 구조와 원칙

- 빌드 없는 정적 사이트. 프레임워크·번들러를 들이지 말 것. 의존성은 서버 함수용 `@anthropic-ai/sdk`뿐.
- `app.js` 하나에 전부 있다. 순서: CONFIG → 유틸 → Supabase API → 데모 API → state → 화면(`*Html()` 문자열 템플릿) → 캔버스(`dg*`) → 이벤트(document 위임) → boot.
- 화면은 `state`를 바꾸고 `render()`로 `#main`을 통째로 다시 그린다. 이벤트는 `data-act` / `data-dg-act` / `data-nav` 속성으로 위임 처리.
- 백엔드 기능을 더할 때는 Supabase API와 데모 API 양쪽에 같은 메서드를 만든다.
- 사용자 입력은 반드시 `esc()`를 거쳐 HTML에 넣는다.
- 캔버스 그림을 바꾸는 코드는 `dgMutate(() => ...)`로 감싸야 되돌리기에 기록된다.
- 문구는 한국어 존댓말 "~요" 체, 짧게. 스타일은 토스풍 (styles.css의 `:root` 토큰 사용).

## 백엔드

- Supabase 프로젝트 `kqgxhfdwngmxyrkceprm`. 테이블: `topics`, `posts`, `likes`, `comments`(`parent_id`로 대댓글 한 단계), `profiles`, `events`(이용 기록, insert만 공개), `subscribers`(이메일 구독, insert만 공개·select/delete는 `is_admin()`), `sponsors`(스폰서 광고, `active`인 것만 공개), `newsletter_sends`(문제 메일 발송 기록, select는 `is_admin()`), `feedback`(상단 '개발자 혼내러가기' 의견, insert만 공개·select/delete는 `is_admin()`), `sub_companies`(구독 카드에 돌아가며 보일 회사 이름, 읽기 공개·insert/delete는 `is_admin()`).  `events.type` 최신 목록은 `supabase/2026-11-22-simulate.sql`에 있다. `posts.diagram`은 캔버스로 그려 올린 글의 그림 데이터(`{nodes, edges}`, 카드별 시뮬레이션 가정값 `n.sim` 포함)로, 컬럼이 없으면 `createPost`가 빼고 다시 올린다. RPC `is_admin`, `subscriber_count`(누구나, 숫자만), `admin_metrics(days)`, `admin_timeline(hours)`. Storage 버킷 `designs`.
- 새 사용자 동작을 지표에 넣으려면 `track(type, path)`를 부르고, `events.type` check 제약(SQL)과 `ENDPOINTS` 라벨(app.js)을 같이 늘린다. 요청 모니터링 그래프에도 보이려면 `TL_SERIES`에 색과 함께 추가한다.
- 스키마 SQL은 레포에 없다. DB 변경은 `supabase/날짜-이름.sql`로 만들고 사용자에게 SQL Editor에서 실행해 달라고 한다 (Claude가 직접 실행할 수 없음). 컬럼이 아직 없어도 깨지지 않게 조회는 `select('*')` 쪽을 선호.
- 읽기 확인은 anon key로 REST 조회 가능: `curl "$URL/rest/v1/comments?select=*&limit=1" -H "apikey: $KEY"`. 운영 DB에 쓰기 요청은 보내지 말 것.
- `api/diagram.js`: 캔버스 데이터(`posts.diagram`)가 없는 글을 Claude(effort low)로 캔버스 형식 그림(`{nodes, edges}`)으로 바꿔 `posts.ai_diagram`에 저장. 글만 올린 글은 이 그림을 붙여 보여 주고, 이미지로 올린 글은 이미지(Storage 공개 URL)와 글을 함께 읽어 옮기며 화면에는 원래 이미지를 그대로 둔다(시뮬레이션용). service_role 키(`SUPABASE_SERVICE_ROLE_KEY`)로 쓰며, `ai_diagram_status`를 `pending`으로 먼저 바꾼 요청만 Claude를 부른다. 프런트는 `refreshPosts()` 뒤 `drawMissingDiagrams()`가 동시 2개씩 요청하고 `rerenderPost()`로 그림 자리만 바꾼다. 서버의 `TYPES`는 `DG_TYPES`와 맞춰 둘 것.
- `api/newsletter.js`: Vercel Cron(`0 0 * * *` UTC = 오전 9시 KST)이 GET으로 불러 오늘 문제를 구독자에게 Gmail SMTP(`node:tls`로 직접, 의존성 없음)로 보낸다. `newsletter_sends`에 먼저 넣은 요청만 보낸다. POST는 관리자 테스트 발송, `?preview`는 미리 보기. 구독 취소 서명은 `api/unsubscribe.js`와 같은 HMAC(service_role 키). 메일 속 사이트 링크는 `mailLink()`로 `?from=mail&d=날짜`를 붙이고, 프런트 `MAIL_REF`가 boot 때 `track('mail_click', 날짜)` 후 주소에서 지운다.
- `api/topic.js`: 매일 문제 자동 출제. Vercel Cron(`0 12 * * *` UTC = 21시 KST, 실패 대비 `0 23 * * *`)이 GET으로 불러 "지금+12시간"의 KST 날짜에 문제가 없으면 Claude(`claude-opus-5-5`, adaptive thinking, effort medium, 스트리밍)로 만들어 `topics`에 넣는다. 날짜마다 '학습' 단원(`LESSONS`, `final` 제외)을 차례로 고르고, 단원 내용은 배포에 실린 `app.js`에서 `LEARN_UNITS`~`function learnLoad(` 사이를 잘라 읽는다(vercel.json `includeFiles`) — 이 두 표지를 바꾸면 출제가 깨진다. 최근 문제 40개를 보여 줘 겹치지 않게 한다. POST `{ date }`는 관리자용 초안(저장 안 함), 관리 화면 'AI로 만들기'가 폼을 채운다.
- `api/interview.js`: 글쓰기의 'AI와 대화하며 쓰기'. 대화 기록과 지금 캔버스 그림(`{nodes, edges}`, 좌표 없이)을 받아 Claude(effort low)가 다음 질문·답 후보(`choices`)·전체 그림(`col/row` 격자)을 준다. `{ finish: true }`면 대화를 템플릿 글로 정리. 저장 없음, Supabase 토큰 확인. 프런트는 `dgApplyAi()`로 기존 카드 자리는 두고 새 카드만 놓으며(`dgMutate`로 감쌈), '설계 올리기'(`chatFinish`)를 누르면 정리한 글을 그림과 함께 `publishDraft()`로 바로 올린다(직접 쓰기 제출과 같은 함수). 올리기만 실패하면 글을 `state.draft`로 옮겨 직접 쓰기 화면에 남긴다. 서버의 `TYPES`는 `DG_TYPES`와 맞춰 둘 것.
- `api/review.js`: Supabase 토큰 확인 후 Claude(`claude-haiku-5-5`, effort medium, json_schema 구조화 출력)로 평가. 키는 Vercel 환경 변수 `ANTHROPIC_API_KEY`. `{ postId }`로 부르면 올라온 글을 채점해 `posts.ai_score`/`ai_review`에 저장한다 (`api/diagram.js`와 같은 pending 선점 방식, service_role 키 필요). 프런트는 `aiJob()` 큐(`aiDraw`, `aiScore`)로 부른다.
- AI 응답 스트리밍: `api/_stream.js`(밑줄이라 경로 아님). 요청 본문에 `stream: true`가 있으면 Claude를 스트리밍으로 불러 NDJSON(`{d}` 조각 → `{done}` 또는 `{error,status}`)으로 흘려보내고, 없으면 예전처럼 JSON 한 번. 지금 쓰는 곳은 AI 대화 질문(`interview` 턴), 글쓰기 AI 평가(`review` 초안), 시뮬레이션 해설(`simulate` explain). 프런트는 `aiCall` → `readAiStream` → `partialJson`(덜 온 JSON 읽기)으로 `onPartial`을 부르고, 그 칸만 다시 그린다(`onNextFrame`). 스키마 앞쪽 필드부터 먼저 보이므로 보여 줄 글 필드를 스키마 맨 앞에 둘 것.
- 설계 시뮬레이션은 서버 없이 `app.js`에서만 계산한다 (`SIM_SPEC` 가정값 → `simModel` → `simTick` 1초씩). 한 번에 하나(`dgView.sim`)이며 `host`가 `canvas`(글쓰기 캔버스)거나 `post`(올라온 글을 띄운 창, `openSimPost`). 실행은 `track('simulate', host)`, AI 해설은 `track('simulate', 'explain')`.
- `api/simulate.js`: 시뮬레이션의 AI 부분. `{ mode: 'scenario', topicId }`는 문제에 맞춘 상황(`base_rps`, `peak`, `fails`)을 문제마다 한 번 만들어 `topics.sim_scenario`에 저장(공개된 문제만, `api/diagram.js`와 같은 pending 선점, 로그인 불필요). `{ mode: 'explain', ... }`는 끝난 결과를 Claude(effort low)가 풀어 줌(저장 없음, Supabase 토큰 확인). `FAILS`는 app.js `SIM_FAILS`와, `TYPES`는 `DG_TYPES`와 맞춰 둘 것.

## 확인 방법

- 문법: `node --check app.js && node --check api/review.js`
- 화면 동작: 운영 DB를 건드리지 않도록 `app.js`의 `SUPABASE_URL`을 비운 데모 모드로 띄워서 확인한다. playwright-core + 설치된 Chrome(`/Applications/Google Chrome.app`)으로 headless 테스트가 가능하다 (scratchpad에 설치해서 사용).
- 배포 확인: push 후 `curl https://haru-design-nine.vercel.app/app.js`에 변경이 들어갔는지, `/api/review`가 GET에 405를 주는지.

## 배포와 작업 방식

- `main`에 push하면 Vercel이 자동 배포 (https://haru-design-nine.vercel.app). 예전 Netlify 사이트는 자동 배포되지 않으며 `*.vercel.app`이 아닌 주소에서는 이전 안내 배너가 뜬다.
- 사용자는 커밋·푸시를 직접 요청한다. 요청 전에는 커밋하지 말 것.
- 사용자에게 Vercel·Supabase·Anthropic 콘솔 작업이 필요하면 메뉴 경로까지 구체적으로 안내한다.
