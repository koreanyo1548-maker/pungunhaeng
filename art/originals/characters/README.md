# 캐릭터 그림

캐릭터 한 명의 그림을 여기에 PNG로 넣으면 자동으로 등록된다(`assets/manifest.ts`). 이름은 `characters/<파일 이름>`이 된다.

- 달리기·비행 프레임: 가로로 4칸이 이어진 그림 한 장. 예: `ilgeom-run.png` → `frames: { sheet: 'characters/ilgeom-run' }`
- 초상: 그림 한 장. 예: `ilgeom.png` → `portrait: { sheet: 'characters/ilgeom' }`

- 모르나(2026-12-11): `morna-portrait`(초상), `morna-hover`(후방 부유 4칸, 루미나 `slime-battle/hero-hover`와 같은 272px 칸), `morna-cutin`(필살기 컷인, `art.cutin`), `morna-victory`(승리 화면, `art.victory`). 원본 인계는 `art/sources/morna/hero/`(Codex). 기술 표식 시안 `morna-skill-icon`은 아직 쓰지 않는다.
- 골디나(2026-12-12): `yeoncheong-hover`(후방 부유 4칸, 272px 칸. 사용자가 준 뒷모습 시트의 검은 배경을 지워 맞춤), `yeoncheong-portrait`(초상, 사용자가 준 설정화에서 인물만 오려 냄). 컷인·승리 화면은 초상을 쓴다. `yeoncheong-shot`(기본 공격 동전, 사용자가 준 별 없는 판의 3번째를 배경 지우고 위로 세움, 동전 가운데가 그림 한가운데).

여러 캐릭터가 한 장에 모인 그림(기존 `hero-run.png` 같은 것)을 쓰려면 `core/assets.ts`의 `SHEET_GRIDS`에 칸 수를 적고, 캐릭터 데이터에 `col`, `row`를 적는다. 자세한 순서는 `docs/adding-characters.md`.
