# 문서 목록

2026-12-12 정리. 위는 지금 코드와 맞는 문서, 아래 `archive/`는 지난 작업의 기록이다. 기록 문서에는 무협 시절 이름과 지금은 없는 시스템이 나오니 규칙을 찾을 때는 위 문서를 먼저 본다.

## 처음 볼 것

- [게임 개요](game-overview.md): 영웅, 한 판의 흐름, 모드, 판 밖 성장을 한 장에.
- [작업 규칙](workflow.md): Codex·Claude 공통 규칙, 작업 범위, 완료 기준.
- [화면 용어](terms.md): 화면에 쓰는 말, 무협 시절 이름과 지금 이름의 대응.
- [세계관](world-setting.md): 신이 죽고 마왕들이 세계를 떠받치는 다크 판타지(초안).

## 게임 규칙

- [공격력과 체력](combat-stats.md): 공격력, 적·보스 체력, 점수, 아이템 수치.
- [영웅 체력과 전투불능](combat-lives.md)
- [공명 계획 (권능)](resonance-plan.md): 권능 결정체와 권능 9가지. 8장이 지금 규칙이다.
- [보스 고유 기술](boss-signatures.md)
- [원근 세계 규칙](perspective-world.md), [원근 시점 테스트](perspective-test.md): 원근 시점의 판정과 투영 수치.

## 모드

- [요격전](raid-mode.md)
- [균열](rift-mode.md)
- [조준전](aim-mode.md)

## 판 밖 성장

- [영웅 성장](hero-growth.md): 레벨, 경험치, 한계 돌파, 스테이지 별.
- [상점](shop.md)
- [장비와 루트 팩터 계획](equipment-plan.md), [장비 UI와 아이콘](gear-ui.md)
- [캐릭터 추가하는 법](adding-characters.md)

## 연출과 그림

- [연출 지침](fx-guidelines.md): 연출을 만들 때 따르는 기준.
- [연출 공방](fx-studio-plan.md): `npm run fx` 사용법. [연출 목록](fx-catalog.md)은 도구가 만드는 문서라 손으로 고치지 않는다.
- [아트 스타일 기준](art-style-reference.md): 지금 쓰는 그림과 검수 기준.
- [Codex 전달: 필요한 그림](codex-art-handoff.md)
- `art-review/`: 그림 검수용 자료.
- `webp-report.json`, `webp-fullsize-baseline.json`: WebP 변환 도구가 만드는 기록(Codex 담당).

## 보관한 기록 (`archive/`)

| 문서 | 무엇의 기록 |
|---|---|
| [능력 체계 개편 계획](archive/ability-redesign-plan.md) | 편대·등장 기술·만남·의뢰·인연 단계 시절의 능력 체계 |
| [메타 성장 계획](archive/meta-progression-plan.md) | 수련·뽑기·관문 숙련 시절의 판 밖 성장 |
| [판 밸런스 기준](archive/balance-baseline.md) | 드래곤플라이트 기준 첫 밸런스와 봇 측정 |
| [화면 구성](archive/visual-direction.md) | 무협 시절 전투 화면 구성 |
| [무협 시절 아트 스타일 기준](archive/art-style-wuxia.md) | 먹선 초상, 지상 적, 대숲·운해 배경을 관찰한 예전 그림 기준 |
| [새 컨셉 UI 적용 기록](archive/concept-ui.md) | 2026-11-29 UI 개편 |
| [만남 화면](archive/encounter-ui.md) | 없어진 만남·의뢰 화면 |
| [여성 영웅 6명 연결](archive/six-heroines-integration.md) | 숨긴 영웅들을 붙이던 때 |
| [pixelfx 이펙트 시스템 교체 계획](archive/pixelfx-plan.md) | pixelfx 도입 |
| [기술 이미지 애니메이션 제작 기록](archive/skill-animation-production.md) | 기술 그림 애니메이션 1차 |
| [전투 보물상자와 듀얼샷 원화](archive/battle-item-art.md) | 아이템 그림 교체 |
| [시작 리소스 정리](archive/startup-assets.md) | 로딩에서 안 쓰는 그림 빼기 |
| [화면 설명 문구 정리](archive/ui-copy-trim.md) | 문구 45개 정리 |
| [상태·스킬·리소스 리팩토링](archive/refactoring-2026-11.md) | 2026-11 리팩토링 |
| [리팩토링 점검 보고서](archive/refactor-audit.md) | 2026-12 SOLID 점검과 단계별 계획 |
