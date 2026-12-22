import { sendProof } from './proof.js';
import { apikey } from './demoBridge.js';
// 탭별 가상 배정만 다룹니다. 개인 근무표와 수면 저장소에는 접근하지 않습니다.
const prefix = 'shift-change.v1.';
export const managerUrl =
  location.port === '8292'
    ? 'http://127.0.0.1:8291/#shift-change'
    : 'https://ionholic.github.io/team7-hackathon/#shift-change';
export const keyFor = (role) => sessionStorage.getItem(prefix + role) || '';
export function forgetChange(role) {
  sessionStorage.removeItem(prefix + role);
}
export async function changeCall(role, op, fields = {}) {
  const remote = location.hostname === 'swimpyo.github.io';
  if (op==='request' && role==='worker' && fields.photo) {
    if(!remote)throw Error('local');
    const result=await sendProof({...fields,op:'shift'});
    sessionStorage.setItem(prefix+role,result.key);
    return result;
  }
  const payload = { role, op, key: keyFor(role), ...fields };
  const url = remote
    ? 'https://qvhaikojlfpzzmcaucke.supabase.co/rest/v1/rpc/swimpyo_shift_change'
    : '/api/shift-change';
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    method: 'POST',
    headers: { ...(remote ? { apikey } : {}), 'Content-Type': 'application/json' },
    body: JSON.stringify(remote ? { payload } : payload),
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw Error('offline');
  const result = await response.json();
  if (result.error) throw Error(result.error);
  sessionStorage.setItem(prefix + role, result.key);
  return result;
}
export function scheduleChange(role, data) {
  if (data.stage !== 'final') return;
  const { date, start, end, grade } = data.slot;
  const off = role === 'worker';
  return {
    name: off ? '김민수' : data.name,
    role,
    date,
    type: off ? 'OFF' : 'N',
    start: off ? '00:00' : start,
    end: off ? '00:00' : end,
    grade: off ? 0 : grade,
  };
}
