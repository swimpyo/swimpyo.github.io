// 근무표 점수 화면 맨 위: 이번 주 잔 시간 · 요일별 수면과 피로 · 다음 근무 전 수면. 담당: D
// 시안 A "채운 시간" (2026-12-22 사용자 선택). 계산은 src/salus 결과를 날짜별로 나누기만 해요.
import { load } from '../../core/store.js';
import { toMin, fmtDate, fmtHM, DAY } from '../../salus/src/js/time.js';
import { signalOf } from './signal.js';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const PX_PER_HOUR = 17.75; // 막대 높이. 8시간 = 142px
const MAX_BAR = 178;
const sum = (list) => list.reduce((a, v) => a + v, 0);

/** 480 → '8시간', 410 → '6시간 50분' */
const long = (min) => {
  const h = Math.floor(min / 60); const m = Math.round(min % 60);
  return `${h || !m ? `${h}시간` : ''}${h && m ? ' ' : ''}${m ? `${m}분` : ''}`;
};
/** 410 → '6:50' (휴대폰 막대 위) */
const short = (min) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;

/** 다른 화면(수면 입력·샘플)이 적은 수면도 계산에 넣어요. 같은 잠은 salus 기록을 먼저 써요. */
export function withAppSleeps(raw) {
  const own = raw.sleepRecords || [];
  const at = (v) => v.replace('T', ' ');
  const extra = load().sleeps.map((s) => ({ start: at(s.start), end: at(s.end) }))
    .filter((s) => !own.some((r) => r.start < s.end && s.start < r.end));
  return { ...raw, sleepRecords: [...own, ...extra] };
}

/** 잠 목록을 자정 기준으로 나눠 7일의 분으로 더해요 */
function splitByDay(sleeps, start, from = -Infinity, to = Infinity) {
  return Array.from({ length: 7 }, (_, i) => sum(sleeps.map((s) => Math.max(0,
    Math.min(s.end, start + (i + 1) * DAY, to) - Math.max(s.start, start + i * DAY, from)))));
}

/**
 * @param plan 기록을 넣은 그 주 계산, base 기록 없이 계산한 추천 수면
 * @returns {{date, slept, left, missed, target, past, today}[]} 분 단위
 */
export function weekDays(plan, base, weekStart, now) {
  const start = toMin(weekStart);
  const slept = splitByDay(plan.modelSleeps.filter((s) => s.source === 'record'), start, -Infinity, now);
  const left = splitByDay(plan.modelSleeps.filter((s) => s.source !== 'record'), start, now);
  const target = splitByDay(base.modelSleeps, start);
  return slept.map((v, i) => {
    const t = start + i * DAY;
    return { date: fmtDate(t), slept: v, left: left[i], target: target[i],
      missed: Math.max(0, target[i] - v - left[i]), past: t + DAY <= now, today: t <= now && now < t + DAY };
  });
}

/** 지금 뒤에 오는 첫 추천 수면과, 그 뒤 첫 근무에 걸친 피로 경고 */
export function nextSleep(plans, shifts, warnings, now, commuteOut) {
  const sleep = plans.flatMap((p) => p.modelSleeps)
    .filter((s) => s.source !== 'record' && s.start > now).sort((a, b) => a.start - b.start)[0];
  if (!sleep) return null;
  const shift = shifts.find((s) => s.calcStart >= sleep.end);
  const warn = shift && warnings.find((w) => w.end > shift.calcStart && w.start < shift.calcEnd + commuteOut);
  return { sleep, warn: warn || null };
}

export const WEEK_CSS = `
.ws { display: flex; flex-direction: column; gap: 12px; font-feature-settings: "tnum"; word-break: keep-all;
  --short: repeating-linear-gradient(135deg, var(--brand-deep) 0 1.5px, var(--surface) 1.5px 5px); }
.ws h2 { margin: 0; font-size: 17px; }
.ws-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); padding: 20px;
  box-shadow: inset 0 0 0 3px var(--surface), inset 0 0 0 4px rgba(191,174,140,.45); display: flex; flex-direction: column; gap: 12px; }
.ws-total { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; font-size: 28px; line-height: 1.4; }
.ws-total small { font-size: 15px; color: var(--sub); }
.ws-track { display: flex; gap: 2px; height: 20px; border: 1.5px solid var(--brand-deep); border-radius: 999px; overflow: hidden; background: var(--short); }
.ws-track.full { background: var(--ink); }
.ws-track .got { background: var(--ink); }
.ws-left { background: var(--surface); border: 2px dashed var(--brand-deep); }
.ws-short { background: var(--short); border: 1.5px solid var(--brand-deep); }
.ws-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12px; color: var(--sub); }
.ws-legend span { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
.ws-legend i { width: 14px; height: 10px; border-radius: 3px; }
.ws-legend i.past { background: var(--brand-deep); } .ws-legend i.today { background: var(--ink); }
.ws-legend i.ws-short { border-width: 1px; }
.ws-legend i.done, .ws-legend i.soon { border-radius: 999px; border: 1px solid var(--level-red-ink); }
.ws-legend i.done { background: var(--level-red-ink); }
.ws-grid { display: grid; grid-template-columns: 36px repeat(7, minmax(0, 1fr)); }
.ws-col { display: flex; flex-direction: column; align-items: center; min-width: 0; border-radius: var(--r-sm); font-size: 13px; }
.ws-col.today { background: var(--bg); }
.ws-cell { width: 100%; height: 48px; flex: none; display: flex; align-items: center; justify-content: center; border-top: 1px solid var(--line); white-space: nowrap; }
.ws-cell.day { border-top: 0; border-bottom: 1px solid var(--line); }
.ws-col.head { font-size: 12px; color: var(--sub); }
.ws-col.head .ws-cell { justify-content: flex-start; }
.ws-plot { width: 100%; height: 206px; margin: 8px 0 12px; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; }
.ws-plot > span { font-size: 12px; white-space: nowrap; }
.ws-plot > span.rec { color: var(--sub); }
.ws-bar { width: 24px; display: flex; flex-direction: column; gap: 2px; }
.ws-bar i { display: block; border-radius: 4px; }
.ws-bar .got { background: var(--brand-deep); }
.ws-col.today .ws-bar .got { background: var(--ink); }
.ws-shift { padding: 0 8px; border-radius: 999px; line-height: 1.6; }
.ws-shift.주 { background: var(--shift-d); } .ws-shift.야 { background: var(--shift-n); }
.ws-fat { padding: 4px; border-radius: 999px; font-size: 12px; line-height: 1.6; border: 1px solid; }
.ws-fat.green { color: var(--level-green-ink); } .ws-fat.yellow { color: var(--level-yellow-ink); } .ws-fat.red { color: var(--level-red-ink); }
.ws-fat.done.green { background: var(--level-green-ink); } .ws-fat.done.yellow { background: var(--level-yellow-ink); } .ws-fat.done.red { background: var(--level-red-ink); }
.ws-fat.done b { color: var(--night-ink); }
.ws-none { color: var(--sub); }
.ws-next { display: flex; flex-direction: column; gap: 12px; }
.ws-warn { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 15px; color: var(--level-red-ink); }
.ws-warn svg { flex: none; }
.ws-when { margin: 0; font-size: 24px; line-height: 1.4; }
.ws-avoid { margin: 0; font-size: 15px; }
.ws .wide { display: none; }
@media (max-width: 699px) { .ws-next h2, .ws-avoid { display: none; } }
@media (min-width: 700px) {
  .ws .wide { display: inline; } .ws .narrow { display: none; }
  .ws-bar { width: 44px; } .ws-fat { padding: 4px 8px; font-size: 13px; } .ws-grid { grid-template-columns: 64px repeat(7, minmax(0, 1fr)); }
  .ws-col { font-size: 15px; } .ws-plot > span { font-size: 13px; } .ws-when { font-size: 28px; }
  .ws-next { flex-direction: row; align-items: center; justify-content: space-between; }
  .ws-next .btn { width: 220px; flex: none; }
}
`;

const WARN_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4L2.5 20h19L12 4z"/><path d="M12 10v4M12 17h.01"/></svg>';

function dayName(t, now) {
  const d = Math.floor(t / DAY) - Math.floor(now / DAY);
  if (d === 0) return '오늘';
  if (d === 1) return '내일';
  return `${Number(fmtDate(t).slice(5, 7))}월 ${Number(fmtDate(t).slice(8))}일`;
}

function column(d, shift, name, now, px) {
  const day = Number(d.date.slice(8)); const dow = WEEK[new Date(toMin(d.date) * 60000).getUTCDay()];
  const h = (min) => Math.max(4, Math.round(min / 60 * px));
  const showLeft = !d.slept && d.left > 0;
  const min = showLeft ? d.left + d.missed : d.slept;
  const label = min ? `<span class="${showLeft ? 'rec' : ''}"><span class="wide">${showLeft ? '추천 ' : ''}${long(min)}</span><span class="narrow">${short(min)}</span></span>`
    : '<span class="rec">–</span>';
  const s = shift && shift.avg != null ? signalOf(shift.avg) : null;
  const done = shift && shift.calcEnd <= now;
  const aria = `${day}일 ${dow}요일, ${d.slept ? `잔 시간 ${long(d.slept)}` : '수면 기록 없음'}, 추천 ${long(d.target)}, 근무 ${name || '없음'}${s ? `, 피로도${done ? '' : ' 예상'} ${s.label}` : ''}`;
  return `<div class="ws-col${d.today ? ' today' : ''}" role="img" aria-label="${aria}">
    <div class="ws-cell day">${d.today ? '오늘' : `${day}일<span class="wide">&nbsp;${dow}</span>`}</div>
    <div class="ws-plot">${label}<div class="ws-bar">
      ${d.missed >= 5 ? `<i class="ws-short" style="height:${h(d.missed)}px"></i>` : ''}
      ${d.left ? `<i class="ws-left" style="height:${h(d.left)}px"></i>` : ''}
      ${d.slept ? `<i class="got" style="height:${h(d.slept)}px"></i>` : ''}</div></div>
    <div class="ws-cell"><span class="ws-shift ${name || ''}">${name || '–'}</span></div>
    <div class="ws-cell">${s ? `<span class="ws-fat ${s.key}${done ? ' done' : ''}"><b>${s.label}</b></span>` : '<span class="ws-none">–</span>'}</div></div>`;
}

export function weekView({ days, shifts, schedule, next, now }) {
  const slept = sum(days.map((d) => d.slept)); const left = sum(days.map((d) => d.left)); const target = sum(days.map((d) => d.target));
  const whole = Math.max(1, slept + left + sum(days.map((d) => d.missed)));
  const current = days.some((d) => d.today);
  const px = Math.min(PX_PER_HOUR, MAX_BAR / Math.max(1, ...days.map((d) => (d.slept + d.left + d.missed) / 60)));
  const pct = (v) => `${(v / whole * 100).toFixed(2)}%`;
  const full = whole - slept - left < 1;
  return `<section class="ws-card"><h2>${current ? '이번 주 잔 시간' : '잔 시간'}</h2>
      <div class="ws-total">${long(slept)}<small>추천 ${long(target)}</small></div>
      <div class="ws-track${full && !left ? ' full' : ''}" role="img" aria-label="추천 ${long(target)} 중 ${long(slept)} 잤어요">
        ${slept ? `<span class="got" style="width:${pct(slept)}"></span>` : ''}${left ? `<span class="ws-left" style="width:${pct(left)}"></span>` : ''}</div></section>
    <section class="ws-card"><h2>요일별 수면과 피로</h2>
      <div class="ws-legend"><span><i class="past"></i>잔 시간</span>${current ? '<span><i class="today"></i>오늘 잔 시간</span>' : ''}
        <span><i class="ws-left"></i>남은 추천</span><span><i class="ws-short"></i>못 채운 시간</span>
        <span><i class="done"></i>피로도</span><span><i class="soon"></i>피로도 예상</span></div>
      <div class="ws-grid"><div class="ws-col head" aria-hidden="true"><div class="ws-cell day">날짜</div><div class="ws-plot"></div><div class="ws-cell">근무</div><div class="ws-cell">피로도</div></div>
        ${days.map((d) => column(d, shifts.find((s) => s.date === d.date), schedule[d.date], now, px)).join('')}</div></section>
    ${current && next ? `<section class="ws-card ws-next"><div class="ws-next" style="flex-direction:column;align-items:flex-start;gap:4px"><h2>다음 근무 전 수면</h2>
      ${next.warn ? `<p class="ws-warn">${WARN_ICON}${dayName(next.warn.start, now)} ${fmtHM(next.warn.start)}–${fmtHM(next.warn.end)} 피로가 높을 때이니</p>` : ''}
      <p class="ws-when">${dayName(next.sleep.start, now)} ${fmtHM(next.sleep.start)}–${fmtHM(next.sleep.end)}에 주무세요</p>
      ${next.warn ? `<p class="ws-avoid">${dayName(next.warn.start, now)} 그 시간에는 운전·위험 작업을 피해요</p>` : ''}</div>
      <button class="btn" data-act="notify">알림 받기</button></section>` : ''}`;
}
