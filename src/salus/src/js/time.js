// 시각과 구간을 다루는 공통 도구 (rules.md §2-1)
// - 모든 시각은 "한국 시간 1970-01-01 00:00부터 센 분"입니다.
// - 그래서 Date의 UTC 함수만 씁니다. 컴퓨터의 지역 시간대 설정과 상관없이 같은 값이 나옵니다.
// - 구간은 [시작, 끝) 입니다. 시작은 포함, 끝은 포함하지 않습니다.

export const DAY = 1440; // 하루 = 1440분

/** 'YYYY-MM-DD'와 'HH:MM'을 분으로 바꿉니다. */
export function toMin(dateStr, hhmm = '00:00') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return Date.UTC(y, m - 1, d, h, mi) / 60000;
}

/** 'HH:MM' → 하루 안의 분 (0~1439) */
export function hmToClock(hhmm) {
  const [h, mi] = hhmm.split(':').map(Number);
  return h * 60 + mi;
}

/** 그날 00:00 */
export const dayStart = (t) => Math.floor(t / DAY) * DAY;

/** 하루 안의 분 (0~1439) */
export const clockOf = (t) => ((t % DAY) + DAY) % DAY;

/** 정오 기준 시계: 12:00 = 0, 23:00 = 660, 01:00 = 780 (§2-5-1 비교용) */
export const noonClock = (t) => (clockOf(t) - 720 + DAY) % DAY;

const pad = (n) => String(n).padStart(2, '0');

/** 분 → 'YYYY-MM-DD' */
export function fmtDate(t) {
  const d = new Date(t * 60000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** 분 → 'MM-DD' */
export const fmtMD = (t) => fmtDate(t).slice(5);

/** 분 → 'HH:MM' (24시간) */
export function fmtHM(t) {
  const c = clockOf(t);
  return `${pad(Math.floor(c / 60))}:${pad(c % 60)}`;
}

/** 분 → 'YYYY-MM-DD HH:MM' */
export const fmtDT = (t) => `${fmtDate(t)} ${fmtHM(t)}`;

/** 분 → '오후 1:00' (화면용, §2-1) */
export function fmtKorean(t) {
  const c = clockOf(t);
  const h = Math.floor(c / 60);
  const m = c % 60;
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${h12}:${pad(m)}`;
}

/** 두 구간이 겹치는 분 */
export const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

/** 밤 창(23:00 ~ 다음 날 08:00)과 겹치는 분 (§2-1, §2-2-3의 Q) */
export function nightWindowOverlap(s, e) {
  let q = 0;
  for (let d = dayStart(s) - DAY; d < e; d += DAY) {
    q += overlap(s, e, d + 23 * 60, d + 32 * 60);
  }
  return q;
}

/**
 * 구간 목록에서 빼낼 구간들을 뺀 나머지 조각들 (정렬됨).
 * pieces, cuts: [[시작, 끝], ...]
 */
export function subtract(pieces, cuts) {
  let out = pieces.map(([s, e]) => [s, e]).filter(([s, e]) => e > s);
  for (const [cs, ce] of cuts) {
    if (ce <= cs) continue;
    const next = [];
    for (const [s, e] of out) {
      if (ce <= s || cs >= e) { next.push([s, e]); continue; }
      if (cs > s) next.push([s, cs]);
      if (ce < e) next.push([ce, e]);
    }
    out = next;
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** 구간 [s,e)가 조각들 중 하나에 통째로 들어가는지 */
export const fitsIn = (s, e, pieces) => pieces.some(([ps, pe]) => s >= ps && e <= pe);
