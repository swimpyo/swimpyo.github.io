// 근무표 탭 ↔ 계산 코드 연결 (handoff.md §3, §4, §5)
// 계산은 새로 만들지 않고 src/js/ 를 그대로 부릅니다. 입력만 localStorage에 저장하고, 결과는 열 때마다 다시 계산합니다.
import { computePlan } from './src/js/plan.js';
import { toMin, fmtDate, DAY } from './src/js/time.js';
import { weekStartOf } from './src/js/model.js';
import { scoreMonth } from './src/js/score.js';

/** localStorage 키 (handoff.md §5-1) */
export const KEYS = {
  schedule: 'salus.v1.schedule',         // { "2027-01-04": "주" | "야" | "휴" }
  shiftTimes: 'salus.v1.shiftTimes',     // { D: {start,end}, N: {start,end} }
  personal: 'salus.v1.personal',         // input.js DEFAULT_PERSONAL 과 같은 이름
  sleepRecords: 'salus.v1.sleepRecords', // [{ start:'YYYY-MM-DD HH:MM', end }]  비어 있어도 됨
  actualEnds: 'salus.v1.actualEnds',     // { "2027-01-05": "15:30" }
  skippedSleeps: 'salus.v1.skippedSleeps', // [{ start, end }] "못 잤어요"로 표시한 추천 잠 [제안: §5-1 표에 없음]
};

/**
 * 저장 값은 근무표 화면 글자 그대로 주/야/휴 (명세 9번, 2026-12-21 사용자 결정).
 * 계산 코드(input.js)는 D/N/O 를 받으므로 여기서만 바꿉니다. E(저녁)는 근무표에서 쓰지 않습니다.
 */
export const TO_CODE = { 주: 'D', 야: 'N', 휴: 'O' };
export const FROM_CODE = { D: '주', N: '야', O: '휴' };

const readJSON = (storage, key, fallback) => {
  try { const v = storage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
};

/** 저장된 근무표 { date: '주'|'야'|'휴' } */
export const readSchedule = (storage) => readJSON(storage, KEYS.schedule, {});

/** 하루 저장 (value가 null이면 지움). 바뀐 근무표를 돌려줍니다. */
export function writeDay(storage, date, value) {
  const s = readSchedule(storage);
  if (value == null) delete s[date];
  else if (TO_CODE[value]) s[date] = value;
  else throw new Error(`근무 값 ${value}은(는) 주, 야, 휴 중 하나여야 합니다`);
  storage.setItem(KEYS.schedule, JSON.stringify(s));
  return s;
}

const addDay = (date, n) => fmtDate(toMin(date) + n * DAY);

/**
 * 저장된 입력 → computePlan 입력 raw.
 * 근무표가 비어 있으면 null (화면은 근무표 탭으로 보냄).
 * 첫 날짜부터 마지막 날짜까지 이어 붙이고, 사이에 빈 날짜는 계산을 위해 휴(O)로 넣고 gaps 에 적습니다 [제안].
 */
export function loadRaw(storage) {
  const schedule = readSchedule(storage);
  const dates = Object.keys(schedule).filter((d) => TO_CODE[schedule[d]]).sort();
  if (!dates.length) return null;
  const first = dates[0];
  const last = dates[dates.length - 1];
  const pattern = [];
  const gaps = [];
  for (let d = first; d <= last; d = addDay(d, 1)) {
    if (schedule[d] && TO_CODE[schedule[d]]) pattern.push(TO_CODE[schedule[d]]);
    else { pattern.push('O'); gaps.push(d); }
  }
  const raw = { startDate: first, pattern };
  const shiftTimes = readJSON(storage, KEYS.shiftTimes, null);
  const personal = readJSON(storage, KEYS.personal, null);
  if (shiftTimes) raw.shiftTimes = shiftTimes;   // 없으면 input.js DEFAULT_SHIFT_TIMES
  if (personal) raw.personal = personal;         // 없으면 input.js DEFAULT_PERSONAL
  raw.sleepRecords = readJSON(storage, KEYS.sleepRecords, []);
  raw.actualEnds = readJSON(storage, KEYS.actualEnds, {});
  raw.skippedSleeps = readJSON(storage, KEYS.skippedSleeps, []);
  return { raw, schedule, gaps, first, last };
}

/** 그 달에 걸친 주의 첫날 목록 'YYYY-MM-DD' (월요일 시작 [제안]) */
export function weeksOfMonth(year, month, weekStartsOn = 1) {
  const first = toMin(`${year}-${String(month).padStart(2, '0')}-01`);
  const next = month === 12 ? toMin(`${year + 1}-01-01`) : toMin(`${year}-${String(month + 1).padStart(2, '0')}-01`);
  const out = [];
  for (let w = weekStartOf(first, weekStartsOn); w < next; w += 7 * DAY) out.push(fmtDate(w));
  return out;
}

/** 한 주 계산 (그 주 시작으로 computePlan 을 다시 부름) */
export const planWeek = (raw, weekStart) => computePlan({ ...raw, graphStart: `${weekStart} 00:00` });

/** 그 달 빈 날짜 목록 (하나라도 있으면 채점하지 않음, handoff.md §1-3) */
export function emptyDaysOfMonth(schedule, year, month) {
  const p = `${year}-${String(month).padStart(2, '0')}-`;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const out = [];
  for (let d = 1; d <= days; d++) { const k = p + String(d).padStart(2, '0'); if (!schedule[k]) out.push(k); }
  return out;
}

/** 그 달 근무표 점수 (handoff.md §6). 빈 날짜가 있으면 null */
export function scoreOf(loaded, year, month) {
  if (!loaded || emptyDaysOfMonth(loaded.schedule, year, month).length) return null;
  return scoreMonth(loaded.raw, year, month);
}
