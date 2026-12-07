# 연출 목록 (연출 공방)

`npm run fx`가 쓰는 문서다(src/fx/catalog.json에서 만듦). 손으로 고치지 않는다. 도구 사용법: [연출 공방 계획](fx-studio-plan.md), [작업 방식](workflow.md) "연출 공방".

## 게임이 쓰는 연출

| 순간 | 연출 | 안 |
|---|---|---|
| kill | kill-legacy | default |

## 연출

### kill-legacy — 처치 (예전)

- 순간: kill · 상태: **적용** · 고른 안: default
- 안: default

기록:

- 2026-12-07 · Claude: 연출 공방 이전의 처치 연출을 감싼 것. 점검: 임팩트가 0.1초 뒤에 커지며 나옴, 잔가루 0.4초, 반투명 적 그림이 남음, 일반 처치도 흔들림.

### kill-pop — 처치 펑

- 순간: kill · 상태: **시안** · 고른 안: 없음
- 안: A, B
- 조정 항목: size(크기 (적 반폭 ×)), flash(섬광), flashMs(섬광 시간 ms), ball(불덩이), ballMs(불덩이 시간 ms), warm(따뜻한 색 섞기), ring(충격 고리), ringScale(고리 퍼짐 ×), ringMs(고리 시간 ms), chunks(파편 수), chunkSpeed(파편 속도 px/s), chunkMs(파편 시간 ms), smoke(연기), smokeMs(연기 시간 ms), lobes(불덩이 덩어리 수 (0이면 부드러운 빛))

기록:

- 2026-12-07 · 사용자: 난 펑 터지는 연출이면 좋겠거든?
- 2026-12-07 · 사용자: 이제 이 프로젝트 무협 세계관 아니야
- 2026-12-07 · Claude: 무협 느낌의 안 C(먹 번짐·붉은 낙관)와 그 조정 항목(ink, seal)을 뺌. 되돌리지 않는다.
- 2026-12-07 · 사용자: A안만 gif로 보여줘
