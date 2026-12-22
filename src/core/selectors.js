// 저장된 데이터에서 화면이 자주 필요한 값을 꺼내 주는 함수들. 담당: A
import { shiftRange, toDay, hoursBetween, parse } from './time.js';

const LEVEL_ORDER = { green: 0, yellow: 1, red: 2 };

const WORK = (s) => s.type !== 'OFF';

/** 지금 이후에 시작하는(또는 진행 중인) 가장 가까운 근무 */
export function nextShift(state, now = new Date()) {
  return state.shifts.filter(WORK).find((s) => shiftRange(s).end > now) || null;
}

/** 지금 진행 중이거나 가장 최근에 시작한 근무 (근무 종료 기록용) */
export function lastStarted(state, now = new Date()) {
  return state.shifts.filter(WORK).filter((s) => shiftRange(s).start <= now).pop() || null;
}

/** 지금보다 먼저 끝난 가장 최근 근무 */
export function lastShift(state, now = new Date()) {
  return state.shifts.filter(WORK).filter((s) => shiftRange(s).end <= now).pop() || null;
}

/** 직전 근무가 끝난 뒤 지금까지 잔 시간 (시간 단위, 소수 한 자리). 쉬는 날이 끼면 최근 24시간만 봐요 */
export function sleepSinceLastShift(state, now = new Date()) {
  const last = lastShift(state, now);
  const dayAgo = new Date(now.getTime() - 24 * 3600000);
  const from = last && shiftRange(last).end > dayAgo ? shiftRange(last).end : dayAgo;
  const total = state.sleeps
    .map((s) => ({ a: parse(s.start), b: parse(s.end) }))
    .filter(({ a, b }) => b > from && a < now)
    .reduce((sum, { a, b }) => sum + hoursBetween(a < from ? from : a, b > now ? now : b), 0);
  return Math.round(total * 10) / 10;
}

/** 오늘을 포함해 연속으로 이어진 N 근무 수 */
export function consecutiveNights(state, shift) {
  if (!shift || shift.type !== 'N') return 0;
  let n = 0;
  const byDate = Object.fromEntries(state.shifts.map((s) => [s.date, s]));
  const d = new Date(shift.date);
  while (byDate[toDay(d)] && byDate[toDay(d)].type === 'N') { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}

/** 이 근무의 근무 전 체크 (출근 4시간 전 ~ 출근 사이 마지막 것) */
export function preCheckFor(state, shift) {
  const { start } = shiftRange(shift);
  const from = new Date(start.getTime() - 4 * 3600000);
  return state.checks.filter((c) => c.kind === 'pre' && parse(c.at) > from && parse(c.at) <= start).pop() || null;
}

/** 직전 근무 끝 ~ 다음 근무 시작 사이 휴식 시간 */
export function restBefore(state, shift) {
  const prev = state.shifts.filter(WORK).filter((s) => s.date < shift.date).pop();
  return prev ? hoursBetween(shiftRange(prev).end, shiftRange(shift).start) : null;
}

/**
 * 최근 며칠의 하루 요약 (주간 탭, 관리자 화면에서 써요). 오래된 날부터 순서대로.
 * 수면은 깬 날(끝난 시각의 날짜)에 넣어요. 밤 11시~아침 7시 수면은 아침 날짜예요.
 * 지금 이후로 적힌 부분은 빼요.
 * @returns {{date:string, hours:number|null, napHours:number, sleeps:object[], shift:object|null, level:'green'|'yellow'|'red'|null, checks:object[]}[]}
 */
export function recentDays(state, days = 7, now = new Date()) {
  const out = [];
  const shiftBy = Object.fromEntries(state.shifts.map((s) => [s.date, s]));
  for (let k = days - 1; k >= 0; k -= 1) {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - k);
    const date = toDay(d);
    const sleeps = state.sleeps.filter((s) => s.end.slice(0, 10) === date && parse(s.start) < now);
    const len = (s) => hoursBetween(parse(s.start), parse(s.end) > now ? now : parse(s.end));
    const main = sleeps.filter((s) => !s.nap).reduce((a, s) => a + len(s), 0);
    const nap = sleeps.filter((s) => s.nap).reduce((a, s) => a + len(s), 0);
    const checks = state.checks.filter((c) => c.at.slice(0, 10) === date && parse(c.at) <= now);
    const level = checks.reduce((w, c) => (w == null || LEVEL_ORDER[c.level] > LEVEL_ORDER[w] ? c.level : w), null);
    const r1 = (n) => Math.round(n * 10) / 10;
    out.push({ date, hours: sleeps.length ? r1(main + nap) : null, napHours: r1(nap), sleeps, shift: shiftBy[date] || null, level, checks });
  }
  return out;
}
