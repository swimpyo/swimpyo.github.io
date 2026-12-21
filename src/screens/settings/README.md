# 설정 · 담당 C

- 와이어프레임: https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Settings
- 본보기 코드: `src/screens/precheck/precheck.js`
- 이 폴더 밖은 고치지 않아요. 공통 함수가 더 필요하면 이슈 "공통 파일 변경 요청"으로 A에게 요청해요.

## 완료 기준
카드 4종 스위치(setSettings), 근무 전·근무 중 체크는 '항상 켜짐' 표시만, 알림 권한 요청, 하루 최대 알림 수. 개발용 바로가기는 발표 전까지 남겨 둬요.

## 확인 방법
`python3 -m http.server 8000` → `http://localhost:8000/#settings` 를 열고 처음부터 끝까지 눌러 보기. 콘솔 오류 0개.
