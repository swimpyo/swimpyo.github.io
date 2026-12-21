// 수면 계산 (rules.md §2-2 본 수면, §2-3 아침잠과 낮잠)
import { DAY, dayStart, clockOf, overlap, nightWindowOverlap, subtract, fitsIn } from './time.js';

/** 잠 종류 (화면 용어) */
export const SLEEP_KIND = {
  main: '본 수면',                       // §2-2
  offNight: '쉬는 날 밤잠',               // §2-2-5
  offRest: '쉬는 날 밤잠',                // [제안] A-6: 밤 근무가 아닌 근무 뒤 쉬는 날
  morning: '아침잠',                      // §2-3-1
  napBetweenNights: '밤 근무 사이 낮잠',   // §2-3-1
  napBeforeFirstNight: '첫 밤 근무 전 낮잠', // §2-3-2
};

/** 밤잠 = 본 수면 + 쉬는 날 밤잠 (§2-4-1, §2-5-1에서 씀). offRest(A-6 채움)도 쉬는 날 밤잠이라 넣음 [제안, 2026-12-21] */
export const isNightSleep = (s) => s.kind === 'main' || s.kind === 'offNight' || s.kind === 'offRest';
/** 근무 바로 앞 낮잠 (§2-5-1에서 어둡게 하기를 만들지 않음) */
export const isPreShiftNap = (s) => s.kind === 'napBetweenNights' || s.kind === 'napBeforeFirstNight';

/** §2-1 P = 다음 근무 시작 − 출근 이동 − 출근 준비 */
export const latestWake = (shift, p) => shift.calcStart - p.commuteInMin - p.prepMin;

/** §2-2-6 수면시간 우선: 근무에서 바로 넘어가는 경우 잠들기 준비 10분 */
const bedPrepAfterShift = (p) => (p.prioritizeSleep ? 10 : p.bedPrepMin);

/** §2-1 R = 앞 근무 끝 + 퇴근 이동 + 잠들기 준비 */
export const earliestSleep = (prevShift, p) => prevShift.calcEnd + p.commuteOutMin + bedPrepAfterShift(p);

/** §2-3-1 밤 근무가 이어지는지: 두 근무의 03:00이 정확히 24시간 차이 */
export const nightsContinue = (a, b) => !!(a && b && a.isNight && b.isNight && b.at3 - a.at3 === DAY);

/** 근무·출퇴근 시간 (잠 후보에서 뺌, §2-2-1) */
function blockedByShifts(shifts, p) {
  return shifts.map((s) => [s.calcStart - p.commuteInMin, s.calcEnd + p.commuteOutMin]);
}

/** 조각 안에서 길이 len인 잠의 시작 후보: 조각 시작, 조각 끝−len, 그리고 그 사이 10분 눈금 */
function startsIn(pieces, len) {
  const out = new Set();
  for (const [ps, pe] of pieces) {
    if (pe - ps < len) continue;
    out.add(ps);
    out.add(pe - len);
    for (let t = Math.ceil(ps / 10) * 10; t <= pe - len; t += 10) out.add(t);
  }
  return [...out].sort((a, b) => a - b);
}

/** §2-2-3 점수 N (낮을수록 좋음) */
function score(chunks, R) {
  let Q = 0;
  for (const [s, e] of chunks) Q += nightWindowOverlap(s, e);
  let uOver = 0;
  for (const [s, e] of chunks) uOver += overlap(s, e, R, R + 240);
  const U = 240 - uOver;
  let H = 0;
  if (chunks.length === 2) {
    const gap = chunks[1][0] - chunks[0][1];
    if (gap < 180) H = 180 - gap;
  }
  return (420 - Q) * (720 + 3 * U + 4 * H);
}

/** 점수가 같을 때 순서 (§2-2-3): 사이가 넓은 나눠 자기(사이 ≥180) → 이어 자기 → 사이가 좁은 나눠 자기 → 이른 시작 */
function tieClass(chunks) {
  if (chunks.length === 1) return 1;
  return chunks[1][0] - chunks[0][1] >= 180 ? 0 : 2;
}

/**
 * §2-2 본 수면 하나 고르기.
 * 반환: { chunks:[[s,e],...], R, P, lo, free, how } 또는 null
 */
export function chooseMainSleep(shift, prev, shifts, p, opts, notes) {
  const P = latestWake(shift, p);
  const R = earliestSleep(prev, p);
  const lo = Math.max(R, shift.calcStart - DAY); // §2-2-1
  if (lo >= P) {
    notes.push(`${shift.date} ${shift.type}: 후보 범위가 비어 본 수면 없음 (R ≥ P)`);
    return null;
  }
  const free = subtract([[lo, P]], blockedByShifts(shifts, p));
  const departure = shift.calcStart - p.commuteInMin;

  // 후보 만들기 (§2-2-2): 이어 자기 420분, 나눠 자기 240 + 180
  const cands = [];
  for (const s of startsIn(free, 420)) cands.push([[s, s + 420]]);
  const s240 = startsIn(free, 240);
  const s180 = startsIn(free, 180);
  for (const a of s240) {
    for (const b of s180) {
      if (b < a + 240 + 10) continue; // 사이 빈 시간이 있어야 함 (최소 10분으로 둠) [보고서 B-9]
      cands.push([[a, a + 240], [b, b + 180]]);
    }
  }

  let chunks = null;
  let how = '';
  if (cands.length) {
    // "출발 30분 전까지 끝나는 잠"을 우선 (§2-2-3)
    const early = cands.filter((c) => c[c.length - 1][1] <= departure - 30);
    const pool = early.length ? early : cands;
    let best = null;
    for (const c of pool) {
      const k = [score(c, R), tieClass(c), c[0][0]];
      if (!best || k[0] < best.k[0] || (k[0] === best.k[0] && (k[1] < best.k[1] || (k[1] === best.k[1] && k[2] < best.k[2])))) {
        best = { c, k };
      }
    }
    chunks = best.c;
    how = `점수 N=${best.k[0]}`;
  } else {
    // 넣을 자리가 없으면: 30분 이상 비는 가장 긴 구간 하나 (§2-2-3)
    const longest = free.filter(([s, e]) => e - s >= 30).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0])[0];
    if (!longest) {
      notes.push(`${shift.date} ${shift.type}: 30분 이상 빈 곳이 없어 본 수면 없음`);
      return null;
    }
    chunks = [[longest[0], longest[1]]];
    how = '자리 없음 → 가장 긴 빈 구간';
  }

  // §2-2-4 늘리기 (앞 근무 끝 ~ 다음 근무 시작이 660분 이상일 때만, 한 번에 60분)
  const ext = [];
  if (shift.calcStart - prev.calcEnd >= 660 && chunks.length) {
    const can = (cs) => cs.every(([s, e]) => fitsIn(s, e, free));
    const prevDayType = opts._dayType(shift.dayStart - DAY);
    const tryEnd = () => {
      const c = chunks.map((x) => [...x]);
      c[c.length - 1][1] += 60;
      return can(c) ? c : null;
    };
    const tryStart = (blockEvening) => {
      const c = chunks.map((x) => [...x]);
      c[0][0] -= 60;
      const clk = clockOf(c[0][0]);
      if (blockEvening && clk >= 18 * 60 && clk < 22 * 60) return null;
      return can(c) ? c : null;
    };
    const steps = [
      // (f) 앞날이 쉬는 날이고 이번이 밤 근무 → 잠 끝을 60분 늘림
      ['f', () => (prevDayType === 'O' && shift.isNight ? tryEnd() : null)],
      // (c) 잠 시작을 60분 앞당김. 새 시작이 18:00~21:59이면 안 함
      ['c', () => tryStart(true)],
      // (g) 낮 근무 → 낮 근무: 60분 더함 (시작을 앞당길 수 있으면 앞, 아니면 끝) [보고서 A-1]
      ['g', () => {
        const ok = {
          always: true,                                  // 조건 없이 (§4와 가장 많이 맞음)
          nextDay: !shift.isNight,                       // 이번 근무가 낮 근무
          prevDay: !prev.isNight,                        // 앞 근무가 낮 근무
          dayToDay: !shift.isNight && !prev.isNight,     // 글자 그대로: 앞·이번 모두 낮 근무
        }[opts.extendG];
        return ok ? (tryStart(false) || tryEnd()) : null;
      }],
    ];
    for (const [name, fn] of steps) {
      const c = fn();
      if (c) {
        chunks = c;
        ext.push(name);
        if (opts.extendOnce) break;
      }
    }
  }
  if (ext.length) how += `, 늘리기 (${ext.join(',')}) +60분`;
  return { chunks, R, P, lo, free, how };
}

/** 잠 객체 만들기 */
function mkSleep(kind, chunks, extra = {}) {
  return { kind, label: SLEEP_KIND[kind], chunks, start: chunks[0][0], end: chunks[chunks.length - 1][1], ...extra };
}

/**
 * 모든 추천 잠을 만듭니다 (§2-2, §2-3).
 * 반환: { sleeps: [...시각순], notes: [...] }
 */
export function planSleeps(input, shifts) {
  const p = input.personal;
  const notes = [];
  const dayType = (ds) => (input.days.find((d) => d.dayStart === ds) || {}).type;
  const opts = { ...input.options, _dayType: dayType };
  for (const s of shifts) s.dayStart = dayStart(s.start);

  const sleeps = [];
  const mainBefore = new Map(); // 근무 번호 → 본 수면

  // 1) 본 수면 (§2-2): 근무마다 그 앞에서. 밤 근무가 이어지는 경우는 §2-3-1이 대신함
  shifts.forEach((shift, i) => {
    const prev = shifts[i - 1];
    if (!prev) {
      notes.push(`${shift.date} ${shift.type}: 첫 근무라 앞 근무가 없어 R을 정할 수 없음 → 본 수면 만들지 않음 [보고서 A-2]`);
      return;
    }
    if (nightsContinue(prev, shift)) return;
    const m = chooseMainSleep(shift, prev, shifts, p, opts, notes);
    if (m) {
      const sl = mkSleep('main', m.chunks, { shiftIndex: i, P: m.P, R: m.R, how: m.how });
      sleeps.push(sl);
      mainBefore.set(i, sl);
    }
  });

  // 2) 쉬는 날 밤잠 (§2-2-5): 밤 근무가 끝나고 다음 근무까지
  shifts.forEach((shift, i) => {
    const next = shifts[i + 1];
    if (!shift.isNight || nightsContinue(shift, next)) return;
    if (!next) {
      notes.push(`${shift.date} N 뒤에 다음 근무가 없어 쉬는 날 밤잠의 기준(다음 근무 앞 밤잠)이 없음 → 만들지 않음 [보고서 A-6]`);
      return;
    }
    const anchor = mainBefore.get(i + 1);
    if (!anchor) return;
    const anchorDay = dayStart(anchor.start);
    const firstDay = dayStart(shift.calcEnd);
    const nights = [];
    for (let d = firstDay; d < anchorDay; d += DAY) nights.push(d);
    const n = nights.length + 1; // 다음 근무 앞 밤(기준 밤)까지 센 밤 수 [보고서 A-5]
    const first = Math.min(60 * (n - 1), 180);
    nights.forEach((d, k) => {
      const off = Math.max(0, first - 60 * k);
      const shiftBy = d - anchorDay + off;
      let chunks = anchor.chunks.map(([s, e]) => [s + shiftBy, e + shiftBy]);
      const originalStart = chunks[0][0];
      if (k === 0) {
        // 첫 쉬는 날 밤은 최대 420분, 깨는 시각은 그대로
        const total = chunks.reduce((a, [s, e]) => a + (e - s), 0);
        if (total > 420) {
          let cut = total - 420;
          chunks = chunks.map((c) => [...c]);
          while (cut > 0) {
            const c = chunks[0];
            const take = Math.min(cut, c[1] - c[0]);
            c[0] += take; cut -= take;
            if (c[1] - c[0] <= 0) chunks.shift();
          }
        }
      }
      sleeps.push(mkSleep('offNight', chunks, { originalStart, afterNightIndex: i, nightNo: k + 1, offsetMin: off }));
    });
  });

  sleeps.sort((a, b) => a.start - b.start);

  // 3) 아침잠과 밤 근무 사이 낮잠 (§2-3-1)
  shifts.forEach((shift, i) => {
    if (!shift.isNight) return;
    const next = shifts[i + 1];
    const ms = shift.calcEnd + p.commuteOutMin + 10;
    if (nightsContinue(shift, next)) {
      const P = latestWake(next, p);
      if (P - ms < 30) return;
      const maxEnd = Math.min(P, ms + 540);
      sleeps.push(mkSleep('morning', [[ms, maxEnd]], { maxEnd, afterNightIndex: i, continues: true }));
      const len = [120, 90, 30].find((L) => P - ms - 480 >= L);
      if (len) sleeps.push(mkSleep('napBetweenNights', [[P - len, P]], { shiftIndex: i + 1, P }));
      else notes.push(`${next.date} N: 밤 근무 사이 낮잠 자리가 없음`);
    } else {
      const firstNight = sleeps.find((s) => isNightSleep(s) && s.start >= ms);
      const bound = Math.max(shift.calcEnd + p.commuteOutMin + bedPrepAfterShift(p), ms + 390);
      const limits = [ms + 540];
      if (next) limits.push(latestWake(next, p));
      if (firstNight) limits.push(Math.max(firstNight.start, bound) - 360);
      const maxEnd = Math.min(...limits);
      // 다음 근무가 가까워 본 수면(§2-2)이 이미 이 자리에 있으면 아침잠을 따로 만들지 않음 [보고서 B-14]
      const clash = sleeps.find((s) => s.start < maxEnd && s.end > ms);
      if (clash) {
        notes.push(`${shift.date} N 뒤 아침잠: 같은 자리에 ${clash.label}이 있어 만들지 않음 [보고서 B-14]`);
      } else if (maxEnd - ms >= 30) {
        sleeps.push(mkSleep('morning', [[ms, maxEnd]], { maxEnd, afterNightIndex: i, continues: false, firstNight }));
      }
    }
  });

  sleeps.sort((a, b) => a.start - b.start);

  // 4) 첫 밤 근무 전 낮잠 (§2-3-2)
  shifts.forEach((shift, i) => {
    const prev = shifts[i - 1];
    if (!shift.isNight || nightsContinue(prev, shift)) return;
    const P = latestWake(shift, p);
    const s = P - 120;
    const before = sleeps.filter((x) => x.end <= s);
    const last = before[before.length - 1];
    const clash = sleeps.some((x) => overlap(x.start, x.end, s, P) > 0);
    if (clash || (last && s - last.end < 180)) {
      notes.push(`${shift.date} N: 첫 밤 근무 전 낮잠을 넣지 못함 (앞 잠과 180분 미만이거나 겹침)`);
      return;
    }
    sleeps.push(mkSleep('napBeforeFirstNight', [[s, P]], { shiftIndex: i, P }));
  });

  sleeps.sort((a, b) => a.start - b.start);

  // 5) 밤 근무가 아닌 근무 뒤 쉬는 날 밤잠 [제안, 보고서 A-6 채움, 2026-12-21]
  planOffRest(sleeps, input, shifts, p, notes);
  sleeps.sort((a, b) => a.start - b.start);

  // 6) 잠이 모자란 날 낮잠 늘리기 [제안, docs/nap-boost.md]
  boostNaps(sleeps, input, shifts, opts, notes);
  sleeps.sort((a, b) => a.start - b.start);
  return { sleeps, notes };
}

/** [제안] A-6 쉬는 날 밤잠의 처음 값 (다음 본 수면을 빌려 올 수 없을 때) */
export const OFF_REST = { startClock: 23 * 60, lenMin: 480, maxLenMin: 540, minLenMin: 240 };

/**
 * [제안, 보고서 A-6] 밤 근무가 아닌 근무 뒤의 쉬는 날 밤잠.
 * 문제: §2-2-5 쉬는 날 밤잠은 밤 근무 뒤에만 있어서, 주 주 휴 휴 야 처럼 주간 근무 뒤 쉬는 날에는 잠이 하나도 없었습니다.
 *   그래서 그래프 모델이 이틀 넘게 깨어 있다고 보고 수면 압력이 계속 올라갔습니다.
 * 규칙: 근무표에서 휴(O)인 날로 넘어가는 밤마다, 그 밤(20:00~다음 날 10:00)에 이미 3시간 넘는 잠이 없고
 *   그 밤(22:00~05:00)에 근무가 없으면 하나 넣습니다. 근무표가 야로 끝난 뒤의 휴(A-6 앞부분)도 이 규칙으로 채워집니다.
 *   - 시각: 그 뒤 첫 본 수면과 같은 시계 시각 (본 수면이 밤에 시작할 때만). 없으면 23:00부터 480분.
 *   - 길이는 최대 540분. 앞 근무의 R(끝 + 퇴근 + 잠들기 준비)보다 일찍 시작하지 않고,
 *     다음 근무의 P(시작 − 출근 − 준비)와 다른 잠을 넘지 않게 자릅니다. 240분보다 짧아지면 만들지 않습니다.
 *   - 기존 규칙의 잠을 모두 만든 뒤에 채우므로, 밤 근무 뒤 쉬는 날(§2-2-5)과 §4 결과는 바뀌지 않습니다.
 *   - 밤잠(isNightSleep)으로 세므로 다음 날 아침 햇빛(§2-4-1)과 어둡게 하기(§2-5-1)가 이 잠에도 붙습니다.
 */
export function planOffRest(sleeps, input, shifts, p, notes) {
  const H = 60;
  for (const day of input.days) {
    if (day.type !== 'O') continue;
    const dj = day.dayStart;                      // 쉬는 날 00:00. 그 앞 밤에 잡니다
    const taken = sleeps.reduce((a, x) => a + overlap(x.start, x.end, dj - 4 * H, dj + 10 * H), 0);
    if (taken >= 180) continue;
    if (!input.days.some((d) => d.dayStart === dj - DAY)) continue; // 근무표 첫날 앞 밤은 모름 [A-2]
    // 그 밤(22:00~05:00)에 근무하면 잘 수 없음 (밤 근무 뒤 아침잠은 §2-3-1이 맡음)
    if (shifts.some((x) => overlap(x.calcStart, x.calcEnd, dj - 2 * H, dj + 5 * H) > 0)) continue;
    // 시각: 다음 본 수면을 빌려 옴 (밤에 시작하는 잠일 때만)
    const anchor = sleeps.find((x) => x.kind === 'main' && x.start > dj);
    let startClock = OFF_REST.startClock, len = OFF_REST.lenMin;
    if (anchor) {
      const c = clockOf(anchor.start);
      if (c >= 20 * H || c <= 2 * H) { startClock = c; len = Math.min(anchor.end - anchor.start, OFF_REST.maxLenMin); }
    }
    let start = startClock >= 12 * H ? dj - DAY + startClock : dj + startClock;
    let end = start + len;
    // 앞 근무의 R, 다음 근무의 P
    const prev = shifts.filter((s) => s.calcStart < end).pop();
    const next = shifts.find((s) => s.calcStart >= start);
    if (prev) start = Math.max(start, earliestSleep(prev, p));
    if (next) end = Math.min(end, latestWake(next, p));
    // 다른 잠과 겹치지 않게
    for (const x of sleeps) {
      if (x.end > start && x.start < end) {
        if (x.start <= start) start = x.end; else end = x.start;
      }
    }
    if (end - start < OFF_REST.minLenMin) {
      notes.push(`${day.date} 휴: 앞 밤에 쉬는 날 밤잠을 넣을 자리가 ${Math.max(0, end - start)}분뿐이라 만들지 않음 [제안 A-6]`);
      continue;
    }
    sleeps.push(mkSleep('offRest', [[start, end]], { offDay: day.date, borrowed: !!anchor }));
  }
}

/**
 * 잠이 모자란 날 다음 야간 근무 전 낮잠 늘리기 [제안, 2026-12-21 팀 결정]
 * 1) 부족 판정: 낮잠 시작 전 24시간과 겹치는 입면·기상 기록(§1-2)을 더함.
 *    그 24시간과 겹치는 기록이 하나도 없으면 판정하지 않음 (기록 안 한 날을 "안 잔 날"로 보지 않으려고).
 *    부족 = 420분 − 잔 시간. 60분 이상이면 늘림.
 * 2) 길이: 부족을 30분 단위로 내린 만큼 더함. 낮잠 전체는 최대 180분.
 * 3) 위치: 끝은 P 그대로(단, 근무 시작 60분 전보다 늦으면 그 시각), 시작을 앞당김.
 *    지금 규칙을 지킴: 첫 밤 근무 전 낮잠은 앞 잠 끝 + 180분 이후(§2-3-2),
 *    밤 근무 사이 낮잠은 아침잠 자리 480분을 남김(§2-3-1). 걸리면 30분씩 줄여 봄.
 */
export function boostNaps(sleeps, input, shifts, opts, notes) {
  const cfg = { enabled: true, targetMin: 420, triggerMin: 60, stepMin: 30, maxNapMin: 180, inertiaBufferMin: 60, ...(opts.napBoost || {}) };
  const records = input.sleepRecords || [];
  if (!cfg.enabled || !records.length) return;
  for (const nap of sleeps.filter(isPreShiftNap)) {
    const w0 = nap.start - DAY;
    const w1 = nap.start;
    const touching = records.filter((r) => overlap(r.start, r.end, w0, w1) > 0);
    if (!touching.length) continue;
    const slept = touching.reduce((a, r) => a + overlap(r.start, r.end, w0, w1), 0);
    const deficit = cfg.targetMin - slept;
    if (deficit < cfg.triggerMin) continue;
    const len0 = nap.end - nap.start;
    const shift = shifts[nap.shiftIndex];
    const end = Math.min(nap.end, shift.calcStart - cfg.inertiaBufferMin);
    const add = Math.floor(deficit / cfg.stepMin) * cfg.stepMin;
    const others = sleeps.filter((x) => x !== nap);
    const morning = nap.kind === 'napBetweenNights'
      ? others.filter((x) => x.kind === 'morning' && x.start < nap.start).pop() : null;
    const fits = (len) => {
      const s = end - len;
      if (morning) return end - morning.start - 480 >= len && s > morning.start;
      if (others.some((x) => overlap(x.start, x.end, s, end) > 0)) return false;
      const prev = others.filter((x) => x.end <= s).pop();
      if (prev && s - prev.end < 180) return false;
      const prevShift = shifts[nap.shiftIndex - 1];
      if (prevShift && s < prevShift.calcEnd + input.personal.commuteOutMin) return false;
      return true;
    };
    let len = Math.min(cfg.maxNapMin, len0 + add);
    while (len > len0 && !fits(len)) len -= cfg.stepMin;
    const label = `${shift.date} ${nap.label}`;
    if (len <= len0) {
      notes.push(`${label}: 잠이 ${deficit}분 모자라지만 늘릴 자리가 없어 그대로 둠`);
      continue;
    }
    nap.boost = { deficitMin: deficit, sleptMin: slept, fromMin: len0, addedMin: len - len0 };
    nap.chunks = [[end - len, end]];
    nap.start = end - len;
    nap.end = end;
    notes.push(`${label}: 앞 24시간 잠 ${slept}분(${deficit}분 부족) → 낮잠 ${len0}분에서 ${len}분으로`);
  }
}
