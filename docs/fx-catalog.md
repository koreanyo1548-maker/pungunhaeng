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

### kill-pixelfx — 처치 (PixelFX)

- 순간: kill · 상태: **시안** · 고른 안: 없음
- 안: now-crit, small-explosion, cartoon-pow, poof, blunt-hit, implosion, dark-explosion, plasma, mana-burst
- 조정 항목: which(PixelFX 효과 (0 지금 처치, 1 작은 폭발, 2 만화 펑, 3 펑 연기, 4 묵직한 타격, 5 빨려듦, 6 어둠 폭발, 7 플라즈마, 8 마나)), size(크기 (효과 그림 폭 = 적 폭 ×)), fps(그림 장 수 /초), light(빛 세기), maxMs(최대 길이 ms (긴 효과 자르기))

기록:

- 2026-12-07 · 사용자: 흠....너무 단조로운데? 퀄리티가 너무 떨어져. Pixelfx에 이런 것 밖에 없디?
- 2026-12-07 · Claude: kill-pop은 도형으로만 그려 재질감이 없었다. PixelFX 원본(patch-gg/pixelfx, 효과 245개)에서 공중 처치에 맞는 짧은 효과를 골라 갤러리로 보여 준다: 작은 폭발, 만화 펑, 펑 연기, 묵직한 타격, 빨려듦, 어둠 폭발, 플라즈마, 마나, 지금 처치(치명타).

### kill-blast — 처치 펑 (공중 폭발)

- 순간: kill · 상태: **시안** · 고른 안: 없음
- 안: A, rise-orig
- 조정 항목: size(크기 (효과 그림 폭 = 적 폭 ×)), fps(그림 장 수 /초), light(빛 세기), maxMs(길이 ms (끝 0.25초 동안 사라짐)), smoke(연기 양 (원본 ×)), smokeSize(연기 크기 (원본 ×)), smokeLife(연기 길이 (원본 ×)), rise(연기가 위로 오르는 정도 (1 원본, 0 사방으로 고르게))

기록:

- 2026-12-07 · 사용자: small-explosion으로 시안 뽑아줘 / 저 마지막에 검은 연기가 좀 이상해보이는데 조정할 수 있나? 양과 크기를 조금 줄이고 아래에서 위로 퍼지는 걸 사방으로 퍼지는 식으로
- 2026-12-07 · Claude: 원본 small-explosion은 땅 폭발(연기 기둥, 바닥 그을음, 흙먼지, 돌 조각이 바닥에 떨어짐)이라, 공중에서 터지는 처치용으로 바닥 부분을 빼고 연기를 값으로 조정하게 만든 것(pixel/air-blast.js). A: 연기 양 0.55, 크기 0.7, 길이 0.6, 오름 0(사방). rise-orig: 연기를 원본 값 그대로 둔 비교용. 끝 0.25초 동안 서서히 사라짐.
