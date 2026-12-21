// 실제 수면 기록 저장 (오늘 탭 수면 카드에서 씀). 담당: D
// 저장 위치: handoff.md §5-1 salus.v1.sleepRecords (그래프 계산이 읽음).
// 근무 전 체크(precheck)는 아직 condition-coach:v1 의 sleeps 를 읽으므로 같은 기록을 거기에도 적어 둡니다.
// "못 잤어요"는 salus.v1.skippedSleeps 에 적고, 계산(plan.js)이 그 추천 잠을 그래프에서 뺍니다.
import { KEYS } from './salus-glue.js';
import { validateSleepRecords } from './src/js/input.js';
import { update } from '../core/store.js';

const MATCH_MIN = 60; // 카드 시각 앞뒤 이만큼 안의 기록·표시를 "이 카드의 답"으로 봐요 (model.js RECORD_MATCH_MARGIN_MIN 과 같음)
const p2 = (n) => String(n).padStart(2, '0');
/** Date → 'YYYY-MM-DD HH:MM' (기기 시각 그대로) */
export const toStr = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
const toISO = (d) => toStr(d).replace(' ', 'T');
/** 'YYYY-MM-DD HH:MM' → Date */
export const fromStr = (s) => { const [d, hm] = s.split(/[ T]/); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, m - 1, dd, h, mi); };

const read = (key) => { try { return JSON.parse(localStorage.getItem(key) || '[]') || []; } catch (e) { return []; } };
const write = (key, v) => localStorage.setItem(key, JSON.stringify(v));
const near = (plan) => [plan.start.getTime() - MATCH_MIN * 60000, plan.end.getTime() + MATCH_MIN * 60000];
const hits = (x, [a, b]) => fromStr(x.start).getTime() < b && fromStr(x.end).getTime() > a;

/** 이 카드(추천 잠)에 이미 답했는지: { type: 'record', start: Date, end: Date } | { type: 'skip' } | null */
export function statusOf(plan) {
  const w = near(plan);
  const rec = read(KEYS.sleepRecords).find((x) => hits(x, w));
  if (rec) return { type: 'record', start: fromStr(rec.start), end: fromStr(rec.end) };
  if (read(KEYS.skippedSleeps).some((x) => hits(x, w))) return { type: 'skip' };
  return null;
}

/** 이 카드의 답을 모두 지워요 (되돌리기) */
export function clearSleep(plan) {
  const w = near(plan);
  write(KEYS.sleepRecords, read(KEYS.sleepRecords).filter((x) => !hits(x, w)));
  write(KEYS.skippedSleeps, read(KEYS.skippedSleeps).filter((x) => !hits(x, w)));
  mirror(plan, null);
}

/**
 * 실제로 잔 시각을 저장해요. 이 카드에 있던 답은 바꿔요.
 * 저장 전 handoff.md §5-2 대로 validateSleepRecords 로 검사해요 (거꾸로 된 시각, 1439분 초과, 다른 기록과 겹침).
 * @returns {{ok:true} | {ok:false, reason:string}}
 */
export function recordSleep(plan, actual, nap = false) {
  const w = near(plan);
  const rest = read(KEYS.sleepRecords).filter((x) => !hits(x, w));
  const rec = { start: toStr(actual.start), end: toStr(actual.end) };
  const { rejected } = validateSleepRecords([...rest, rec]);
  const bad = rejected.find((r) => r.record === rec);
  if (bad) return { ok: false, reason: bad.reason };
  write(KEYS.sleepRecords, [...rest, rec].sort((a, b) => a.start.localeCompare(b.start)));
  write(KEYS.skippedSleeps, read(KEYS.skippedSleeps).filter((x) => !hits(x, w)));
  mirror(plan, { start: toISO(actual.start), end: toISO(actual.end), nap });
  return { ok: true };
}

/** "못 잤어요": 이 추천 잠을 자지 않았다고 표시해요 */
export function skipSleep(plan) {
  const w = near(plan);
  write(KEYS.sleepRecords, read(KEYS.sleepRecords).filter((x) => !hits(x, w)));
  const rest = read(KEYS.skippedSleeps).filter((x) => !hits(x, w));
  write(KEYS.skippedSleeps, [...rest, { start: toStr(plan.start), end: toStr(plan.end) }]);
  mirror(plan, null);
}

/** 근무 전 체크가 읽는 condition-coach:v1 sleeps 에도 같은 답을 적어요 */
function mirror(plan, sleep) {
  const [a, b] = near(plan);
  update((s) => {
    s.sleeps = (s.sleeps || []).filter((x) => !(new Date(x.start).getTime() < b && new Date(x.end).getTime() > a));
    if (sleep) s.sleeps.push(sleep);
    s.sleeps.sort((x, y) => x.start.localeCompare(y.start));
  });
}
