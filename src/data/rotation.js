// 관리자 근무표와 동일한 가상 A조. 월요일부터 3주씩 반복한다.
const cycle = 'NNODDNO' + 'ODNNNOD' + 'DDDOODN';
export function sampleDuty(date) {
  const day = (Date.parse(date) - Date.parse('2026-12-21')) / 86400000;
  const code = cycle[((day % 21) + 21) % 21];
  return code === 'O' ? 'OFF' : code;
}
