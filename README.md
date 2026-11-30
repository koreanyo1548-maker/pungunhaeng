# 풍운행 (Pungunhaeng)

무협 종스크롤 슈팅 프로토타입. 엔진 없이 Canvas 2D + DOM HUD로 만들었고, Vite + TypeScript로 빌드합니다.

## 실행

```bash
npm install
npm run dev            # 개발 서버
npm run build          # dist/ : index.html + JS/CSS/WebP 파일
npm run build:single   # dist-single/index.html : 모든 리소스를 넣은 한 파일 (공유용)
npm run typecheck
```

작업 규칙(Codex·Claude 공통: 브랜치·PR 표시, 완료 기준, 빌드 공유)은 [`docs/workflow.md`](docs/workflow.md)에 있습니다.

`index.html#debug` 로 열면 테스트용 `window.__g` 훅이 켜집니다. `#seed=42` (또는 `#debug&seed=42`)로 시드를 고정하면 같은 입력에서 같은 판이 재현됩니다.

## 이미지 원본과 모바일 배포 리소스

- `art/originals/`: 수정하지 않는 원본 PNG와 제작용 문서. 배포에 포함하지 않습니다.
- `src/assets/images/`: Git에 커밋된 게임용 WebP. 별도 변환 없이 기존 Cloudflare 명령으로 빌드합니다.
- 현재 배포 대상과 용량은 `docs/webp-report.json`의 `build`에 기록됩니다. 정수 픽셀과 시트 칸 단위로 반올림합니다.
- `tools/mobile-image-profile.json`의 `images`는 배포 대상, `inactive`는 로딩에서 제외한 기존 변환본입니다. 각각 축소율·시트 격자·유지 이유를 기록합니다.
- 비활성 리소스도 PNG 원본과 픽셀 단위로 대조하지만 재인코딩하거나 배포하지 않습니다. 다시 사용할 때는 해당 프로필을 `images`로 옮기고 명시적으로 import합니다.
- 소품 좌표, 아틀라스 여백, 기술 오프셋은 원본 좌표계로 유지하고 실제 이미지 비율로 환산합니다. HUD/게임 영역/규칙은 변경하지 않습니다.
- WebP 인코딩은 **축소된 이미지 기준 무손실**입니다. 해상도 축소 자체는 원본의 세부 정보를 줄입니다.

재생성:

```bash
python -m pip install -r tools/requirements-assets.txt
npm run build
python tools/convert-webp.py
npm run build
python tools/convert-webp.py --check
```

변환기는 `dist`에 실제 출력된 파일을 해시로 대조해 대상 목록과 다르면 중단합니다. 새 리소스는 먼저 기존 방식으로 WebP를 추가한 뒤 빌드에 연결하고 프로필에 축소 여부를 명시합니다. 원본과 미사용 WebP를 덮어쓰지 않습니다.

`src/assets/image-dimensions.json`은 로더의 원본/배포 크기 정보입니다. `docs/webp-report.json`의 `build`는 현재 배포 이미지끼리 비교한 크기·픽셀 수이며 로딩 시간 실측값은 아닙니다. `docs/webp-fullsize-baseline.json`은 축소 전 WebP 기준값입니다. 원화 갤러리는 원본 PNG를 사용합니다.

## 핵심 구조 원칙

- **고정 시간 간격**: 시뮬레이션은 화면 주사율과 상관없이 1/60초 단위로 진행합니다 (`systems/loop.ts`). 60·90·120Hz에서 같은 판이 나옵니다.
- **시드 난수**: 게임플레이 난수(`random`, `rnd`)와 연출 난수(`fxRandom`, `fxRnd`)를 나눴습니다 (`core/rng.ts`). 파티클·화면 흔들림은 게임 결과에 영향을 주지 않습니다.
- **장면 흐름**: 한 판의 장면 순서(로비 스테이지 카드 → 편대 → 비행 ↔ 만남 → 보스 → 결과)는 `systems/scene-flow.ts`의 전환표 한 곳에서 정합니다. 장면은 끝났다는 것만 알립니다(`done`).
- **스테이지 단계**: 한 스테이지 안의 비행(정해진 거리) → 경고 → 보스 → 돌파는 `systems/stage-phases.ts`의 단계표에 있고, 단계 전환은 `setPhase`로만 합니다.
- **스테이지와 만남**: 스테이지 6개는 `data/stages.ts`(배경, 보스, 거리). 만남이 열리는 때는 `systems/encounter.ts`, 정·사와 만남 확률은 `systems/alignment.ts`, 점수·줄 간격·정산 보너스는 `systems/score.ts`, 의뢰와 인연 단계는 `systems/quest.ts`, 행인은 `systems/virtue.ts`에 있습니다. 설계는 `docs/ability-redesign-plan.md`.
- **이벤트 버스**: 전투는 일어난 일만 알리고(`emit`), 의뢰와 인연 기술이 구독합니다 (`core/events.ts`). 의뢰 리스너가 먼저 등록되어 있어야 합니다 (`main.ts`).
- **데이터 주도**: 수치와 콘텐츠는 `data/`에 있습니다. 밸런스 조정은 먼저 `data/tune.ts`를 봅니다.

## 구조

```
src/
  main.ts       진입점
  assets/       게임용 WebP 아틀라스와 manifest (원본은 art/originals/)
  core/         DOM·캔버스, 공유 상태(G), 수학·문자 유틸, 사운드, 리소스 로더
  data/         기획 데이터: 수치(tune), 스테이지, 영웅, 인연, 인연 기술, 의뢰 조건, 적 등급
  entities/     플레이어, 적, 보스, 줍는 물건
  systems/      게임 흐름, 루프, 전투, 인연 기술, 의뢰, 만남 시점, 정·사, 점수, 행인, 편대, 영웅 특성·등장 기술
  scenes/       선택 화면: 스테이지·편대, 만남(인연·행인), 결과, 영웅·인연·뽑기 (최종 관문은 흐름 밖에 보관)
  render/       그리기: 배경, 캐릭터, 투사체, 이펙트, 보스 UI, 의뢰 단서
  ui/           HUD, 입력
  debug/        #debug 훅
tests/
  lib/          공용 하네스 (가상 시계, 시드 고정, 선택 화면 조작)
  e2e/          전체 흐름 검사
  sim/          밸런스 봇
  equivalence/  두 빌드의 동작·화면이 같은지 결정론적으로 비교 (리팩터링 검증용)
```

## 테스트

모든 테스트는 가상 시계로 돌아가서 실제 시간보다 훨씬 빠르고, 시드가 같으면 결과도 같습니다. 처음 한 번 `npx playwright install chromium` 이 필요할 수 있습니다.

```bash
npm test               # 타입 검사 → 한 파일 빌드 → e2e (게임을 켜는 테스트: 큰 구조 변경 때만, docs/workflow.md 3장)

# e2e: 로비 스테이지 카드·해금, 만남(행인 의뢰, 인연 의뢰 따름·거스름·실패), 정·사와 만남 확률,
#      인연 1→2→3단계→엽전, 만남 시점, 거리 → 보스 → 결과, 뽑기·영웅 레벨업·인연 호감도. 실패하면 종료 코드 1
npm run test:e2e

# 밸런스 봇: 시드별로 생존, 피격, 스테이지 길이, 처치, 만남 횟수, 엽전을 보고
# (밸런스·체감 판단에는 쓰지 않는다. 사용자가 직접 플레이로 맞춘다: docs/workflow.md 8장)
npm run test:sim                         # S1·S6 각 4판
npm run test:sim -- --stages 1,3,6 --god # 무적 봇: 스테이지 길이와 만남 횟수
npm run test:sim -- other-build.html     # 다른 빌드와 비교할 때

# 리팩터링 검증: 시드·시간·입력을 고정해 두 빌드의 게임 상태를 비교. 차이가 나면 종료 코드 1
node tests/equivalence/run.mjs <a.html> <b.html> [seed] [steps] [stage 0=S1 … 5=S6]
FRAME_MS_B=8.333333333333334 node tests/equivalence/run.mjs a.html a.html   # 60Hz와 120Hz 비교

# 화면 검증: UI 상태 13개 × 화면 2종의 계산된 스타일을 덤프해 비교
node tests/equivalence/styles.mjs <build.html> <out.json>
node tests/equivalence/compare-styles.mjs <a.json> <b.json>
```
