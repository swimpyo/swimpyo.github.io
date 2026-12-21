// 근무표 점수 (handoff.md §6) [제안: rules.md와 지금 코드에 없음. 감점 값은 팀 임상 점검 대상]
// 점수 = 100 − 감점 합 (0 아래로 내려가지 않음). 감점 사건 하나가 장미 도표의 꽃잎 하나입니다.
// 근무 목록은 buildShifts(normalizeInput(raw)) 의 calcStart·calcEnd(일찍 출근·연장 포함)를 씁니다.
import { DAY, clockOf, toMin } from './time.js';
import { normalizeInput, buildShifts } from './input.js';

/** 기준 네 가지와 화면 이름 */
export const CRITERIA = ['gap', 'length', 'timing', 'repeat'];
export const CRITERION_LABEL = { gap: '간격', length: '길이', timing: '시간대', repeat: '반복' };

/** 감점 값 [제안]. 근거가 정한 값이 아니라 위험 크기 순서만 맞춘 값 */
export const SCORE_RULES = {
  gapShortMin: 660,  gapShort: 3,      // 근무 사이 11시간 미만 (근로기준법 제59조 ②, Flo 2014, Eldevik 2013)
  gapVeryShortMin: 480, gapVeryShort: 5, // 8시간 미만
  longMin: 720,      long: 3,          // 근무 12시간 초과 (HSE, Folkard & Tucker 2003)
  longNightMin: 480, longNight: 2,     // 야간 8시간 초과 (HSE). 둘 다면 큰 것 하나
  night: 2,                            // 야간 근무 하나 (Folkard & Tucker 2003)
  earlyClock: 420,   early: 1,         // 07:00 전에 시작하는 주간 근무 하나 (HSE)
  nightsFrom: 4,     nights: 3,        // 연속 야간 4번째부터 (Folkard & Tucker 2003, HSE)
  workDaysFrom: 6,   workDays: 2,      // 연속 근무 6일째부터 (HSE)
  restAfterNightDays: 2, quickReturn: 3, // 야간 뒤 휴무 2일 미만으로 주간 근무 (HSE)
};

const dayIndex = (dateStr) => toMin(dateStr) / DAY;

/**
 * 근무 목록으로 감점 사건을 셉니다. 사건의 날짜는 감점이 생긴 근무(뒤쪽 근무)의 날짜입니다.
 * @returns {{date, criterion, points, reason, kind, n}[]}  points는 음수
 */
export function scoreEvents(shifts, rules = SCORE_RULES) {
  const events = [];
  // kind: 사건 종류 (화면 요약 글용), n: 연속 횟수 등 숫자
  const add = (date, criterion, points, reason, kind, n = null) => events.push({ date, criterion, points: -points, reason, kind, n });
  let nightRun = 0;
  let workRun = 0;
  for (let i = 0; i < shifts.length; i++) {
    const s = shifts[i];
    const prev = i > 0 ? shifts[i - 1] : null;
    const dayGap = prev ? dayIndex(s.date) - dayIndex(prev.date) : null;

    // 간격: 앞 근무 끝 → 이번 근무 시작
    if (prev) {
      const rest = s.calcStart - prev.calcEnd;
      if (rest < rules.gapVeryShortMin) add(s.date, 'gap', rules.gapVeryShort, `근무 사이 휴식 ${fmtLen(rest)} (8시간 미만)`, 'gapVeryShort', rest);
      else if (rest < rules.gapShortMin) add(s.date, 'gap', rules.gapShort, `근무 사이 휴식 ${fmtLen(rest)} (11시간 미만)`, 'gapShort', rest);
    }

    // 길이: 12시간 초과 −3, 야간 8시간 초과 −2. 둘 다면 큰 것 하나
    const len = s.calcEnd - s.calcStart;
    if (len > rules.longMin) add(s.date, 'length', rules.long, `근무 ${fmtLen(len)} (12시간 초과)`, 'long', len);
    else if (s.isNight && len > rules.longNightMin) add(s.date, 'length', rules.longNight, `야간 근무 ${fmtLen(len)} (8시간 초과)`, 'longNight', len);

    // 시간대: 야간 하나 −2, 07:00 전에 시작하는 주간 하나 −1
    if (s.isNight) add(s.date, 'timing', rules.night, '야간 근무', 'night');
    else if (clockOf(s.calcStart) < rules.earlyClock) add(s.date, 'timing', rules.early, '07:00 전에 시작', 'early');

    // 반복 ① 연속 야간 4번째부터 (03:00이 정확히 하루 간격으로 이어지면 연속)
    nightRun = s.isNight ? (prev && prev.isNight && s.at3 - prev.at3 === DAY ? nightRun + 1 : 1) : 0;
    if (nightRun >= rules.nightsFrom) add(s.date, 'repeat', rules.nights, `연속 야간 ${nightRun}번째`, 'nights', nightRun);

    // 반복 ② 연속 근무 6일째부터 (근무가 있는 날짜가 하루씩 이어지면 연속)
    workRun = prev && dayGap === 1 ? workRun + 1 : 1;
    if (workRun >= rules.workDaysFrom) add(s.date, 'repeat', rules.workDays, `연속 근무 ${workRun}일째`, 'workDays', workRun);

    // 반복 ③ 야간 뒤 쉬는 날 2일 미만으로 주간 근무
    if (prev && prev.isNight && !s.isNight && dayGap - 1 < rules.restAfterNightDays) {
      add(s.date, 'repeat', rules.quickReturn, `야간 뒤 쉬는 날 ${dayGap - 1}일 만에 주간 근무`, 'quickReturn', dayGap - 1);
    }
  }
  return events;
}

/**
 * 한 달 근무표 점수.
 * raw는 computePlan과 같은 입력. month는 1~12.
 * 그 달에 속한 사건만 셉니다 (앞뒤 달 근무는 간격·연속을 세는 데만 씀).
 * @returns {{ total, byCriterion: {gap, length, timing, repeat}, events, emptyDays }}
 */
export function scoreMonth(raw, year, month) {
  const input = normalizeInput(raw);
  const shifts = buildShifts(input);
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  const events = scoreEvents(shifts).filter((e) => e.date.startsWith(prefix));
  const byCriterion = Object.fromEntries(CRITERIA.map((c) => [c, 0]));
  for (const e of events) byCriterion[e.criterion] += e.points;
  const sum = events.reduce((a, e) => a + e.points, 0);
  return { total: Math.max(0, 100 + sum), byCriterion, events };
}

/** 감점이 큰 순서 (감점 0인 기준은 뺌). 장미 도표 범례용 */
export function criteriaByPenalty(byCriterion) {
  return CRITERIA.filter((c) => byCriterion[c] < 0).sort((a, b) => byCriterion[a] - byCriterion[b]);
}

function fmtLen(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

/**
 * 사건을 종류별로 묶은 요약 (화면의 "이유 한 줄"과 결론 줄용).
 * @returns {{kind, criterion, points, count, maxN}[]} 감점이 큰 순서
 */
export function summarizeEvents(events) {
  const by = new Map();
  for (const e of events) {
    const g = by.get(e.kind) || { kind: e.kind, criterion: e.criterion, points: 0, count: 0, maxN: null };
    g.points += e.points; g.count += 1;
    if (e.n != null && (g.maxN == null || e.n > g.maxN)) g.maxN = e.n;
    by.set(e.kind, g);
  }
  return [...by.values()].sort((a, b) => a.points - b.points);
}
