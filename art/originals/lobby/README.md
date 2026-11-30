# 메인 정원 및 UI 아트

2026-11-30, Codex. 승인된 메인 시안의 **로고를 제외한** 배경·버튼·아이콘 적용.

- `garden.png`: image_gen으로 시안에서 캐릭터·로고·UI를 제거하고 복원한 메인 전용 배경. 생성 원본 `exec-44b6694e-dd7c-4ba7-a0cf-abc0d303b6dd.png`.
- 버튼/아이콘: image_gen으로 제작한 시트를 투명 배경으로 정리한 뒤 분리. 최종 시트는 `art/sources/lobby/ui-sheet.png` (`exec-84b38242-1418-498b-a2f5-d16e47e83f51.png`). 자르기 좌표는 `regions.json`, 재현은 `slice.py`.
- `launch`, `stage`, `menu`: 글자 없는 9분할 프레임. 한국어 제목, 스테이지명, 숫자는 기존 HTML/게임 데이터로 표시한다.
- `coin`, `character`, `summon`, `settings`: 메인 전용 아이콘. 전투 재화와 필살기 등 인플레이 이미지는 그대로다.
- 시안의 새 로고·왕관 장식은 제작/적용하지 않았다. 기존 텍스트 제목과 왕관 기호는 유지한다.
- 캐릭터는 기존 `characters/pungun-portrait.webp`를 재사용하고, 메인에서만 하단 마스크를 해제한다. 전투 스프라이트·크기·판정은 변경하지 않는다.

원본 PNG → `tools/convert-webp.py` → 런타임 WebP. 배경 0.75배, UI 부품 0.5배.
새 파일의 원본 크기 기준값은 `art/sources/lobby/register-baseline.py`로 등록한다.
UI 범위는 `src/styles/lobby-art.css`의 `#intro`에 한정한다.
