# 쉼표 (swimpyo)

교대·야간 근무자의 컨디션 코치. 근무자용 앱이에요.

관리자 앱 [쉼표 비즈](https://github.com/ionholic/team7-hackathon/tree/feature/swimpyo-biz/apps/biz)와 짝을 이루는 근무자용 앱이에요. 로고와 색(민트 쉼표, 남색)을 같이 써요.

교대·야간 근무자가 **근무 전에 스스로 컨디션을 챙기고**, 회사는 **피로로 인한 사고를 미리 막도록** 돕는 모바일 웹 앱입니다.

- 근무 전 체크 → 근무 중 체크 → 근무 종료 후 다음 근무 확인 → 근무 외 시간 관리(수면·빛·카페인 알림)를 하나의 흐름으로 이어요.
- 근무자 화면은 **한 화면에 질문 하나**만 보여 줘요. 대부분 세 번만 누르면 끝나요.

## 바로 실행하기

설치할 것이 없어요. 폴더에서 아래 명령 하나면 됩니다.

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기 (개발자 도구에서 모바일 화면으로 보기)
```

VS Code를 쓰면 **Live Server** 확장으로 `index.html`을 열어도 됩니다.
처음 열면 샘플 데이터(최근 열흘 남짓 근무·수면·체크 기록, 오늘 밤 연속 야간 4일째인 근무자)가 자동으로 들어가요. 예전 샘플이 들어 있던 브라우저는 **오늘 탭 톱니바퀴 → 설정 → 샘플 데이터 다시 넣기**를 한 번 눌러 주세요.

## 문서

| 문서 | 내용 |
|---|---|
| [docs/collaboration-guide.md](docs/collaboration-guide.md) | **팀원 공동개발 가이드 (가장 먼저 읽기)** |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 브랜치, 커밋, PR 규칙 요약 |
| [CLAUDE.md](CLAUDE.md) | Claude로 개발할 때 Claude가 지키는 규칙 |
| [docs/flow.md](docs/flow.md) | 화면 흐름과 와이어프레임 링크 |
| [docs/design-rules.md](docs/design-rules.md) | 디자인 규칙 (한 화면 한 문항) |
| [docs/data-contract.md](docs/data-contract.md) | 데이터 모양, 공통 함수, 판정 기준 |
| [docs/wording.md](docs/wording.md) | 문구 말투, 의료 면책 문구 |

와이어프레임: https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi (캔버스의 "근무자 앱 v2 (한 문항씩)" 페이지)

## 폴더 구조와 담당

```
index.html              앱 껍데기                          A
src/
  app.js                시작점                             A
  core/                 저장·시간·판정·계획·알림 로직       A (notify.js 는 C)
  ui/                   색·부품·한 문항 도우미·탭           A
  data/sample.js        샘플 데이터                        A
  screens/
    routes.js           화면 주소표 (이미 다 등록됨)        A
    precheck/           근무 전 체크  ★본보기              B
    midcheck/           근무 중 체크 + 반응속도             B
    sleep/              수면 입력 (몇 시에 잤어요?)         B
    today/              오늘 탭, 전체 계획                  C
    settings/           받을 카드, 알림 설정 (톱니바퀴)      C
    shiftend/           근무 종료 → 다음 근무 → 수면 추천    D
    correction/         근태 정정 요청                      D
    roster/             근무표 (D·N·OFF 입력)               D
    week/               주간 탭 (수면 막대 + 경고 한 줄)     E
admin/                  (선택) 회사 현황판 · 발표용          E
docs/                   문서                               모두
```

**자기 폴더만 고치는 것**이 이 프로젝트의 가장 중요한 규칙이에요. 그래야 동시에 작업해도 충돌이 나지 않아요.

## 진행 상황

| 화면 | 담당 | 상태 |
|---|---|---|
하단 탭은 **오늘 / 주간 / 근무표** 3개예요. 설정은 오늘 탭 오른쪽 위 톱니바퀴로 들어가요. 우선순위는 [docs/flow.md](docs/flow.md#변경-우선순위-해커톤-완성-기준-순)를 보세요.

| 화면 | 담당 | 상태 |
|---|---|---|
| 근무 전 체크 | B | ✅ 본보기 완성 (기록 없으면 수면 입력으로) |
| 수면 입력 | B | 🟡 뼈대 |
| 주간 탭 | E | 🟡 뼈대 |
| 오늘 탭 | C | 🟡 기본 동작 (상태 기반으로 바꿀 예정) |
| 전체 계획 | C | 🟡 기본 동작 |
| 근무 중 체크 | B | 🟡 반응속도까지 동작 (평소 값 맞추기 남음) |
| 근무 종료 → 수면 추천 | D | 🟡 뼈대 (휴게·전후 졸림 기록) |
| 근태 정정 요청 | D | 🟡 뼈대 |
| 근무표 | D | 🟡 기본 동작 |
| 설정 | C | 🟡 집계 참여 동의만 |
| 회사 현황판 | E | ⬜ 선택 (발표용) |

> 이 앱의 안내는 공개된 수면 건강 자료를 바탕으로 한 일반 정보이며, 의료 상담이나 진단을 대신하지 않습니다.
