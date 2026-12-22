// 근무표 점수 화면 (handoff.md §1). 근무표 탭 → 위쪽 그래프 아이콘으로 열어요. 담당: D
// [근무표 점수 화면 정리] 명세 (2026-12-21): 3초 안에 "이번 달 근무가 얼마나 무리인지, 언제 조심해야 하는지"가 보이게.
// 순서 (2026-12-22 시안 A): 이번 주 잔 시간 → 요일별 수면과 피로 → 다음 근무 전 수면 (week-sleep.js)
//   → "자세히"를 누르면 결론 줄 → 근무별 신호등 → 점수 4항목 → 주간 그래프 → 피로 경고(접힘).
// 계산은 새로 만들지 않고 src/salus/ (sleep-algorithm 그대로) 를 salus-glue.js 로 불러요. 결과는 열 때마다 다시 계산해요.
// ③ 목표와 전략 패널은 handoff.md §7·§8-2 에서 "MVP에 넣을지 미정" 이라 넣지 않았어요.
import { loadRaw, weeksOfMonth, planWeek, emptyDaysOfMonth, scoreOf } from '../../salus/salus-glue.js';
import { CRITERIA, CRITERION_LABEL, SCORE_RULES, summarizeEvents } from '../../salus/src/js/score.js';
import { levelOf, WIN } from '../../salus/src/js/model.js';
import { DAY, toMin, fmtDate, fmtHM } from '../../salus/src/js/time.js';
import { withAppSleeps, weekDays, nextSleep, weekView, WEEK_CSS } from './week-sleep.js';
import { askPermission, scheduleInApp } from '../../core/notify.js';
import { toast } from '../../ui/funnel.js';
import { PRESSURE_SIGNAL, SIGNAL_COLOR, RED_TEXT, EMPTY_TEXT, signalOf, gradeOf, gradeText } from './signal.js';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
// 강조색은 4개: 신호등 초록·노랑·빨강 + 잠(진한 색). 근무·막대·선은 무채색.
const C = {
  sleep: 'var(--night-card)', work: 'var(--surface-2)', workLine: 'var(--sub)',
  pressure: 'var(--ink)', rhythm: 'var(--sub)', warn: 'var(--signal-red)', grid: 'var(--line)', sub: 'var(--sub)',
};
const NOTE = '근무표 점수는 의료적 판단이 아니며, 건강 진단이나 위험도를 나타내지 않습니다. 피로도는 근무표와 추천 수면(기록이 있으면 실제 수면)으로 계산한 모델 예상값입니다.';

const HEALTH_NOTE = '공개된 수면 건강 자료를 바탕으로 한 일반 정보이며, 의료 상담이나 진단을 대신하지 않습니다.';
let cancelAlarm = null; // 화면을 닫아도 앱이 열려 있으면 알림은 남아요

const svgIcon = (d, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  close: svgIcon('<path d="M6 6l12 12M18 6L6 18"/>'),
  left: svgIcon('<path d="M15 18l-6-6 6-6"/>'),
  right: svgIcon('<path d="M9 6l6 6-6 6"/>'),
  info: svgIcon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', 18),
  rotate: svgIcon('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 14a9 9 0 0 0 6 6M21 10a9 9 0 0 0-6-6"/>', 40),
};

const CSS = `
.sc { position: fixed; inset: 0; z-index: 20; background: var(--bg); color: var(--ink); font-family: var(--font); display: flex; flex-direction: column; }
.sc-top { display: flex; align-items: center; gap: 4px; padding: 10px 8px 4px; max-width: 980px; width: 100%; margin: 0 auto; }
.sc-top b { font-size: 21px; }
.sc-top { flex-wrap: wrap; justify-content: space-between; }
.sc-top > div { display: flex; align-items: center; gap: 4px; font-size: 15px; }
.sc-top .icon-btn[disabled] { opacity: .3; }
.sc-more { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); box-shadow: inset 0 0 0 3px var(--surface), inset 0 0 0 4px rgba(191,174,140,.45); }
.sc-more > summary { list-style: none; cursor: pointer; min-height: 60px; padding: 0 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 15px; }
.sc-more > summary::-webkit-details-marker { display: none; }
.sc-more > summary::after { content: '자세히'; font-size: 13px; color: var(--brand-deep); }
.sc-more[open] > summary::after { content: '접기'; }
.sc-more > .in { padding: 4px 20px 20px; display: flex; flex-direction: column; gap: 22px; }
.sc-scroll { flex: 1; overflow-y: auto; }
.sc-body { max-width: 980px; margin: 0 auto; padding: 4px 16px 32px; display: flex; flex-direction: column; gap: 12px; }
.sc-sec { display: flex; flex-direction: column; gap: 10px; }
.sc-sec h3 { margin: 0; font-size: 15px; font-weight: 700; }
.sc-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sc-sub { font-size: 12px; color: var(--sub); }

.sc-concl { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); padding: 14px 44px 12px 14px; display: flex; flex-direction: column; gap: 6px; }
.sc-concl .line1 { margin: 0; font-size: 17px; line-height: 1.55; font-weight: 500; word-break: keep-all; }
.sc-concl .line1 b { font-size: 22px; }
.sc-grade { display: inline-block; font-size: 13px; font-weight: 700; padding: 2px 10px; border-radius: 999px; vertical-align: 3px; }
.sc-concl .icon-btn { position: absolute; top: 8px; right: 6px; width: 36px; height: 36px; color: var(--sub); }
.sc-band:focus { outline: none; }
.sc-band:focus-visible { outline: 2px solid var(--ink); }

.sc-sum { display: flex; gap: 12px; font-size: 13px; color: var(--sub); align-items: center; flex-wrap: wrap; }
.sc-sum span { display: inline-flex; align-items: center; gap: 4px; }
.sc-sum i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
.sc-shifts { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 8px 4px; }
.sc-shifts > div { display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 11px; color: var(--sub); }
.sc-shifts i { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 12px; font-weight: 700; }
.sc-shifts i.none { background: var(--surface-2); color: var(--sub); font-weight: 500; }
.sc-shifts .next i { outline: 2px solid var(--ink); outline-offset: 2px; }
.sc-shifts .next small { color: var(--ink); font-weight: 700; }

.sc-bars { display: flex; flex-direction: column; gap: 12px; }
.sc-bar { display: grid; grid-template-columns: 48px 1fr 56px; gap: 4px 10px; align-items: center; }
.sc-bar .name { font-size: 14px; font-weight: 700; }
.sc-bar .track { height: 12px; background: var(--surface-2); border-radius: 6px; overflow: hidden; }
.sc-bar .fill { height: 100%; background: var(--ink); border-radius: 6px; }
.sc-bar .pts { font-size: 15px; font-weight: 700; text-align: right; }
.sc-bar .why { grid-column: 2 / 4; font-size: 12px; color: var(--sub); margin-top: -2px; }
.sc-bar.zero .pts, .sc-bar.zero .name { color: var(--sub); }

.sc-wk { display: flex; align-items: center; gap: 2px; font-size: 15px; font-weight: 700; }
.sc-wk .icon-btn[disabled] { opacity: .3; }
.sc-toggle { margin-left: auto; height: 36px; padding: 0 12px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); font-size: 13px; }
.sc-toggle[aria-pressed="true"] { background: var(--ink); color: var(--surface); border-color: var(--ink); }
.sc-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 12px; color: var(--sub); align-items: center; }
.sc-legend span { display: inline-flex; align-items: center; gap: 4px; }
.sc-legend i { display: inline-block; width: 14px; height: 10px; border-radius: 2px; }
.sc-legend i.line { height: 0; border-top: 2px solid; border-radius: 0; }
.sc-legend i.dash { border-top-style: dashed; }
.sc-graph { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); padding: 8px 4px; overflow-x: auto; }
.sc-inner { position: relative; min-width: 640px; }
.sc-graph.wide .sc-inner { min-width: 860px; }
.sc-inner svg { display: block; width: 100%; height: auto; touch-action: pan-x; user-select: none; -webkit-user-select: none; }
.sc-band { cursor: pointer; }
.sc-tip { position: absolute; top: 4px; transform: translateX(-50%); background: var(--ink); color: var(--surface); font-size: 12px; line-height: 1.45;
  padding: 6px 10px; border-radius: var(--r-sm); white-space: nowrap; pointer-events: none; z-index: 2; }
.sc-tip.warn { white-space: normal; width: 210px; pointer-events: auto; }
.sc-tip[hidden] { display: none; }
.sc-rot { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 28px 16px; text-align: center; color: var(--sub); background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); }
.sc-rot p { margin: 0; font-size: 15px; color: var(--ink); }
.sc-rot button { height: 44px; border: 0; background: none; color: var(--sub); text-decoration: underline; font-size: 14px; }

.sc-warns { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); }
.sc-warns summary { list-style: none; cursor: pointer; padding: 14px; display: flex; align-items: center; gap: 8px; font-size: 14px; }
.sc-warns summary::-webkit-details-marker { display: none; }
.sc-warns summary::after { content: '펼치기'; margin-left: auto; font-size: 12px; color: var(--sub); }
.sc-warns[open] summary::after { content: '접기'; }
.sc-warns summary i { width: 12px; height: 12px; border-radius: 2px; background: var(--signal-red); flex: none; }
.sc-warns .in { padding: 0 14px 14px; }
.sc-warns .in p { margin: 0 0 8px; font-size: 13px; font-weight: 700; color: var(--signal-red-ink); }
.sc-warns ul { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 4px 12px; font-size: 13px; }
.sc-note { margin: 0; font-size: 11px; line-height: 1.6; color: var(--sub); }
.sc-msg { margin: 0; font-size: 13px; color: var(--sub); }
.sc-empty { margin: 0; padding: 22px; text-align: center; background: var(--surface); border: 1px dashed var(--line); border-radius: var(--r-md); color: var(--sub); font-size: 15px; }

.sc-info h3 { margin: 18px 0 8px; font-size: 15px; }
.sc-info table { width: 100%; border-collapse: collapse; font-size: 13px; }
.sc-info td, .sc-info th { text-align: left; padding: 8px 4px; border-bottom: 1px solid var(--line); vertical-align: top; }
.sc-info th { color: var(--sub); font-weight: 500; }
.sc-info td.n { text-align: right; white-space: nowrap; font-weight: 700; }
@media (orientation: landscape) and (pointer: coarse) { .sc-inner { min-width: 0; } }
`;

const md = (dateStr) => { const [, m, d] = dateStr.split('-').map(Number); return `${m}/${d}`; };
const dowOf = (t) => WEEK[new Date(t * 60000).getUTCDay()];
const pts = (n) => (n === 0 ? '0점' : `−${Math.abs(n)}점`);
// 값은 버림으로 두 자리 (반올림하면 0.5996이 '0.60 보통'으로 보여 글자와 어긋나요)
const fmtV = (v) => (Math.floor(v * 100) / 100).toFixed(2);
const hasBatchim = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };

/** 감점 종류 → 짧은 이유 (결론 줄·막대 옆 한 줄) */
function kindText(g) {
  switch (g.kind) {
    case 'gapVeryShort': return `근무 사이 8시간 미만 휴식 ${g.count}회`;
    case 'gapShort': return `근무 사이 11시간 미만 휴식 ${g.count}회`;
    case 'long': return `12시간 넘는 근무 ${g.count}회`;
    case 'longNight': return `8시간 넘는 야간 ${g.count}회`;
    case 'night': return `야간 ${g.count}회`;
    case 'early': return `07시 전 출근 ${g.count}회`;
    case 'nights': return `야간 ${g.maxN}번 연속`;
    case 'workDays': return `${g.maxN}일 연속 근무`;
    case 'quickReturn': return `야간 뒤 바로 주간 ${g.count}회`;
    default: return '';
  }
}

/** 7일 그래프 (rules.md §3-3 크기 [제안]: 폭 860, plotTop 30, plotBottom 140) */
function weekSVG(plan, schedule, cutoff, showRhythm) {
  const W = 860, L = 44, Rt = 852, top = 30, bot = 140, H = 196;
  const ws = plan.graph.windowStart, we = plan.graph.windowEnd;
  const x = (t) => L + ((t - ws) / WIN) * (Rt - L);
  const y = (v) => bot - v * (bot - top);
  const clip = (a, b) => [Math.max(a, ws), Math.min(b, we)];
  const out = [`<defs><pattern id="sc-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="5" height="5" fill="var(--surface)"/><line x1="0" y1="0" x2="0" y2="5" stroke="${C.sleep}" stroke-width="2.2"/></pattern></defs>`];
  for (let i = 0; i <= 7; i++) out.push(`<line x1="${x(ws + i * DAY)}" x2="${x(ws + i * DAY)}" y1="${top - 8}" y2="${H - 20}" stroke="${C.grid}"/>`);
  for (let i = 0; i < 7; i++) {
    const t = ws + i * DAY;
    const ds = fmtDate(t);
    out.push(`<text x="${x(t + DAY / 2)}" y="16" text-anchor="middle" font-size="12" fill="var(--ink)">${Number(ds.slice(8))}일 <tspan font-weight="700">${schedule[ds] || ''}</tspan></text>`);
    for (const h of [6, 12, 18]) {
      out.push(`<line x1="${x(t + h * 60)}" x2="${x(t + h * 60)}" y1="${bot}" y2="${bot + 3}" stroke="${C.sub}"/>`);
      out.push(`<text x="${x(t + h * 60)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="${C.sub}">${h}</text>`);
    }
  }
  out.push(`<line x1="${L}" x2="${Rt}" y1="${bot}" y2="${bot}" stroke="${C.grid}"/>`);
  // 세로축: 피로도 (높음/낮음만)
  out.push(`<text transform="translate(11 ${(top + bot) / 2}) rotate(-90)" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">피로도</text>`);
  out.push(`<text x="${L - 4}" y="${top + 4}" text-anchor="end" font-size="9" fill="${C.sub}">높음</text>`);
  out.push(`<text x="${L - 4}" y="${bot}" text-anchor="end" font-size="9" fill="${C.sub}">낮음</text>`);
  // 막대: 잠(실제 = 진한 색, 추천 = 같은 색 빗금), 근무. 높이 같게
  const bh = 12, rowSleep = bot + 7, rowWork = bot + 7 + bh + 4;
  out.push(`<text x="${L - 4}" y="${rowSleep + 10}" text-anchor="end" font-size="9" fill="${C.sub}">잠</text>`);
  out.push(`<text x="${L - 4}" y="${rowWork + 10}" text-anchor="end" font-size="9" fill="${C.sub}">근무</text>`);
  for (const s of plan.modelSleeps) {
    const rec = s.source === 'record';
    const fill = rec ? C.sleep : 'url(#sc-hatch)';
    const [a, b] = clip(s.start, s.end);
    if (b > a) out.push(`<rect x="${x(a)}" y="${rowSleep}" width="${x(b) - x(a)}" height="${bh}" rx="2" fill="${fill}" stroke="${C.sleep}" stroke-width="1"><title>${rec ? '실제 수면' : '추천 수면'} ${fmtHM(s.start)}–${fmtHM(s.end)}</title></rect>`);
    if (s.faded && s.barEnd > s.end) {
      const [c, d] = clip(s.end, s.barEnd);
      if (d > c) out.push(`<rect x="${x(c)}" y="${rowSleep}" width="${x(d) - x(c)}" height="${bh}" rx="2" fill="${fill}" stroke="${C.sleep}" stroke-width="1" opacity=".35"/>`);
    }
  }
  for (const s of plan.shifts) {
    const [a, b] = clip(s.start, s.end);
    if (b > a) out.push(`<rect x="${x(a)}" y="${rowWork}" width="${x(b) - x(a)}" height="${bh}" rx="2" fill="${C.work}" stroke="${C.workLine}" stroke-width="1"><title>${s.isNight ? '야' : '주'} 근무 ${fmtHM(s.start)}–${fmtHM(s.end)}</title></rect>`);
  }
  // 누르고 있을 때만 쓰는 판 (띠보다 아래)
  out.push(`<rect class="sc-hit" x="${L}" y="0" width="${Rt - L}" height="${H}" fill="transparent"/>`);
  // 선: 피로도(수면 압력) 실선, 리듬은 토글을 켰을 때만 점선
  const p = plan.graph.points;
  const line = (key, list) => list.map((q, i) => `${i ? 'L' : 'M'}${x(q.t).toFixed(1)} ${y(q[key]).toFixed(1)}`).join('');
  if (p.length && showRhythm) out.push(`<path d="${line('rhythm', p)}" fill="none" stroke="${C.rhythm}" stroke-width="1.5" stroke-dasharray="5 4" pointer-events="none"/>`);
  const pp = p.filter((q) => q.t <= cutoff); // 근무표가 끝난 뒤에는 추천 잠이 없어 선을 멈춰요
  if (plan.graph.hasSleep && pp.length > 1) out.push(`<path d="${line('pressure', pp)}" fill="none" stroke="${C.pressure}" stroke-width="2" pointer-events="none"/>`);
  // 피로 경고: 빨간 띠만. 누르면 말풍선
  plan.warnings.forEach((w, i) => {
    const [a, b] = clip(w.start, w.end);
    if (b > a) out.push(`<rect class="sc-band" data-w="${i}" x="${x(a)}" y="${top}" width="${Math.max(6, x(b) - x(a))}" height="${bot - top}" fill="${C.warn}" opacity=".5" role="button" tabindex="0" aria-label="피로 경고 ${md(fmtDate(w.start))} ${fmtHM(w.start)}–${fmtHM(w.end)}"/>`);
  });
  out.push(`<line class="sc-cursor" x1="0" x2="0" y1="${top}" y2="${bot}" stroke="var(--ink)" stroke-width="1" visibility="hidden" pointer-events="none"/>`);
  return { svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${fmtDate(ws)}부터 7일 동안의 예상 피로도">${out.join('')}</svg>`, x, L, Rt, W };
}

export default function openScoreScreen({ year, month, onClose }) {
  const loaded = loadRaw(localStorage);
  if (loaded) loaded.raw = withAppSleeps(loaded.raw);
  const weeks = weeksOfMonth(year, month);
  const now = (() => { const d = new Date(); const p2 = (n) => String(n).padStart(2, '0');
    return toMin(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, `${p2(d.getHours())}:${p2(d.getMinutes())}`); })();
  const st = {
    week: Math.max(0, weeks.findIndex((w) => now >= toMin(w) && now < toMin(w) + 7 * DAY)),
    forceGraph: false,
    rhythm: false,
  };
  const phonePortrait = matchMedia('(orientation: portrait) and (pointer: coarse)');
  const prevFocus = document.activeElement;
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;

  const el = document.createElement('div');
  el.className = 'sc';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `${month}월 근무표 점수`);
  el.innerHTML = `<style>${CSS}${WEEK_CSS}</style>
    <div class="sc-top"><div><button class="icon-btn" data-act="close" aria-label="근무표로 돌아가기">${I.close}</button><b>근무표 점수</b></div><div class="sc-nav"></div></div>
    <div class="sc-scroll"><div class="sc-body"></div></div>`;
  document.body.appendChild(el);
  const body = el.querySelector('.sc-body');

  // ---------- 계산 (그 달에 걸친 주마다 한 번, 화면을 여는 동안만 보관) ----------
  const plans = new Map();
  let calcError = null;
  const planOf = (ws) => {
    if (!plans.has(ws)) plans.set(ws, planWeek(loaded.raw, ws));
    return plans.get(ws);
  };
  const basePlan = (ws) => planWeek({ ...loaded.raw, sleepRecords: [], skippedSleeps: [] }, ws); // 추천 수면만
  let month$ = null; // 이 달 근무·피로 경고 요약
  function computeMonth() {
    const all = weeks.map(planOf);
    const cutoff = Math.max(toMin(loaded.last) + DAY, ...all.flatMap((pl) => pl.modelSleeps.map((m) => m.end)));
    const pressureAt = new Map();
    for (const pl of all) if (pl.graph.hasSleep) for (const q of pl.graph.points) if (q.t <= cutoff) pressureAt.set(q.t, q.pressure);
    // 근무별 신호등: 근무 중 압력 평균 (0.4 / 0.6)
    const allShifts = all[0].shifts.map((s) => {
      const vals = [];
      for (let t = Math.ceil(s.calcStart / 10) * 10; t < s.calcEnd; t += 10) if (pressureAt.has(t)) vals.push(pressureAt.get(t));
      return { ...s, avg: vals.length ? vals.reduce((a, v) => a + v, 0) / vals.length : null };
    });
    const shifts = allShifts.filter((s) => s.date.startsWith(prefix));
    const next = shifts.find((s) => s.calcEnd > now);
    // 피로 경고: 주마다 나뉜 띠를 이어 붙이고 이 달 것만
    const ws = all.flatMap((pl) => pl.warnings).sort((a, b) => a.start - b.start);
    const merged = [];
    for (const w of ws) {
      const last = merged[merged.length - 1];
      if (last && w.start <= last.end) last.end = Math.max(last.end, w.end); else merged.push({ start: w.start, end: w.end });
    }
    const commuteOut = all[0].input.personal.commuteOutMin;
    const warnings = merged.filter((w) => fmtDate(w.start).startsWith(prefix)).map((w) => ({ ...w, where: whereOf(w, all[0].shifts, commuteOut) }));
    month$ = { cutoff, shifts, next, warnings, allShifts, sleepNext: nextSleep(all, allShifts, merged, now, commuteOut) };
  }

  /** 경고가 근무의 어디쯤인지 */
  function whereOf(w, shifts, commuteOut) {
    const s = shifts.find((x) => w.start < x.calcEnd + commuteOut && w.end > x.calcStart);
    if (!s) return '근무 밖';
    const kind = s.isNight ? '야간 근무' : '주간 근무';
    if (w.start >= s.calcEnd) return '퇴근길';
    if (s.calcEnd - w.end <= 120) return `${kind} 끝 무렵`;
    if (w.start - s.calcStart <= 120) return `${kind} 시작 무렵`;
    return `${kind} 중간`;
  }

  function warnSummary(list) {
    const count = new Map();
    for (const w of list) count.set(w.where, (count.get(w.where) || 0) + 1);
    const top = [...count.entries()].sort((a, b) => b[1] - a[1]);
    if (top.length === 1) return `모두 ${top[0][0]}`;
    if (top[0][1] > list.length / 2) return `대부분 ${top[0][0]}`;
    return top.slice(0, 2).map(([k, n]) => `${k} ${n}번`).join(' · ');
  }

  // ---------- 그리기 ----------
  function render() {
    if (!loaded) {
      body.innerHTML = `<div class="sc-concl"><p class="line1">${month}월 근무표가 비어 있어요</p></div>
        <p class="sc-empty">${EMPTY_TEXT}</p>
        <button class="btn" data-act="close">근무표로 가기</button>
        <p class="sc-note">${NOTE}</p>`;
      return;
    }
    if (!month$ && !calcError) { try { computeMonth(); } catch (err) { calcError = err; } }
    body.innerHTML = `<div class="ws"></div>
      <details class="sc-more"><summary>${scoreLine()}</summary><div class="in">
      ${conclusion()}
      <section class="sc-sec" aria-label="근무별 피로도">${shiftLights()}</section>
      <section class="sc-sec" aria-label="감점 4항목">${scoreBars()}</section>
      <section class="sc-sec sc-graph-sec" aria-label="주간 피로도 그래프"></section>
      ${warnList()}
      <p class="sc-note">${NOTE}</p></div></details>
      <p class="sc-note">${HEALTH_NOTE}</p>`;
    renderWeek();
    renderGraph();
  }

  // 0. 이번 주 잔 시간 · 요일별 수면과 피로 · 다음 근무 전 수면
  function weekRange() {
    const ws = weeks[st.week]; const we = fmtDate(toMin(ws) + 6 * DAY);
    const label = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
    return ws.slice(5, 7) === we.slice(5, 7) ? `${label(ws)} ~ ${Number(we.slice(8))}일` : `${label(ws)} ~ ${label(we)}`;
  }

  function renderWeek() {
    el.querySelector('.sc-nav').innerHTML = `
      <button class="icon-btn" data-wk="-1" aria-label="이전 주" ${st.week === 0 ? 'disabled' : ''}>${I.left}</button>
      <span aria-live="polite">${weekRange()}</span>
      <button class="icon-btn" data-wk="1" aria-label="다음 주" ${st.week === weeks.length - 1 ? 'disabled' : ''}>${I.right}</button>`;
    const box = body.querySelector('.ws');
    if (calcError) { box.innerHTML = `<p class="sc-msg">계산할 수 없어요: ${calcError.message}</p>`; return; }
    const ws = weeks[st.week];
    box.innerHTML = weekView({ days: weekDays(planOf(ws), basePlan(ws), ws, now), shifts: month$.allShifts,
      schedule: loaded.schedule, next: month$.sleepNext, now });
  }

  function scoreLine() {
    const empty = emptyDaysOfMonth(loaded.schedule, year, month).length;
    if (empty) return `${month}월 근무표 · 빈 날 ${empty}일`;
    const { total } = scoreOf(loaded, year, month);
    return `${month}월 근무표 점수 ${total}점 · ${gradeOf(total).label}`;
  }

  async function notifySleep() {
    const at = month$.sleepNext.sleep.start;
    const wait = (at - now) * 60000;
    if (wait >= DAY * 60000) { toast('아직 알림을 켤 수 없어요', '하루 안에 있는 수면만 알려 드려요'); return; }
    if (await askPermission() !== 'granted') { toast('알림을 켜지 못했어요', '브라우저 설정에서 알림을 허용해 주세요'); return; }
    if (cancelAlarm) cancelAlarm();
    const d = fmtDate(at).split('-').map(Number); const [h, m] = fmtHM(at).split(':').map(Number);
    cancelAlarm = scheduleInApp([{ at: new Date(d[0], d[1] - 1, d[2], h, m), title: '주무실 시간이에요', type: 'sleep' }]);
    toast('알림을 켰어요', `앱이 열려 있으면 ${fmtHM(at)}에 알려 드려요`);
  }

  // 1. 결론 줄
  function conclusion() {
    const empty = emptyDaysOfMonth(loaded.schedule, year, month);
    const info = `<button class="icon-btn" data-act="info" aria-label="점수를 매기는 방법">${I.info}</button>`;
    if (empty.length) {
      return `<div class="sc-concl"><p class="line1">${month}월 근무표 · 빈 날 ${empty.length}일이라 아직 점수를 낼 수 없어요</p>${info}
        <span class="sc-sub">이 달 근무표를 모두 채우면 채점할 수 있습니다. 점수 기준: ${gradeText()} (임시)</span></div>`;
    }
    const r = scoreOf(loaded, year, month);
    const g = gradeOf(r.total); const c = SIGNAL_COLOR[g.key];
    // 가장 큰 감점: 감점 합이 가장 큰 기준(막대 맨 위) 안에서 가장 큰 사건 종류
    const topC = [...CRITERIA].sort((a, b) => r.byCriterion[a] - r.byCriterion[b])[0];
    const top = r.byCriterion[topC] < 0 ? summarizeEvents(r.events).find((x) => x.criterion === topC) : null;
    const reason = top ? kindText(top) : '';
    const tail = top ? `${reason}${hasBatchim(reason) ? '이' : '가'} 가장 큰 감점` : '감점 없음';
    return `<div class="sc-concl">
      <p class="line1">${month}월 근무표 <b>${r.total}점</b> <span class="sc-grade" style="background:${c.bg};color:${c.ink}">${g.label}</span> · ${tail}</p>${info}
      <span class="sc-sub">점수 기준: ${gradeText()} (임시)</span></div>`;
  }

  // 2. 근무별 신호등
  function shiftLights() {
    const head = '<h3>근무별 피로도</h3>';
    if (calcError) return `${head}<p class="sc-msg">계산할 수 없어요: ${calcError.message}</p>`;
    const list = month$.shifts;
    if (!list.length) return `${head}<p class="sc-msg">이 달에는 근무가 없어요.</p>`;
    const n = Object.fromEntries(PRESSURE_SIGNAL.map((s) => [s.key, 0]));
    for (const s of list) if (s.avg != null) n[signalOf(s.avg).key] += 1;
    const sum = `<div class="sc-sum" aria-label="근무별 피로도 요약">${PRESSURE_SIGNAL.map((s) => `<span><i style="background:${SIGNAL_COLOR[s.key].bg}"></i>${s.color} ${n[s.key]}</span>`).join('<span>·</span>')}
      <span class="sc-sub">근무 중 피로도 평균 기준 (${PRESSURE_SIGNAL[0].below} / ${PRESSURE_SIGNAL[1].below})</span></div>`;
    const cells = list.map((s) => {
      const day = `${Number(s.date.slice(8))}일 ${s.isNight ? '야' : '주'}`;
      const isNext = month$.next && s.date === month$.next.date;
      if (s.avg == null) return `<div role="listitem"><i class="none">–</i><small>${day}</small></div>`;
      const sg = signalOf(s.avg); const c = SIGNAL_COLOR[sg.key];
      return `<div role="listitem" class="${isNext ? 'next' : ''}" aria-label="${day}${isNext ? ' (다음 근무)' : ''} ${sg.label} ${fmtV(s.avg)}">
        <i style="background:${c.bg};color:${c.ink}" title="근무 중 평균 ${fmtV(s.avg)}">${sg.label}</i><small>${isNext ? '다음 · ' : ''}${day}</small></div>`;
    }).join('');
    return `${head}${sum}<div class="sc-shifts" role="list">${cells}</div>`;
  }

  // 3. 점수 4항목: 가로 막대, 감점이 큰 순서
  function scoreBars() {
    const head = '<h3>감점</h3>';
    if (emptyDaysOfMonth(loaded.schedule, year, month).length) return `${head}<p class="sc-msg">이 달 근무표를 모두 채우면 감점이 보여요.</p>`;
    const r = scoreOf(loaded, year, month);
    const groups = summarizeEvents(r.events);
    const order = [...CRITERIA].sort((a, b) => r.byCriterion[a] - r.byCriterion[b]);
    const max = Math.max(1, ...CRITERIA.map((c) => -r.byCriterion[c]));
    return `${head}<div class="sc-bars">${order.map((c) => {
      const v = r.byCriterion[c];
      const why = groups.filter((g) => g.criterion === c).map(kindText).join(' · ') || '감점 없음';
      return `<div class="sc-bar${v === 0 ? ' zero' : ''}"><span class="name">${CRITERION_LABEL[c]}</span>
        <span class="track" role="img" aria-label="${CRITERION_LABEL[c]} ${pts(v)}"><span class="fill" style="display:block;width:${(-v / max) * 100}%"></span></span>
        <span class="pts">${pts(v)}</span><span class="why">${why}</span></div>`;
    }).join('')}</div>`;
  }

  // 5. 피로 경고 (접힘)
  function warnList() {
    if (calcError || !month$) return '';
    const list = month$.warnings;
    if (!list.length) return `<p class="sc-msg">${month}월에는 피로 경고가 없어요.</p>`;
    return `<details class="sc-warns"><summary><i></i><span>피로 경고 ${list.length}번 · ${warnSummary(list)}</span></summary>
      <div class="in"><p>운전·위험 작업은 피합니다.</p>
        <ul>${list.map((w) => `<li>${md(fmtDate(w.start))}(${dowOf(w.start)}) ${fmtHM(w.start)}–${fmtHM(w.end)}</li>`).join('')}</ul></div></details>`;
  }

  // 4. 주간 그래프
  function renderGraph() {
    const sec = body.querySelector('.sc-graph-sec');
    if (!sec) return;
    const head = '<h3>주간 피로도</h3>';
    if (calcError) { sec.innerHTML = `${head}<p class="sc-msg">계산할 수 없어요: ${calcError.message}</p>`; return; }
    const ws = weeks[st.week];
    const we = fmtDate(toMin(ws) + 6 * DAY);
    const nav = `<div class="sc-row"><span>${weekRange()}</span>
      <button class="sc-toggle" data-act="rhythm" aria-pressed="${st.rhythm}">일주기 리듬 보기</button></div>`;
    const legend = `<div class="sc-legend">
      <span><i style="background:${C.work};outline:1px solid ${C.workLine}"></i>근무</span>
      <span><i style="background:${C.sleep}"></i><i style="background:repeating-linear-gradient(45deg,${C.sleep} 0 2px,var(--surface) 2px 4px);outline:1px solid ${C.sleep}"></i>잠 (실제 · 추천)</span>
      <span><i class="line" style="color:${C.pressure}"></i>피로도</span>
      <span><i style="background:${C.warn}"></i>피로 경고</span>
      ${st.rhythm ? `<span><i class="line dash" style="color:${C.rhythm}"></i>일주기 리듬</span>` : ''}</div>`;
    if (phonePortrait.matches && !st.forceGraph) {
      sec.innerHTML = `${head}${nav}<div class="sc-rot">${I.rotate}<p>휴대폰을 가로로 돌리면 그래프가 보입니다.</p>
        <button data-act="force">세로로 그냥 볼게요</button></div>`;
      return;
    }
    let plan;
    try { plan = planOf(ws); } catch (err) { sec.innerHTML = `${head}${nav}<p class="sc-msg">계산할 수 없어요: ${err.message}</p>`; return; }
    const cutoff = month$ ? month$.cutoff : Infinity;
    const g = weekSVG(plan, loaded.schedule, cutoff, st.rhythm);
    const gapsHere = loaded.gaps.filter((d) => d >= ws && d <= we);
    sec.innerHTML = `${head}${nav}${legend}
      <div class="sc-graph${phonePortrait.matches ? ' wide' : ''}"><div class="sc-inner">${g.svg}<div class="sc-tip" hidden></div></div></div>
      ${plan.graph.hasSleep ? '' : '<p class="sc-msg">이 주에는 수면 기록과 추천 수면이 없어 예상 수면 압력을 그리지 않습니다.</p>'}
      ${cutoff < toMin(ws) + 7 * DAY ? `<p class="sc-msg">근무표가 ${md(loaded.last)}까지라 그 뒤는 피로도 선을 그리지 않았어요.</p>` : ''}
      ${gapsHere.length ? `<p class="sc-msg">근무표가 빈 날(${gapsHere.map(md).join(', ')})은 쉬는 날로 보고 계산했어요.</p>` : ''}`;
    bindGraph(sec, plan, g, cutoff);
  }

  function bindGraph(sec, plan, g, cutoff) {
    const inner = sec.querySelector('.sc-inner');
    const svg = inner.querySelector('svg');
    const tip = inner.querySelector('.sc-tip');
    const cursor = svg.querySelector('.sc-cursor');
    const P = plan.graph.points;
    const rv = P.map((q) => q.rhythm);
    const place = (vx) => {
      const left = (vx / g.W) * inner.clientWidth;
      tip.style.left = `${Math.min(Math.max(left, 110), inner.clientWidth - 110)}px`;
    };
    const hideCursor = () => { cursor.setAttribute('visibility', 'hidden'); if (!tip.classList.contains('warn')) tip.hidden = true; };
    // 피로 경고 띠: 누르면 그 자리에 말풍선
    const showWarn = (band) => {
      const w = plan.warnings[Number(band.dataset.w)];
      tip.className = 'sc-tip warn';
      tip.innerHTML = `<b>${md(fmtDate(w.start))}(${dowOf(w.start)}) ${fmtHM(w.start)}–${fmtHM(w.end)}</b><br>${RED_TEXT}`;
      tip.hidden = false;
      place(Number(band.getAttribute('x')) + Number(band.getAttribute('width')) / 2);
    };
    svg.querySelectorAll('.sc-band').forEach((band) => {
      band.addEventListener('click', (e) => { e.stopPropagation(); showWarn(band); });
      band.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showWarn(band); } });
    });
    if (!P.length) return;
    // 누르고 있는 동안만 세로 커서와 값 말풍선
    const pick = (ev) => {
      const box = svg.getBoundingClientRect();
      const vx = ((ev.clientX - box.left) / box.width) * g.W;
      const t = plan.graph.windowStart + ((vx - g.L) / (g.Rt - g.L)) * WIN;
      const q = P[Math.max(0, Math.min(P.length - 1, Math.round((t - P[0].t) / 10)))];
      cursor.setAttribute('x1', g.x(q.t)); cursor.setAttribute('x2', g.x(q.t)); cursor.setAttribute('visibility', 'visible');
      const pressure = plan.graph.hasSleep && q.t <= cutoff ? (() => { const s = signalOf(q.pressure); return `피로도 ${s.label} ${fmtV(q.pressure)}`; })() : '피로도 값 없음';
      tip.className = 'sc-tip';
      tip.innerHTML = `${md(fmtDate(q.t))}(${dowOf(q.t)}) ${fmtHM(q.t)} · ${pressure}${st.rhythm ? ` · 리듬 ${levelOf(q.rhythm, rv)}` : ''}`;
      tip.hidden = false;
      place(g.x(q.t));
    };
    const hit = svg.querySelector('.sc-hit');
    let down = false;
    hit.addEventListener('pointerdown', (ev) => { down = true; hit.setPointerCapture(ev.pointerId); pick(ev); });
    hit.addEventListener('pointermove', (ev) => { if (down) pick(ev); });
    const up = () => { down = false; hideCursor(); };
    hit.addEventListener('pointerup', up);
    hit.addEventListener('pointercancel', up);
    hit.addEventListener('lostpointercapture', up);
  }

  function openInfo() {
    const r = scoreOf(loaded, year, month);
    const R = SCORE_RULES;
    const rows = [
      ['간격', '앞 근무 끝 → 다음 근무 시작이 11시간 미만 (8시간 미만이면 −5)', `−${R.gapShort}`],
      ['길이', '근무 12시간 초과 (−3) 또는 야간 8시간 초과 (−2). 둘 다면 큰 것 하나', `−${R.long} / −${R.longNight}`],
      ['시간대', '야간 근무 하나 (−2), 07:00 전에 시작하는 주간 근무 하나 (−1)', `−${R.night} / −${R.early}`],
      ['반복', '연속 야간 4번째부터 (−3), 연속 근무 6일째부터 (−2), 야간 뒤 쉬는 날 2일 미만으로 주간 근무 (−3)', `−${R.nights} / −${R.workDays} / −${R.quickReturn}`],
    ];
    const bd = document.createElement('div');
    bd.className = 'sheet-backdrop';
    bd.style.zIndex = '30';
    bd.innerHTML = `<div class="sheet sc-info" role="dialog" aria-modal="true" aria-label="점수를 매기는 방법"><div class="grip"></div>
      <h2 style="margin:0 0 6px;font-size:18px">점수를 매기는 방법</h2>
      <p class="sc-note">100점에서 감점 합을 뺍니다 (0점 아래로 내려가지 않아요). 감점 값과 점수 기준(${gradeText()})은 임시 값이라 팀 점검 대상입니다.</p>
      <table><tr><th>기준</th><th>감점 사건</th><th>감점</th></tr>
        ${rows.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td class="n">${c}</td></tr>`).join('')}</table>
      <p class="sc-note" style="margin-top:8px">근거: 근로기준법 제59조 ②, Flo 2014, Eldevik 2013, Folkard &amp; Tucker 2003, HSE 교대근무 지침</p>
      ${r ? `<h3>${month}월 감점 ${r.events.length}개</h3>
        ${r.events.length ? `<table>${r.events.map((e) => `<tr><td>${md(e.date)}</td><td>${CRITERION_LABEL[e.criterion]} · ${e.reason}</td><td class="n">${e.points}</td></tr>`).join('')}</table>` : '<p class="sc-note">감점이 없어요.</p>'}` : ''}
      <button class="btn" data-close style="margin-top:16px">닫기</button></div>`;
    bd.addEventListener('click', (e) => { if (e.target === bd || e.target.closest('[data-close]')) bd.remove(); });
    el.appendChild(bd);
    bd.querySelector('[data-close]').focus();
  }

  function close() {
    el.remove();
    phonePortrait.removeEventListener('change', renderGraph);
    document.removeEventListener('keydown', onKey);
    if (prevFocus && prevFocus.focus) prevFocus.focus();
    if (onClose) onClose();
  }
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    const sheet = el.querySelector('.sheet-backdrop');
    const tip = el.querySelector('.sc-tip.warn:not([hidden])');
    if (sheet) sheet.remove(); else if (tip) tip.hidden = true; else close();
  };

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) {
      // 경고 말풍선 밖을 누르면 닫기
      const tip = el.querySelector('.sc-tip.warn');
      if (tip && !e.target.closest('.sc-tip')) tip.hidden = true;
      return;
    }
    if (b.dataset.wk) { st.week = Math.max(0, Math.min(weeks.length - 1, st.week + Number(b.dataset.wk))); renderWeek(); renderGraph(); return; }
    switch (b.dataset.act) {
      case 'close': close(); break;
      case 'info': openInfo(); break;
      case 'notify': notifySleep(); break;
      case 'force': st.forceGraph = true; renderGraph(); break;
      case 'rhythm': st.rhythm = !st.rhythm; renderGraph(); break;
      default:
    }
  });
  phonePortrait.addEventListener('change', renderGraph);
  document.addEventListener('keydown', onKey);

  // 처음 그릴 때 한 달 계산(주마다 0.1초 안팎)이 끝날 때까지 잠깐 안내를 보여요
  body.innerHTML = '<p class="sc-msg">계산하는 중…</p>';
  setTimeout(render, 0);
  el.querySelector('[data-act="close"]').focus();
  return close;
}
