// 피로 경고 (rules.md §2-8 [제안: 앱에 없는 새 규칙])
export const FATIGUE_PRESSURE_MIN = 0.6; // Claude가 고른 값, 팀이 정함
export const FATIGUE_RHYTHM_MAX = 0.2;   // Claude가 고른 값, 팀이 정함
export const FATIGUE_MIN_LEN = 30;       // 30분보다 짧은 구간은 버림

/** 그 분이 근무 중이거나 퇴근 이동 중인지 */
export function onDutyOrCommute(t, shifts, commuteOutMin) {
  return shifts.some((s) => (t >= s.calcStart && t < s.calcEnd) || (t >= s.calcEnd && t < s.calcEnd + commuteOutMin));
}

/**
 * 10분 점 목록에서 피로 경고 구간을 만듭니다.
 * - 점 하나 = [t, t+10) 로 봅니다. 이어진 점(10분 차이)을 묶어 [첫 점, 마지막 점 + 10) 구간 하나 [보고서 A-12].
 * 반환: [{ start, end, points, maxPressure, minRhythm }]
 */
export function fatigueWarnings(points, shifts, commuteOutMin) {
  const flagged = points.filter((p) => onDutyOrCommute(p.t, shifts, commuteOutMin)
    && p.pressure >= FATIGUE_PRESSURE_MIN && p.rhythm <= FATIGUE_RHYTHM_MAX);
  const groups = [];
  for (const p of flagged) {
    const g = groups[groups.length - 1];
    if (g && p.t - g[g.length - 1].t === 10) g.push(p);
    else groups.push([p]);
  }
  return groups
    .map((g) => ({
      start: g[0].t,
      end: g[g.length - 1].t + 10,
      points: g.length,
      maxPressure: Math.max(...g.map((p) => p.pressure)),
      minRhythm: Math.min(...g.map((p) => p.rhythm)),
    }))
    .filter((w) => w.end - w.start >= FATIGUE_MIN_LEN);
}
