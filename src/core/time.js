// 날짜·시각 계산. 자정을 넘기는 근무와 수면을 여기서 처리해요. 담당: A
// 날짜는 'YYYY-MM-DD', 시각은 'HH:MM', 일시는 'YYYY-MM-DDTHH:MM' 문자열로 주고받아요.

export const pad = (n) => String(n).padStart(2, '0');

export function toDate(date, hm) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = hm.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

export const parse = (iso) => new Date(iso);
export const toISO = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
export const toDay = (dt) => toISO(dt).slice(0, 10);
export const addMin = (dt, min) => new Date(dt.getTime() + min * 60000);

/** 근무의 실제 시작·끝. 끝이 시작보다 이르면 다음 날로 봐요. */
export function shiftRange(shift) {
  const start = toDate(shift.date, shift.start);
  let end = toDate(shift.date, shift.end);
  if (end <= start) end = addMin(end, 24 * 60);
  return { start, end };
}

export const hoursBetween = (a, b) => (b - a) / 3600000;

/** 오후 9:00 처럼 보여 주기 */
export function fmtTime(dt) {
  const h = dt.getHours();
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${h12}:${pad(dt.getMinutes())}`;
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const fmtDay = (dt) => `${dt.getMonth() + 1}월 ${dt.getDate()}일 ${WEEK[dt.getDay()]}요일`;
