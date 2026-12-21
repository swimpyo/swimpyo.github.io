# 데이터 약속

모든 화면이 같은 모양의 데이터를 써요. **이 모양을 바꾸려면 이슈로 먼저 합의**하고 A가 고쳐요.
저장은 브라우저 localStorage 한 곳(`condition-coach:v1`)에, `src/core/store.js`를 통해서만 해요.

## 저장되는 데이터
```js
{
  shifts: [ { date: '2026-12-22', start: '21:00', end: '06:00', type: 'N', actualEnd?: '2026-12-23T06:40', delayMin?: 70, extendMin?: 60 } ],
  //   type: 'D' | 'E' | 'N' | 'OFF'   end 가 start 보다 이르면 다음 날
  //   delayMin: 입항 지연 (시작·끝을 함께 미뤄요), extendMin: 작업 연장 (끝만 미뤄요). shiftRange()가 반영해요 (adjustShift)
  sleeps: [ { start: '2026-12-22T07:40', end: '2026-12-22T12:40', nap: false } ],
  checks: [ { at: '2026-12-22T20:05', kind: 'pre' | 'mid', level: 'green' | 'yellow' | 'red', answers: {...} } ],
  //   pre answers: { sleepHours, sleepiness, body: { dizzy: boolean, items: { legs|heavy|cold|eyes|focus|nausea: 0|1|2 } } }
  reports: [ { date: '2026-12-22', endAt: '2026-12-23T06:30', overtimeMin: 30, rest: '정상' | '지연' | '누락', restDelay: 0,
               sleepinessBefore: 3, sleepinessAfter: 5 } ],          // 근무 종료 기록 (date = 근무 시작일)
  requests: [ { id, date: '2026-12-22', field: 'end' | 'intensity' | 'rest', value, reason, status: '대기', at } ], // 근태 정정 요청
  care: [ { at: '2026-12-22T08:10', kind: 'light' | 'screen' | 'sleep' | 'nap' | 'caffeine' | 'coffee' | 'sun', title, answer: 'done' | 'skip' } ], // 관리 알림 응답 (addCare)
  profile: { prepMin: 60, commuteMin: 30, windDownMin: 60, baselineMs: 285 },
  settings: { cards: { sleep: true, light: true, caffeine: true, nap: true }, maxPushPerDay: 8, share: null | true | false }  // share: 익명 집계 참여
}
```

## 공통 함수
| 파일 | 함수 | 하는 일 |
|---|---|---|
| core/store.js | `load()`, `update(fn)`, `addShift()`, `addSleep()`, `addCheck()`, `addReport()`, `addRequest()`, `addCare()`, `adjustShift(date, {delayMin, extendMin})`, `setSettings()` | 읽기·쓰기 (`addSleep`은 겹치는 기록을 새 기록으로 바꿔요) |
| core/time.js | `shiftRange(shift)` | 근무의 실제 시작·끝 (자정 넘김 처리) |
| | `fmtTime(date)`, `fmtDay(date)` | 화면 표기 |
| core/selectors.js | `nextShift()`, `lastShift()`, `sleepSinceLastShift()`, `consecutiveNights()`, `restBefore()` | 자주 쓰는 값 |
| | `lastStarted()`, `preCheckFor(state, shift)` | 근무 종료 기록용: 진행 중이거나 막 끝난 근무, 그 근무의 근무 전 체크 |
| | `recentDays(state, 7)` → `[{date, hours, napHours, sleeps, shift, level, checks}]` | 주간 탭·관리자용 하루 요약 (수면은 깬 날에 넣어요) |
| core/fatigue.js | `getPreFatigue(input)` → `{level, reasons}` | 근무 전 판정 |
| | `getMidFatigue({sleepiness, avgMs, misses, baselineMs})` → `{level, reasons}` | 근무 중 판정 (모두 놓치면 avgMs 는 null) |
| | `getWeekWarning(days)` → `{level, text}` | 주간 탭 경고 한 줄 |
| core/plan.js | `getDayPlan(nextShift, lastEnd, profile)` → 카드 목록 | 다음 근무에서 거꾸로 계산한 하루 계획 |
| core/notify.js | `toNotifications(cards, settings)`, `scheduleInApp(list)` | 알림 (수면 중 제외, 하루 최대 수) |
| ui/funnel.js | `renderQuestion()`, `renderResult()`, `openSheet()`, `loadStyle()` | 화면 틀 |
| core/router.js | `go('/today')`, `go('/sleep?next=precheck')`, `query()` | 화면 이동, 주소 뒤 값 읽기 |

## 관리자 앱(쉼표 비즈)과 맞춘 값
관리자 앱: https://github.com/ionholic/team7-hackathon/tree/feature/swimpyo-biz/apps/biz

| 근무자 앱 | 관리자 앱 | 비고 |
|---|---|---|
| `reports[].rest` 정상·지연·누락 | 휴게 정상·지연·누락 | 같은 글자 그대로 |
| `sleepinessBefore` / `sleepinessAfter` (1~5) | 피로 전후 응답, "2점 이상 상승" | 근무 전 체크와 근무 종료가 같은 척도(`src/data/scales.js`)를 써야 해요 |
| `requests[]` 끝난 시각·작업 강도·휴게 | 정정 요청 (실작업 시간·실제 강도) | 관리자가 승인·반려 |
| `settings.share` | 집계 참여자 수 (10명 미만이면 비공개) | 동의한 사람만 집계에 보태요 |

두 앱은 아직 연결돼 있지 않아요(서버 없음). 수면 기록, 몸 상태, 반응속도는 동의해도 보내지 않아요.

## 판정 기준 (core/fatigue.js 의 RULES)
| 신호 | 주의 | 위험 |
|---|---|---|
| 직전 근무 후 수면 | 7시간 미만 | 5시간 미만 |
| 졸림 (근무 전 5단계) | 4 졸려요 | 5 많이 졸려요 |
| 몸 불편 | 있음 | |
| 근무 사이 휴식 | 11시간 미만 | |
| 연속 야간 | 3일 이상 | |
| 반응속도 (평소 대비) | +50ms 이상 | +100ms 이상 |
| 반응속도 놓침 (5번 중, 1.5초 넘김) | 2번 이상 | |
| 졸림 (근무 중 3단계) | 조금 졸려요 | 많이 졸려요 |
| 최근 7일 중 7시간 못 잔 날 (주간 경고) | 3일 이상 | |

7시간 권장은 공개된 성인 수면 권고를, 11시간은 근무일 사이 최소 휴식 기준을 참고했어요. 나머지 경계값은 팀이 정한 값이에요. 발표 전에 출처 원문을 확인해서 이 표에 링크를 달아 주세요.

## 하루 계획 계산 (core/plan.js)
- 퇴근길 빛 줄이기: 실제 퇴근 ~ +90분
- 본수면: 퇴근 + 이동 + 70분에 시작, 7시간 30분 (다음 근무 준비 전까지로 자름)
- 근무 전 낮잠(N 근무만): 출근 90분 전에 끝나는 1시간
- 근무 전 체크: 출근 1시간 전
- 카페인 마감: 근무 후 잠들 시각의 6시간 전
