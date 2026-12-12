# 리팩토링 점검 보고서 (1단계)

> **보관한 기록** (2026-12-12): 지난 작업을 남긴 문서라 지금 코드와 다르다. 무협 시절 이름(풍운객·홍련·편대·인연·만남·의뢰·정·사 등)과 지금은 없는 시스템이 나온다. 지금 규칙은 [문서 목록](../README.md)에서 찾는다.

2026-12-03 작성, 2026-12-04 최신 main `886faa0`(Codex #90 골드·아이템 아이콘, #92 다층 하늘 스크롤 반영)으로 다시 셈. 사용자 요청: 코드를 점검하고, 앞으로의 확장성과 SOLID 원칙을 기준으로 리팩토링 계획을 세운다. 이 문서는 점검과 계획만 담는다(코드는 바꾸지 않음). 실제 작업은 사용자가 고른 단계부터 작은 PR로 한다.

범위: `src/`(그림 파일과 `src/vendor/` 제외), `tests/`. 그림과 변환은 Codex 담당이라 건드리지 않는다.

지킬 것: 게임 규칙, 판정, 공격 리듬, 같은 시드의 결과, 화면 배치, 탑뷰 규칙. 리팩토링 PR은 "플레이가 달라지지 않음"을 테스트로 보인다.

## 1. 한눈에

| 항목 | 지금 | 뜻 |
|---|---|---|
| 코드 | TS 98개 파일, 약 10,200줄 | 파일 크기는 대체로 작음(가장 큰 `app/loop.ts` 401줄) |
| 순환 import | **89개** (madge, 타입만 가져오는 것 포함). 실행 중 순환만 세면 47개 | 모듈이 서로를 물고 있어 하나만 떼어 바꾸기 어렵다. 앞으로는 실행 중 순환(47)을 기준으로 센다 |
| 규칙 → 그리기 직접 호출 | `systems/`·`entities/` 14개 파일이 `render/`·`ui/`를 import | 규칙 코드가 연출·HUD를 직접 부름(D 위반) |
| 전역 상태 `G` | 50개 파일, `loop.ts`만 92곳 | 누구나 무엇이든 읽고 씀(D·I 위반) |
| 타입 | `strict: false`, `hazards`·`pickups`가 `any[]`, 이벤트 데이터 `any` | 보스 탄·운석·죽창이 한 모양으로 섞임(L 위반 위험) |
| 시점 분기 | `planeRules`·`perspectiveOn()`이 12개 파일 약 45곳 | 새 규칙마다 두 시점 if를 여기저기 추가(O 위반) |
| 보스 패턴 분기 | `'fan'·'lanes'·'dive'` 문자열 if가 2개 파일 22곳 | 새 패턴 = 여러 곳 수정(O 위반) |
| 물체 종류 분기 | `kind === '…'` 31곳(projectiles 9, pickups 6 …) | 새 탄·아이템 = 여러 곳 수정(O 위반) |
| 안전망 | 동등성 테스트(`tests/equivalence/`)가 옛 흐름을 가정해 main끼리도 실패 | 리팩토링이 플레이를 바꾸지 않았는지 자동으로 못 봄 |

## 2. 잘 되어 있는 것 (살린다)

- **이벤트 버스** `core/events.ts`: 스침·처치 같은 일을 알리고 권능·통계가 구독한다. 의존 방향 정리에 그대로 쓸 수 있다.
- **데이터 중심 정의**: 스테이지(`data/stages.ts`), 권능(`data/skills.ts`), 장비, 영웅 수치가 표로 있다.
- **난수 분리**: 게임 난수(`rnd`)와 연출 난수(`fxRnd`)가 나뉘어 있고, 연출 코드는 게임 난수를 쓰지 않는다. 뽑기·장비는 일부러 `Math.random`(판에 영향 없음).
- **카메라 하나** `core/view.ts`, **면 판정** `systems/plane.ts`: 원근 규칙이 한곳에 모여 있다.

## 3. 발견한 문제

각 항목: 어디, 어떤 원칙, 확장할 때 무엇이 아픈지, 제안, 위험도.

### A. 의존 방향이 거꾸로 (D: 추상에 의존)
- 규칙 코드가 연출을 직접 부른다: `combat.ts`가 `fx`·`pfx`·`callout`·`skill-animation`·`hud`를, `enemies.ts`가 `enemy-art`·`contact-fx`를, `flow.ts`가 `ui/lobby`·`scenes/result`를 import.
- 아래층이 위층을 부른다: `core/assets.ts` → `ui/lobby`·`ui/hud`·`render/gear-art`, `data/skills.ts` → `systems/combat`·`entities/enemies`, `core/pickup-art.ts` → `entities/pickups`(타입만, #90에서 새로 생김).
- 그래서 import 순환 89개. 예: `core/context → run-state → state-types → data/skills → entities/enemies → pickups → render/fx → render/actors → entities/player → systems/combat → ui/hud → …`.
- 아픈 점: 규칙만 따로 돌리기(헤드리스 시뮬, 서버 검증), 연출 갈아 끼우기, 모듈 하나 테스트가 어렵다. 순서에 따라 초기화 버그가 날 수 있다.
- 제안: 층을 `core → data → 규칙(systems·entities) → 표현(render·ui·scenes)`으로 정하고 위로 가는 호출은 이벤트로 바꾼다. 규칙은 "적이 맞음", "피격", "권능 발동"만 알리고, 연출·HUD가 구독한다. HUD 갱신(`syncHUD`)도 이벤트 하나로.
- 위험: 중. 연출이 불리는 순서가 바뀔 수 있다(연출 난수만 쓰므로 게임 결과는 그대로, 화면 효과는 미세하게 다를 수 있음).

### B. 전역 상태 `G` 하나에 모두 (D·I: 작은 인터페이스)
- `G`에 판 상태, 물체 목록, 입력, 화면 흔들림, 그림 프레임, 오디오가 함께 있다. 대부분의 파일이 `G`를 직접 읽고 쓴다.
- 아픈 점: 어떤 함수가 무엇을 바꾸는지 모른다. 새 모드(예: 무한 모드, 리플레이)를 만들 때 상태를 갈라 쓰기 어렵다.
- 제안: `G`를 없애지 않고 역할별 조각으로 나눈다: `world`(enemies·hazards·shots·pickups), `run`(점수·단계·버프), `view`(흔들림·섬광·히트스톱), `input`, `assets`. 그리기는 읽기 전용 조각만 받는다. 한 번에 바꾸지 않고 새 코드부터 조각을 쓴다.
- 위험: 낮음~중(이름만 옮기는 기계적 변경이 많음).

### C. 느슨한 타입 (L: 대체 가능)
- `hazards: any[]`: 운석·보스 탄·죽창·탄이 필드 하나로 섞여 있다(`warn`은 운석·죽창만, `vx`는 탄만 …). `pickups: any[]`도 같다.
- `Enemy` 하나에 일반 적과 보스 필드(`pattern`·`volley`·`lateFan`·`gapX` …)가 다 있다.
- 이벤트 데이터 `h?: any; e?: any`.
- 아픈 점: 새 종류를 넣을 때 빠뜨린 필드를 컴파일러가 못 잡는다. 보스 전용 필드가 일반 적에 새어 들어갈 수 있다.
- 제안: `Hazard = Meteor | Orb | Bullet | Spear`(kind로 구분), `Pickup` 같은 방식, `Boss extends Enemy`. 그다음 폴더별로 `noImplicitAny`부터 켠다.
- 위험: 낮음(타입만, 실행 코드 그대로).

### D. 보스 패턴이 문자열 if로 (O: 확장에 열림, S: 한 책임)
- `entities/boss.ts`에 패턴마다 예고 시간, 공격 시간, 쏘는 간격, 공격 내용이 `e.pattern === 'fan' ? … : …`로 흩어져 있고, 경고 그림은 `render/boss-ui.ts`에 또 같은 분기가 있다. 원근·탑뷰 분기까지 겹친다.
- 아픈 점: 새 패턴(예: 회전 탄막, 다른 보스 전용 기술) 하나에 두 파일 여러 곳을 고친다. 보스마다 다른 패턴 세트도 어렵다.
- 제안: 패턴을 객체로: `{ id, telegraph, duration, cadence, attack(e), warning(e) }`를 패턴 하나당 한 파일로 두고 등록. 스테이지 데이터는 패턴 id 목록만 가진다(지금 `region().patterns`처럼).
- 위험: 중. 공격 리듬·탄 위치가 같아야 해서 보스 탄막 테스트(`tests/e2e/boss-orbs.mjs`)와 동등성 비교로 확인.

### E. 시점(탑뷰·원근) 분기가 흩어짐 (O·L)
- 판정(`loop.ts`, `boss.ts`, `elite.ts`), 그리기(`renderer.ts`, `actors.ts`, `fx.ts`, `boss-ui.ts`, `world.ts`)에 `planeRules`/`perspectiveOn()` if가 약 45곳.
- 아픈 점: 규칙 하나 바꿀 때 두 시점을 다 찾아 고쳐야 하고, 빠뜨리기 쉽다(실제로 스침 범위 배율이 원근에서 빠져 있었음, PR #87).
- 제안: `ViewRules` 하나로 묶는다: `touches`, `grazes`, `shotMeets`, `pickupMotion`, `bossRest` …. 탑뷰와 원근이 같은 약속을 지키는 두 구현. 그리기는 이미 `atWorld`/`atReach`가 비슷한 역할이라 그 쪽으로 모은다.
- 위험: 중(판정 경계값이 그대로여야 함. `tests/e2e/perspective.mjs`가 지킴).

### F. `app/loop.ts`가 너무 많은 일 (S)
- 시간·버프 감소, 입력 이동, 자동 사격, 탄-적 충돌, 적 이동·부딪힘·스침, 운석·탄 판정, 골드 자석·줍기, 목록 정리, HUD 갱신이 한 파일.
- 제안: `movement`, `shots`(탄-적), `contacts`(적·운석 부딪힘·스침), `pickups`, `buffs`로 나누고 `loop.ts`는 순서만 정한다. **호출 순서는 그대로** 둔다(게임 난수 순서가 결과를 정함).
- 위험: 낮음~중.

### G. 물체 종류 문자열 분기 (O)
- 탄·운석·죽창·아이템 종류마다 `kind === '…'`가 그리기(`projectiles.ts` 9곳), 줍기(`pickups.ts` 6곳), 연출(`contact-fx.ts`), 판정(`plane.ts`)에 나뉘어 있다.
- 제안: 종류 표 하나에 `face`(판정 비율), `draw`, `onTouch`, `warn`을 모은다. 새 탄 = 표 한 줄.
- 위험: 낮음.

### H. 권능·영웅 특성·스테이지의 id 특수 처리 (O)
- 권능: `abilities.ts`가 `'bungsan'`, `'art_cheonma'`를 이름으로 예외 처리, `skill-state.ts`·`hud.ts`·`render/hero-effects.ts`가 `'grimja'`·`'eogeom'`을 직접 찾는다. `data/skills.ts`가 전투 함수를 직접 import(A와 연결).
- 영웅 특성: `traitValue('mukyoung')`, `activeHeroId() === 'pungun'`처럼 영웅 이름으로 효과를 찾는다(`hero-effects.ts`, `player.ts`, `actors.ts`).
- 스테이지: `G.state.stage === 1`, `stage >= 3`, `skyStage()` 같은 번호 분기 약 29곳.
- 아픈 점: 새 권능·영웅·스테이지마다 코드 곳곳에 if가 는다.
- 제안: 권능 정의에 선택 훅(`isOn`, `cue`, `visual`)과 전투 API(쏘기·범위 공격·가장 센 적 치기)를 넘겨받는 방식. 특성은 "효과 종류"(스침 범위 ×, 관통 +1 …)로 영웅 데이터에 적고 효과로 찾는다. 스테이지 차이는 스테이지 데이터 필드로.
- 위험: 낮음~중.

### I. 리팩토링 안전망 부족
- `tests/equivalence/`(두 빌드를 같은 시드로 돌려 상태 비교)는 옛 편대·카드 흐름을 가정해 main끼리도 실패한다(전부터).
- e2e는 손으로 돌리고 무겁다. 빠른 단위 테스트가 없다.
- 제안: 리팩토링 전에 **동등성 테스트를 지금 흐름에 맞게 복구**한다. main 빌드와 브랜치 빌드를 같은 시드·같은 입력으로 S1·S4(운해), 원근·탑뷰, 보스전까지 돌려 매 초 상태(점수, 처치, 적·탄 위치, 체력)를 비교한다. 모든 리팩토링 PR이 이걸 통과해야 한다.

## 4. 단계별 계획

순서는 "안전망 → 위험 낮은 것 → 구조 바꾸기". 각 단계는 PR 1~3개, PR마다 동등성 테스트 통과.

| 단계 | 내용 | 원칙 | 확장할 때 좋아지는 것 | 위험 |
|---|---|---|---|---|
| **0** | 동등성 테스트 복구(main vs 브랜치, 원근·탑뷰, S1·S4·보스전) | — | 이후 모든 리팩토링을 자동으로 검증 | 없음(테스트만) |
| **1** | 타입 정리: `Hazard`·`Pickup` 유니온, `Boss` 분리, 이벤트 데이터 타입 | L·I | 새 탄·아이템·보스 필드를 컴파일러가 확인 | 낮음 |
| **2** | 물체 종류 표(G) + `loop.ts` 나누기(F) | O·S | 새 탄 종류 = 표 한 줄, 판정 코드 찾기 쉬움 | 낮음~중 |
| **3** | 보스 패턴 레지스트리(D) | O·S | 새 패턴 = 파일 하나, 보스별 패턴 세트 | 중 |
| **4** | 시점 규칙 `ViewRules`(E) | O·L | 판정 규칙 변경을 한곳에서, 시점 추가 가능 | 중 |
| **5** | 의존 방향: 규칙 → 이벤트 → 연출·HUD(A), `G` 조각 나누기(B) | D·I | 규칙만 헤드리스로 돌리기, 연출 교체, 순환 제거 | 중 |
| **6** | 권능 훅·특성 효과·스테이지 필드(H) | O | 새 권능·영웅·스테이지 = 데이터 추가 | 낮음~중 |
| **7** | `strict` 점진 적용(폴더별) | L | 실수 조기 발견 | 낮음 |

추천: **0단계부터**. 안전망 없이 3~5단계를 하면 플레이가 미세하게 달라져도 알아채기 어렵다.

## 진행 기록

- **0단계** (2026-12-04, #93): `npm run test:equiv`. main과 지금 코드를 같은 시드·입력으로 7개 장면 돌려 상태(1초)·화면(5초) 비교. `combat-layout.mjs`도 지금 흐름으로.
- **1단계** (2026-12-04): 타입 정리. `Hazard`(운석·죽창·보스 탄·탄), `Pickup`, `Boss`(보스 전용 필드를 `Enemy`에서 분리, `liveBoss` 타입 가드), `BossAction`·`BossPattern`, 이벤트 데이터(`Foe`·`Hazard`). 타입이 찾아낸 죽은 코드 하나 제거(아무도 넣지 않는 `h.foe` 분기). 실행 중 순환 47 → 47(늘지 않음). `test:equiv` 7개 장면 SAME.
- **2단계** (2026-12-04): 종류 표와 `loop.ts` 나누기.
  - `data/hazard-kinds.ts`: 운석·보스 탄·죽창·탄의 규칙 한 줄씩(판정 폭과 비율, 줄과 함께 빨라지는지, 하늘에서 떨어지는지, 경고 모양). `systems/plane.ts` 면, 루프, 렌더러의 `kind ===` 분기를 대신한다. 그림은 `render/projectiles.ts`의 `HAZARD_ART`(종류마다 하나), 줍는 효과는 `entities/pickups.ts`의 `TAKE`(종류마다 하나). 새 종류를 넣으면 타입이 빠진 표를 알려 준다.
  - `app/loop.ts` 401줄 → 112줄(순서만 정함): `hero-move`, `shots`, `enemy-contacts`, `hazard-contacts`, `pickup-motion`. 호출 순서 그대로.
  - `test:equiv` 7개 장면 SAME, `tests/e2e/perspective.mjs`·`boss-orbs.mjs` 통과, 실행 중 순환 47 그대로.
- **3단계** (2026-12-04): 보스 패턴 레지스트리.
  - `src/entities/boss-patterns/`: 패턴마다 한 파일(`fan.ts` 부채꼴·조준 3발, `lanes.ts` 벽, `dive.ts` 돌진)이 같은 약속(`types.ts` `BossPatternDef`: 예고 시간, 조준 고정, 공격 시간, 한 번의 사격, 쏘는 간격, 공격 끝)을 지키고 `index.ts`에 등록. 원근 구체와 탑뷰 탄은 패턴 파일 안에서 나뉜다. 공통(보스 자리, 구체, 빈틈 계산)은 `shared.ts`.
  - `entities/boss.ts`는 모든 패턴에 같은 순환(등장 → 예고 → 공격 → 빈틈)만. `e.pattern === …` 분기가 없다.
  - 경고 그림은 `render/boss-ui.ts` `BOSS_WARNINGS`(패턴마다 원근 길·탑뷰 표시).
  - 새 패턴 = 패턴 파일 하나 + 등록 한 줄 + 경고 그림 한 항목(타입이 빠진 곳을 알려 줌). 보스마다 다른 패턴 목록은 스테이지 데이터(`patterns`)에서.
  - `test:equiv`에 보스 체력 45% 아래 장면 2개 추가(원근·탑뷰, 9개 장면). 9개 모두 SAME, `boss-orbs.mjs` 통과, 실행 중 순환 47 그대로.
- **4단계** (2026-12-04): 시점 규칙 한곳으로.
  - `src/systems/view-rules.ts` `ViewRules`: 원근과 탑뷰가 같은 약속을 지키는 두 구현. 몸이 닿는지(적·정예·보스 돌진), 줄의 적·운석·탄이 닿는지/스치는지, 주인공 탄이 맞는 깊이, 줍는 것의 움직임, 보스 자리, 보스가 던지는 것(구체/탄), 돌진 시간.
  - 규칙 코드(`systems/`, `entities/`)에서 `planeRules`·`perspectiveView` 분기가 사라졌다. 시점을 고르는 곳은 `viewRules` 한 줄(`core/view.ts`의 그리기 배율과 함께). 그리기는 전부터 `render/perspective.ts` 한곳(`atWorld`·`atReach`).
  - 나중에 로비에서 시점을 고르게 하려면: `viewRules`와 `core/view.ts`의 배율을 페이지 열 때가 아니라 판 시작 때 고르게 바꾸면 된다(이번에는 고르는 시점을 바꾸지 않음).
  - 줍는 것의 움직임 수치를 `data/pickups.ts`로(규칙이 효과 코드를 가져오지 않게). `test:equiv` 9개 장면 SAME, `perspective.mjs`·`boss-orbs.mjs` 통과, 실행 중 순환 47 그대로.
- **5단계 ①** (2026-12-04): 의존 방향 — 연출 포트.
  - `src/core/presentation.ts` `present`: 규칙이 화면에 보여 달라고 하는 통로(효과, 쓰러지는 적, 권능 연출·초식 이름, 결정체 비행, HUD 갱신·알림). 렌더러와 HUD가 시작할 때 채운다(`render/present-install.ts`, `main.ts`가 맨 먼저 불러옴). 동기 호출·같은 순서라 화면이 같다.
  - 규칙 모듈(`systems/` 전투·적·운석·탄·줍기·정예·결정체·권능·소나기·단계, `entities/` 전부, 보스 패턴)이 `render/`·`ui/`를 가져오지 않는다. 쓰러지는 적 그림 고르기는 렌더 쪽(`present.wreck`)으로, 색 띠(`ramp`)는 `core/color.ts`로.
  - 남은 위쪽 의존: 판 흐름(`app/flow.ts`, `scene-flow.ts`)과 프레임 루프(`loop.ts`)가 로비·결과·HUD·그리기를 부른다(앱을 이끄는 층). 다음에 정리.
  - 실행 중 순환 47 → 40. `test:equiv` 9개 장면 SAME. `run-all.mjs`는 main과 같은 결과(골드 → 골드 이름 변경 때문에 결과 화면 문구 검사 2개가 main에서도 실패).
- **5단계 ②** (2026-12-04): 판 흐름 나누기와 앱 층.
  - `src/systems/stage-info.ts`(새): 규칙이 묻는 스테이지 수치(지역, 난이도, 보스까지 거리, 적·보스 체력, 하늘 스테이지, 이동 단계)를 판 흐름에서 떼어 냄.
  - `src/core/scene-port.ts`(새): 규칙이 장면을 바꿔 달라고 하는 통로(권능 고르기, 결과, 단계 끝). 장면 순서를 정하는 `scene-flow`가 채운다.
  - `src/app/`(새 층): 판을 이끄는 모듈 `loop.ts`(프레임 루프), `flow.ts`(판 시작·정지·끝·로비), `scene-flow.ts`(장면 순서). 이 층만 로비·결과·HUD·그리기를 부른다. 층: `core → data → 규칙(systems·entities) → 표현(render·ui·scenes) → app`.
  - 규칙 폴더(`systems/`, `entities/`, `data/`)에서 `render/`·`ui/`·`scenes/`를 가져오는 곳이 없다. 실행 중 순환 40 → 12.
  - `test:equiv` 9개 장면 SAME, `run-all.mjs` main과 같은 결과, `hero-kit.mjs` 통과.
- **5단계 ③** (2026-12-04, 사용자 결정 "가벼운 방법"): `G`에서 그리기 전용 목록 떼기.
  - `src/render/fx-state.ts` `FX`: 파편, 글자, 고리, 쓰러지는 적, 닿는 효과, 칠한 효과, 보스 잔상·이름표, 마무리 섬광, 주인공 잔상·발자국, 기둥 공격 그림. 종류마다 타입(전에는 `any[]`). 판 시작 때 비움(`app/flow.ts` `resetFx`).
  - 규칙 코드가 넣던 것(잔상, 발자국, 발밑 먼지, 기둥 그림과 그 시간 흐름, 보스 잔상·이름표, 마무리)은 연출 포트(`present.*`)로, 같은 순간·같은 순서.
  - `G`에는 게임 상태만 남는다(시간, 흔들림·섬광·히트스톱, 적·탄·운석·줍는 것, 줄, HUD 시계). 전면 분리는 하지 않음(50개 파일, 이득 작음).
  - `test:equiv` 9개 장면 SAME, `run-all.mjs` main과 같은 결과, `skill-art.mjs`·`hero-kit.mjs` 통과(테스트가 `FX`를 보도록 고침).
- **6단계** (2026-12-04): 권능·영웅 특성·스테이지의 id·번호 특수 처리를 데이터로.
  - 권능(`data/skills.ts`): `isOn`(켜져 있는 동안 칩이 켜짐: 춤추는 칼날·그림자 분신), `ownCue`(자기 연출: 대지 분쇄·마왕의 진노), `needsTarget`(적이 없으면 아무 일 없음: 마왕의 진노). `abilities.ts`·`hud.ts`의 이름 분기 대신.
  - 영웅 특성(`data/heroes.ts`): `effect`(health·startBombs·grazeReach·hyperItem·coinBonus·comboSword·pierce·factor·none)와 `factor`. 규칙은 `traitEffect(효과)`로 묻는다(`traitValue('mukyoung')` 같은 영웅 이름 대신). 팩터 특성(홍련·아영)도 표 대신 데이터에서. 풍운객의 슬라임은 `slime` 표시.
  - 스테이지(`data/stages.ts`): `gentleRows`·`noRocks`·`singleMeteor`(S1), `rowSway`(S3~S6). `stage === 1`·`stage >= 3` 분기 대신.
  - 새 영웅·권능·스테이지 = 데이터 한 항목(효과가 이미 있는 종류면 코드 변경 없음).
  - `test:equiv` 9개 장면 SAME, `hero-kit.mjs`(특성 12개)·`skill-art.mjs`(권능 9개) 통과, `run-all.mjs` main과 같은 결과.
- **7단계** (2026-12-04): 타입 검사 점진 강화.
  - `tsconfig.json`에 `noImplicitAny` 켬: 타입 없는 인자·변수 168곳에 타입을 붙임(그림 `Pic`, 적 `Foe`·`Boss`, 효과 목록 타입, 권능 색 `BranchId`, `G`의 그림·입력·오디오·배너 필드 등). 실행 코드 그대로.
  - 전체 strict는 톱니바퀴로: `tsconfig.strict.json` + `tests/strict/ratchet.mjs`가 파일마다 strict 오류 수를 `tests/strict/baseline.json`과 비교. 늘면 실패(PR checks에 `npm run typecheck:strict`), 줄면 `--update`로 낮춘다. 지금 1310개(60개 파일, 작업 전 1471개·69개 파일).
  - 남은 strict 오류 대부분은 `G.state`·`G.player`가 "없을 수도 있음"(타이틀 화면)이라서. 판 중에만 쓰는 코드에 판 상태를 넘겨주는 방식으로 바꾸면 크게 준다(다음 후보).
  - `test:equiv` 9개 장면 SAME.
- **7단계 이어서** (2026-12-04): 판 상태 접근 정리.
  - `src/core/run.ts` `run()`·`runHero()`: 판 중에만 도는 코드(규칙, 필드 그리기, 판 중 HUD)가 판 상태·주인공을 읽는 한 곳. `G.state`·`G.player`는 타이틀에서 정말 없으므로 `G`에서는 그대로 "없을 수도 있음", 판 전에 돌 수 있는 코드는 `G.state?.`로 확인한다. 같은 객체를 돌려주므로 동작은 같다. `G.state.x`·`G.player.x` 387곳을 바꿈.
  - 캔버스 `ctx`를 한 곳(`core/dom.ts`)에서 2D 컨텍스트로 선언(브라우저에서 늘 있음).
  - strict 오류 1310 → 112(23개 파일). 기준을 낮춤. `test:equiv` 9개 장면 SAME.

## 5. 이번에 하지 않는 것

- 게임 규칙·밸런스·화면 배치 변경(리팩토링 PR에 섞지 않음).
- 그림 파일, `tools/convert-webp.py`, `src/vendor/`(Codex 쪽·외부 코드).
- 죽창(뺄 예정이라 그때 같이 정리).
