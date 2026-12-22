import {sendProof} from '../../core/proof.js';
// 주간 탭: 최근 7일 수면 막대 + 7시간 선 + 체크 결과 점 + 맨 위 경고 한 줄. 담당: E
// 요일을 누르면 그날 상세(근무·수면·체크)를 시트로 보여 줘요.
// 수면 기록과 야간 근무 추정치를 나눠 보여 줘요.
//
// TODO (완료 기준은 README.md)
// [ ] 지난주·다음 주로 넘겨 보기
// [ ] 경고 한 줄을 눌렀을 때 "왜?" 시트
import { loadStyle, openSheet } from '../../ui/funnel.js';
import { go, query } from '../../core/router.js';
import { load,update } from '../../core/store.js';
import { recentDays } from '../../core/selectors.js';
import { RULES, getWeekWarning, LEVEL_LABEL } from '../../core/fatigue.js';
import { parse, fmtTime, fmtDay, shiftRange } from '../../core/time.js';
import { REST, SLEEPINESS_5, INTENSITY_5 } from '../../data/scales.js';
import { showEstimates } from './insights.js';
import { showHistory } from './history.js';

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
      <div class="wk-switch" role="group" aria-label="주간 보기">
        <button data-mode="records">수면 기록</button>
        <button data-mode="scores">점수와 예측</button>
        <button data-mode="history">변화 추이</button>
      </div>
      <div class="wk-history" hidden></div>
      <div class="wk-estimates" hidden></div>
      <div class="wk-records">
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
            <span class="wk-day">${isToday ? '오늘' : WEEK[dt.getDay()]}</span>
            <span class="wk-shift ${d.shift ? d.shift.type : ''}">${d.shift && d.shift.type !== 'OFF' ? ({ D: '주', E: '저', N: '야' }[d.shift.type] || d.shift.type) : '휴'}</span>
          </button>`;
        }).join('')}
      </div>
      </div>
      <div class="spacer"></div>
      <div class="actions"><button class="btn" data-go="/sleep">수면 기록하기</button></div>
    </section>`;

  const estimates = root.querySelector('.wk-estimates');
  const history = root.querySelector('.wk-history');
  function select(mode) {
    history.hidden = mode !== 'history';
    root.querySelector('.wk-head h1').textContent = history.hidden ? '최근 7일' : '나의 기록';
    root.querySelector('.wk-head span').hidden = !history.hidden;
    if (!history.hidden && !history.childElementCount) showHistory(history);
    root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    root.querySelector('.wk-records').hidden = mode !== 'records';
    estimates.hidden = mode !== 'scores';
    if (!estimates.hidden && !estimates.childElementCount) showEstimates(estimates, days);
  }
  root.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => select(b.dataset.mode); });
  select(query().saved ? 'records' : query().view === 'history' ? 'history' : 'scores');
  root.querySelector('[data-go]').onclick = () => go('/sleep');
  root.querySelectorAll('.wk-col').forEach((b) => { b.onclick = () => openDay(days[Number(b.dataset.i)], state); });
  // 수면 기록·정정 요청을 저장하고 막 왔으면 그날 막대를 반짝이고 상세를 열어요
  const saved = days.findIndex((d) => d.date === query().saved);
  if (saved >= 0) {
    root.querySelector(`.wk-col[data-i="${saved}"]`).classList.add('just-changed');
    setTimeout(() => openDay(days[saved], state), 700);
  }
}

/** 그날 상세 시트: 하루 24시간 띠(근무·잠·체크) + 잔 시간 + 근무 종료 기록 칸 */
function openDay(d, state) {
  const day0 = dateOf(d.date);
  const day1 = new Date(day0.getTime() + 24 * 3600000);
  // 하루 띠 안의 위치 (0~100%). 전날 밤에 잠든 건 0에서 잘라요
  const span = (a, b) => {
    const s = Math.max(a, day0), e = Math.min(b, day1);
    return e <= s ? null : `left:${((s - day0) / 864e5) * 100}%;width:${((e - s) / 864e5) * 100}%`;
  };
  const work = d.shift && d.shift.type !== 'OFF';
  const sr = work ? shiftRange(d.shift) : null;
  const shiftBar = work && span(sr.start, sr.end) ? `<i class="dd-block work ${d.shift.type}" style="${span(sr.start, sr.end)}"></i>` : '';
  const sleepBars = d.sleeps.map((x) => {
    const st = span(parse(x.start), parse(x.end));
    return st ? `<i class="dd-block ${x.nap ? 'nap' : 'sleep'}" style="${st}" title="${x.nap ? '낮잠' : '수면'} ${fmtTime(parse(x.start))}–${fmtTime(parse(x.end))}"></i>` : '';
  }).join('');
  const checkDots = d.checks.map((c) => `<i class="dd-dot ${c.level}" style="left:${((parse(c.at) - day0) / 864e5) * 100}%" title="${KIND[c.kind]} 체크 ${LEVEL_LABEL[c.level]}"></i>`).join('');
  const short = d.hours != null && d.hours < RULES.sleepYellow;
  const rep = (state.reports || []).find((r) => r.date === d.date);
  const tile = (label, value) => `<div class="dd-tile"><small>${label}</small><b>${value}</b></div>`;
  const reqs = (state.requests || []).filter((q) => q.date === d.date);

  const close = openSheet(fmtDay(day0), `
    <div class="dd-hero ${short ? 'short' : ''}">
      <b>${d.hours == null ? '-' : d.hours}<small>${d.hours == null ? '수면 기록 없음' : '시간 잤어요'}</small></b>
      <span>${d.shift ? SHIFT_NAME[d.shift.type] : '근무 없음'}${work ? ` · ${fmtTime(sr.start)}–${fmtTime(sr.end)}` : ''}</span>
    </div>
    <div class="dd-day" role="img" aria-label="하루 시간 띠">
      <div class="dd-lane"><span>근무</span><div>${shiftBar}</div></div>
      <div class="dd-lane"><span>잠</span><div>${sleepBars}</div></div>
      <div class="dd-lane"><span>체크</span><div>${checkDots}</div></div>
      <div class="dd-axis"><span></span><div><em>0</em><em>6</em><em>12</em><em>18</em><em>24시</em></div></div>
    </div>
    <ul class="dd-legend"><li><i class="sleep"></i>수면</li><li><i class="nap"></i>낮잠</li>${work ? `<li><i class="work ${d.shift.type}"></i>근무</li>` : ''}</ul>
    ${d.checks.length ? `<div class="dd-checks">${d.checks.map((c) => `<span class="dd-chip ${c.level}">${KIND[c.kind]} ${fmtTime(parse(c.at))} · ${LEVEL_LABEL[c.level]}</span>`).join('')}</div>` : ''}
    ${rep ? `<h3 class="dd-h">근무 종료 기록</h3><div class="dd-tiles">
      ${tile('끝난 시각', fmtTime(parse(rep.endAt)))}${tile('휴게', REST_LABEL[rep.rest] || rep.rest)}${tile('근무 후', SLEEPY_LABEL[rep.sleepinessAfter] || '-')}</div>` : ''}
    ${reqs.length ? `<div class="dd-checks">${reqs.map((q,i) => `<span data-reply="${i}" class="dd-chip req">정정 요청 · ${FIELD_LABEL[q.field]} ${valueLabel(q)} · ${q.status}</span>`).join('')}</div>` : ''}
    ${work ? '<button class="link wk-fix" data-fix>기록 정정 요청</button>' : ''}
    <p class="wk-note">직접 전송한 요청만 관리자와 공유돼요. 의료 상담이나 진단이 아닌 일반 정보예요.</p>`);
  reqs.forEach(async(q,i)=>{
    if(!q.sent)return;
    const el=document.querySelector('.sheet [data-reply="'+i+'"]');
    const key=sessionStorage.getItem('proof.'+q.id);
    if(!el||!key)return;
    try{
      const r=await sendProof({op:'status',key});
      if(r.decision){
        if(!['보류','승인','반려'].includes(r.decision))return;
        update(s=>{const item=s.requests.find(a=>a.id===q.id);if(item)item.status=r.decision;});
        el.textContent='정정 요청 · '+FIELD_LABEL[q.field]+' '+valueLabel(q)+' · '+r.decision+' · '+r.note;
      }else if(r.pair)el.textContent+=' · 연결 코드 '+r.pair;
    }catch(e){el.textContent+=e.message==='expired'?' · 연결 만료':' · 조회 실패';}
  });
  const fix = document.querySelector('.sheet [data-fix]');
  if (fix) fix.onclick = () => { close(); go(`/correction?date=${d.date}`); };
}

const REST_LABEL = Object.fromEntries(REST.map((o) => [o.value, o.label]));
const SLEEPY_LABEL = Object.fromEntries(SLEEPINESS_5.map((o) => [o.value, o.label]));
const FIELD_LABEL = { end: '끝난 시각', intensity: '작업 강도', rest: '휴게' };
const valueLabel = (q) => (q.field === 'end' ? fmtTime(parse(q.value))
  : q.field === 'intensity' ? (INTENSITY_5.find((o) => o.value === q.value) || {}).label : REST_LABEL[q.value]);
