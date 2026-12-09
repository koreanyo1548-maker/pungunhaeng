# 마왕들의 딸들 · 공통 UI 원화

기준 화면은 main 684bec8의 로비와 스테이지·요격전이다. 기존 로비의 아이보리 출전 버튼, 자주색 칠, 금속 테두리와 청색 보석에서 색을 가져왔다. 5장의 투명 PNG 시트, 낱장 WebP 52개, 피벗·분할 좌표를 담은 atlas.json으로 구성된다.

![실제 로비에서 버튼·모서리·아이콘을 임시로 연결한 미리보기](lobby-preview.webp)

## 화면별 적용표

| 화면과 코드상의 위치 | 새 그림 | 함께 쓰는 기존 그림 또는 표시 |
| --- | --- | --- |
| 로비 · #intro | button-primary 출전, button-secondary 메뉴, tab-rest/selected 모드 탭, mode-stage/raid 모드 표식, chevron 이전·다음, shop/roster/settings, star·lock | garden, 루미나·벨라나 일러스트, 골드, 스테이지명과 기록 |
| 스테이지·요격전 HUD · #hud | chip-counter 수량, heart 체력, socket-round와 pause 일시정지, meter-track/cyan 진행, plate-quest와 meter-violet 결정체, frame-slot 스킬·기간제 아이템, ring-action 필살기 | 골드·권능·픽업 아이콘, 점수, 남은 시간, 조작 위치 |
| 보스 · #bossbar, 전투 안내 · #toast | meter-red 보스 체력, warning 위험, pointer-danger 방향, banner 안내 | 보스 이름·체력·상태와 안내문 |
| 권능 선택 · #choice | panel, frame-portrait 선택지, diamond 슬롯, glint 신규 표시 | 해당 권능 원화, 이름과 레벨 |
| 영웅 목록·상세 · #collection, .hero-screen | frame-portrait, chevron, lock, star, tab-rest/selected, close | 루미나·벨라나의 초상화와 성급 |
| 레벨·성급 · .hero-sheet | meter-amber 경험치, star 성급, stone-low/high 돌파석, shard-ticket 조각권, button-primary | 보유 조각, 성장 수치와 비용 |
| 장비 · .hero-gear-slots, .hero-gear-list, #gearDetail | frame-slot, gear-weapon/robe/charm/manual 빈 슬롯, check 장착, panel·tab·button | 아이템이 있으면 기존 gear 그림과 등급색 사용 |
| 상점 · #shop | frame-slot 상품, stone-low/high 돌파석, button-primary 구매, reset 갱신, check 판매 완료, close | 실제 상품의 초상화·장비·조각·골드 그림과 가격 |
| 결과 · #result | crest·banner 결과, star 달성도, meter-amber 경험치, chest 장비 보상, button-primary 귀환 | 출전 영웅·골드·획득 장비, 점수·경험치 |
| 일시정지·설정 · #pausePanel, #settings | play 재개, reset 재시작, sound/mute 토글, button-secondary 저장·로드, button-danger 초기화, close | 저장 코드, 버튼 이름, 확인 상태 |
| 비활성 화면 | cards 인연 도감, frame-portrait와 panel 인연 상세·최종 관문 | 인연 진입과 최종 관문은 현재 일반 진행에서 비활성 |

## 배치 방법

낱장의 파일명과 atlas.json의 sprites 키는 같다. PNG에서 직접 꺼낼 때 rect는 좌상단부터 잰 픽셀 좌표다. WebP는 같은 사각형으로 잘라 둔 그림이다.

- 모서리 corner의 보석 중심을 패널 꼭짓점에 둔다. 좌상단부터 시계 방향으로 0°, 90°, 180°, 270°를 준다. rail은 시작점, wing은 날개 뿌리, pointer-danger는 뒤쪽 보석을 고정한다. chevron과 pointer는 가운데를 고정하며 오른쪽이 0°다.
- Canvas에서는 먼저 화면상의 접점으로 translate한 다음 rotate하고, 이미지를 (-pivotX × 표시폭, -pivotY × 표시높이)에 그린다. CSS에서는 같은 비율을 transform-origin으로 쓰고 접점과 원점이 먼저 일치하도록 배치한다.
- 버튼·패널은 slice에 지정한 상·우·하·좌 원본 픽셀을 보존한다. 버튼을 누르거나 잠겼을 때는 같은 그림의 밝기·채도를 조정하고, 선택 탭에는 tab-selected를 쓴다. 액션 링·초상화 틀·장비 틀은 가운데가 투명하다. 이 세 그림은 종횡비를 유지하고, 자유 비율의 테두리는 corner와 rail로 조립한다.
- 게이지에는 meter-track 위에 같은 크기의 색상 막대를 놓고, 현재 비율만큼 왼쪽부터 잘라 보인다. 0%는 빈 트랙만 보인다. 글자·점수·아이콘 개수는 게임이 그린다.

이 디렉터리는 연결 전의 아트 소스다. 시트와 낱장을 동시에 로딩할 필요는 없다.
