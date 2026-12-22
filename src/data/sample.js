// 발표·개발용 샘플 데이터. 담당: A
// 실제 사람의 기록이 아니라 지어낸 이야기예요.
//
// 근무표(ROSTER)는 날짜가 정해져 있어요: 2026-11-29 ~ 2027-01-02.
// 수면·체크·근무 종료 기록은 이 근무표에 맞춰, 오늘보다 앞선 날까지만 만들어요.
//  - 오늘 아침 잠은 아직 기록하지 않았어요 (시연 1번 기상 시간에서 23:00~06:00을 넣는 부분).
//  - 야간이 이어지면 휴게가 늦어지고, 야간 뒤 바로 주간인 날은 휴게가 빠져요. 정정 요청 하나가 대기 중이에요.
//  - 익명 집계 참여는 아직 정하지 않았어요 (설정에서 시연).
import { loadPersonal, save, resetAll } from '../core/store.js';
import { toDay, toISO, addMin, toDate } from '../core/time.js';
import { KEYS } from '../salus/salus-glue.js';

const ROSTER_START = '2026-11-29';
const ROSTER = [            // 일요일부터 토요일까지 한 줄
  '야야주주주휴휴',         // 11/29 ~ 12/5
  '야야휴휴주주주',         // 12/6 ~ 12/12
  '휴휴야야야주주',         // 12/13 ~ 12/19
  '주휴휴야야야주',         // 12/20 ~ 12/26
  '주주휴휴야야야',         // 12/27 ~ 2027-01-02
].join('');
const TYPE = { 주: 'D', 야: 'N', 휴: 'OFF' };
const TIMES = { D: ['07:00', '15:00'], N: ['21:00', '06:00'], OFF: ['00:00', '00:00'] };

/** 날짜에 며칠을 더한 'YYYY-MM-DD' */
const plus = (date, n) => { const d = toDate(date, '00:00'); d.setDate(d.getDate() + n); return toDay(d); };
const at = (date, hm) => toISO(toDate(date, hm));

export function sampleData(now = new Date()) {
  const today = toDay(now);
  const shifts = [...ROSTER].map((c, i) => {
    const type = TYPE[c];
    return { date: plus(ROSTER_START, i), start: TIMES[type][0], end: TIMES[type][1], type };
  });
  const sleeps = []; const checks = []; const reports = [];

  shifts.forEach(({ date, type }, i) => {
    if (date >= today) return;
    const prev = i ? shifts[i - 1].type : 'OFF';
    const yesterday = plus(date, -1);
    const wiggle = [0, 10, -20, 20][i % 4];                   // 날마다 잠든 시각이 조금씩 달라요
    const sleep = (d1, t1, d2, t2, nap = false) =>
      sleeps.push({ start: toISO(addMin(toDate(d1, t1), nap ? 0 : wiggle)), end: at(d2, t2), nap });
    const check = (d, t, kind, level, answers) => checks.push({ at: at(d, t), kind, level, answers });
    const report = (d, t, rest, before, after) => reports.push({ date, endAt: at(d, t), rest,
      restDelay: rest === '지연' ? 30 : 0, sleepinessBefore: before, sleepinessAfter: after });

    // 그날 깬 잠
    if (prev === 'N' && type === 'D') sleep(date, '16:30', date, '18:00', true);   // 야간 뒤 바로 주간: 퇴근 뒤 낮잠만
    else if (prev === 'N') sleep(date, '07:40', date, '13:00');                    // 야간 뒤 낮에 잔 잠
    else if (type === 'D') sleep(yesterday, '23:10', date, '05:40');               // 주간 출근 전
    else if (type === 'N') sleep(yesterday, '23:30', date, '07:30');               // 첫 야간 전
    else sleep(yesterday, '23:40', date, '08:30');                                 // 쉬는 날
    if (type === 'N') sleep(date, prev === 'N' ? '18:30' : '15:30', date, prev === 'N' ? '19:30' : '17:30', true);

    // 체크와 근무 종료 기록
    if (type === 'D') {
      if (prev !== 'N') check(date, '06:05', 'pre', 'yellow', { sleepHours: 6.5, sleepiness: 2, bodyIssue: false });
      report(date, '15:10', prev === 'N' ? '누락' : '정상', prev === 'N' ? 4 : 2, prev === 'N' ? 5 : 3);
    }
    if (type === 'N') {
      const again = prev === 'N';
      check(date, '20:05', 'pre', again ? 'yellow' : 'green', { sleepHours: again ? 6.3 : 10, sleepiness: again ? 3 : 2, bodyIssue: false });
      const next = plus(date, 1);
      if (toDate(next, '06:20') > now) return;                // 아직 끝나지 않은 근무
      check(next, '03:10', 'mid', again ? 'yellow' : 'green', { sleepiness: again ? 2 : 1, avgMs: again ? 345 : 300 });
      report(next, '06:20', again ? '지연' : '정상', again ? 3 : 2, again ? 5 : 3);
    }
  });

  // 근태 정정 요청 하나가 대기 중이에요 (가장 최근에 끝난 야간 근무, 주간 탭 시트에서 보여요)
  const night = [...reports].reverse().find((r) => shifts.find((s) => s.date === r.date).type === 'N');
  const requests = night ? [{ id: 'R-sample-1', date: night.date, field: 'end', value: at(plus(night.date, 1), '07:10'),
    reason: '현장 일지와 달라요', status: '대기', at: at(plus(night.date, 1), '07:30') }] : [];
  return { shifts, sleeps, checks, reports, requests };
}

/** 처음 열었을 때 데이터가 없으면 샘플을 넣어요. */
export function ensureSeed() {
  const s = loadPersonal();
  if (s.shifts.length) return;
  Object.assign(s, sampleData());
  save(s);
}

/** 설정 화면의 "샘플 데이터 다시 넣기" 에서 써요. 근무표 탭이 따로 저장한 근무와 수면 기록도 비워서 같은 샘플이 보이게 해요. */
export function reseed() {
  [KEYS.schedule, KEYS.sleepRecords, KEYS.skippedSleeps, KEYS.actualEnds].forEach((k) => localStorage.removeItem(k));
  resetAll();
  ensureSeed();
}
/** 설정의 "처음 상태로 초기화". 이 앱이 저장한 것을 모두 지워요. 다시 열면 첫 사용처럼 샘플이 들어가요. */
export function factoryReset() {
  const mine = Object.values(KEYS);
  Object.keys(localStorage)
    .filter((k) => mine.includes(k) || /^(condition-coach|swimpyo|salus)/.test(k))
    .forEach((k) => localStorage.removeItem(k));
  sessionStorage.clear();
}
export { addMin };
