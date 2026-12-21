// 피로 판정 규칙. 설명할 수 있는 규칙만 씁니다. 담당: A
// 기준값을 바꾸면 docs/data-contract.md 의 표도 같이 고치세요.

export const RULES = {
  sleepYellow: 7,      // 수면 7시간 미만이면 주의
  sleepRed: 5,         // 5시간 미만이면 위험
  restYellow: 11,      // 근무 사이 휴식 11시간 미만이면 주의
  nightsYellow: 3,     // 연속 야간 3일 이상이면 주의
  reactionYellowMs: 50,  // 평소보다 50ms 이상 느리면 주의
  reactionRedMs: 100,    // 100ms 이상 느리면 위험
  reactionMissYellow: 2, // 5번 중 2번 이상 놓치면 주의 (1.5초 안에 못 누름)
  weekShortDays: 3,      // 최근 7일 중 7시간 못 잔 날이 3일 이상이면 주의
};

const ORDER = { green: 0, yellow: 1, red: 2 };
const worst = (a, b) => (ORDER[b] > ORDER[a] ? b : a);

/**
 * 근무 전 판정
 * @param {{sleepHours:number, sleepiness:1|2|3|4|5, bodyIssue:boolean, restHours?:number, consecutiveNights?:number}} input
 * @returns {{level:'green'|'yellow'|'red', reasons:string[]}}
 */
export function getPreFatigue(input) {
  let level = 'green';
  const reasons = [];
  const { sleepHours, sleepiness, bodyIssue, restHours, consecutiveNights } = input;

  if (sleepHours < RULES.sleepRed) { level = worst(level, 'red'); reasons.push(`수면 ${sleepHours}시간 · 5시간보다 적어요`); }
  else if (sleepHours < RULES.sleepYellow) { level = worst(level, 'yellow'); reasons.push(`수면 ${sleepHours}시간 · 7시간보다 적어요`); }

  if (sleepiness >= 5) { level = worst(level, 'red'); reasons.push('많이 졸려요'); }
  else if (sleepiness >= 4) { level = worst(level, 'yellow'); reasons.push('졸려요'); }

  if (bodyIssue) { level = worst(level, 'yellow'); reasons.push('몸이 불편해요'); }
  if (restHours != null && restHours < RULES.restYellow) { level = worst(level, 'yellow'); reasons.push(`근무 사이 휴식 ${Math.round(restHours)}시간`); }
  if (consecutiveNights >= RULES.nightsYellow) { level = worst(level, 'yellow'); reasons.push(`연속 야간 ${consecutiveNights}일째`); }

  return { level, reasons };
}

/**
 * 근무 중 판정
 * @param {{sleepiness:1|2|3, avgMs:number|null, baselineMs:number, misses?:number}} input  avgMs 가 null 이면 모두 놓친 것
 */
export function getMidFatigue({ sleepiness, avgMs, baselineMs, misses = 0 }) {
  let level = 'green';
  const reasons = [];
  if (avgMs != null) {
    const diff = avgMs - baselineMs;
    if (diff >= RULES.reactionRedMs) { level = 'red'; reasons.push(`반응이 평소보다 ${diff}ms 느려요`); }
    else if (diff >= RULES.reactionYellowMs) { level = 'yellow'; reasons.push(`반응이 평소보다 ${diff}ms 느려요`); }
  }
  if (misses >= RULES.reactionMissYellow) { level = worst(level, 'yellow'); reasons.push(`5번 중 ${misses}번 놓쳤어요`); }
  if (sleepiness === 3) { level = worst(level, 'red'); reasons.push('많이 졸려요'); }
  else if (sleepiness === 2) { level = worst(level, 'yellow'); reasons.push('조금 졸려요'); }
  return { level, reasons };
}

/**
 * 주간 탭 맨 위 경고 한 줄. 가장 중요한 것 하나만 골라요.
 * @param {{hours:number|null, level:string|null, shift:object|null}[]} days  selectors.recentDays() 결과
 * @returns {{level:'green'|'yellow'|'red', text:string}}
 */
export function getWeekWarning(days) {
  const reds = days.filter((d) => d.level === 'red').length;
  if (reds) return { level: 'red', text: `위험 판정이 ${reds}번 있었어요` };
  const short = days.filter((d) => d.hours != null && d.hours < RULES.sleepYellow).length;
  if (short >= RULES.weekShortDays) return { level: 'yellow', text: `${RULES.sleepYellow}시간 못 잔 날이 ${short}일이에요` };
  let run = 0; let maxRun = 0;
  days.forEach((d) => { run = d.shift && d.shift.type === 'N' ? run + 1 : 0; maxRun = Math.max(maxRun, run); });
  if (maxRun >= RULES.nightsYellow) return { level: 'yellow', text: `야간이 ${maxRun}일 이어졌어요` };
  if (days.every((d) => d.hours == null)) return { level: 'green', text: '아직 수면 기록이 없어요' };
  return { level: 'green', text: '이번 주 수면을 잘 지켰어요' };
}

export const LEVEL_LABEL = { green: '좋아요', yellow: '주의', red: '위험' };
