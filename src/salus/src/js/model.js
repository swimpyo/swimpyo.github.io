// 수면 압력·일주기 리듬 모델 (rules.md §2-7)
import { DAY, dayStart, clockOf, subtract } from './time.js';

// ---- §2-7-2 모델 코드 (명세 그대로 옮김) ----
const TAU_V = 50, TAU_M = 50, TAU_H = 59 * 3600, TAU_X = 86400 / (2 * Math.PI), TAU_Y = TAU_X, TAU_C = 24.2 * 3600;
const V_VM = -2.1, V_MV = -1.8, V_HM = 4.57, V_XP = 37 * 60, V_XN = 0.032, V_YY = V_XP / 3, V_YX = 0.55 * V_XP;
const V_VH = 1.0, V_VC = -0.5, A_V = -10.3, D_M = 1.3, GAMMA = 0.13, DELTA = 86400 / 0.99729, BETA = 0.007 / 60;
const R = 10, EPS = 0.4, I0 = 100, I1 = 9500, A0 = 0.1 / 60, Q_MAX = 100, THETA = 10, SIGMA = 3, V_WE = -0.07, V_TH = -2.0;
export const DT = 30; // 초
export const INIT = { Vv: -12, Vm: 0.5, H: 13, X: -0.5, Y: -0.5, P: 0 };
const Q = (v) => Q_MAX / (1 + Math.exp((THETA - v) / SIGMA));
const circ = (x, y) => { const k = (3.1 * x - 2.5 * y + 4.2) / (3.7 * (x + 2)); return 0.1 * ((1 + x) / 2) + k * k; };
const alpha = (I) => (I > 0 ? A0 * Math.sqrt(I / I1) * (I / (I + I0)) : 0);

export function simulate(st, t0Sec, t1Sec, inputAt, onSample) {
  let { Vv, Vm, H, X, Y, P } = st, t = t0Sec;
  while (t < t1Sec - 1e-9) {
    const { forcedWake, sleepOpportunity, lux } = inputAt(t / 60); // 분 단위로 묻기
    const S = Vm > V_TH ? 1 : 0; // 1 = 깨어 있음
    const I = (sleepOpportunity ? 0 : lux) * S;
    const a = alpha(I), C = circ(X, Y);
    onSample && onSample({ t, S, H, C });
    const Dv = V_VH * H + V_VC * C + A_V;
    const W = forcedWake * Math.max(0, V_WE - V_MV * Q(Vv) - D_M);
    const Dn = (S - 2 / 3) * (1 - Math.tanh(R * X));
    const Dp = a * (1 - P) * (1 - EPS * X) * (1 - EPS * Y);
    Vv += DT * ((V_VM * Q(Vm) + Dv) - Vv) / TAU_V;
    Vm += DT * ((V_MV * Q(Vv) + D_M + W) - Vm) / TAU_M;
    const dH = (V_HM * Q(Vm) - H) / TAU_H; // 새 Vm으로
    const dX = (Y + GAMMA * (X / 3 + 4 * X ** 3 / 3 - 256 * X ** 7 / 105) + V_XP * Dp + V_XN * Dn) / TAU_X;
    const dY = (Dp * (V_YY * Y - V_YX * X) - (DELTA / TAU_C) ** 2 * X) / TAU_Y;
    const dP = a * (1 - P) - BETA * P;
    H += DT * dH; X += DT * dX; Y += DT * dY; P += DT * dP; t += DT;
  }
  return { Vv, Vm, H, X, Y, P };
}

// ---- §2-7-5 0~1로 바꾸기 ----
const clip = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const toPressure = (H) => clip((H - 11.5) / 3);
export const toRhythm = (C) => clip(C / 1.1);

export const WIN = 10080; // 7일

/** §3-3 주간 그래프 시작: 오늘이 든 주의 첫날 00:00 [제안]. weekStartsOn 1=월, 0=일 */
export function weekStartOf(t, weekStartsOn = 1) {
  const d = dayStart(t);
  const dow = new Date(d * 60000).getUTCDay(); // 0=일
  const back = (dow - weekStartsOn + 7) % 7;
  return d - back * DAY;
}

/**
 * §2-7-1 의 1: 그래프에 넣을 잠 목록.
 * - 기록(§1-2)이 있는 곳은 기록, 없는 곳은 추천 잠 [제안].
 * - 추천 잠 하나가 어떤 기록과 시간이 겹치면(앞뒤 matchMarginMin분 여유 포함) 그 추천 잠은 기록으로 바뀐 것으로 보고 뺍니다.
 *   겹치지 않는 추천 잠은 그날 기록이 있어도 남깁니다. [보고서 A-10, 2026-12-21 고침]
 *   예전에는 "기록이 시작한 날짜"의 추천 잠을 모두 빼서, 밤잠만 적어도 그날 낮잠이 사라졌습니다.
 * - 아침잠은 끝이 열려 있어 morningSleepModelMin(없으면 최대 끝까지)으로 자릅니다 [확인 안 함, 보고서 A-9].
 */
export const RECORD_MATCH_MARGIN_MIN = 60; // [제안] 추천 잠과 기록이 이만큼 떨어져 있어도 같은 잠으로 봄

export function buildModelSleeps(recommended, records, morningSleepModelMin, matchMarginMin = RECORD_MATCH_MARGIN_MIN) {
  const out = [];
  for (const r of records) out.push({ start: r.start, end: r.end, source: 'record' });
  for (const s of recommended) {
    const a0 = s.start - matchMarginMin;
    const b0 = s.end + matchMarginMin;
    if (records.some((r) => r.start < b0 && r.end > a0)) continue; // 기록이 이 잠을 대신함
    for (const [a, b] of s.chunks) {
      let end = b;
      if (s.kind === 'morning' && morningSleepModelMin != null) end = Math.min(b, a + morningSleepModelMin);
      out.push({ start: a, end, source: 'recommended', kind: s.kind, barEnd: b, faded: s.kind === 'morning' });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** §2-7-3 근무 중 빛 세기 */
function shiftLux(kind, clock) {
  if (kind === 'D') return 250;
  if (kind === 'E') return 100;
  return clock < 360 ? 100 : 250; // N: 00:00~06:00 100, 그 밖 250
}
const ambientLux = (clock) => (clock < 360 ? 100 : 250);

/**
 * §2-7-4 준비 기간의 가짜 규칙 생활.
 * 반환: { days, t0, sleeps:[[s,e]], sun:[[s,e]], dark:[[s,e]] }
 */
export function buildWarmup(base, graphStart) {
  const days = Math.max(7, Math.ceil((base - graphStart) / DAY) + 1);
  const sleeps = [];
  for (let k = days; k >= 1; k--) sleeps.push([base - k * DAY, base - k * DAY + 480]);
  const dark = [];
  const sun = [];
  sleeps.forEach(([s, e], i) => {
    const prevEnd = i > 0 ? sleeps[i - 1][1] : -Infinity;
    const a = Math.max(s - 60, prevEnd);
    if (s - a >= 30) dark.push([a, s]);
    const nextStart = i + 1 < sleeps.length ? sleeps[i + 1][0] : base; // 마지막 가짜 잠 다음 = 진짜 첫 잠
    const lim = Math.min(dayStart(e) + 900, nextStart - 180);
    const pieces = subtract([[e + 10, lim]], sleeps);
    const p = pieces.find(([x, y]) => y - x >= 45);
    if (p) sun.push([p[0], p[0] + 30]);
  });
  return { days, t0: base - days * DAY, sleeps, sun, dark };
}

/**
 * 그래프 계산 (§2-7, §3-3 ①).
 * args = { modelSleeps, lightCards, shifts, windowStart, warmupBase }
 *   warmupBase (선택): 준비 기간이 끝나는 시각. 없으면 첫 잠 시작. 효과 비교(effect.js)에서 여러 경우의 준비 기간을 같게 할 때 씀
 * 반환: { windowStart, windowEnd, points:[{t, H, C, S, pressure, rhythm}], sleepPoints:[...], hasSleep, warmup }
 */
export function runModel({ modelSleeps, lightCards, shifts, windowStart, warmupBase }) {
  const windowEnd = windowStart + WIN;
  if (!modelSleeps.length) {
    return { windowStart, windowEnd, points: [], sleepPoints: [], hasSleep: false, warmup: null };
  }
  const base = warmupBase ?? modelSleeps[0].start;
  const warm = buildWarmup(base, windowStart);
  const t0 = Math.min(warm.t0, windowStart);
  const t1 = windowEnd + 1; // 끝 점(windowEnd)도 저장하려고 1분 더

  // 분마다 입력을 미리 표로 만듭니다 (§2-7-3). code: 1 잠, 2 햇빛, 3 어둡게/퇴근길, 4 근무, 5 그 밖
  const n = t1 - t0 + 1;
  const code = new Uint8Array(n).fill(5);
  const kindAt = new Uint8Array(n); // 근무 종류 0 없음, 1 D, 2 E, 3 N
  const paint = (s, e, c) => {
    const a = Math.max(s, t0), b = Math.min(e, t1);
    for (let m = a; m < b; m++) if (code[m - t0] > c) code[m - t0] = c; // 순서 번호가 작을수록 이김
  };
  const realFrom = base;
  // 가짜 생활 (기준 앞)
  for (const [s, e] of warm.sleeps) paint(s, Math.min(e, realFrom), 1);
  for (const [s, e] of warm.sun) paint(s, Math.min(e, realFrom), 2);
  for (const [s, e] of warm.dark) paint(s, Math.min(e, realFrom), 3);
  // 진짜 입력 (기준부터)
  const clampReal = (s) => Math.max(s, realFrom);
  for (const s of modelSleeps) paint(clampReal(s.start), s.end, 1);
  for (const c of lightCards) {
    if (c.end == null) continue; // 조건부 햇빛은 시각이 없어 넣지 않음 [추론]
    if (c.kind === 'sun') paint(clampReal(c.start), c.end, 2);
    if (c.kind === 'dark' || c.kind === 'commuteShade') paint(clampReal(c.start), c.end, 3);
  }
  for (const sh of shifts) {
    const k = { D: 1, E: 2, N: 3 }[sh.kind];
    const a = Math.max(clampReal(sh.calcStart), t0), b = Math.min(sh.calcEnd, t1);
    for (let m = a; m < b; m++) {
      if (code[m - t0] > 4) code[m - t0] = 4;
      kindAt[m - t0] = k;
    }
  }

  const inputAt = (minute) => {
    const m = Math.floor(minute);
    const i = m - t0;
    const c = code[i];
    const clock = clockOf(m);
    if (c === 1) return { forcedWake: 0, sleepOpportunity: 1, lux: 0 };
    if (c === 2) return { forcedWake: 1, sleepOpportunity: 0, lux: 10000 };
    if (c === 3) return { forcedWake: 1, sleepOpportunity: 0, lux: 40 };
    if (c === 4) return { forcedWake: 1, sleepOpportunity: 0, lux: shiftLux(['', 'D', 'E', 'N'][kindAt[i]], clock) };
    return { forcedWake: 1, sleepOpportunity: 0, lux: ambientLux(clock) };
  };

  const edges = new Set();
  for (const s of modelSleeps) { edges.add(s.start); edges.add(s.end); }
  const points = [];
  const sleepPoints = [];
  simulate(INIT, t0 * 60, t1 * 60, inputAt, ({ t, S, H, C }) => {
    const m = t / 60;
    if (m < windowStart || m > windowEnd) return;
    const row = { t: m, H, C, S, pressure: toPressure(H), rhythm: toRhythm(C) };
    if (m % 10 === 0) points.push(row);
    if (edges.has(m)) sleepPoints.push(row);
  });
  const hasSleep = modelSleeps.some((s) => s.end > windowStart && s.start < windowEnd);
  return { windowStart, windowEnd, points, sleepPoints, hasSleep, warmup: { days: warm.days, t0: warm.t0, base } };
}

/** §3-3 눌렀을 때 값 표시: 창 안 최솟값~최댓값을 셋으로 나눠 낮음/보통/높음 */
export function levelOf(v, values) {
  const min = Math.min(...values), max = Math.max(...values);
  if (min === max) return '보통';
  const step = (max - min) / 3;
  if (v < min + step) return '낮음';
  if (v < min + 2 * step) return '보통';
  return '높음';
}
