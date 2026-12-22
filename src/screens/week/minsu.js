// 광양항 현장 운영본의 12/21 야간 시연. 앱의 현재 날짜나 개인 저장소와 무관한 가상 자료예요.
import { addMin, hoursBetween, parse, shiftRange, toISO } from '../../core/time.js';
import { RULES } from '../../core/fatigue.js';
import { diary, forecast, quality, tasks } from './estimate.js';

const night = { date: '2026-12-21', type: 'N', start: '20:00', end: '08:00' };
const sleep = (start, end) => ({ start: '2026-12-' + start, end: '2026-12-' + end, nap: false });

export const minsu = {
  worker: { id: 'GM001', name: '김민수', team: 'A조', station: '광양항 1선석' },
  shift: night,
  next: { ...night, date: '2026-12-22' },
  duty: { time: '04:00–06:00', task: '표식 재확인', minutes: 120, focusBefore: 300 },
  // 쉼표 비즈 1선석의 자격·시간 확인을 통과한 두 후보예요.
  candidates: [{ name: '손현우', focus: 60 }, { name: '강민지', focus: 90 }],
  // 깬 날 기준. 야간 → 야간 → 휴무 → 휴무 → 주간 → 주간 → 야간.
  sleeps: [
    sleep('15T00:30', '15T08:00'),
    sleep('16T09:30', '16T15:30'),
    sleep('17T09:30', '17T16:00'),
    sleep('17T22:30', '18T06:30'),
    sleep('18T23:30', '19T06:00'),
    sleep('20T00:30', '20T06:00'),
    sleep('21T01:30', '21T06:00'),
  ],
  check: {
    at: '2026-12-22T01:40', rating: 2, answer: '많이 피곤해요',
    signals: ['눈꺼풀이 무거워요', '하품이 자주 나와요', '검수에 집중하기 어려워요', '생각이 자주 끊겨요'],
    wakes: 4, awake: 45, onset: 35,
  },
  plan: { travel: 90, sleep: 420 },
};

// 23~02시 번호 대조는 그대로예요. 04~06시 업무만 바뀌며 퇴근 시각은 같아요.
export function minsuPreview(rating = minsu.check.rating, sleepMinutes = minsu.plan.sleep) {
  const { sleeps, check, shift, next, plan } = minsu;
  const records = sleeps.map(({ start, end }) => ({
    day: end.slice(8, 10), minutes: Math.round(hoursBetween(parse(start), parse(end)) * 60),
  }));
  const last = records.at(-1).minutes;
  const entry = diary(last, { ...check, rating, signals: check.signals.length });
  const scenarios = [1, 3].map((task) => {
    // 비즈와 동일한 12월 저장 기상, 두 시간, 반응 검사 없음.
    const { load, fatigue } = forecast(entry, task, 0, 2);
    const focus = (minsu.duty.focusBefore - (task === 3 ? minsu.duty.minutes : 0)) / 60;
    return { task: tasks[task], focus, load, fatigue };
  });
  const start = addMin(shiftRange(shift).end, plan.travel);
  const end = addMin(start, sleepMinutes);
  return {
    records, last, shortDays: records.filter(r => r.minutes < RULES.sleepYellow * 60).length,
    sleepQuality: quality(entry), scenarios,
    planned: { start: toISO(start), end: toISO(end), beforeShift: hoursBetween(end, shiftRange(next).start) * 60 },
  };
}
