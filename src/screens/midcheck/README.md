# 근무 중 체크 · 담당 B

- 와이어프레임: https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Mid1
- 본보기 코드: `src/screens/precheck/precheck.js`
- 이 폴더 밖은 고치지 않아요. 공통 함수가 더 필요하면 이슈 "공통 파일 변경 요청"으로 A에게 요청해요.

## 지금 상태
1) 졸림 3단계 → 2) 반응속도 5번 → 3) 결과(색 + 한 줄 + 확인, 숫자는 "왜?" 시트). '나중에'나 중간에 닫으면 기록이 남지 않아요.

반응속도 (`reaction.js`)
- 큰 판을 누르면 시작 → 1~3초 뒤 초록(`--go`) → 누른 시간(ms)
- 초록 전에 누르면 "조금 빨랐어요"로 그 회차를 다시 해요
- 1.5초 안에 못 누르면 놓친 것으로 세요
- `pointerdown`으로 재서 클릭보다 정확해요. 키보드는 스페이스·엔터
- 화면을 떠나면 `stop()`으로 타이머를 정리해요 (midcheck 가 router 에 정리 함수를 돌려줘요)

판정 `getMidFatigue({ sleepiness, avgMs, misses, baselineMs })`, 저장 `addCheck({ kind:'mid', answers:{ sleepiness, avgMs, misses, times } })`.

## 완료 기준 (남은 것)
- 평소 반응속도(`profile.baselineMs`)를 처음 몇 번의 기록으로 내 값에 맞추기 (지금은 285ms 고정)
- 알림을 누르면 바로 이 화면으로 (C와 맞추기)

## 확인 방법
`python3 -m http.server 8000` → `http://localhost:8000/#midcheck` 를 열고 처음부터 끝까지 눌러 보기. 콘솔 오류 0개.
