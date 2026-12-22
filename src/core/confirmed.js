import { shiftRange, toDay } from './time.js';

const key = 'swimpyo.confirmed.v1';
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validate(packet) {
  const { schema, month, source, assignments } = packet;
  if (schema !== key || !['rotation', 'plan'].includes(source) ||
      !/^20\d\d-(0[1-9]|1[0-2])$/.test(month) || typeof month !== 'string' ||
      !Array.isArray(assignments) || assignments.length > 100) throw Error('format');
  const rows = assignments.map(({ date, start, end, grade, type, pause }) => {
    const off = type === 'OFF';
    if (![date,start,end].every(v => typeof v === 'string') ||
        !date.startsWith(month + '-') || !/^20\d\d-\d\d-\d\d$/.test(date) ||
        toDay(new Date(date + 'T12:00')) !== date || !clock.test(start) || !clock.test(end) ||
        !Number.isInteger(grade) || (off ? source !== 'rotation' || grade !== 0 || start !== end :
          start === end || type !== (end < start ? 'N' : 'D') || grade < 1 || grade > 5) ||
        (pause != null && (typeof pause !== 'string' || !clock.test(pause)))) throw Error('value');
    return {date, start, end, type, grade, pause};
  }).sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
  let until = 0;
  const dates = new Set();
  for (const row of rows) {
    if (source === 'rotation' && dates.has(row.date)) throw Error('duplicate');
    dates.add(row.date);
    if (row.type === 'OFF') continue;
    const {start,end} = shiftRange(row);
    if (start < until || end - start > 12*3600000) throw Error('overlap');
    until = end;
  }
  return {schema, month, source, assignments:rows};
}
export function received() {
  try { return validate(JSON.parse(localStorage.getItem(key))); } catch { return null; }
}

let link;
function stop() {
  if (link) window.opener?.postMessage({kind:'disconnect',token:link.token},link.origin);
  link = null;
}
export function forget() {
  stop();
  localStorage.removeItem(key);
}
export function importFile(packet) {
  const data = validate(packet);
  if (!data.assignments.length) throw Error('empty');
  localStorage.setItem(key,JSON.stringify(data));
  stop();
}
export function listenForDuty() {
  const token = new URLSearchParams(location.hash.split('?')[1]).get('receive');
  if (!window.opener || !token || !/^[a-f0-9-]{36}$/.test(token)) return;
  const origin = location.origin === 'http://127.0.0.1:8292'
    ? 'http://127.0.0.1:8291' : 'https://ionholic.github.io';
  link = {token,origin};
  history.replaceState(null,'','#week');
  window.addEventListener('message', e => {
    if (!link || e.source !== window.opener || e.origin !== origin ||
        e.data?.kind !== 'duty' || e.data.token !== token) return;
    try {
      const next = validate(e.data.packet);
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event('confirmed-change'));
    } catch { alert('확정표를 저장하지 못했어요. 시간 중복과 저장 공간을 확인해 주세요.'); }
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) stop();
  });
  window.opener.postMessage({kind:'ready',token},origin);
}

// Overlay only the published dates. Keep hand-entered shifts intact for disconnect.
export function withDuty(state, feed = received()) {
  if (!feed?.assignments.length) return state;
  const dates = new Set(feed.assignments.map(s => s.date));
  const shifts = state.shifts.filter(s => !dates.has(s.date)).concat(feed.assignments)
    .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
  return {...state, shifts};
}
