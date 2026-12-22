// 발표 시연: 휴대폰 잠금화면에 푸시가 뜨는 장면을 시간과 상관없이 보여 줘요. 담당: A
// 흐름은 docs/demo-flow.md. 실제 알림이나 서버 전송은 없고, 답한 내용은 이 기기(store)에만 저장해요.
//
//  1 기상 시간 → 푸시 → 기상 알림에서 입면·기상 시간 입력 → 수면 그래프에 반영되는 모습
//  2 출근 전   → 푸시 → 근무 전 체크 (#precheck?from=demo)
//  3 입항 지연 → 푸시 → 근무 변동, 누르는 즉시 잘 시각·피로 다시 계산 (#adjust?from=demo&eta=1)
//  4 근무 중   → 푸시 → 반응속도 테스트 (#midcheck?from=demo)
//  5 근무 끝   → 푸시(예정보다 늦어짐) → 근무 종료 + 연장 근무 안내 (#shiftend?from=demo&over=30&date=근무 날짜)
//  6 근무 밖   → 계획(getDayPlan)대로 관리 푸시가 차례로 → 완료했어요 / 할 수 없어요 → 저장
import { go } from '../../core/router.js';
import { load, addCare } from '../../core/store.js';
import { getDayPlan } from '../../core/plan.js';
import { isCardOn } from '../../core/notify.js';
import { nextShift, recentDays } from '../../core/selectors.js';
import { RULES } from '../../core/fatigue.js';
import { recordSleep } from '../../salus/sleep-records.js';
import { shiftRange, addMin, fmtTime, fmtDay, toISO, hoursBetween } from '../../core/time.js';
import { loadStyle } from '../../ui/funnel.js';
import { logo, icon } from '../../ui/icons.js';
import { artFor, moon, sun } from '../../ui/art.js';
import { EVIDENCE, EVIDENCE_NOTE } from '../../data/evidence.js';
import { portStatus } from '../../data/port.js';
import { planRange } from '../../core/time.js';

loadStyle(new URL('./demo.css', import.meta.url));

// 화면을 오가도 시연 진행 상황은 기억해요 (새로고침하면 처음부터)
const progress = { scene: 0, opened: new Set(), careAt: 0 };

const OVER_MIN = 30; // 시연용: 예정 종료보다 30분 늦게 끝난 상황 (근무 종료의 "30분 늦게" 선택지와 맞춰요)

const WAKE = { sleep: '23:00', wake: '06:00' }; // 기상 장면에 미리 채워 두는 입면·기상 시간
const GRAPH_MAX_H = 10;                          // 수면 그래프 막대 높이 기준 (주간 탭과 같게 10시간 = 꽉 참)

const CARE = {
  light:    { title: '퇴근길엔 빛을 줄여요', body: '선글라스를 쓰고 휴대폰 밝기를 낮춰요. 집에 가서 잠들기 쉬워져요' },
  caffeine: { title: '커피는 지금이 마지막이에요', body: '이후엔 물이나 카페인 없는 차를 마셔요. 잘 시간에 잠이 잘 와요' },
  sleep:    { title: '이제 잘 시간이에요', body: (c) => `방을 어둡게 하고 휴대폰은 내려 둬요. ${Math.round(hoursBetween(c.start, c.end) * 10) / 10}시간 자면 다음 근무가 편해요` },
  sun:      { title: '일어났으면 햇빛을 쬐어요', body: '밖에서 30분쯤 햇빛을 보면 몸 시계가 낮에 맞춰져요' },
  nap:      { title: '출근 전 낮잠 시간이에요', body: '한 시간 안으로 짧게 자요. 일어나면 바로 몸을 움직여요' },
  screen:   { title: '휴대폰은 이제 내려 둬요', body: '30분 뒤 잘 시간이에요. 화면 빛은 잠드는 걸 늦춰요' },
};

function buildScenes(state) {
  const now = new Date();
  const shift = nextShift(state) || { date: toISO(now).slice(0, 10), start: '19:00', end: '06:00', type: 'N' };
  const { start, end } = shiftRange(shift);
  const port = portStatus(shift);
  const endAt = addMin(end, OVER_MIN);
  // 근무를 마친 뒤의 관리 계획: 그다음 근무를 기준으로 거꾸로 계산해요 (없으면 같은 근무를 다음 날로 가정)
  const after = state.shifts.find((s) => s.type !== 'OFF' && s.date > shift.date)
    || { ...shift, date: toISO(addMin(start, 24 * 60 * 2)).slice(0, 10) };
  const plan = getDayPlan(after, endAt, state.profile).filter((c) => CARE[c.type] && isCardOn(state.settings.cards, c.type));
  const sleep = plan.find((c) => c.type === 'sleep');
  if (sleep) plan.push({ type: 'sun', start: addMin(sleep.end, 20), end: addMin(sleep.end, 50) });
  const care = plan.sort((a, b) => a.start - b.start).map((c) => {
    const t = CARE[c.type];
    return { kind: c.type, at: c.start, card: c, title: t.title, body: typeof t.body === 'function' ? t.body(c) : t.body };
  });
  // 근무하는 날 아침. 아직 오지 않은 아침이면 가장 가까운 지난 아침으로 (앞으로의 잠은 기록할 수 없어요)
  let wakeAt = atTime(start, WAKE.wake);
  while (wakeAt > now) wakeAt = atTime(addDays(wakeAt, -1), WAKE.wake);
  return [
    { key: 'wake', label: '기상 시간', at: wakeAt, push: { title: '기상 시간이에요.' } },
    { key: 'pre', label: '출근 전', at: addMin(start, -60),
      push: { title: `${shift.type} 근무 1시간 전이에요`, body: '출근 전에 컨디션을 확인해요. 30초면 끝나요', to: '/precheck?from=demo' } },
    { key: 'delay', label: '입항 지연', at: addMin(planRange(shift).start, -40),
      push: { title: `입항이 ${port.lateMin}분 늦어져요`, body: `${port.vessel} 앞 배 하역이 늦어졌어요. 퇴근과 잘 시각을 다시 계산할게요`, to: '/adjust?from=demo&eta=1', urgent: true } },
    { key: 'mid', label: '근무 중', at: addMin(start, Math.round(hoursBetween(start, end) * 30)),
      push: { title: '잠깐, 반응속도를 확인할 시간이에요', body: '초록색이 되면 누르기. 다섯 번이면 끝나요', to: '/midcheck?from=demo', urgent: true } },
    { key: 'end', label: '근무 끝', at: endAt,
      push: { title: `예정 종료 ${fmtTime(end)}에서 ${OVER_MIN}분 지났어요`, body: '근무를 마쳤으면 퇴근 기록을 남겨요. 오늘 잘 시각을 알려 드려요', to: `/shiftend?from=demo&over=${OVER_MIN}&date=${shift.date}` } },
    { key: 'care', label: '근무 밖', care },
  ];
}

const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const atTime = (d, hm) => { const x = new Date(d); x.setHours(...hm.split(':').map(Number), 0, 0); return x; };
const clock = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export default function demo(root) {
  const state = load();
  const scenes = buildScenes(state);
  // 퍼널을 마치고 돌아오면 다음 장면으로 바로 넘어가요
  if (progress.opened.has(scenes[progress.scene].key) && progress.scene < scenes.length - 1) { progress.scene += 1; progress.careAt = 0; }
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };

  const draw = () => {
    clear();
    const sc = scenes[progress.scene];
    const care = sc.key === 'care' ? sc.care[progress.careAt] : null;
    const at = care ? care.at : sc.at;
    const opened = progress.opened.has(sc.key);
    const allCareDone = sc.key === 'care' && !care;
    const answered = (state.care || []).length;
    root.innerHTML = `
      <section class="lock ${sc.key === 'mid' || sc.key === 'care' ? 'deep' : ''}">
        <div class="lock-moon" aria-hidden="true">${moon(220)}</div>
        <p class="lock-day">${at ? fmtDay(at) : ''}</p>
        <p class="lock-time">${at ? clock(at) : ''}</p>
        <div class="lock-stack" aria-live="polite"></div>
        ${allCareDone ? `<p class="lock-hint">오늘 관리 알림에 모두 답했어요 · 기록 ${answered}개</p>` : ''}
      </section>
      <nav class="demo-bar" aria-label="시연 장면">
        ${scenes.map((s, i) => `<button data-scene="${i}" aria-label="${i + 1} ${s.label}" ${i === progress.scene ? 'aria-current="step"' : ''}><i>${i + 1}</i><span>${s.label}</span></button>`).join('')}
        <button data-exit aria-label="시연 끝내기">${icon('close', 18)}</button>
      </nav>`;
    root.querySelectorAll('[data-scene]').forEach((b) => { b.onclick = () => { progress.scene = Number(b.dataset.scene); progress.careAt = 0; progress.opened.delete(scenes[progress.scene].key); draw(); }; });
    root.querySelector('[data-exit]').onclick = () => go('/today');

    // 푸시가 0.9초 뒤에 위에서 내려와요
    const stack = root.querySelector('.lock-stack');
    if (care) later(() => showPush(stack, { title: care.title, body: care.body, at: care.at }, () => openCare(care)), 900);
    else if (sc.push && !opened) later(() => showPush(stack, { ...sc.push, at: sc.at }, () => {
      if (sc.key === 'wake') { openWake(sc); return; }
      progress.opened.add(sc.key); go(sc.push.to);
    }), 900);
  };

  function showPush(stack, p, onOpen) {
    const el = document.createElement('button');
    el.className = `push ${p.urgent ? 'urgent' : ''}`;
    el.innerHTML = `<span class="push-head">${logo(18)}<b>쉼표</b><time>지금</time></span>
      <span class="push-title">${p.title}</span>${p.body ? `<span class="push-body">${p.body}</span>` : ''}`;
    el.onclick = onOpen;
    stack.appendChild(el);
    // 브라우저는 화면을 한 번 누르기 전에는 진동을 막아요. 그 전에는 부르지 않아요
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p.urgent ? [80, 60, 80] : 60);
  }

  // 기상 알림: 일어났어요! → 입면·기상 시간 입력 → 저장 → 수면 그래프의 막대가 올라가요
  function openWake(sc) {
    clear();
    const sheet = document.createElement('div');
    sheet.className = 'care-backdrop';
    sheet.innerHTML = `<article class="care wake" role="dialog" aria-modal="true" aria-label="기상 알림">
      <div class="care-art">${sun(120)}</div>
      <p class="wake-clock">${clock(sc.at)}</p>
      <h1>기상 시간이에요.</h1>
      <div class="care-acts"><button class="btn" data-up>일어났어요!</button></div></article>`;
    document.body.appendChild(sheet);
    const acts = sheet.querySelector('.care-acts');
    sheet.querySelector('[data-up]').onclick = () => {
      acts.innerHTML = `<div class="wake-form">
          <label>입면 시간<input type="time" name="sleepStart" value="${WAKE.sleep}" required></label>
          <label>기상 시간<input type="time" name="sleepEnd" value="${WAKE.wake}" required></label>
        </div>
        <p class="wake-err" role="alert"></p>
        <button class="btn" data-save>저장</button>`;
      acts.querySelector('[data-save]').onclick = () => saveWake(sc, sheet);
    };
  }

  function saveWake(sc, sheet) {
    const err = sheet.querySelector('.wake-err');
    const sv = sheet.querySelector('[name=sleepStart]').value;
    const ev = sheet.querySelector('[name=sleepEnd]').value;
    if (!sv || !ev) { err.textContent = '두 시간을 모두 넣어 주세요'; return; }
    if (sv === ev) { err.textContent = '입면 시간과 기상 시간이 같아요'; return; }
    const end = atTime(sc.at, ev);
    if (end > new Date()) { err.textContent = '기상 시간이 지금보다 뒤예요'; return; }
    let start = atTime(end, sv);
    if (start >= end) start = addDays(start, -1);
    // 시연을 다시 하며 시간을 바꿔도 같은 밤의 기록이 두 개가 되지 않게, 처음 시간까지 묶어서 바꿔요
    const base = { start: atTime(addDays(sc.at, -1), WAKE.sleep), end: sc.at };
    const night = { start: new Date(Math.min(start, base.start)), end: new Date(Math.max(end, base.end)) };
    const saved = recordSleep(night, { start, end }, false);
    if (!saved.ok) { err.textContent = `저장하지 못했어요: ${saved.reason}`; return; }
    showGraph(sc, sheet);
  }

  /** 저장한 기록으로 최근 7일 막대를 그리고, 기상한 날 막대만 0에서 올라가요 */
  function showGraph(sc, sheet) {
    const days = recentDays(load(), 7, addDays(atTime(sc.at, '00:00'), 1) > new Date() ? new Date() : atTime(sc.at, '23:59'));
    const pct = (h) => Math.min(100, (h / GRAPH_MAX_H) * 100);
    const last = days[days.length - 1];
    sheet.querySelector('.care').innerHTML = `
      <div class="wake-graph" role="img" aria-label="최근 7일 수면, 오늘 ${last.hours}시간">
        <span class="wake-goal" style="bottom:${pct(RULES.sleepYellow)}%"><em>${RULES.sleepYellow}시간</em></span>
        ${days.map((d) => `<span class="wake-col ${d === last ? 'new' : ''}">
          ${d === last ? `<b style="bottom:${pct(d.hours)}%">${d.hours}시간</b>` : ''}
          <i style="height:${pct(d.hours || 0)}%"></i></span>`).join('')}
      </div>
      <div class="wake-days" aria-hidden="true">${days.map((d) => `<span>${d === last ? '오늘' : fmtDay(new Date(`${d.date}T00:00`)).split(' ').pop()[0]}</span>`).join('')}</div>
      <h1 class="wake-done" role="status"><span>${icon('check', 20)}</span>수면 그래프에 반영됐어요!</h1>`;
    later(() => { sheet.remove(); progress.scene += 1; progress.careAt = 0; draw(); }, 4200);
  }

  // 관리 카드: 그림 + 한 줄 + 두 버튼. 누르면 저장되는 모습까지 보여 줘요
  function openCare(c) {
    clear();
    const sheet = document.createElement('div');
    sheet.className = 'care-backdrop';
    sheet.innerHTML = `<article class="care ${['sleep', 'nap', 'light', 'screen'].includes(c.kind) ? 'night' : ''}" role="dialog" aria-modal="true" aria-label="${c.title}">
      <div class="care-art">${artFor(c.kind, 120)}</div>
      <p class="care-time">${clock(c.at)}${c.card.end ? ` – ${clock(c.card.end)}` : ''}</p>
      <h1>${c.title}</h1><p class="care-body">${c.body}</p>
      ${EVIDENCE[c.kind] ? `<details class="care-why"><summary>왜 이렇게 해요?</summary><p>${EVIDENCE[c.kind]}</p><small>${EVIDENCE_NOTE}</small></details>` : ''}
      <div class="care-acts">
        <button class="btn" data-a="done">완료했어요</button>
        <button class="btn light" data-a="skip">할 수 없어요</button>
      </div>
      <p class="care-status" aria-live="polite"></p></article>`;
    document.body.appendChild(sheet);
    sheet.querySelectorAll('[data-a]').forEach((b) => {
      b.onclick = () => {
        sheet.querySelectorAll('[data-a]').forEach((x) => { x.disabled = true; });
        const status = sheet.querySelector('.care-status');
        b.classList.add('picked');
        b.textContent = '저장하는 중…';
        later(() => {
          addCare({ at: toISO(c.at), kind: c.kind, title: c.title, answer: b.dataset.a });
          state.care = (state.care || []).concat([{}]);
          b.textContent = b.dataset.a === 'done' ? '완료로 기록했어요' : '못 함으로 기록했어요';
          status.innerHTML = `${icon('check', 16)}<span>${b.dataset.a === 'done' ? '잘했어요. 기록에 저장됐어요' : '괜찮아요. 다음 알림에서 다시 챙겨요'}</span>`;
          later(() => { sheet.remove(); progress.careAt += 1; draw(); }, 1300);
        }, 700);
      };
    });
  }

  draw();
  return () => { clear(); document.querySelectorAll('.care-backdrop').forEach((el) => el.remove()); };
}
