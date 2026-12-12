# 캐릭터 추가하는 법

영웅을 하나 더할 때의 순서다(2026-12-12 지금 코드 기준). ID 목록은 `data/roster.ts` 한 곳에만 있고, 나머지는 타입 검사(`npm run typecheck`)가 빠진 곳을 알려 준다. 영웅은 상점에서 조각으로 얻는다. 격자 화면, 상세 팝업, 저장(프로필)은 목록을 따라 저절로 늘어난다.

## 영웅

1. `data/roster.ts`의 `HERO_IDS`에 ID를 더하고, 쓰는 영웅이면 `PLAYABLE_HEROES`에도 넣는다. 화면에 보이는 순서가 `PLAYABLE_HEROES`의 순서다. ID는 저장에 들어가므로 되도록 바꾸지 않는다(루미나가 `pungun`인 까닭). 바꿀 때는 `core/profile.ts`의 `RENAMED_HEROES`에 옛 ID → 새 ID를 적어 세이브의 조각·레벨·장비·출전 영웅이 이어지게 한다(2026-12-12 `hongryeon` → `venatia`, `morna` → `rosalia`).
2. 그림을 연결한다. 그림은 Codex가 그린다([작업 규칙](workflow.md) 7장).
   - 따로 그린 그림: 원본은 `art/originals/characters/`, WebP는 `src/assets/images/characters/`. `assets/manifest.ts`에 하나씩 import해 등록한다(쓰지 않는 그림이 빌드에 들어가지 않게 자동 등록은 없다). 크기 결정은 `tools/mobile-image-profile.json`의 `images`.
   - 여러 명이 모인 시트: `core/assets.ts`의 `SHEET_GRIDS`에 칸 수를 적는다.
3. `data/heroes.ts`에 항목을 더한다. 빠지면 타입 오류가 난다.
   - `art`: `frames`(4프레임 동작), `portrait`(초상), `cutin`(필살기 컷인, 없으면 초상), `victory`(승리 결과 그림, 없으면 초상), `shot`(부유형 영웅의 기본 공격 그림: 위로 향하고 머리가 그림 한가운데, 없으면 루미나 마력탄)과 `shotScale`(마력탄 대비 그리는 폭, 보이는 폭을 마력탄과 같게 맞춘다. 판정은 모든 영웅이 같다). `swapPose`는 옛 교대 자세라 새 영웅에는 쓰지 않는다.
   - `hover`: 4프레임 부유 루프로 떠 있는 영웅(루미나·베나티아·로잘리아·골디나). 프레임이 저절로 돌고, 루미나의 마력탄을 쏘고, 검 휘두르기가 없다.
   - `bob`: 몸이 가만히 그려진 부유 시트에 코드로 몸 흔들림을 준다(그림 크기 114px 기준 px, 4프레임마다 한 번 오르내림, 0번 프레임이 가장 높다). 그림만 움직이고 판정 자리는 그대로다. 골디나 2.5.
   - 이름, 몸 그림 종류(`terrain`: 달리기·비행, 적성 아님), 색, 발사체 이름(`projectile`).
   - `blast`: 필살기(`data/blasts.ts`). 없으면 멸절.
   - `trait`(없어도 된다): 이름, 효과 종류(`effect`: 체력, 시작 필살기, 스침 범위, 각성 시간, 골드, 연속 처치 마검, 관통, 팩터), 문구 `desc(L)`, 수치 `value(L)`. `L`은 성급 − 1.
4. 새 영웅은 상점의 영웅 조각 칸 후보에 저절로 들어간다. 처음부터 주려면 `data/meta.ts`의 `STARTERS`에 넣는다.
5. 특성 효과가 새 종류면 `systems/hero-effects.ts`에 연결한다. 수치는 데이터에서 읽지만, 무엇을 하는지는 코드다.
6. 조준전에서 총구 자리가 다르면 `data/modes.ts`의 `AIM.muzzle`에 영웅별 값을 더한다([조준전](aim-mode.md)).

## 확인

- `npm run typecheck`, `node tests/e2e/hero-kit.mjs`(영웅 특성)
- 새 영웅이 없는 저장 파일을 불러와도 새 영웅은 기본값(잠김)으로 채워진다(`core/profile.ts`의 `sanitize`).

## 인연 (쉬는 중)

인연은 2026-11 공명(권능)으로 바뀌며 흐름에서 빠졌다([공명 계획](resonance-plan.md) 5장). 데이터(`data/roster.ts` `NPC_IDS`, `data/npcs.ts`)와 화면(`scenes/cards.ts`)은 딸들과 주인공의 관계로 다시 만들 때를 위해 남겼다. 지금은 인연을 더해도 게임에 나오지 않는다. 예전 순서(진영, 해금 값, 의뢰, 단계별 기술)는 [능력 체계 개편 계획](archive/ability-redesign-plan.md)에 기록으로 남아 있다.
