# 화면 흐름

와이어프레임 캔버스: https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi
→ "근무자 앱 v2 (한 문항씩)" 페이지. 아래 링크를 누르면 해당 화면으로 바로 가요.

```
근무 종료 ─▶ 다음 근무 확인 ─▶ 수면 추천 (오늘 계획: 빛·수면·낮잠·카페인 카드와 알림)
    ▲                                               │
    │                                               ▼
근무 중 체크 (휴식 시간) ◀── 근무 시작 ◀── 근무 전 체크 (출근 1시간 전) ◀── 수면 입력 (일어난 뒤)
```

## 원칙
1. **오늘 탭은 "지금 할 일 하나"** 를 보여 줘요. 카드를 넘겨 찾게 하지 않아요.
2. **모든 퍼널은 결과가 오늘 탭에 반영되는 것으로 끝나요.** (체크를 끝내면 오늘 탭에 완료와 결과 색이 보여요)
3. **입력 → 주간 그래프·경고 → 수면 추천**이 한 번에 이어져요. (과제 완성 기준 1·2·3)

## 앱 구조
```
하단 탭: 오늘 / 주간 / 근무표        설정은 오늘 탭 오른쪽 위 톱니바퀴

[오늘]  시간과 상태에 따라 주인공 카드가 바뀜 (아래 표)
[주간]  막대 7개(잔 시간) + 7시간 선 + 체크 결과 점, 맨 위 경고 한 줄. 요일을 누르면 그날 상세 시트
[근무표] 달력 + 주·야·휴 입력
```

### 오늘 탭: 상태별 주인공 카드 (만들 것 · C)
| 상태 | 카드 | 누르면 |
|---|---|---|
| 아침에 일어난 뒤 (수면 기록 없음) | 몇 시에 잤어요? | `#sleep` |
| 근무 시작 전 | 근무 전 체크 (완료하면 ✓ + 결과 색) | `#precheck` |
| 근무 중 | 근무 중 체크 (알림을 누르면 바로 여기로) | `#midcheck` |
| 근무 끝난 뒤 | 몇 시에 끝났어요? | `#shiftend` → 다음 근무 확인 → "오늘 23시에 자면 7시간이에요" |
| 쉬는 시간 | 빛 차단 / 카페인 / 수면 시각 | 카드 |

### 주소표 (`src/screens/routes.js`)
| 주소 | 화면 | 하단 탭 | 담당 |
|---|---|---|---|
| `#today` | 오늘 | 오늘 | C |
| `#plan` | 전체 계획 | 오늘 | C |
| `#settings` | 설정 (톱니바퀴) | 숨김 | C |
| `#precheck` | 근무 전 체크 | 숨김 | B |
| `#midcheck` | 근무 중 체크 | 숨김 | B |
| `#sleep` | 수면 입력 · `?next=precheck` 면 저장 뒤 체크로 | 숨김 | B |
| `#shiftend` | 근무 종료 (끝난 시각 → 휴게 → 졸림 → 다음 근무 → 수면 추천) | 숨김 | D |
| `#correction` | 근태 정정 요청 · `?date=YYYY-MM-DD` | 숨김 | D |
| `#roster` | 근무표 | 근무표 | D |
| `#week` | 주간 | 주간 | E |

주소 뒤 값은 `go('/sleep?next=precheck')` 로 넘기고 `query()` (`core/router.js`) 로 읽어요.

## 변경 우선순위 (해커톤 완성 기준 순)
| 순위 | 변경 | 담당 | 상태 |
|---|---|---|---|
| 1 | 수면 입력 한 문항(`#sleep`). 근무 전 체크에서 기록이 없으면 여기로 | B | 🟡 뼈대 |
| 2 | 주간 탭: 막대 그래프 + 경고 한 줄 | E | 🟡 뼈대 |
| 3 | 근무 종료 → 수면 추천 완료 화면을 오늘 탭에서 들어가게 연결 | D, C | 🟡 뼈대 (오늘 탭 "근무 마쳤어요?") |
| 4 | 근무표 입력 (D·N·OFF 탭 한 번) | D | 🟡 기본 동작 |
| 5 | 오늘 탭을 상태 기반으로, 체크 완료 표시 | C | ⬜ |
| 6 | 근무 중 반응속도 테스트, 알림 → 체크 직행 | B, C | ⬜ |
| 7 | 관리자 전달 (아래 참고) | E | 🟡 동의 화면·정정 요청 뼈대 |

## 빨강 결과와 관리자 전달
- 근무자 앱은 판정 색을 **어디에도 보내지 않아요.** 데이터는 이 브라우저에만 저장돼요. 결과 문구도 "전달됐어요"라고 쓰지 않아요.
- 관리자 앱은 [쉼표 비즈](https://github.com/ionholic/team7-hackathon/tree/feature/swimpyo-biz/apps/biz)예요. 근무자 앱은 그 앱이 쓰는 값(휴게 정상·지연·누락, 전후 졸림, 정정 요청)을 같은 모양으로 남겨요. 두 앱은 아직 연결돼 있지 않아요.
- 설정의 "회사 집계 참여"에서 보태는 것(전후 졸림 변화, 휴게, 끝난 시각)과 보내지 않는 것(수면, 몸 상태, 반응속도)을 보여 주고 동의를 받아요.
- 실제 서비스에서는 무엇을 보내는지(색만인지, 상세인지)를 근무자에게 보여 주고 **동의를 받은 뒤 전달**하는 단계가 필요해요. 개인정보 관련 법적 요건은 확인하지 않았어요. 실제 적용 전에 확인해요.

## 1. 근무 전 체크 · `#precheck` · B
| 단계 | 질문 | 입력 | 와이어프레임 |
|---|---|---|---|
| 1/3 | 오늘 N시간 잤네요. 맞나요? (기록이 없으면 → `#sleep?next=precheck`) | [맞아요] / 고칠게요 | [W_Pre1](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Pre1) |
| 2/3 | 지금 얼마나 졸려요? | 5개 중 하나 (누르면 다음) | [W_Pre2](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Pre2) |
| 3/3 | 몸은 괜찮아요? | 2개 중 하나 | [W_Pre3](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Pre3) |
| 결과 | 색 하나 + 한 줄 | [확인], 왜 주의인가요? → 시트 | [W_PreResult](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_PreResult), [W_Why](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Why) |

## 2. 근무 중 체크 · `#midcheck` · B
| 단계 | 내용 | 와이어프레임 |
|---|---|---|
| 알림 | 회사가 정한 휴식 시간에만 와요 | [W_MidPush](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_MidPush) |
| 1/2 | 지금 얼마나 졸려요? (3개) · 작업 중이라 나중에 | [W_Mid1](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Mid1) |
| 2/2 | 반응속도 5회 (초록이 되면 누르기 · 빨리 누르면 그 회차 다시 · 1.5초 넘으면 놓침) | [W_Mid2](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Mid2) |
| 결과 | 색 하나 + 한 줄 + 행동 하나 | [W_MidResult](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_MidResult) |

## 3. 근무 종료 · `#shiftend` · D
오늘 탭에서 근무가 끝날 무렵 "근무 마쳤어요?" 한 줄로 들어와요. 관리자 앱의 휴게·전후 피로 집계에 맞춘 값을 남겨요.

| 단계 | 내용 | 와이어프레임 |
|---|---|---|
| 1/4 | 몇 시에 끝났어요? (제시간/30분/1시간/더 늦게) | [W_End1](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_End1) |
| 2/4 | 휴게 시간에 쉬었어요? (제때/늦게/못 쉬었어요 = 정상·지연·누락) | |
| 3/4 | 지금 얼마나 졸려요? (근무 전 체크와 같은 5단계) | |
| 4/4 | 다음 근무는 ○○ 맞나요? | [W_End2](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_End2) |
| 완료 | "오전 8:10에 자면 7.5시간 잘 수 있어요" + 오늘 계획은 시트에 | [W_EndDone](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_EndDone) |

## 3-1. 근태 정정 요청 · `#correction` · D
주간 탭 요일 시트의 "기록 정정 요청"에서 들어와요. 1/3 어떤 기록(끝난 시각·작업 강도·휴게) → 2/3 맞는 값 → 3/3 이유 → 저장. 요일 시트에 "대기"로 보여요.

## 4. 근무 외 관리 · `#today` · C
| 화면 | 내용 | 와이어프레임 |
|---|---|---|
| 오늘 탭 | 지금은 카드 한 장씩 넘겨 보기 (체크·빛·수면·낮잠·카페인·근무). 위 "상태별 주인공 카드"로 바꿀 예정. 오른쪽 위 달력 = 전체 계획, 톱니바퀴 = 설정 | [W_Today](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Today), [W_CardLight](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_CardLight), [W_CardSleep](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_CardSleep), [W_CardCaffeine](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_CardCaffeine) |
| 전체 계획 | 날짜별 한 줄 목록 | [W_Plan](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Plan) |
| 설정 | 받을 카드 켜고 끄기, **회사 집계 참여 동의** (보태는 것·보내지 않는 것을 먼저 보여 주고 고르기). 오늘 탭 톱니바퀴로 들어가요 | [W_Settings](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Settings) |

## 5. 근무표 · `#roster` · D
| 화면 | 내용 | 와이어프레임 |
|---|---|---|
| 근무표 | 달력 + D·E·N·OFF 버튼 | [W_Roster](https://claude.ai/artifact/7uG9736KuE3zFmk9Aeg7Xi#artboard-W_Roster) |

## 6. 수면 입력 · `#sleep` · B
| 단계 | 내용 |
|---|---|
| 1/1 | 몇 시에 잤어요? — 일어난 시각은 "지금"으로 미리 채우고, 선택지마다 "N시간 잤어요"를 함께 보여 줘요 |
| (고치기) | 일어난 시각이 달라요 → 지금 / 30분 전 / 1시간 전 / 2시간 전 / 3시간 전 |
| 결과 | 잔 시간 + 한 줄 → [확인] 오늘 탭, 근무 전 체크에서 왔으면 [체크 이어서 하기] |

## 7. 주간 · `#week` · E
| 부분 | 내용 |
|---|---|
| 맨 위 | 경고 한 줄 (`getWeekWarning()`: 위험 판정 > 7시간 못 잔 날 3일 이상 > 연속 야간 3일 이상 > 잘 지켰어요) |
| 가운데 | 막대 7개 = 잔 시간(낮잠은 위쪽 옅은 색), 점선 = 7시간, 점 = 그날 체크 중 가장 나쁜 결과, 아래 = 근무 |
| 요일 누르기 | 그날 근무 · 수면 · 체크 시트 |
| 버튼 | 수면 기록하기 → `#sleep` |

수면은 **깬 날**에 넣어요. 밤 11시에 자서 아침 7시에 깼으면 아침 날짜예요 (`selectors.recentDays()`).

## 알림 (해커톤 범위)
앱이 열려 있을 때만 브라우저 알림으로 흉내 내요 (`src/core/notify.js`). 앱을 꺼도 오는 진짜 푸시는 서버와 Service Worker가 필요해서 발표에서 "다음 단계"로 소개해요.
