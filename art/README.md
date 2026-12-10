# 원본 리소스

`originals/`는 기존 `src/assets/images/`의 원본 PNG 및 제작 문서 백업입니다.
최초 분리 시 Git blob을 그대로 재사용하여 이미지 바이트를 변경하지 않았습니다.

- 수정·재작업: 이 폴더의 PNG 사용
- 게임 로딩: `src/assets/images/**/*.webp` 사용
- 변환: `python -m pip install -r tools/requirements-assets.txt` 후 `npm run build`, `python tools/convert-webp.py`
- 검증: 변환 후 `npm run build`, `python tools/convert-webp.py --check`
- 원본과 변환 파일을 함께 커밋합니다. 변환기는 원본 파일을 덮어쓰지 않습니다.
- 개발/배포 명령은 기존 `npm run dev`, `npm run build`, `npm run build:single` 그대로입니다.

## 보관한 그림

게임에서 더는 쓰지 않지만 지우지 않고 둔 그림입니다.

- `originals/bosses.png` 첫 줄(옛 녹림 채주, 약탈왕 고르막): 2026-12-10 S1·S4 보스가 안식의 모르나(`originals/bosses/morna.png`)로 바뀌어 게임에서 잘라 쓰지 않습니다. 같은 시트의 둘째 줄(강철 고행자 발도르)과 셋째 줄(진홍 여제 베스페린)은 계속 쓰므로 파일은 그대로 둡니다.
