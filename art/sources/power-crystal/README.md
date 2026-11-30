# 권능 결정체 — 그림 인계

2026-11-30, `docs/codex-art-handoff.md` 9장 대응. 이미지 모델로 생성한 원본은 `generated.png`다. 기존 기술 아이콘과 현재 고딕 전투 화면을 참조했다. 코드로 그림을 만들거나 영상 모델을 사용하지 않았다. `prepare.py`는 자르기·중심 정렬·축소·무손실 WebP 변환과 기준 데이터 등록만 한다.

| 파일 (PNG / WebP 동일 이름) | 배열·크기 | 표시 제안 |
| --- | --- | --- |
| `power-crystal/aura-loop` | 1024×256, 가로 4칸, 칸당 256×256 | 적 중심에 120×120, 적 뒤, source-over |
| `power-crystal/crystal` | 128×128, 단일 프레임 | 머리 위 32×32 (결정 본체 높이 약 28px) |
| `power-crystal/hud-icon` | 256×256, 단일 프레임 | 기존 HUD 아이콘 칸 그대로, 금테 포함 |

기운은 왼쪽부터 약함 → 상승 → 정점 → 하강, 4fps로 반복한다. 모든 칸의 기준점은 `(128,128)`이다. 화면 흔들림이나 적 크기 변경은 필요 없다. reduced motion에서는 첫 칸을 고정한다. 결정은 회전 시트가 아닌 정지 그림이다. 작은 크기에서 결정이 사라지는 가로 압축 회전은 피한다.

선택 요청인 처치 후 흡수 연출에는 같은 `crystal`을 이동 입자로 재사용할 수 있다. 별도 흡수 애니메이션 시트는 제작하지 않았다. 지급/선택 시점을 지연시키지 않는 연결은 Claude가 맡는다.

현재는 **그림 납품, 게임 미연결** 상태다. 분업에 따라 `src/render/crystal-art.ts`와 HUD는 수정하지 않았다. 이전 코드 원/마름모와 기본 아이콘을 이 파일들로 교체하는 일이 남았다. 8장의 권능 기술 아이콘 넷은 이 작업에 포함되지 않는다.

## 변환

`python art/sources/power-crystal/prepare.py` 다음 `npm run build`와 `python tools/convert-webp.py`를 실행한다. 미연결 리소스는 변환 도구 정책상 원본 크기를 유지하며 `mobile-image-profile.json`에는 빌드에 포함된 파일만 등록할 수 있다. 연결 시 다음 결정을 추가하고 다시 빌드·변환한다.

- `power-crystal/aura-loop.webp`: scale 1, grid `[4,1]` — 120px 표시의 약 2배 해상도.
- `power-crystal/crystal.webp`: scale 1, grid `[1,1]` — HUD 이외 흡수 연출 재사용 가능.
- `power-crystal/hud-icon.webp`: scale 0.5, grid `[1,1]` — 128px로 HUD/카드 겸용.

최종 합성 미리보기는 게임 크기 검토용이며 실제 연결 완료를 뜻하지 않는다.
