// 주간 탭: 최근 7일 수면 막대 + 7시간 선 + 체크 결과 점 + 맨 위 경고 한 줄. 담당: E
// 요일을 누르면 그날 상세(근무·수면·체크)를 시트로 보여 줘요.
// 숫자와 근거는 시트 안에만. 화면에는 막대와 경고 한 줄만 둬요.
//
// TODO (완료 기준은 README.md)
// [ ] 지난주·다음 주로 넘겨 보기
// [ ] 경고 한 줄을 눌렀을 때 "왜?" 시트
import { loadStyle, openSheet } from '../../ui/funnel.js';
import { go } from '../../core/router.js';
import { load } from '../../core/store.js';
import { recentDays } from '../../core/selectors.js';
import { RULES, getWeekWarning, LEVEL_LABEL } from '../../core/fatigue.js';
import { parse, fmtTime, fmtDay, shiftRange } from '../../core/time.js';
import { REST, SLEEPINESS_5, INTENSITY_5 } from '../../data/scales.js';

loadStyle(new URL('./week.css', import.meta.url));

const MAX_H = 10;                                    // 막대 높이 기준 (10시간 = 꽉 참)
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const SHIFT_NAME = { D: '주간 근무', E: '저녁 근무', N: '야간 근무', OFF: '쉬는 날' };
const KIND = { pre: '근무 전', mid: '근무 중' };
const pct = (h) => `${Math.min(100, (h / MAX_H) * 100)}%`;
const dateOf = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export default function week(root) {
  const state = load();
  const days = recentDays(state, 7);
  const warn = getWeekWarning(days);
  const first = dateOf(days[0].date);
  const last = dateOf(days[days.length - 1].date);

  root.innerHTML = `
    <section class="wk">
      <header class="wk-head">
        <h1>최근 7일</h1>
        <span>${first.getMonth() + 1}월 ${first.getDate()}일 – ${last.getMonth() + 1}월 ${last.getDate()}일</span>
      </header>
      <p class="wk-warn ${warn.level}"><span class="wk-dot ${warn.level}" aria-hidden="true"></span>${warn.text}</p>
      <div class="wk-chart">
        <div class="wk-plot" aria-hidden="true"><div class="wk-goal" style="bottom:${pct(RULES.sleepYellow)}"><span>${RULES.sleepYellow}시간</span></div></div>
        ${days.map((d, i) => {
          const dt = dateOf(d.date);
          const isToday = i === days.length - 1;
          const aria = `${fmtDay(dt)}, ${d.hours == null ? '수면 기록 없음' : `수면 ${d.hours}시간`}${d.level ? `, 체크 ${LEVEL_LABEL[d.level]}` : ''}`;
          return `<button class="wk-col${isToday ? ' today' : ''}" data-i="${i}" aria-label="${aria}">
            <span class="wk-track">
              ${d.hours == null ? '<span class="wk-none">-</span>' : `
              <span class="wk-bar${d.hours < RULES.sleepYellow ? ' short' : ''}" style="height:${pct(d.hours)}">
                ${d.napHours ? `<i class="wk-nap" style="height:${(d.napHours / d.hours) * 100}%"></i>` : ''}
              </span>`}
            </span>
            <span class="wk-dot ${d.level || 'none'}" aria-hidden="true"></span>
            <span class="wk-day">${isToday ? '오늘' : WEEK[dt.getDay()]}</span>
            <span class="wk-shift ${d.shift ? d.shift.type : ''}">${d.shift && d.shift.type !== 'OFF' ? d.shift.type : '휴'}</span>
          </button>`;
        }).join('')}
      </div>
      <p class="wk-legend">막대는 잔 시간, 점은 체크 결과예요. 요일을 누르면 자세히 보여요.</p>
      <div class="spacer"></div>
      <div class="actions"><button class="btn" data-go="/sleep">수면 기록하기</button></div>
    </section>`;

  root.querySelector('[data-go]').onclick = () => go('/sleep');
  root.querySelectorAll('.wk-col').forEach((b) => { b.onclick = () => openDay(days[Number(b.dataset.i)], state); });
}

/** 그날 상세 시트: 근무 · 수면 · 체크 · 근무 종료 기록 · 정정 요청 */
function openDay(d, state) {
  const row = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
  const shift = d.shift
    ? (d.shift.type === 'OFF' ? row('근무', '쉬는 날')
      : row(SHIFT_NAME[d.shift.type], `${fmtTime(shiftRange(d.shift).start)} → ${fmtTime(shiftRange(d.shift).end)}`))
    : row('근무', '없음');
  const sleeps = d.sleeps.length
    ? d.sleeps.map((s) => row(s.nap ? '낮잠' : '수면', `${fmtTime(parse(s.start))} → ${fmtTime(parse(s.end))}`)).join('')
    : row('수면', '기록 없음');
  const checks = d.checks.map((c) => row(`${KIND[c.kind]} 체크 · ${fmtTime(parse(c.at))}`, LEVEL_LABEL[c.level])).join('');
  // 이날 시작한 근무의 종료 기록과 정정 요청 (관리자 앱과 같은 항목)
  const work = d.shift && d.shift.type !== 'OFF';
  const rep = (state.reports || []).find((r) => r.date === d.date);
  const report = rep ? [
    row('실제로 끝난 시각', fmtTime(parse(rep.endAt))),
    row('휴게', REST_LABEL[rep.rest] || rep.rest),
    row('근무 후 졸림', SLEEPY_LABEL[rep.sleepinessAfter] || '-'),
  ].join('') : '';
  const reqs = (state.requests || []).filter((q) => q.date === d.date)
    .map((q) => row(`정정 요청 · ${FIELD_LABEL[q.field]}`, `${valueLabel(q)} · ${q.status}`)).join('');
  const close = openSheet(fmtDay(dateOf(d.date)), `
    <ul class="wk-list">
      ${shift}${sleeps}
      ${d.hours != null ? row('모두 합쳐', `${d.hours}시간`) : ''}
      ${checks}${report}${reqs}
    </ul>
    ${work ? '<button class="link wk-fix" data-fix>기록 정정 요청</button>' : ''}
    <p class="wk-note">기록은 이 기기에만 저장돼요. 회사에 보내지 않아요.<br>의료 상담이나 진단이 아닌 일반 정보예요.</p>`);
  const fix = document.querySelector('.sheet [data-fix]');
  if (fix) fix.onclick = () => { close(); go(`/correction?date=${d.date}`); };
}

const REST_LABEL = Object.fromEntries(REST.map((o) => [o.value, o.label]));
const SLEEPY_LABEL = Object.fromEntries(SLEEPINESS_5.map((o) => [o.value, o.label]));
const FIELD_LABEL = { end: '끝난 시각', intensity: '작업 강도', rest: '휴게' };
const valueLabel = (q) => (q.field === 'end' ? fmtTime(parse(q.value))
  : q.field === 'intensity' ? (INTENSITY_5.find((o) => o.value === q.value) || {}).label : REST_LABEL[q.value]);
