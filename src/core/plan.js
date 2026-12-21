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
    const sleepStart = addMin(lastEnd, profile.commuteMin + 70);
    const latestWake = addMin(start, -(profile.prepMin + profile.commuteMin + 120));
    const sleepEnd = new Date(Math.min(addMin(sleepStart, 450).getTime(), latestWake.getTime()));
    if (sleepEnd > sleepStart) cards.push({ type: 'sleep', title: '본수면', start: sleepStart, end: sleepEnd });
  }
  if (night) {
    const napEnd = addMin(start, -90);
    cards.push({ type: 'nap', title: '근무 전 낮잠', start: addMin(napEnd, -60), end: napEnd });
  }
  cards.push({ type: 'check', title: '근무 전 체크', start: addMin(start, -60) });
  cards.push({ type: 'shift', title: `${nextShift.type} 근무`, start, end });
  // 근무가 끝나고 잘 시각의 6시간 전이 카페인 마감
  const nextSleep = addMin(end, profile.commuteMin + 70);
  cards.push({ type: 'caffeine', title: '카페인 마감', start: addMin(nextSleep, -360) });

  return cards.sort((a, b) => a.start - b.start);
}
