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
  // ── 아래는 현장 검증 전 팀 가정이에요 (docs/field-features.md) ──
  bodyYellow: 3,         // 몸 피로 6문항 합(0~12점) 3점 이상이면 주의
  bodyRed: 6,            // 6점 이상이면 위험
  windYellow: 10,        // 풍속 10m/s 이상 야외 검수면 주의
  feelsYellow: -10,      // 체감 온도 -10도 이하면 주의
  longShiftYellow: 11,   // 연장으로 근무가 11시간 이상이면 주의 (퇴근 운전 조심)
};

/** 몸 피로 문항 (근무 전 체크 2화면째). 조금 1점, 많이 2점 */
export const BODY_ITEMS = [
  { key: 'legs',   short: '다리·허리 뻐근함', label: '다리·허리가 뻐근해요',  why: '부두 계단·승하선 때 발을 헛디디기 쉬워요' },
  { key: 'heavy',  short: '손 떨림·몸 무거움', label: '손이 떨리고 몸이 무거워요', why: '장비를 다루는 손이 둔해질 수 있어요' },
  { key: 'cold',   short: '추위로 굳은 몸', label: '추위로 몸이 굳었어요',  why: '몸이 굳으면 반응이 늦어져요' },
  { key: 'eyes',   short: '눈 피로·두통', label: '눈이 피로하거나 머리가 아파요', why: '야간 조명·반사광 아래 검수에서 놓치기 쉬워요' },
  { key: 'focus',  short: '집중 흐트러짐', label: '집중이 자꾸 흐트러져요', why: '수량·로트 확인을 빠뜨리기 쉬워요' },
  { key: 'nausea', short: '메스꺼움', label: '속이 메스껍거나 울렁거려요', why: '속이 불편하면 작업 부담이 커져요', flag: true },
];

const ORDER = { green: 0, yellow: 1, red: 2 };
const worst = (a, b) => (ORDER[b] > ORDER[a] ? b : a);

/**
 * 근무 전 판정
 * @param {{sleepHours:number, sleepiness:1|2|3|4|5, bodyIssue?:boolean, body?:{dizzy:boolean, items:Object<string,0|1|2>},
 *          restHours?:number, consecutiveNights?:number, weather?:{wind:number, feels:number}}} input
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
  const { body, weather } = input;
  if (body) {
    if (body.dizzy) { level = 'red'; reasons.unshift('어지러움·가슴 답답함이 있어요 · 점수와 상관없이 쉬어야 해요'); }
    const picked = BODY_ITEMS.filter((b) => body.items && body.items[b.key]);
    const score = picked.filter((b) => !b.flag).reduce((a, b) => a + body.items[b.key], 0);
    if (score >= RULES.bodyRed) level = worst(level, 'red');
    else if (score >= RULES.bodyYellow || picked.some((b) => b.flag)) level = worst(level, 'yellow');
    if (picked.length) reasons.push(`${picked.map((b) => b.short).slice(0, 2).join(', ')}${picked.length > 2 ? ` 외 ${picked.length - 2}개` : ''} · ${picked[0].why}`);
  }
  if (weather && (weather.wind >= RULES.windYellow || weather.feels <= RULES.feelsYellow)) {
    level = worst(level, 'yellow');
    reasons.push(`부두 바람 ${weather.wind}m/s · 체감 ${weather.feels}도 · 야외 검수가 힘든 날이에요`);
  }
  if (restHours != null && restHours < RULES.restYellow) { level = worst(level, 'yellow'); reasons.push(`근무 사이 휴식 ${Math.round(restHours)}시간`); }
  if (consecutiveNights >= RULES.nightsYellow) { level = worst(level, 'yellow'); reasons.push(`연속 야간 ${consecutiveNights}일째`); }

  return { level, reasons };
}

/**
 * 근무가 바뀐 뒤(입항 지연·작업 연장) 퇴근 후 쉴 수 있는 정도
 * @param {{restHours:number|null, sleepHours:number|null, shiftHours?:number}} input
 * @returns {{level, reasons:string[], why:'long'|'rest'|null}}
 */
export function getChangeFatigue({ restHours, sleepHours, shiftHours = 0 }) {
  let level = 'green';
  const reasons = [];
  if (shiftHours >= RULES.longShiftYellow) { level = 'yellow'; reasons.push(`근무가 ${Math.round(shiftHours * 10) / 10}시간으로 길어졌어요 · 퇴근 운전은 특히 조심해요`); }
  const long = reasons.length > 0;
  if (sleepHours != null && sleepHours < RULES.sleepRed) { level = 'red'; reasons.push(`잘 수 있는 시간이 ${sleepHours}시간뿐이에요`); }
  else if (sleepHours != null && sleepHours < RULES.sleepYellow) { level = 'yellow'; reasons.push(`잘 수 있는 시간이 ${sleepHours}시간이에요`); }
  if (restHours != null && restHours < RULES.restYellow) { level = worst(level, 'yellow'); reasons.push(`다음 근무까지 ${Math.round(restHours * 10) / 10}시간 · ${RULES.restYellow}시간보다 짧아요`); }
  return { level, reasons, why: reasons.length > (long ? 1 : 0) ? 'rest' : long ? 'long' : null };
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
