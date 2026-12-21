# Claude 작업 지침

이 파일은 Claude(또는 다른 AI 도구)가 이 저장소에서 작업할 때 따르는 규칙이에요.
팀원이 Claude에게 일을 맡길 때도 이 규칙이 적용돼요. 사람도 같은 규칙을 지켜요.

## 1. 먼저 물어볼 것
작업을 시작하기 전에, 요청한 사람이 **어느 역할(A·B·C·D·E)** 인지 모르면 먼저 물어보세요.
역할마다 고칠 수 있는 폴더가 정해져 있어요.

| 역할 | 고칠 수 있는 곳 |
|---|---|
| A 공통 | `index.html`, `src/app.js`, `src/core/` (notify.js 제외), `src/ui/`, `src/data/`, `src/screens/routes.js` |
| B 체크 | `src/screens/precheck/`, `src/screens/midcheck/`, `src/screens/sleep/` |
| C 오늘·설정 | `src/screens/today/`, `src/screens/settings/`, `src/core/notify.js` |
| D 근무표·종료 | `src/screens/roster/`, `src/screens/shiftend/`, `src/screens/correction/` |
| E 주간·관리자 | `src/screens/week/`, `admin/` |
| 모두 | `docs/`, 자기 폴더의 `README.md` |

## 2. 지켜야 할 규칙
1. **담당 폴더 밖의 파일은 고치지 마세요.** 공통 파일을 바꿔야 할 것 같으면 코드를 고치지 말고, 무엇을 왜 바꿔야 하는지 설명만 하세요. 사람이 A 담당에게 이슈로 요청해요.
2. **한 화면에 질문 하나.** 질문 화면은 `src/ui/funnel.js`의 `renderQuestion()`으로, 결과 화면은 `renderResult()`로 만드세요. 본보기는 `src/screens/precheck/precheck.js`예요.
3. **근무자 화면에는 정보를 많이 넣지 마세요.** 결과는 색 하나 + 한 줄 + 버튼 하나. 근거와 숫자는 "왜?" 시트 안에만 넣어요. 자세한 규칙은 `docs/design-rules.md`.
4. **색과 크기는 `src/ui/tokens.css`의 변수만** 쓰세요. 새 색을 직접 적지 마세요.
5. **데이터는 `src/core/store.js` 함수로만** 읽고 쓰세요. `localStorage`를 직접 쓰지 마세요. 데이터 모양은 `docs/data-contract.md`를 따르세요.
6. **시간 계산은 `src/core/time.js`** 를 쓰세요. 자정을 넘기는 근무와 수면을 꼭 고려하세요.
7. **새 라이브러리, 빌드 도구, 프레임워크를 추가하지 마세요.** 순수 HTML·CSS·JavaScript(ES 모듈)만 써요.
8. 문구는 해요체로 짧게 (`docs/wording.md`). 건강 관련 문구에는 의료 상담이 아니라는 점을 지켜요. 진단처럼 들리는 표현은 쓰지 마세요.
9. 이모지 아이콘 대신 `src/ui/icons.js`의 선 아이콘을 쓰세요. 다른 앱의 그림·로고·이름을 가져오지 마세요.
10. 실제 사람의 이름, 건강 정보, 회사 내부 자료를 코드나 샘플 데이터에 넣지 마세요.

## 3. 작업 순서
1. 관련 문서와 본보기 파일을 먼저 읽어요: `docs/flow.md`, 담당 폴더 `README.md`, `precheck.js`.
2. 작은 단위로 고쳐요. 한 번에 화면 하나, 기능 하나.
3. 고친 뒤 `python3 -m http.server 8000`으로 띄워서 흐름을 직접 눌러 보고, 브라우저 콘솔에 오류가 없는지 확인해요.
4. 무엇을 바꿨는지, 어떻게 확인했는지 짧게 정리해서 알려 주세요. 사람이 그 내용으로 커밋하고 PR을 올려요.
5. `git push`, PR 생성, `main` 브랜치에 직접 커밋은 사람이 요청할 때만 해요.

## 4. 자주 하는 실수
- 공통 CSS(`components.css`)에 자기 화면 전용 스타일 추가 → 자기 폴더에 `*.css`를 만들고 `loadStyle()`로 불러요.
- `routes.js`에 주소 추가 → 이미 모든 화면이 등록돼 있어요(`#sleep`, `#week` 포함). 필요하면 A에게 요청해요.
- 판정 기준 숫자를 화면 파일에 직접 적기 → `src/core/fatigue.js`의 `RULES`만 써요.
