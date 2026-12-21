// 항만 상황 샘플 (입항 예정·혼잡·날씨). 담당: A
// 지금은 시연용 가짜 값이에요. 실제로는 AIS 선박 위치 서비스의 입항 예정 시각(ETA)과
// 기상청 단기예보(풍속·기온)를 받아 같은 모양으로 넘기면 돼요 (docs/field-features.md).
// 선박·부두 이름은 지어낸 이름이에요.
import { planRange, addMin } from '../core/time.js';

/**
 * @param {{date,start,end,type}} shift 근무 (근무 시작 = 원래 입항 예정에 맞춘 시각으로 봐요)
 * @returns {{vessel:string, berth:string, planned:Date, eta:Date, lateMin:number, waiting:number, wind:number, temp:number, feels:number, cargo:string}}
 */
export function portStatus(shift) {
  const planned = planRange(shift).start;
  const lateMin = 70;   // 시연: 앞 배 하역이 늦어져 70분 늦게 들어와요
  return {
    vessel: '한바다 7호', berth: '신항 3번 선석', cargo: '열연 코일 · 혼합 화물',
    planned, eta: addMin(planned, lateMin), lateMin,
    waiting: 4,          // 묘박지 대기 선박
    wind: 12, temp: -3, feels: -11,
  };
}
