// 발표·개발용 샘플 데이터. 오늘 날짜를 기준으로 만들어서 언제 열어도 같은 이야기가 나와요. 담당: A
// 실제 사람의 기록이 아니라 지어낸 이야기예요.
//
// 이야기: 주간(D)·저녁(E)을 하다가 야간(N)으로 넘어온 근무자. 오늘 밤이 연속 야간 4일째예요.
//  - 야간을 시작한 뒤로 낮에 5시간 남짓밖에 못 자서, 주간 탭에 "7시간 못 잔 날이 4일" 경고가 떠요.
//  - 근무 전·근무 중 체크는 첫 야간엔 좋아요, 그 뒤로 주의가 이어져요.
//  - 오늘 근무 전 체크는 아직 안 했어요 (시연에서 직접 해 보는 부분).
//  - 야간 근무 뒤 휴게가 늦어지거나 빠졌고, 정정 요청 하나가 대기 중이에요.
//  - 익명 집계 참여는 아직 정하지 않았어요 (설정에서 시연).
//  - 내일·모레는 쉬고, 그 뒤 주간 근무로 돌아가요.
import { loadPersonal, save, resetAll } from '../core/store.js';
import { toDay, toISO, addMin } from '../core/time.js';

const day = (offset) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d; };
const at = (offset, h, m = 0) => { const d = day(offset); d.setHours(h, m); return d; };

const TIMES = { D: ['07:00', '15:00'], E: ['14:00', '22:00'], N: ['21:00', '06:00'], OFF: ['00:00', '00:00'] };
const shift = (offset, type) => ({ date: toDay(day(offset)), start: TIMES[type][0], end: TIMES[type][1], type });
// 수면: 잠든 날·시각 → 깬 날·시각
const sleep = (o1, h1, m1, o2, h2, m2, nap = false) => ({ start: toISO(at(o1, h1, m1)), end: toISO(at(o2, h2, m2)), nap });
const check = (o, h, m, kind, level, answers) => ({ at: toISO(at(o, h, m)), kind, level, answers });

export function sampleData() {
  const shifts = [
    shift(-10, 'D'), shift(-9, 'D'), shift(-8, 'OFF'), shift(-7, 'D'),
    shift(-6, 'D'), shift(-5, 'E'), shift(-4, 'OFF'),
    shift(-3, 'N'), shift(-2, 'N'), shift(-1, 'N'), shift(0, 'N'),           // 오늘 밤 연속 야간 4일째
    shift(1, 'OFF'), shift(2, 'OFF'), shift(3, 'D'), shift(4, 'D'), shift(5, 'E'), shift(6, 'E'), shift(7, 'OFF'),
  ];
  const sleeps = [
    sleep(-11, 23, 0, -10, 6, 0),
    sleep(-10, 22, 30, -9, 5, 50),
    sleep(-9, 23, 30, -8, 8, 30),
    sleep(-8, 22, 40, -7, 5, 50),
    sleep(-7, 23, 10, -6, 5, 40),              // D 출근 전 6.5시간
    sleep(-6, 23, 0, -5, 7, 30),               // E 출근 전 8.5시간
    sleep(-5, 23, 40, -4, 9, 0),               // 쉬는 날 9.3시간
    sleep(-4, 23, 30, -3, 7, 30),              // 첫 야간 전 8시간
    sleep(-3, 15, 30, -3, 17, 30, true),       //   + 낮잠 2시간
    sleep(-2, 7, 40, -2, 13, 0),               // 야간 뒤 낮잠 5.3시간
    sleep(-2, 18, 30, -2, 19, 30, true),       //   + 낮잠 1시간
    sleep(-1, 7, 50, -1, 13, 0),               // 5.2시간
    sleep(0, 7, 40, 0, 12, 40),                // 오늘 본수면 5시간
    sleep(0, 18, 30, 0, 19, 30, true),         // 오늘 낮잠 1시간 (지금 시각 이후면 주간 탭에서 빠져요)
  ];
  const pre = (sleepHours, sleepiness, bodyIssue = false) => ({ sleepHours, sleepiness, bodyIssue });
  const mid = (sleepiness, avgMs) => ({ sleepiness, avgMs });
  const checks = [
    check(-6, 6, 5, 'pre', 'yellow', pre(6.5, 2)),
    check(-5, 13, 5, 'pre', 'green', pre(8.5, 1)),
    check(-3, 20, 5, 'pre', 'green', pre(10, 2)),
    check(-2, 3, 10, 'mid', 'green', mid(1, 300)),
    check(-2, 20, 0, 'pre', 'yellow', pre(6.3, 3)),
    check(-1, 3, 20, 'mid', 'yellow', mid(2, 320)),
    check(-1, 20, 10, 'pre', 'yellow', pre(5.2, 4)),
    check(0, 3, 0, 'mid', 'yellow', mid(2, 345)),
  ];
  // 근무 종료 기록: 관리자 앱(쉼표 비즈)의 휴게 정상·지연·누락과 전후 졸림 비교에 쓰는 값
  const report = (o, eo, eh, em, rest, before, after) =>
    ({ date: toDay(day(o)), endAt: toISO(at(eo, eh, em)), rest, restDelay: rest === '지연' ? 30 : 0, sleepinessBefore: before, sleepinessAfter: after });
  const reports = [
    report(-6, -6, 15, 10, '정상', 2, 3),
    report(-5, -5, 22, 0, '정상', 1, 2),
    report(-3, -2, 6, 20, '정상', 2, 3),
    report(-2, -1, 6, 40, '지연', 3, 5),     // 전후 2단계 이상 상승
    report(-1, 0, 6, 30, '누락', 4, 5),
  ];
  // 근태 정정 요청 하나가 대기 중이에요 (주간 탭 → 토요일 시트에서 보여요)
  const requests = [
    { id: 'R-sample-1', date: toDay(day(-2)), field: 'end', value: toISO(at(-1, 7, 10)), reason: '현장 일지와 달라요', status: '대기', at: toISO(at(-1, 7, 30)) },
  ];
  return { shifts, sleeps, checks, reports, requests };
}

/** 처음 열었을 때 데이터가 없으면 샘플을 넣어요. */
export function ensureSeed() {
  const s = loadPersonal();
  if (s.shifts.length) return;
  Object.assign(s, sampleData());
  save(s);
}

/** 설정 화면의 "샘플 데이터 다시 넣기" 에서 써요. */
export function reseed() { resetAll(); ensureSeed(); }
export { addMin };
