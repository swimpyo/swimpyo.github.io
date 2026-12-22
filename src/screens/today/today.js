// 오늘 탭: 오늘 할 일을 카드 한 장씩 넘겨 봐요. 담당: C
// 한 화면에 카드 한 장만. 시간표 전체는 "전체 계획 보기" 시트에서.
// 오른쪽 위: 전체 계획(달력), 설정(톱니바퀴). 설정은 하단 탭에서 빠졌어요.
// TODO: 시간·상태에 따라 "지금 할 일 하나"를 보여 주기 (docs/flow.md 의 오늘 탭 표)
// 수면·낮잠 카드에서 실제로 잤는지 기록해요 (2026-12-21). 저장은 src/salus/sleep-records.js (salus.v1.sleepRecords).
// 햇빛 카드(rules.md §2-4)는 계산 코드(src/salus)에서 가져와 덱에 끼워 넣고, "햇빛 확인"은 src/js/light-api.js 만 불러요 (2026-12-21).
import { loadStyle, openSheet, toast } from '../../ui/funnel.js';
import { icon, logo } from '../../ui/icons.js';
import { artFor } from '../../ui/art.js';
import { go, query } from '../../core/router.js';
import { load } from '../../core/store.js';
import { getDayPlan } from '../../core/plan.js';
import { isCardOn } from '../../core/notify.js';
import { nextShift, lastShift, lastStarted } from '../../core/selectors.js';
import { shiftRange, fmtTime, fmtDay } from '../../core/time.js';
import { EVIDENCE, EVIDENCE_NOTE } from '../../data/evidence.js';
import { statusOf, recordSleep, skipSleep, clearSleep, fromStr } from '../../salus/sleep-records.js';
import { loadRaw, planWeek } from '../../salus/salus-glue.js';
import { fmtDT } from '../../salus/src/js/time.js';
import { getLightReading, saveLightCheck, listLightChecks, LIGHT_SOURCE } from '../../js/light-api.js';
import { maybeAskConsent } from '../settings/consent.js';

loadStyle(new URL('./today.css', import.meta.url));

const LOOK = {
  check:    { icon: 'check',   night: false, page: '' },
  shift:    { icon: 'badge',   night: false, page: '' },
  sleep:    { icon: 'moon',    night: true,  page: 'dark' },
  nap:      { icon: 'moon',    night: true,  page: 'dark' },
  light:    { icon: 'glasses', night: true,  page: 'dark' },
  caffeine: { icon: 'cup',     night: false, page: 'warm' },
  coffee:   { icon: 'cup',     night: false, page: 'warm' },
  screen:   { icon: 'moon',    night: true,  page: 'dark' },
  sun:      { icon: 'sun',     night: false, page: 'warm' },
};
const NAME = { D: '주간', E: '저녁', N: '야간' };
const SLEEPY = (c) => c.type === 'sleep' || c.type === 'nap';
const KEEP_AFTER_MS = 18 * 3600000; // 끝난 잠 카드는 18시간 동안 남겨서 기록할 수 있게 해요
const p2 = (n) => String(n).padStart(2, '0');
const hm = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const isoOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${hm(d)}`;
const MATCH_MS = 60 * 60000;

/** 계산 코드의 햇빛 카드(§2-4-1 고정, §2-4-2 조건부)를 오늘 탭 카드 모양으로 */
function sunCards(now) {
  const loaded = loadRaw(localStorage);
  if (!loaded) return [];
  let plan;
  try { plan = planWeek(loaded.raw, isoOf(now).slice(0, 10)); } catch (e) { return []; }
  return plan.cards.filter((c) => c.kind === 'sun' || c.kind === 'condSun').map((c) => {
    const start = fromStr(fmtDT(c.start));
    const end = c.end != null ? fromStr(fmtDT(c.end)) : c.deadline != null ? fromStr(fmtDT(c.deadline)) : new Date(start.getTime() + 30 * 60000);
    const day = `${start.getMonth() + 1}/${start.getDate()}(${'일월화수목금토'[start.getDay()]})`;
    return { type: 'sun', title: `${c.kind === 'sun' ? '햇빛 쬐기' : '일어나면 햇빛'} · ${day}`, start, end, guide: c.kind === 'sun' ? '' : c.text };
  }).filter((c) => c.end - now > -6 * 3600000 && c.start - now < 48 * 3600000);
}
const lenText = (a, b) => { const m = Math.round((b - a) / 60000); const h = Math.floor(m / 60); return `${h ? `${h}시간` : ''}${m % 60 ? ` ${m % 60}분` : ''}`.trim(); };

const todayBrand = () => `
  <div class="today-brand">
    <span class="brand">${logo(28)}쉼표</span>
    <button class="today-biz" data-go="/shift-change">근무 조정</button>
    <span class="today-tools">
      <button class="icon-btn" aria-label="발표 도구" data-go="/tools">${icon('stage', 22)}</button>
      <button class="icon-btn" aria-label="설정" data-go="/settings">${icon('gear', 22)}</button>
    </span>
  </div>`;

export default function today(root) {
  const state = load();
  const next = nextShift(state);
  if (!next) {
    root.innerHTML = `${todayBrand()}
      <div class="result"><h1>등록된 근무가 없어요</h1><p>근무표에서 근무를 넣어 주세요</p></div>
      <div class="actions"><button class="btn" data-go="/roster">근무표로 가기</button></div>`;
    root.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
    maybeAskConsent();
    return;
  }
  const now = new Date();
  const moved = (next.delayMin || 0) + (next.extendMin || 0);
  const last = lastShift(state);
  const lastEnd = last ? shiftRange(last).end : null;
  // 근무가 끝날 무렵(끝나기 1시간 전 ~ 끝나고 12시간)인데 근무 종료 기록이 없으면 위에 한 줄 안내
  const started = lastStarted(state);
  const ended = started && !(state.reports || []).some((r) => r.date === started.date)
    && Date.now() >= shiftRange(started).end - 3600000 && Date.now() <= shiftRange(started).end.getTime() + 12 * 3600000;
  const cards = getDayPlan(next, lastEnd, state.profile)
    .filter((c) => isCardOn(state.settings.cards, c.type))
    .filter((c) => (c.end || c.start) > now || c.type === 'check' || (SLEEPY(c) && now - c.end < KEEP_AFTER_MS))
    .concat(state.settings.cards.light !== false ? sunCards(now) : [])
    .sort((a, b) => a.start - b.start);
  const checks = [];          // 햇빛 확인 기록 (카드가 있는 날만 불러요)
  const sunMsg = new Map();   // 카드별 마지막 안내 글
  const sunDone = (c) => checks.some((k) => k.level === '밝음' && fromStr(k.time) >= c.start.getTime() - MATCH_MS && fromStr(k.time) <= c.end.getTime() + MATCH_MS);
  // 끝났는데 아직 기록하지 않은 잠 카드가 있으면 그 카드부터 보여 줘요
  const pending = cards.findIndex((c) => SLEEPY(c) && c.start <= now && !statusOf(c));
  const sunNow = cards.findIndex((c) => c.type === 'sun' && c.start <= now && now <= c.end);
  let i = pending >= 0 ? pending : sunNow >= 0 ? sunNow : Math.max(0, cards.findIndex((c) => c.type === 'check'));

  /** 햇빛 카드 아래 "햇빛 확인" */
  const sunBox = (c) => {
    if (c.type !== 'sun') return '';
    const guide = c.guide ? `<p class="sun-guide">${c.guide}</p>` : '';
    if (sunDone(c)) {
      return `${guide}<p class="rec-done">${icon('check', 18)}<span>햇빛 확인 완료</span></p>
        <p class="sun-msg">좋아요! ${fmtTime(c.end)}까지 유지하세요.</p>`;
    }
    const msg = sunMsg.get(c) || '';
    return `${guide}<button class="btn" data-sun>${msg ? '다시 확인' : '햇빛 확인'}</button>
      <p class="sun-msg" aria-live="polite">${msg}</p>`;
  };

  /** 수면·낮잠 카드 아래 기록 칸 */
  const recordBox = (c) => {
    if (!SLEEPY(c)) return '';
    if (c.start > now) return '<p class="rec-hint">일어나면 여기서 실제로 잤는지 기록해요</p>';
    const st = statusOf(c);
    if (st && st.type === 'record') {
      return `<div class="rec"><p class="rec-done">${icon('check', 18)}<span>실제 수면 ${hm(st.start)}–${hm(st.end)} · ${lenText(st.start, st.end)}</span></p>
        <div class="rec-row"><button data-rec="edit">고치기</button><button data-rec="clear">되돌리기</button></div></div>`;
    }
    if (st && st.type === 'skip') {
      return `<div class="rec"><p class="rec-done"><span>못 잤어요로 기록했어요</span></p>
        <div class="rec-row"><button data-rec="edit">시각 넣기</button><button data-rec="clear">되돌리기</button></div></div>`;
    }
    const ongoing = now < c.end;
    return `<div class="rec">
      <button class="btn light" data-rec="${ongoing ? 'woke' : 'ok'}">${ongoing ? '지금 깼어요' : '추천대로 잤어요'}</button>
      <div class="rec-row"><button data-rec="edit">시각 고치기</button><button data-rec="skip">못 잤어요</button></div></div>`;
  };

  let justSaved = query().saved === 'shift';   // 근무 변동을 저장하고 막 돌아왔어요 (1.6초 동안 반짝)
  if (justSaved) setTimeout(() => { justSaved = false; }, 1600);
  // 햇빛 확인이 끝나기 전에 연동 테스트 등 다른 화면으로 이동할 수 있어요.
  let active = true;
  const draw = () => {
    if (!active) return;
    const c = cards[i];
    const look = LOOK[c.type];
    const action = c.type === 'check' ? '<button class="btn" data-go="/precheck">시작하기</button>'
      : c.type === 'shift' ? '<button class="btn" data-go="/midcheck">근무 중 체크</button>' : '';
    root.innerHTML = `
      <section class="today ${look.page}">
        ${todayBrand()}
        <header class="today-head">
          <p>${fmtDay(shiftRange(next).start)}</p>
          <h1 class="${justSaved ? 'just-changed' : ''}">${NAME[next.type] || next.type} 근무 · ${fmtTime(shiftRange(next).start)}${moved ? ' <em>바뀐 시간</em>' : ''}</h1>
        </header>
        ${ended ? `<button class="today-end" data-go="/shiftend"><span><b>근무 마쳤어요?</b><small>끝난 시각과 휴게를 남기면 오늘 잘 시각을 알려 드려요</small></span>${icon('right', 20)}</button>` : ''}
        <div class="deck">
          <button class="icon-btn" aria-label="이전 카드" data-step="-1">${icon('left', 22)}</button>
          <article class="card ${look.night ? 'night' : ''} ${justSaved ? 'just-changed' : ''}" aria-live="polite">
            ${EVIDENCE[c.type] ? `<button class="icon-btn why" data-why aria-label="왜 이렇게 해요?">${icon('info', 20)}</button>` : ''}
            <div class="art">${artFor(c.type, 132)}</div>
            <span class="kind">${c.title}</span>
            <span class="time">${fmtTime(c.start)}</span>
            ${c.end ? `<span class="until">→ ${fmtTime(c.end)}</span>` : ''}
            ${action}
            ${recordBox(c)}
            ${sunBox(c)}
          </article>
          <button class="icon-btn" aria-label="다음 카드" data-step="1">${icon('right', 22)}</button>
        </div>
        <div class="dots" aria-hidden="true">${cards.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
        <nav class="today-links">
          <button class="link" data-go="/plan">하루 계획</button>
          ${next.grade ? `<button class="link" data-go="/week?duty=${next.date}">확정 강도 ${next.grade}/5 · 내 컨디션</button>` :
            `<button class="link" data-go="/adjust">${moved ? '바뀐 근무 시간 보기' : '근무 시간이 바뀌었어요'}</button>`}
        </nav>
      </section>`;
    root.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => { i = (i + Number(b.dataset.step) + cards.length) % cards.length; draw(); }; });
    root.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
    root.querySelectorAll('[data-rec]').forEach((b) => { b.onclick = () => onRecord(c, b.dataset.rec); });
    const wb = root.querySelector('[data-why]');
    if (wb) wb.onclick = () => openSheet(c.title, `<p style="font-size:15px;line-height:1.7;margin:0">${EVIDENCE[c.type]}</p><p style="font-size:13px;color:var(--sub)">${EVIDENCE_NOTE}</p>`);
    const sb = root.querySelector('[data-sun]');
    if (sb) sb.onclick = () => checkSun(c, sb);
  };

  // 햇빛 확인: 카드 시간 안의 지금 시각으로 빛을 재요 (카드 시간 밖에서 누르면 가장 가까운 카드 시각)
  function checkSun(c, btn) {
    btn.disabled = true;
    btn.textContent = '확인 중…';
    const now2 = new Date();
    const at = new Date(Math.min(Math.max(now2.getTime(), c.start.getTime()), c.end.getTime()));
    getLightReading(isoOf(at))
      .then(async (r) => {
        if (r.level === '밝음') {
          const saved = await saveLightCheck({ time: r.time, level: r.level, method: LIGHT_SOURCE });
          checks.push(saved.check);
        } else {
          sunMsg.set(c, `밖으로 나가 햇빛을 보세요. ${fmtTime(c.end)}까지 30분이 좋아요.`);
        }
      })
      .catch((err) => { sunMsg.set(c, `확인하지 못했어요: ${err.message}`); })
      .finally(() => { if (cards[i] === c) draw(); });
  }

  function onRecord(c, act) {
    const nap = c.type === 'nap';
    if (act === 'ok') recordSleep(c, { start: c.start, end: c.end }, nap);
    if (act === 'woke') recordSleep(c, { start: c.start, end: new Date() }, nap);
    if (act === 'skip') skipSleep(c);
    if (act === 'clear') clearSleep(c);
    if (act === 'edit') { editTimes(c); return; }
    const st = statusOf(c);
    if (act === 'skip') toast('못 잤어요로 기록했어요', '다음 계획에서 다시 챙길게요');
    else if (act === 'clear') toast('기록을 되돌렸어요');
    else if (st && st.type === 'record') toast(`${lenText(st.start, st.end)} 잤어요`, '주간 그래프에 반영했어요');
    draw();
    root.querySelector('.rec')?.classList.add('just-changed');
  }

  /** 시각 고치기: 잠든 시각·깬 시각 두 칸. 날짜는 카드 시각에서 가장 가까운 날로 정해요 */
  function editTimes(c) {
    const st = statusOf(c);
    const s0 = st && st.type === 'record' ? st.start : c.start;
    const e0 = st && st.type === 'record' ? st.end : (c.end < new Date() ? c.end : new Date());
    const wrap = document.createElement('div');
    wrap.className = 'sheet-backdrop';
    wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="실제로 잔 시각"><div class="grip"></div>
      <h2 style="margin:0 0 4px;font-size:20px">실제로 잔 시각</h2>
      <p class="rec-sub">추천 ${hm(c.start)}–${hm(c.end)}</p>
      <div class="rec-times">
        <label>잠든 시각<input type="time" name="s" value="${hm(s0)}" required></label>
        <label>깬 시각<input type="time" name="e" value="${hm(e0)}" required></label>
      </div>
      <p class="rec-err" role="alert"></p>
      <button class="btn" data-save>저장</button>
      <button class="link" data-cancel style="width:100%">취소</button></div>`;
    const close = () => wrap.remove();
    wrap.onclick = (e) => { if (e.target === wrap) close(); };
    wrap.querySelector('[data-cancel]').onclick = close;
    wrap.querySelector('[data-save]').onclick = () => {
      const pick = (val, ref) => {        // ref 와 가장 가까운 날의 그 시각
        const [h, m] = val.split(':').map(Number);
        const d = new Date(ref); d.setHours(h, m, 0, 0);
        if (d - ref > 12 * 3600000) d.setDate(d.getDate() - 1);
        if (ref - d > 12 * 3600000) d.setDate(d.getDate() + 1);
        return d;
      };
      const sv = wrap.querySelector('[name=s]').value, ev = wrap.querySelector('[name=e]').value;
      if (!sv || !ev) { wrap.querySelector('.rec-err').textContent = '두 시각을 모두 넣어 주세요'; return; }
      const start = pick(sv, c.start);
      let end = pick(ev, c.end);
      if (end <= start) end = new Date(end.getTime() + 24 * 3600000);
      if (end > new Date()) { wrap.querySelector('.rec-err').textContent = '깬 시각이 지금보다 뒤예요'; return; }
      const r = recordSleep(c, { start, end }, c.type === 'nap');
      if (!r.ok) { wrap.querySelector('.rec-err').textContent = `저장하지 못했어요: ${r.reason}`; return; }
      close(); draw();
      toast(`${lenText(start, end)} 잤어요`, '주간 그래프에 반영했어요');
      root.querySelector('.rec')?.classList.add('just-changed');
    };
    document.body.appendChild(wrap);
    wrap.querySelector('[name=s]').focus();
  }

  // 햇빛 카드가 있는 날의 확인 기록을 불러온 뒤 그려요
  const days = [...new Set(cards.filter((c) => c.type === 'sun').map((c) => isoOf(c.start).slice(0, 10)))];
  draw();
  maybeAskConsent();
  if (days.length) Promise.all(days.map(listLightChecks)).then((lists) => { checks.push(...lists.flat()); draw(); }).catch(() => {});
  return () => { active = false; };
}
