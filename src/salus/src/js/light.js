// 빛 계산 (rules.md §2-4 햇빛 쬐기, §2-5 빛 피하기)
import { DAY, dayStart, noonClock, subtract, fmtDT } from './time.js';
import { isNightSleep, isPreShiftNap } from './sleep.js';

export const LIGHT_KIND = {
  sun: '햇빛',                 // §2-4-1
  condSun: '조건부 햇빛',        // §2-4-2
  dark: '어둡게 하기',           // §2-5-1
  commuteShade: '퇴근길 빛 피하기', // §2-5-2
};

/** 해 뜨는 시각 07:30 고정 (§2-5-2 [데모용 단순화]) */
export const SUNRISE_CLOCK = 7 * 60 + 30;

const sleepIntervals = (sleeps) => sleeps.flatMap((s) => s.chunks.map(([a, b]) => [a, b]));

/**
 * §2-4-1 고정 햇빛: 밤잠이 끝날 때마다.
 */
function fixedSun(input, shifts, sleeps, notes) {
  const cards = [];
  const sl = sleepIntervals(sleeps);
  const sh = shifts.map((s) => [s.calcStart, s.calcEnd]);
  for (const sleep of sleeps) {
    if (!isNightSleep(sleep)) continue;
    const S = sleep.end;
    const d = dayStart(S);
    const day = input.days.find((x) => x.dayStart === d);
    const shift = shifts.find((x) => dayStart(x.start) === d);
    let limit;
    let cuts;
    if (!shift) {
      // 쉬는 날 (근무표 밖 날짜도 쉬는 날로 봄): min(그날 15:00, 다음 잠 − 180), 근무·잠 시간은 뺌
      const nextSleep = sleeps.find((x) => x.start >= S);
      if (!nextSleep) { notes.push(`${day ? day.date : d} 햇빛: 다음 잠이 없어 끝 한계를 정할 수 없음 → 만들지 않음 [보고서 A-8]`); continue; }
      limit = Math.min(d + 900, nextSleep.start - 180);
      cuts = [...sh, ...sl];
    } else {
      if (shift.isNight) continue; // 근무 날은 밤 근무가 아닐 때만
      const after = sleeps.find((x) => x.start >= shift.calcEnd);
      if (!after) { notes.push(`${shift.date} 햇빛: 근무 끝 뒤 잠이 없어 끝 한계를 정할 수 없음 → 만들지 않음 [보고서 A-8]`); continue; }
      limit = Math.min(d + 900, after.start - 180);
      cuts = sl; // 잠 시간만 뺌
    }
    // 밤 근무 뒤에는 다음 "아침잠이 아닌 잠"까지 햇빛 카드를 만들지 않음
    const lastNight = [...shifts].reverse().find((x) => x.isNight && x.calcEnd <= S);
    if (lastNight) {
      const firstNonMorning = sleeps.find((x) => x.start >= lastNight.calcEnd && x.kind !== 'morning');
      if (firstNonMorning && S <= firstNonMorning.start) continue;
    }
    const pieces = subtract([[S + 10, limit]], cuts);
    const p30 = pieces.find(([a, b]) => b - a >= 30);
    let card = null;
    if (p30) card = [p30[0], p30[0] + 30];
    else {
      const p10 = pieces.find(([a, b]) => b - a >= 10);
      if (p10) card = [p10[0], p10[1]];
    }
    if (card) cards.push({ kind: 'sun', label: LIGHT_KIND.sun, start: card[0], end: card[1], afterSleep: sleep });
  }
  return cards;
}

/**
 * §2-4-2 조건부 햇빛 (아침잠 뒤). 시각을 못 박지 않고, 마감 시각만 가짐.
 */
function conditionalSun(sleeps, notes) {
  const cards = [];
  for (const m of sleeps.filter((s) => s.kind === 'morning')) {
    let deadline = null;
    if (m.continues) {
      const nap = sleeps.find((s) => s.kind === 'napBetweenNights' && s.start >= m.start);
      if (nap) deadline = nap.start - 180;
    } else {
      const firstOff = sleeps.find((s) => s.kind === 'offNight' && s.start > m.start);
      const firstNight = firstOff || sleeps.find((s) => s.kind === 'main' && s.start > m.start);
      if (firstNight) deadline = (firstNight.originalStart ?? firstNight.start) - 180;
    }
    if (deadline === null) notes.push(`${fmtDT(m.start)} 조건부 햇빛: 뒤에 낮잠이나 쉬는 날 밤잠이 없어 마감을 정할 수 없음 [보고서 B-15]`);
    cards.push({ kind: 'condSun', label: LIGHT_KIND.condSun, start: m.start, end: null, deadline, afterSleep: m });
  }
  return cards;
}

/**
 * §2-5-1 어둡게 하기
 */
function darkCards(input, shifts, sleeps) {
  const cards = [];
  const p = input.personal;
  const nightSleeps = sleeps.filter(isNightSleep);
  sleeps.forEach((s, idx) => {
    if (isPreShiftNap(s)) return; // 근무 바로 앞 낮잠에는 만들지 않음
    const start = s.start;
    const arrivals = shifts.map((x) => x.calcEnd + p.commuteOutMin).filter((t) => t <= start);
    const prev = sleeps.slice(0, idx).filter((x) => x.end <= start);
    const a = Math.max(start - 60, arrivals.length ? Math.max(...arrivals) : -Infinity, prev.length ? Math.max(...prev.map((x) => x.end)) : -Infinity);
    if (start - a < 30) return;
    if (isNightSleep(s)) {
      const k = nightSleeps.indexOf(s);
      const prevNight = nightSleeps[k - 1];
      const first = k === 0;
      const morningBetween = prevNight && sleeps.some((x) => x.kind === 'morning' && x.start >= prevNight.end && x.start < start);
      const earlierOrSame = prevNight && noonClock(start) <= noonClock(prevNight.start);
      if (!(first || morningBetween || earlierOrSame)) return;
    }
    cards.push({ kind: 'dark', label: LIGHT_KIND.dark, start: a, end: start, beforeSleep: s });
  });
  return cards;
}

/**
 * §2-5-2 퇴근길 빛 피하기
 */
function commuteShade(input, shifts, sleeps, notes) {
  const cards = [];
  const p = input.personal;
  if (p.drivesToWork || p.commuteOutMin <= 0) return cards;
  shifts.forEach((s, i) => {
    if (!s.isNight) return;
    const a = s.calcEnd;
    const b = a + p.commuteOutMin;
    const next = shifts[i + 1];
    const why = [];
    if (next && next.calcStart >= a && next.calcStart < b) why.push('이동 중 다음 근무 시작');
    if (shifts.some((o) => o !== s && o.calcStart < b && o.calcEnd > a)) why.push('다른 근무 진행 중');
    if (b <= dayStart(b) + SUNRISE_CLOCK) why.push('해 뜨기(07:30) 전에 이동이 끝남');
    const limit = next ? next.calcStart : Infinity;
    if (!sleeps.some((x) => x.start >= b && x.start < limit)) why.push('이동 뒤 다음 근무 전에 시작하는 잠 없음');
    if (why.length) { notes.push(`${s.date} N 퇴근길 빛 피하기 없음: ${why.join(', ')}`); return; }
    cards.push({ kind: 'commuteShade', label: LIGHT_KIND.commuteShade, start: a, end: b });
  });
  return cards;
}

/** 모든 빛 카드 (§2-4, §2-5) */
export function planLight(input, shifts, sleeps) {
  const notes = [];
  const cards = [
    ...fixedSun(input, shifts, sleeps, notes),
    ...conditionalSun(sleeps, notes),
    ...darkCards(input, shifts, sleeps),
    ...commuteShade(input, shifts, sleeps, notes),
  ];
  return { cards, notes };
}

/** §2-5-3 같은 시각일 때 카드 순서: 근무 → 퇴근길 빛 피하기 → 어둡게 하기 → 잠 → 햇빛 */
export const CARD_ORDER = { shift: 0, commuteShade: 1, dark: 2, sleep: 3, sun: 4, condSun: 4 };

export { DAY };
