// 정보 입력 (rules.md §1) 과 연장 근무 반영 (§2-6)
import { DAY, toMin, hmToClock, dayStart, fmtDate, overlap } from './time.js';

/** §1-1 기본 근무 시각 */
export const DEFAULT_SHIFT_TIMES = {
  D: { start: '07:00', end: '18:00' },
  E: { start: '14:00', end: '22:00' },
  N: { start: '19:00', end: '06:00' },
};

/**
 * §1-3 개인 조건 처음 값.
 * drivesToWork(직접 운전)는 명세에 처음 값이 없습니다("—"). 여기서는 false(아니오)로 둡니다. [보고서 B-1]
 */
export const DEFAULT_PERSONAL = {
  drivesToWork: false, // 직접 운전 출퇴근
  prepMin: 30,         // 출근 준비 시간
  commuteInMin: 90,    // 출근 이동 시간 (rules.md §1-3은 30분. 2026-12-21 팀 요청으로 90분)
  commuteOutMin: 90,   // 퇴근 이동 시간 (rules.md §1-3은 30분. 2026-12-21 팀 요청으로 90분)
  bedPrepMin: 60,      // 잠들기 준비 시간
  prioritizeSleep: true, // 수면시간 우선
  earlyMin: 0,         // 일찍 출근
  overtimeMin: 0,      // 연장 근무
  caffeineSensitivity: 'normal', // 카페인 민감도 high/normal/low (부록 가-1, 처음 값 보통)
  caffeineMg: 0,       // 출근할 때 사는 음료의 카페인 양 mg (부록 가-1, 처음 값 0, 최대 400)
};

/** §1-3 범위 */
const RANGES = {
  prepMin: [0, 120, 1], commuteInMin: [0, 120, 1], commuteOutMin: [0, 120, 1],
  bedPrepMin: [0, 120, 1], earlyMin: [0, 180, 5], overtimeMin: [0, 180, 5],
};

/**
 * 명세에서 여러 가지로 읽히는 곳을 고르는 스위치. 처음 값은 §4와 더 많이 맞는 쪽입니다.
 * 근거는 docs/spec-gaps.md 에 있습니다.
 */
export const DEFAULT_OPTIONS = {
  // §2-2-4 (g) "낮 근무 → 낮 근무로 넘어갈 때 60분 더함" 을 언제 쓸지 [보고서 A-1]
  //  'dayToDay' = 앞 근무와 이번 근무가 모두 낮 근무일 때만 (글자 그대로. §4 본 수면 5개 중 2개 맞음)
  //  'nextDay'  = 이번 근무가 낮 근무일 때 (3개 맞음)
  //  'prevDay'  = 앞 근무가 낮 근무일 때 (3개 맞음)
  //  'always'   = 조건 없이 (4개 맞음, 남은 1개는 부록 다-2 "잠 자리 옮기기" 탓으로 보임)
  extendG: 'always',
  // §2-2-4 "한 번에 60분": true = (f)(c)(g) 중 처음 맞는 하나만, false = 맞는 것 모두
  extendOnce: true,
  // §2-7 그래프에 아침잠을 몇 분까지 "잠"으로 넣을지 [확인 안 함 → 보고서 A-9]
  //  300 = 부록 가-4 "아침잠의 W = 시작 + min(300, 최대 끝 − 시작)"과 같은 값. §4-2와 0.01 안으로 맞음
  //  null = 최대 끝까지 (01-09 18:00 압력 0.28로 §4-2의 0.53과 크게 다름)
  morningSleepModelMin: 300,
  // §3-3 주간 그래프의 주 첫날: 1 = 월요일, 0 = 일요일 [제안]
  weekStartsOn: 1,
  // 잠이 모자란 날 다음 야간 근무 전 낮잠 늘리기 [제안, 2026-12-21 팀 결정. 근거는 docs/nap-boost.md]
  napBoost: {
    enabled: true,
    targetMin: 420,        // 낮잠 전 24시간에 자야 할 잠: 7시간 (Watson 2015)
    triggerMin: 60,        // 이만큼 이상 모자라야 늘림
    stepMin: 30,           // 늘리는 단위
    maxNapMin: 180,        // 낮잠 상한: 3시간 (NIOSH 간호사 교육 7-06)
    inertiaBufferMin: 60,  // 늘린 낮잠은 근무 시작 이만큼 전에 끝남 (NIOSH 7-03: 수면 관성 30–60분)
  },
};

function checkRange(name, v) {
  const r = RANGES[name];
  if (!r) return;
  const [lo, hi, step] = r;
  if (typeof v !== 'number' || Number.isNaN(v) || v < lo || v > hi || v % step !== 0) {
    throw new Error(`${name} 값 ${v}은(는) ${lo}~${hi}, ${step}분 단위여야 합니다 (§1-3)`);
  }
}

/**
 * 입력을 검사하고 계산에 쓰는 모양으로 바꿉니다.
 * raw = {
 *   startDate: '2027-01-04',
 *   pattern: 'D D E E N N O O D' 또는 ['D','D',...],
 *   shiftTimes: { D:{start,end}, ... } (선택),
 *   personal: {...} (선택),
 *   actualEnds: { '2027-01-05': '15:30' } (선택, §2-6 데모 변형),
 *   sleepRecords: [{ start:'2027-01-04 21:10', end:'2027-01-05 05:00' }] (선택, §1-2),
 *   options: {...} (선택)
 * }
 */
export function normalizeInput(raw) {
  const pattern = Array.isArray(raw.pattern) ? raw.pattern : String(raw.pattern).trim().split(/\s+/);
  for (const p of pattern) {
    if (!['D', 'E', 'N', 'O'].includes(p)) throw new Error(`근무 종류 ${p}은(는) D, E, N, O 중 하나여야 합니다 (§1-1)`);
  }
  const shiftTimes = { ...DEFAULT_SHIFT_TIMES, ...(raw.shiftTimes || {}) };
  const personal = { ...DEFAULT_PERSONAL, ...(raw.personal || {}) };
  for (const k of Object.keys(RANGES)) checkRange(k, personal[k]);
  if (!['high', 'normal', 'low'].includes(personal.caffeineSensitivity)) throw new Error(`caffeineSensitivity 값 ${personal.caffeineSensitivity}은(는) high, normal, low 중 하나여야 합니다 (부록 가-1)`);
  if (typeof personal.caffeineMg !== 'number' || personal.caffeineMg < 0 || personal.caffeineMg > 400) throw new Error(`caffeineMg 값 ${personal.caffeineMg}은(는) 0~400이어야 합니다 (부록 가-1)`);
  const options = { ...DEFAULT_OPTIONS, ...(raw.options || {}) };
  const first = toMin(raw.startDate);
  const days = pattern.map((type, i) => {
    const ds = first + i * DAY;
    return { date: fmtDate(ds), dayStart: ds, type };
  });
  const { accepted, rejected } = validateSleepRecords(raw.sleepRecords || []);
  return { days, shiftTimes, personal, options, actualEnds: raw.actualEnds || {}, sleepRecords: accepted, rejectedRecords: rejected };
}

/** 'YYYY-MM-DD HH:MM' 또는 분 숫자 → 분 */
function parseDT(v) {
  if (typeof v === 'number') return v;
  const [d, hm] = String(v).trim().split(/[ T]/);
  return toMin(d, hm);
}

/**
 * §1-2 입면·기상 기록 검사.
 * - 깬 시각 > 잠든 시각, 한 번 1439분 이하, 기록끼리 겹치면 저장 안 함 [제안].
 */
export function validateSleepRecords(records) {
  const accepted = [];
  const rejected = [];
  for (const r of records) {
    const start = parseDT(r.start);
    const end = parseDT(r.end);
    let reason = null;
    if (!(end > start)) reason = '깬 시각이 잠든 시각보다 뒤가 아닙니다';
    else if (end - start > 1439) reason = '한 번의 잠이 1439분을 넘습니다';
    else if (accepted.some((a) => overlap(a.start, a.end, start, end) > 0)) reason = '다른 기록과 겹칩니다';
    if (reason) rejected.push({ record: r, reason });
    else accepted.push({ start, end });
  }
  accepted.sort((a, b) => a.start - b.start);
  return { accepted, rejected };
}

/** 구간 [s, e) 안에 03:00이 있으면 그 03:00 시각, 없으면 null (§1-1 밤 근무 판단) */
export function threeAmIn(s, e) {
  let t = dayStart(s) + 180;
  if (t < s) t += DAY;
  return t < e ? t : null;
}

/**
 * 근무 목록을 만듭니다.
 * - start/end: 근무표 그대로 (화면용)
 * - calcStart/calcEnd: 일찍 출근·연장·실제 끝난 시각을 넣은 계산용 (§2-6)
 * - isNight: 근무표 시각 안에 03:00이 있으면 밤 근무 (§1-1)  [보고서 B-6: 계산용이 아니라 근무표 시각으로 판단]
 * - kind: 그래프 빛 세기용 종류 (§2-7-3: 03:00을 품으면 N, 12:00 전 시작이면 D, 그 밖 E)
 */
export function buildShifts(input) {
  const { days, shiftTimes, personal, actualEnds } = input;
  const shifts = [];
  for (const day of days) {
    if (day.type === 'O') continue;
    const t = shiftTimes[day.type];
    const start = day.dayStart + hmToClock(t.start);
    let end = day.dayStart + hmToClock(t.end);
    if (end <= start) end += DAY; // 끝이 다음 날
    let early = personal.earlyMin;
    let over = personal.overtimeMin;
    let calcEnd = end + over;
    if (actualEnds[day.date]) {
      // §2-6 데모 변형: 그날 근무 끝만 실제 끝난 시각으로 바꿈
      let a = day.dayStart + hmToClock(actualEnds[day.date]);
      while (a <= start) a += DAY;
      over = a - end;
      calcEnd = a;
    }
    // §2-6: 근무 길이가 1439분을 넘으면 연장부터, 그다음 일찍 출근을 줄임
    let len = calcEnd - (start - early);
    if (len > 1439) {
      const cut = Math.min(over, len - 1439);
      over -= cut; calcEnd -= cut; len -= cut;
    }
    if (len > 1439) early -= len - 1439;
    const calcStart = start - early;
    const at3 = threeAmIn(start, end);
    const kind = at3 !== null ? 'N' : (start - day.dayStart < 720 ? 'D' : 'E');
    shifts.push({ date: day.date, type: day.type, start, end, calcStart, calcEnd, isNight: at3 !== null, at3, kind });
  }
  return shifts;
}
