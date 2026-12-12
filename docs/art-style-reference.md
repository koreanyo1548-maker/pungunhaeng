# 아트 스타일 기준

2026-12-12 지금 게임이 실제로 그리는 그림을 기준으로 다시 썼다. 무협 시절 원화(먹선 초상, 지상 적, 대숲·운해 배경, 객잔 소품)를 관찰한 예전 기준은 [무협 시절 아트 스타일 기준](archive/art-style-wuxia.md)에 보관했다.

그림은 Codex가 그리고, Claude는 그림을 게임에 연결하고 연출한다([작업 규칙](workflow.md) 7장). 필요한 그림 목록은 [Codex 전달](codex-art-handoff.md)에 있다.

## 방향

- **다크 판타지 + 미소녀**([세계관](world-setting.md)). 마왕의 딸들(영웅)과 마족·마물(적)의 세계. 무협 기호(먹물, 인장, 붓 글씨, 한자 낙관)는 쓰지 않는다(사용자 2026-12-07: "이제 이 프로젝트 무협 세계관 아니야").
- **하늘 전장**: 바닥 없는 하늘에서 싸운다. 적은 공중에서 날고 공중에서 죽는다. 땅의 소재(흙먼지, 바닥 그을음, 연기 기둥)는 쓰지 않는다([연출 지침](fx-guidelines.md)).
- **원근 시점**: 적과 보스는 카메라를 보는 정면 모습, 영웅은 화면 아래 가까이에 크게. 판정과 그림의 관계는 [원근 세계 규칙](perspective-world.md) 4장을 따른다.
- **통통한 마물**: 적은 키보다 폭이 넓은 덩어리(박쥐)라 한 줄 다섯 칸을 꽉 채운다. 사람 모양 적은 칸의 절반도 채우지 못해 화면이 휑했다([세계관](world-setting.md) 마지막 장).

## 지금 쓰는 그림

| 영역 | 그림 (`src/assets/images/`) | 연결 코드 |
|---|---|---|
| 하늘과 경치 | `perspective/sky`, `perspective/scenery`(성·아치·탑·구름·안개; 구름은 코드로도 그린다) | `core/sky-art.ts`, `render/sky.ts` |
| 일반 적 | `slime-battle/bat-wings`: 박쥐 6등급 × 날갯짓 4프레임 | `core/slime-battle-art.ts` |
| 정예 적 | `elite/wing-loop`: 금빛 갑주 박쥐 날갯짓 4프레임 | `core/elite-enemy-art.ts`, `render/elite-art.ts` |
| 보스 | `bosses/morna`(안식의 모르나 4자세). 발도르·베스페린은 아직 무협 시절 `bosses` 시트 | `core/assets.ts` |
| 영웅 | `slime-battle/hero-hover`(루미나), `characters/rosalia-hover`(로잘리아), `characters/yeoncheong-hover`(골디나), `characters/venatia-hover`(베나티아) | `core/assets.ts`, `render/actors.ts` |
| 영웅 초상·컷인·승리 | `characters/*-portrait`, `characters/morna-cutin`, `characters/morna-victory` | `render/spectacle.ts`, 결과 화면 |
| 기본 공격 | `slime-battle/shot`(마력탄), `combat-projectiles`(깃털 칼날, 보스 탄, 운석) | `render/projectiles.ts` |
| 판 안 물건 | `pickups/combat`(골드·자석·점수 두 배·듀얼샷·각성), `battle-items`(보물상자 6상태), `power-crystal/*`(권능 결정체) | `core/pickup-art.ts`, `core/battle-item-art.ts`, `core/crystal-art.ts` |
| 화면 틀 | `ui/*`(버튼, 게이지, 탭, 칸, 아이콘), `lobby/*`(로비 메뉴) | `styles/ui-kit.css`, `styles/lobby-art.css` |
| 장비 | `gear`(장비 15종과 빈 칸) | `render/gear-art.ts` |
| 권능 아이콘·기술 그림 | `skill-icons`, `skills/*` | `core/assets.ts`, `render/skill-animation.ts` |

아직 무협 시절 그림인 것: 발도르·베스페린 보스 시트, 장비 아이콘, 권능 아이콘과 기술 그림, 숨긴 영웅·인연 초상(쓰지 않음). 바꿀 그림 요청은 [Codex 전달](codex-art-handoff.md)에 있다.

## 검수 기준

1. **실제 크기에서 본다.** 원화 확대본이 아니라 480×800 화면, 실제 원근 배율에서 본다. 박쥐는 멀리서 0.3배까지 작아진다.
2. **등급은 색 밖으로도 갈린다.** 등급이 오를수록 크고 위협적인 윤곽(뿔, 날개 끝, 갑주)을 더한다. 흑백으로 줄여도 이웃 등급과 구별되는지 본다.
3. **물건은 빛 없이도 읽힌다.** 아이템·상자·결정체는 테두리 빛과 후광(코드가 합성)을 빼도 정체가 보여야 한다. 골드의 둥근 금속, 점수 두 배의 ×2 패, 자석의 빨강·파랑 말굽, 듀얼샷의 두 줄기, 각성의 빛나는 구체가 서로 헷갈리지 않는지 나란히 놓고 본다.
4. **하늘 위에서 보인다.** 밝은 구름과 어두운 성 실루엣 양쪽 위에서 적, 탄, 아이템이 먼저 읽히는지 본다. 적 탄과 영웅 탄은 색으로 확실히 나눈다.
5. **동작은 정지 원화에서 파생한다.** 프레임마다 얼굴·몸집·날개 폭·중심 위치가 튀지 않는지 본다. 칸 배열(예: 박쥐 4열 × 6행)을 바꾸면 로더와 피격 흰 실루엣이 같은 프레임을 보는지 함께 확인한다.
6. **원본과 변환본을 함께 본다.** 원본 PNG는 `art/originals/`, 런타임 WebP는 `python tools/convert-webp.py`로 만들어 같이 커밋한다. 알파 가장자리와 프레임 잘림을 WebP에서 확인한다.

## 그림을 넘겨받을 때

- 셀 크기, 프레임 수와 순서, 기준점(발이나 중심)을 그림 옆 README나 PR 본문에 적는다.
- 그림은 보이는 것만 바꾼다. 판정 크기, 공격 주기, 전투 HUD 배치는 그대로다.
- 연결과 연출은 Claude가 한다. 연결 뒤 판단은 사용자가 플레이로 한다.
