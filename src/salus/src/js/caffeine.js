// 카페인 (rules.md 부록 가). 2026-12-21 사용자 결정으로 넣음 (부록 가 그대로).
import { fmtDate, fmtKorean, fmtHM } from './time.js';

/** 가-2 민감도별 K (분) */
export const CAFFEINE_K = {
  high: 300 * Math.log2(100 / 33), // 높음 ≈ 480
  normal: 240,                     // 보통
  low: 300 * Math.log2(100 / 70),  // 낮음 ≈ 154
};
export const SENSITIVITY_LABEL = { high: '높음', normal: '보통', low: '낮음' };

/** 가-3 */
export function holdMin(mg, K) {
  const H = 300 * Math.log2(mg / 100) + K;
  if (H <= 1e-9) return 0;
  return Math.ceil(H / 10 - 1e-9) * 10; // 10분 단위 올림
}
export const cutoff = (S, H) => Math.floor((S - H) / 10) * 10; // 10분 단위 내림
export function earlyMg(W, S, K, mg) {
  const x = Math.floor((100 * 2 ** ((S - W - K) / 300) + 1e-9) / 10) * 10;
  return Math.min(x, mg);
}

/** 가-4 날짜가 다르면 "1/9 " 붙임 */
function timeWithDate(t, W) {
  const k = fmtKorean(t);
  if (fmtDate(t) === fmtDate(W)) return k;
  const [, m, d] = fmtDate(t).split('-').map(Number);
  return `${m}/${d} ${k}`;
}

/** 가-3 caffeineLine. 반환: { cutoff, mg, early, text } */
export function caffeineLine(W, S, K, mg) {
  const H = holdMin(mg, K);
  const c = cutoff(S, H);
  if (c > W) return { cutoff: c, mg, early: false, time: timeWithDate(c, W), text: `${timeWithDate(c, W)}까지 카페인 ${mg} mg` };
  const x = earlyMg(W, S, K, mg);
  let t = `깬 뒤 바로 카페인 ${x} mg까지`;
  if (x < mg) t += ` · 산 음료 ${mg} mg 가운데 ${x} mg`;
  return { cutoff: null, mg: x, early: true, time: null, text: t };
}

/**
 * 가-4 언제 만드나.
 * sleepCards: plan의 잠 카드(시각순). shifts: 근무 목록.
 * 반환: [{ W, S, place: 'shift'|'own', shiftStart, ...caffeineLine }]
 * 음료 양이 0 mg(처음 값)이면 만들지 않음 [제안: 0 mg 카드는 뜻이 없음]
 */
export function planCaffeine(personal, sleepCards, shifts) {
  const mg = personal.caffeineMg;
  if (!mg) return [];
  const K = CAFFEINE_K[personal.caffeineSensitivity];
  const out = [];
  for (let i = 0; i < sleepCards.length - 1; i++) {
    const a = sleepCards[i];
    const W = a.kind === 'morning' ? a.start + Math.min(300, a.maxEnd - a.start) : a.end;
    const S = sleepCards[i + 1].start;
    if (W >= S) continue;
    const sh = shifts.find((s) => s.start >= W && s.start < S);
    const line = caffeineLine(W, S, K, mg);
    out.push({ W, S, place: sh ? 'shift' : 'own', shiftStart: sh ? sh.start : null, ...line,
      tail: `까지 · 다음 잠 ${fmtHM(S)}` });
  }
  return out;
}
