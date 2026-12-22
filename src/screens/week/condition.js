import { shiftRange, fmtLen } from '../../core/time.js';
import { received } from '../../core/confirmed.js';
import { query } from '../../core/router.js';
import { load } from '../../core/store.js';
import { sampleData } from '../../data/sample.js';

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

export function badge(value) {
  if (value == null) return '<p class="wk-help">수면 기록이 있어야 컨디션을 계산할 수 있어요.</p>';
  const fatigue = Math.round(value);
  const [key, title] = fatigue < 40 ? ['good','양호'] : fatigue < 60 ? ['watch','주의'] : ['rest','휴식 권장'];
  return `<div class="seal-card ${key}">
    <div class="seal-ring" style="--fill:${100-fatigue}%"><div class="seal-face"></div></div>
    <div><small>컨디션 · ${title}</small><strong>${100-fatigue}<small> / 100점</small></strong>
    <span>예상 피로 ${fatigue}점</span></div>
  </div>
  <div class="duty-scale" aria-hidden="true"><i style="left:${fatigue}%"></i></div>
  <div class="duty-labels"><span>피로 0–39</span><span>40–59</span><span>60–100</span></div>`;
}

export function dutyPanel(root, days) {
  const feed = received();
  if (!feed) return;
  const shifts = feed.assignments.filter(s => s.type !== 'OFF');
  if (!shifts.length) {
    root.innerHTML = '<p class="wk-help">이번 달 확정 배정이 없어요.</p>';
    return;
  }
  const sleeps = load().sleeps;
  const now = new Date();
  const current = shifts.findIndex(s => shiftRange(s).end > now);
  const requested = shifts.findIndex(s => s.date === query().duty);
  const closest = current < 0 ? shifts.length - 1 : current;
  const lastWithSleep = shifts.findLastIndex(s => shiftRange(s).start <= now && beforeShift(s, sleeps, now));
  const which = requested >= 0 ? requested : !beforeShift(shifts[closest], sleeps, now) && lastWithSleep >= 0
    ? lastWithSleep : closest;
  const examples = sampleData().sleeps;
  const demo = sleeps.some(s => examples.some(x => x.start===s.start && x.end===s.end));
  const options = shifts.map((s,i) => `<option value="${i}">${s.date.slice(5)} · ${s.start}–${s.type==='N'?'익일 ':''}${s.end} · 강도 ${s.grade}</option>`).join('');
  root.innerHTML = `<section class="wk-panel duty-panel">
    <h2>내 컨디션 <small>${feed.month} · 관리자 확정</small></h2>
    <select aria-label="확정 근무 선택">${options}</select>
    <div class="duty-result" aria-live="polite"></div>
    ${current >= 0 ? '<button class="link" data-next>진행 중이거나 다음인 근무 보기</button>' : ''}
    <details><summary>근무별 부담과 점수 기준</summary>
    <p>막대는 근무 시간 × 확정 강도(1~5)예요. 한 날짜에 여러 건이면 배정별로 계산해요.</p>
    ${shifts.map((s,i) => {
      const {load} = estimateDuty(s,null);
      return `<button data-duty="${i}"><span>${s.date.slice(5)} ${s.start}</span><i style="width:${load/60*100}%"></i><span>${load.toFixed(1)}</span></button>`;
    }).join('')}
    <p>피로는 업무 부담 × 0.8에 근무 시간당 1점, 야간 10점, 7시간에서 부족한 수면 1시간당 7점(최대 35점)을 더해 100점으로 제한해요. 컨디션은 100에서 피로를 뺀 값이에요.</p>
    <p>피로 40점 미만은 양호, 40~59점은 주의, 60점 이상은 휴식 권장이에요. 시연용 기준이며 의료 진단이나 작업 가능 여부를 판단하지 않아요.</p></details>
  </section>`;
  const select = root.querySelector('select');
  const result = root.querySelector('.duty-result');
  select.selectedIndex = which;
  function show(compare = false) {
    const s = shifts[select.selectedIndex];
    const minutes = beforeShift(s,sleeps,now);
    const recent = days.findLast(d => d.sleeps.some(x => new Date(x.end)<=now));
    const alternative = compare && recent ? recent.sleeps.filter(x => new Date(x.end)<=now)
      .reduce((sum,x) => sum + Math.round((new Date(x.end)-new Date(x.start))/60000),0) : null;
    const {load,hours,fatigue} = estimateDuty(s, minutes ?? alternative);
    const elapsed = shiftRange(s).end <= now;
    const sleepText = minutes ? '출근 전 24시간 수면 ' + fmtLen(minutes)
      : alternative ? recent.date.slice(5) + ' 수면 ' + fmtLen(alternative) + ' 가정'
      : '출근 전 24시간에 완료한 수면이 없어요';
    result.innerHTML = `<p class="wk-help">${elapsed?'지난 배정':'확정 배정'} · ${fmtLen(Math.round(hours*60))} · 부담 ${load.toFixed(1)}점·시간${s.pause?' · 휴게 '+s.pause:''}</p>
      <p class="duty-sleep">${sleepText}${demo?' · 예시 기록 포함':''}</p>
      ${badge(fatigue)}
      ${!minutes && recent ? '<button class="link" data-compare></button>' : ''}`;
    const button = result.querySelector('[data-compare]');
    if (button) {
      button.textContent = compare ? '가정 해제' : '최근 수면으로 가정해 보기';
      button.onclick = () => show(!compare);
    }
    root.querySelectorAll('[data-duty]').forEach(b => b.setAttribute('aria-pressed',+b.dataset.duty===select.selectedIndex));
    const next = root.querySelector('[data-next]');
    if (next) {
      next.hidden = current === select.selectedIndex;
      next.onclick = () => { select.selectedIndex = current; show(); };
    }
  }
  select.onchange = () => show();
  root.querySelectorAll('[data-duty]').forEach(b => { b.onclick=()=>{select.selectedIndex=+b.dataset.duty;show();select.focus();}; });
  show();
}
