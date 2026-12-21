# 근무 종료 · 담당 D

- 와이어프레임: https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_End1
- 본보기 코드: `src/screens/precheck/precheck.js`
- 이 폴더 밖은 고치지 않아요. 공통 함수가 더 필요하면 이슈 "공통 파일 변경 요청"으로 A에게 요청해요.

## 지금 상태 (뼈대)
1/4 끝난 시각 → 2/4 휴게(정상·지연·누락) → 3/4 지금 졸림(근무 전과 같은 5단계) → 4/4 다음 근무 확인 → 수면 추천. `addReport()`로 저장하고 근무의 `actualEnd`도 적어요.

## 완료 기준
- "더 늦게" 대신 시각 직접 고르기
- 휴게 "늦게"일 때 몇 분 늦었는지 (관리자 앱의 지연 분)
- 늦게 끝난 시각이 오늘 탭 계획(getDayPlan)에도 반영되는지 확인

## 확인 방법
`python3 -m http.server 8000` → `http://localhost:8000/#shiftend` 를 열고 처음부터 끝까지 눌러 보기. 콘솔 오류 0개.
