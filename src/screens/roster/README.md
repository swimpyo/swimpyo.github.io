# 근무표 · 담당 D

- 와이어프레임: https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Roster
- 본보기 코드: `src/screens/precheck/precheck.js`
- 이 폴더 밖은 고치지 않아요. 공통 함수가 더 필요하면 이슈 "공통 파일 변경 요청"으로 A에게 요청해요.

## 현재 상태
달력 + 입력 막대(주·야·휴) + 월 선택 + 월 통계가 구현돼 있어요. 저장 값은 D·N·OFF 이고 화면 글자만 주·야·휴예요(예전 데이터의 E 는 '저'로 보여요).

## 완료 기준
한 달 달력 + 아래 주·야·휴 버튼. 날짜를 고르고 근무를 누르면 저장하고 다음 날로 넘어가요. 자정을 넘기는 N 근무도 올바르게 저장돼야 해요.

## 확인 방법
`python3 -m http.server 8000` → `http://localhost:8000/#roster` 를 열고 처음부터 끝까지 눌러 보기. 콘솔 오류 0개.
