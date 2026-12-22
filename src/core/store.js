// 브라우저(localStorage)에 데이터를 저장하고 꺼내는 곳. 담당: A
// 화면에서는 localStorage 를 직접 쓰지 말고 반드시 이 파일의 함수를 쓰세요.
// 데이터 모양은 docs/data-contract.md 를 보세요.

import { withDuty } from './confirmed.js';
const KEY = 'condition-coach:v1';

const empty = () => ({
  shifts: [],   // { date, start, end, type }
  sleeps: [],   // { start, end, nap }
  checks: [],   // { at, kind, level, answers }
  reports: [],  // 근무 종료 기록 { date, endAt, rest, restDelay, sleepinessBefore, sleepinessAfter }
  requests: [], // 근태 정정 요청 { id, date, field, value, reason, status, at }
  care: [],     // 컨디션 관리 알림에 답한 기록 { at, kind, title, answer: 'done'|'skip' }
  profile: { prepMin: 60, commuteMin: 30, windDownMin: 60, baselineMs: 285 },
  settings: { cards: { sleep: true, light: true, caffeine: true, nap: true }, maxPushPerDay: 8, share: null },
});

export const load = () => withDuty(loadPersonal());
export function loadPersonal() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const base = empty();
    const saved = JSON.parse(raw);
    return { ...base, ...saved, settings: { ...base.settings, ...saved.settings } };
  } catch (e) {
    return empty();
  }
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 저장 공간 없음 */ }
}

export function update(fn) {
  const state = loadPersonal();
  fn(state);
  save(state);
  return state;
}

export const addShift = (shift) => update((s) => {
  s.shifts = s.shifts.filter((x) => x.date !== shift.date).concat([shift]);
  s.shifts.sort((a, b) => a.date.localeCompare(b.date));
});
/** 수면 추가. 시간이 겹치는 기록은 새 기록으로 바꿔요 (같은 잠을 두 번 세지 않게). */
export const addSleep = (sleep) => update((s) => {
  const overlaps = (x) => x.start < sleep.end && sleep.start < x.end;
  s.sleeps = s.sleeps.filter((x) => !overlaps(x)).concat([sleep]);
  s.sleeps.sort((a, b) => a.start.localeCompare(b.start));
});
export const addCheck = (check) => update((s) => { s.checks.push(check); });
/** 근무 종료 기록. 같은 근무(date)의 기록은 새 것으로 바꾸고, 근무의 actualEnd 도 같이 적어요. */
export const addReport = (report) => update((s) => {
  s.reports = (s.reports || []).filter((x) => x.date !== report.date).concat([report]);
  const shift = s.shifts.find((x) => x.date === report.date);
  if (shift) shift.actualEnd = report.endAt;
});
/** 근태 정정 요청. 같은 근무·같은 항목에 대기 중인 요청이 있으면 새 것으로 바꿔요. */
export const addRequest = (req) => update((s) => {
  s.requests = (s.requests || []).filter((x) => !(x.date === req.date && x.field === req.field && x.status === '대기')).concat([req]);
});
/** 컨디션 관리 알림(빛 줄이기·수면·카페인 등)에 "완료했어요/할 수 없어요"로 답한 기록 */
export const addCare = (item) => update((s) => { s.care = (s.care || []).concat([item]); });
/** 입항 지연·작업 연장. 근무표의 그 근무(date)에 delayMin·extendMin 을 적어요. 0 이면 지워요. */
export const adjustShift = (date, patch) => update((s) => {
  const shift = s.shifts.find((x) => x.date === date);
  if (!shift) return;
  Object.entries(patch).forEach(([k, v]) => { if (v) shift[k] = v; else delete shift[k]; });
});
export const setSettings = (patch) => update((s) => { Object.assign(s.settings, patch); });
export const resetAll = () => save(empty());
