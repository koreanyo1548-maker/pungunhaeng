# 마왕들의 딸들 (가제)

캐릭터 수집형 종스크롤 슈팅 프로토타입. 엔진 없이 Canvas 2D와 DOM HUD로 만들었고, Vite와 TypeScript로 빌드한다. 저장소 이름 `pungunhaeng`(풍운행)은 무협 시절의 이름이다. 지금 세계관은 신이 죽고 마왕들이 세계를 떠받치는 다크 판타지다([세계관](docs/world-setting.md)).

- 게임이 지금 어떻게 돌아가는지: [게임 개요](docs/game-overview.md)
- 문서 목록(지금 문서와 보관한 기록): [docs/README.md](docs/README.md)
- 작업 규칙(Codex·Claude 공통: 브랜치·PR 표시, 완료 기준, 작업 범위): [docs/workflow.md](docs/workflow.md)
- 화면 용어와 옛 이름 대응: [docs/terms.md](docs/terms.md)

## 실행

```bash
npm install
npm run dev            # 개발 서버
npm run build          # dist/ : index.html + JS/CSS/WebP 파일
npm run build:single   # dist-single/index.html : 모든 리소스를 넣은 한 파일 (공유용)
npm run typecheck
npm run typecheck:strict   # 엄격 타입 오류 수가 기준(tests/strict/baseline.json)보다 늘지 않았는지
npm run format:check
npm run fx             # 연출 공방 (docs/fx-studio-plan.md)
```

`index.html#debug`로 열면 테스트용 `window.__g` 훅이 켜진다. `#seed=42`(또는 `#debug&seed=42`)로 시드를 고정하면 같은 입력에서 같은 판이 나온다. 원근 시점이 기본이다(`#view=ref`, [원근 세계 규칙](docs/perspective-world.md)).

## 핵심 구조 원칙

- **고정 시간 간격**: 시뮬레이션은 화면 주사율과 상관없이 1/60초 단위로 진행한다(`app/loop.ts`). 60·90·120Hz에서 같은 판이 나온다.
- **시드 난수**: 게임플레이 난수(`random`, `rnd`)와 연출 난수(`fxRandom`, `fxRnd`)를 나눴다(`core/rng.ts`, `core/math.ts`). 파티클과 화면 흔들림은 게임 결과에 영향을 주지 않는다.
- **장면 흐름**: 한 판의 장면 순서(로비 → 출전 → 스테이지 ↔ 권능 선택 → 결과)는 `app/scene-flow.ts`의 전환표 한 곳에서 정한다. 장면은 끝났다는 것만 알린다(`done`).
- **스테이지 단계**: 한 스테이지 안의 비행 → 경고 → 보스 → 돌파는 `systems/stage-phases.ts`의 단계표에 있고, 단계 전환은 `setPhase`로만 한다.
- **모드**: 스테이지 말고 요격전·균열·조준전은 `data/modes.ts`에 수치를 두고, 각자 `systems/raid.ts`, `systems/rift.ts`, `systems/aim.ts`가 맡는다. 스테이지에서는 불리지 않아 스테이지의 굴림은 그대로다.
- **이벤트 버스**: 전투는 일어난 일만 알리고(`emit`), 권능과 연출이 구독한다(`core/events.ts`).
- **연출 포트**: 규칙 코드는 `core/presentation.ts`의 `present.*`만 부르고, 실제 연출은 `render/present-install.ts`가 꽂는다.
- **데이터 주도**: 수치와 콘텐츠는 `data/`에 있다. 판의 뼈대 수치는 `data/baseline.ts`, 자잘한 조정값은 `data/tune.ts`.

## 구조

```
src/
  main.ts       진입점
  app/          앱 흐름(로딩·로비·일시정지·판 시작과 끝), 프레임 루프, 장면 전환표
  assets/       게임용 WebP와 manifest (원본은 art/originals/, Codex 담당)
  core/         DOM·캔버스, 공유 상태(G)와 판 상태, 저장(profile), 난수, 수학, 사운드, 리소스 로더, 연출 포트
  data/         기획 데이터: 기준 수치, 스테이지, 모드, 영웅, 필살기, 권능, 장비와 팩터, 성장, 상점, 적 등급
  entities/     영웅, 적, 보스(패턴은 boss-patterns/), 줍는 물건
  systems/      전투, 탄, 권능, 권능 결정체, 정예, 운석 소나기, 점수, 영웅 특성·성장, 장비, 상점, 모드(raid·rift·aim)
  scenes/       선택 화면: 권능 선택, 결과, 영웅·장비·상점 (최종 관문과 인연 카드는 흐름 밖에 보관)
  render/       그리기: 하늘과 원근 세계, 캐릭터, 투사체, 이펙트, 보스 UI, 모드 화면(rift-ui, aim-view)
  fx/           연출 공방의 연출들(effects/)과 프리셋(presets/), 연출 목록(catalog.json)
  fx-studio/    연출 공방 화면
  ui/           로비, HUD, 입력, 설정, 도감
  styles/       CSS
  debug/        #debug 훅
fx-studio/      연출 공방 명령(npm run fx)
tests/
  lib/          공용 하네스 (가상 시계, 시드 고정, 선택 화면 조작)
  e2e/          흐름 검사 (run-all.mjs와 모드·화면별 검사)
  sim/          밸런스 봇 (밸런스 판단에는 쓰지 않는다)
  equivalence/  두 빌드의 동작·화면이 같은지 결정론적으로 비교 (리팩터링 검증용)
  strict/       엄격 타입 오류 수 래칫
tools/          WebP 변환과 원화 갤러리 (Codex 담당)
art/            원화 원본 PNG와 제작 문서 (Codex 담당)
```

## 테스트

모든 게임 테스트는 가상 시계로 돌아가 실제 시간보다 훨씬 빠르고, 시드가 같으면 결과도 같다. 게임을 켜는 테스트는 큰 구조 변경 때나 사용자가 요청할 때만 손으로 돌린다([작업 규칙](docs/workflow.md) 3장). PR마다 도는 검사는 타입·형식·엄격 타입·빌드다(`PR checks`).

```bash
npm test               # 타입 검사 → 한 파일 빌드 → e2e
npm run test:e2e       # tests/e2e/run-all.mjs: 로비, 출전, 비행 → 보스 → 결과, 권능, 상점, 영웅 성장, 장비
node tests/e2e/raid.mjs    # 모드별 검사 (rift.mjs, aim.mjs도 같다)
npm run test:ui        # 모바일 화면 배치

# 리팩터링 검증: 시드·시간·입력을 고정해 origin/main 빌드와 게임 상태를 비교. 차이가 나면 종료 코드 1
npm run test:equiv
node tests/equivalence/run.mjs <a.html> <b.html> [seed] [steps] [stage 0=S1 … 5=S6]
FRAME_MS_B=8.333333333333334 node tests/equivalence/run.mjs a.html a.html   # 60Hz와 120Hz 비교

# 화면 검증: UI 상태별 계산된 스타일을 덤프해 비교
node tests/equivalence/styles.mjs <build.html> <out.json>
node tests/equivalence/compare-styles.mjs <a.json> <b.json>
```

밸런스 봇(`npm run test:sim`)은 남아 있지만 밸런스와 체감은 사용자의 직접 플레이로만 판단한다([작업 규칙](docs/workflow.md) 8장).

## 이미지 원본과 배포 리소스

그림과 변환은 Codex가 맡는다([작업 규칙](docs/workflow.md) 7장).

- `art/originals/`: 수정하지 않는 원본 PNG와 제작용 문서. 배포에 포함하지 않는다.
- `src/assets/images/`: Git에 커밋된 게임용 WebP. 원본에서 `python tools/convert-webp.py`로 만들고 원본과 함께 커밋한다. 손으로 고치지 않는다.
- `tools/mobile-image-profile.json`의 `images`는 배포 대상, `inactive`는 로딩에서 뺀 기존 변환본이다. 각각 축소율·시트 격자·유지 이유를 적는다.
- `src/assets/image-dimensions.json`은 로더의 원본/배포 크기 정보다. `docs/webp-report.json`의 `build`는 현재 배포 이미지의 크기·픽셀 수, `docs/webp-fullsize-baseline.json`은 축소 전 WebP 기준값이다.
- WebP 인코딩은 축소된 이미지 기준 무손실이다. 해상도 축소 자체는 원본의 세부 정보를 줄인다.

재생성:

```bash
python -m pip install -r tools/requirements-assets.txt
npm run build
python tools/convert-webp.py
npm run build
python tools/convert-webp.py --check
```

변환기는 `dist`에 실제 출력된 파일을 해시로 대조해 대상 목록과 다르면 멈춘다.
