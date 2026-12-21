// 다음 근무에서 거꾸로 계산해 하루 계획(카드)을 만들어요. 담당: A
import { shiftRange, addMin } from './time.js';

/**
 * @param {{date,start,end,type}} nextShift 다음 근무
 * @param {Date|null} lastEnd 직전 근무가 실제로 끝난 시각 (없으면 null)
 * @param {{prepMin:number, commuteMin:number, windDownMin:number}} profile
 * @returns {{type:string, title:string, start:Date, end?:Date}[]} 시간순 카드 목록
 */
export function getDayPlan(nextShift, lastEnd, profile) {
  const { start, end } = shiftRange(nextShift);
  const cards = [];
  const night = nextShift.type === 'N';

  if (lastEnd) {
    cards.push({ type: 'light', title: '퇴근길 빛 줄이기', start: lastEnd, end: addMin(lastEnd, 90) });
    // 야간 근무 뒤엔 집에 가서 바로 눕는 게 좋아요 (퇴근길 + 30분 정리)
    const sleepStart = addMin(lastEnd, profile.commuteMin + 30);
    const latestWake = addMin(start, -(profile.prepMin + profile.commuteMin + 120));
    const sleepEnd = new Date(Math.min(addMin(sleepStart, 450).getTime(), latestWake.getTime()));
    if (sleepEnd > sleepStart) {
      cards.push({ type: 'screen', title: '휴대폰 내려놓기', start: addMin(sleepStart, -30) });
      cards.push({ type: 'sleep', title: '본수면', start: sleepStart, end: sleepEnd });
    }
  }
  if (night) {
    const napEnd = addMin(start, -90);
    cards.push({ type: 'nap', title: '근무 전 낮잠', start: addMin(napEnd, -60), end: napEnd });
  }
  cards.push({ type: 'check', title: '근무 전 체크', start: addMin(start, -60) });
  cards.push({ type: 'shift', title: `${nextShift.type} 근무`, start, end });
  // 야간 근무는 시작할 때 커피 한 잔 (다음 잘 시각까지 6시간이 넘게 남아요)
  if (night) cards.push({ type: 'coffee', title: '근무 시작 커피 한 잔', start: addMin(start, 10) });
  // 근무가 끝나고 잘 시각의 6시간 전이 카페인 마감
  const nextSleep = addMin(end, profile.commuteMin + 30);
  cards.push({ type: 'caffeine', title: '카페인 마감', start: addMin(nextSleep, -360) });

  return cards.sort((a, b) => a.start - b.start);
}

/**
 * 근무가 바뀌었을 때(입항 지연·작업 연장) 퇴근 뒤 계획을 다시 계산해요.
 * @param {{start:Date,end:Date}} range 바뀐 근무 시간 (shiftRange 결과)
 * @param {{date,start,end,type}|null} following 그다음 근무 (없으면 null)
 * @returns {{end:Date, sleep:{start:Date,end:Date}|null, caffeine:Date, restHours:number|null}}
 */
export function planAfter(range, following, profile) {
  const sleepAt = addMin(range.end, profile.commuteMin + 30);
  const caffeine = addMin(sleepAt, -360);
  if (!following) return { end: range.end, sleep: { start: sleepAt, end: addMin(sleepAt, 450) }, caffeine, restHours: null };
  const sleep = getDayPlan(following, range.end, profile).find((c) => c.type === 'sleep') || null;
  return { end: range.end, sleep, caffeine, restHours: (shiftRange(following).start - range.end) / 3600000 };
}
