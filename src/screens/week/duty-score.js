import { shiftRange } from '../../core/time.js';

const hour = 3600000;
export function beforeShift(shift, sleeps, now) {
  const start = +shiftRange(shift).start;
  const intervals = sleeps.map(s => [+new Date(s.start), +new Date(s.end)])
    .filter(([a,b]) => b > a && b <= Math.min(start,+now) && b > start - 24*hour)
    .sort((a,b) => a[0]-b[0]);
  let end = start - 24*hour, total = 0;
  for (const [a,b] of intervals) {
    total += Math.max(0, b - Math.max(end,a));
    end = Math.max(end,b);
  }
  return total ? Math.round(total/60000) : null;
}

// Inspectable prototype index, not a fitted risk probability. Grade × hours
// is the same workload measure used in the manager's planning screen.
export function estimateDuty(shift, minutes) {
  const {start,end} = shiftRange(shift);
  const hours = (end-start)/hour;
  const load = hours*shift.grade;
  const night = shift.type === 'N' || start.getHours()<6 || end.getHours()>22;
  const fatigue = minutes == null ? null : Math.min(100, Math.round(
    load * 0.8 + hours + (night ? 10 : 0) + Math.min(35, Math.max(0, 7-minutes/60)*7)
  ));
  return {load, hours, fatigue, night};
}
