// 근무표: 한 달 달력에 근무를 주·야·휴 알약으로 보여 주고, 연필을 누르면 아래에 입력 막대가 떠요. 담당: D
//
// [근무 일정 입력 기능] 명세 1~11 (2026-12-21)
//  1. 연필로 근무 입력 모드를 켜고, 하단 오른쪽 달력 체크 버튼으로 저장하고 끕니다 (사용자 결정 2026-12-21).
//  2. 입력 모드에서 날짜를 누르면 선택(검은 테두리), 막대 오른쪽 아래에 "12월 1일 화요일".
//  3. 주·야·휴를 누르면 그 칸에 표시하고 다음 날로. 월 마지막 날 다음은 다음 달 1일.
//  4. 칸 색: 주·야 = 버튼 색, 휴 = 흰 바탕 + 테두리.
//  5. 이미 있는 날에 다른 근무를 누르면 덮어씁니다.
//  6. ⊗ 는 키보드 백스페이스처럼 한 칸 왼쪽(전날)으로 가서 지웁니다 (사용자 결정 2026-12-21, 명세 6번과 다름).
//  7. 제목 아래 "주 0 · 야 0 · 휴 0" 을 바로 바꿉니다.
//  8. ∨ 로 달을 바꾸면 그 달 근무를 불러옵니다.
//  9. localStorage 에만 저장. 키·형식은 handoff.md §5-1 (salus.v1.schedule), 값은 주/야/휴.
//     오늘 탭 등 다른 화면이 읽는 condition-coach:v1 의 shifts(D/N/OFF)에도 같이 적어 둡니다.
// 10. 그래프 버튼 → 근무표 점수 화면 (handoff.md §1, score-screen.js).
// 11. 색·글꼴·모서리는 tokens.css 변수만.
import { addShift, update } from '../../core/store.js';
import { toDay } from '../../core/time.js';
import { KEYS, readSchedule, writeDay } from '../../salus/salus-glue.js';
import { DEFAULT_SHIFT_TIMES } from '../../salus/src/js/input.js';
import openScoreScreen from './score-screen.js';
import { toast } from '../../ui/funnel.js';
import { changeCall, keyFor, scheduleChange } from '../../core/change.js';
import { query } from '../../core/router.js';
import { received } from '../../core/confirmed.js';

/** 다른 화면이 쓰던 모양 { D: [시작, 끝] }. 처음 값은 계산 코드(input.js)와 같아요: 주 07–18, 야 19–06 */
export const SHIFT_TIMES = {
  D: [DEFAULT_SHIFT_TIMES.D.start, DEFAULT_SHIFT_TIMES.D.end],
  N: [DEFAULT_SHIFT_TIMES.N.start, DEFAULT_SHIFT_TIMES.N.end],
  OFF: ['00:00', '00:00'],
};

/** 근무 시각. salus.v1.shiftTimes 에 바꾼 값이 있으면 그 값을 써요. */
export function getShiftTimes() {
  let custom = {};
  try { custom = JSON.parse(localStorage.getItem(KEYS.shiftTimes) || '{}') || {}; } catch (e) { custom = {}; }
  return { ...DEFAULT_SHIFT_TIMES, ...custom };
}

const TYPES = ['주', '야', '휴'];                       // 입력 막대 버튼 순서
const CLS = { 주: 'D', 야: 'N', 휴: 'O' };             // CSS 이름
const TO_APP = { 주: 'D', 야: 'N', 휴: 'OFF' };        // condition-coach:v1 shifts 의 type
const FROM_APP = { D: '주', N: '야', OFF: '휴' };       // E 는 근무표에 없어서 옮기지 않아요
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

const svg = (d, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
  chart: svg('<path d="M4 4v16h16"/><path d="M7 15l4-4 3 3 5-6"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>', 18),
  left: svg('<path d="M15 18l-6-6 6-6"/>'),
  right: svg('<path d="M9 6l6 6-6 6"/>'),
  erase: svg('<circle cx="12" cy="12" r="8.5"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>'),
  done: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M9 15.5l2 2 4-4"/>'),
};

const CSS = `
.changeSummary b {display:block;font-size:18px;margin-top:4px}
.changeSummary + .rs-grid .rs-pill.O {color:var(--level-green-ink);background:var(--level-green)}
.changeSummary {text-align:center;padding:10px;text-decoration:none;background:var(--level-green);color:var(--level-green-ink);font-size:14px}
.rs { display: flex; flex-direction: column; height: calc(100dvh - 84px); min-height: 420px; font-family: var(--font); }
.rs.editing { height: 100dvh; }
.rs-head { display: flex; align-items: center; padding: 14px 8px 0 16px; }
.rs-title { display: flex; align-items: center; gap: 4px; border: 0; background: none; padding: 6px 4px; border-radius: var(--r-sm);
  font-size: 20px; font-weight: 700; letter-spacing: -0.2px; }
.rs-title svg { color: var(--sub); }
.rs-head .grow { flex: 1; }
.rs-legend { display: flex; gap: 10px; padding: 0 20px 8px; font-size: 10px; color: var(--sub); }
.rs-legend span { display: inline-flex; align-items: center; gap: 3px; }
.rs-legend i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; border: 1px solid transparent; }
.rs-legend i.D { background: var(--shift-d); } .rs-legend i.N { background: var(--shift-n); }
.rs-legend i.O { background: var(--surface); border-color: var(--line); }

.rs-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(7, 1fr); background: var(--surface);
  border-top: 1px solid var(--line); touch-action: pan-y; }
.rs-cell { position: relative; border: 0; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line);
  background: var(--surface); padding: 5px 0 0 5px; text-align: left; display: flex; flex-direction: column; min-height: 56px; }
.rs-cell:nth-child(7n) { border-right: 0; }
.rs-num { font-size: 11px; line-height: 18px; height: 18px; display: inline-flex; align-items: center; gap: 3px; color: var(--ink); }
.rs-num b { font-weight: 500; }
.rs-cell.sun .rs-num { color: var(--level-red-ink); }
.rs-cell.out .rs-num { color: var(--sub); opacity: .55; }
.rs-cell.today .rs-num b { background: var(--ink); color: var(--surface); min-width: 18px; height: 18px; border-radius: 9px;
  display: inline-grid; place-items: center; font-weight: 700; padding: 0 4px; }
.rs-cell.sel::after { content: ''; position: absolute; inset: 0; border: 1.5px solid var(--ink); pointer-events: none; }
.rs-pill { align-self: center; margin: auto 5px auto 0; min-width: 40px; height: 30px; padding: 0 10px; border-radius: 15px;
  display: grid; place-items: center; font-size: 13px; font-weight: 700; color: var(--ink); border: 1px solid transparent; }
.rs-pill.D { background: var(--shift-d); } .rs-pill.N { background: var(--shift-n); }
.rs-pill.O { background: none; color: var(--sub); font-weight: 400; }
.rs-pill.pop { animation: rsPop .18s ease-out; }
@keyframes rsPop { from { transform: scale(.7); opacity: .3; } to { transform: scale(1); opacity: 1; } }

.rs-bar { background: var(--bg); padding: 10px 8px calc(14px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; }
.rs-tray { background: var(--surface-2); border-radius: var(--r-md); padding: 6px; min-height: 80px; display: flex; align-items: flex-start; gap: 6px; }
.rs-type { min-width: 52px; height: 44px; padding: 0 14px; border-radius: var(--r-sm); border: 1px solid transparent; font-size: 14px; font-weight: 700; }
.rs-type.D { background: var(--shift-d); } .rs-type.N { background: var(--shift-n); }
.rs-type.O { background: var(--surface); border-color: var(--line); }
.rs-type:active { transform: scale(.96); }
.rs-hint { flex: 1; align-self: flex-end; text-align: right; font-size: 11px; color: var(--sub); padding: 0 4px 2px; }
.rs-foot { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.rs-foot button { height: 44px; border-radius: var(--r-md); border: 1px solid var(--line); background: var(--surface); display: grid; place-items: center; }
.rs-foot button:active { background: var(--surface-2); }

.rs-mnav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; font-size: 17px; font-weight: 700; }
.rs-months { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
.rs-months button { height: 48px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); font-size: 15px; }
.rs-months button.on { background: var(--ink); color: var(--surface); border-color: var(--ink); font-weight: 700; }
`;

const addDays = (dateStr, n) => { const [y, m, d] = dateStr.split('-').map(Number); return toDay(new Date(y, m - 1, d + n)); };

/** 처음 한 번: salus.v1.schedule 이 아직 없으면, 다른 화면이 쓰던 근무(D/N/OFF)를 주/야/휴로 옮겨 와요. */
function migrateOnce() {
  if (localStorage.getItem(KEYS.schedule) !== null) return;
  const s = {};
  try {
    const app = JSON.parse(localStorage.getItem('condition-coach:v1') || '{}');
    for (const x of app.shifts || []) if (FROM_APP[x.type]) s[x.date] = FROM_APP[x.type];
  } catch (e) { /* 옮길 것 없음 */ }
  localStorage.setItem(KEYS.schedule, JSON.stringify(s));
}

/** 근무표에 저장하고, 다른 화면이 읽는 condition-coach:v1 에도 같은 날을 적어요 (null 이면 지움). */
function saveDay(date, value) {
  writeDay(localStorage, date, value);
  if (value) {
    const t = value === '휴' ? { start: '00:00', end: '00:00' } : getShiftTimes()[CLS[value]];
    addShift({ date, start: t.start, end: t.end, type: TO_APP[value] });
  } else {
    update((s) => { s.shifts = s.shifts.filter((x) => x.date !== date); });
  }
}

export default function roster(root) {
  const role = query().change;
  if (role === 'worker' || role === 'standby') {
    let dispose,active=true;
    root.textContent='변경된 근무표를 불러오고 있어요…';
    changeCall(role,'read').then(data=>{
      if(!active)return;
      const assignment=scheduleChange(role,data);
      if(!assignment) throw Error('not final');
      dispose=calendar(root,assignment);
    }).catch(()=>{
      if(active)root.innerHTML='<a class="btn" href="#shift-change">연결이 종료됐어요 · 근무 조정으로 돌아가기</a>';
    });
    return ()=>{active=false;dispose?.()};
  }
  return calendar(root);
}

function calendar(root,change){
  if(!change)migrateOnce();
  const app = root;
  const tabbar = document.getElementById('tabbar');
  const now = new Date();
  const todayStr = toDay(now);
  const st = { y: now.getFullYear(), m: now.getMonth(), sel: todayStr, editing: false, popDate: null };

  if(change) Object.assign(st,{y:Number(change.date.slice(0,4)),m:Number(change.date.slice(5,7))-1,sel:change.date});
  root.innerHTML = `<style>${CSS}</style><section class="rs" aria-label="근무표"></section>`;
  const el = root.querySelector('.rs');

  function monthCells() {
    const lead = new Date(st.y, st.m, 1).getDay();      // 일요일 시작
    const days = new Date(st.y, st.m + 1, 0).getDate();
    const weeks = Math.ceil((lead + days) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(st.y, st.m, 1 - lead + i));
  }



  function selLabel() {
    const [y, m, d] = st.sel.split('-').map(Number);
    return `${m}월 ${d}일 ${WEEK[new Date(y, m - 1, d).getDay()]}요일`;
  }

  function render() {
    const sched = change ? {} : readSchedule(localStorage);
    const assignments = change ? [change] : received()?.assignments ?? [];
    for (const s of assignments) sched[s.date] = FROM_APP[s.type];
    const selected = assignments.filter(s => s.date === st.sel);
    const cells = monthCells();
    const { D, N } = getShiftTimes();
    el.classList.toggle('editing', st.editing);
    el.innerHTML = `
      <header class="rs-head">
        <button class="rs-title" data-act="month" aria-haspopup="dialog" aria-label="${st.y}년 ${st.m + 1}월, 다른 달 고르기">${st.y}년 ${st.m + 1}월 ${I.chevron}</button>
        <span class="grow"></span>
        ${change ? '<a href="#roster">개인 근무표</a>' : `${st.editing
          ? `<button class="icon-btn" data-act="close" aria-label="근무 입력 닫기">${I.close}</button>`
          : `<button class="icon-btn" data-act="add" aria-label="빈 날부터 근무 추가">${I.plus}</button>`}
        <button class="icon-btn" data-act="edit" aria-label="근무 입력" aria-pressed="${st.editing}">${I.pencil}</button>
        <button class="icon-btn" data-act="score" aria-label="근무표 점수와 수면 압력 그래프">${I.chart}</button>`}
      </header>
      ${change || st.editing || assignments.length ? '' : `<small style="text-align:center;color:var(--sub);padding:5px 0">3조 2교대 · 주간 ${D.start}–${D.end} · 야간 ${N.start}–익일 ${N.end}</small>`}
      ${change?`<a class="changeSummary" href="#${change.role==='worker'?'shift-change':'standby'}"><span>${change.name} · 12월 22일 가상 배정</span><b>${change.type==='OFF'?'야간 검수 → 휴무':'대기 → 야간 검수'}</b></a>`:keyFor('worker')?'<a class="changeSummary" href="#shift-change">근무 조정 진행 상황 보기 ›</a>':keyFor('standby')?'<a class="changeSummary" href="#standby">대체 근무 진행 상황 보기 ›</a>':''}
      ${change ? (selected.length && change.type==='N'?'<span style="text-align:center">확정 · 19:00 – 익일 06:00 · 강도 4/5</span>':'') : selected[0]?.type === 'OFF' ? '<span style="text-align:center">확정 · 휴무</span>' : selected.length ? `<button class="link" style="height:auto;min-height:44px" data-act="confirmed">확정 · ${selected.map(s => s.start+'–'+s.end+' 강도 '+s.grade+'/5').join(' / ')} · 점수 보기</button>` : ''}
      <div class="rs-grid" role="grid" style="grid-template-rows: repeat(${cells.length / 7}, 1fr)">
        ${cells.map((d, i) => {
          const ds = toDay(d);
          const v = sched[ds];
          const cls = ['rs-cell', d.getDay() === 0 && 'sun', d.getMonth() !== st.m && 'out', ds === todayStr && 'today', ds === st.sel && 'sel'].filter(Boolean).join(' ');
          const aria = `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일${v ? `, ${v}` : ''}${ds === todayStr ? ', 오늘' : ''}`;
          return `<button class="${cls}" data-date="${ds}" role="gridcell" aria-selected="${ds === st.sel}" aria-label="${aria}">
            <span class="rs-num"><b>${d.getDate()}</b>${i < 7 ? ` ${WEEK[d.getDay()]}` : ''}</span>
            ${v ? `<span class="rs-pill ${CLS[v]}${st.popDate === ds ? ' pop' : ''}">${v}</span>` : ''}
          </button>`;
        }).join('')}
      </div>
      ${st.editing ? `
      <div class="rs-bar" role="toolbar" aria-label="근무 입력">
        <div class="rs-tray">
          ${TYPES.map((t) => `<button class="rs-type ${CLS[t]}" data-type="${t}" aria-label="${t} 입력">${t}</button>`).join('')}
          <span class="rs-hint">${selLabel()}</span>
        </div>
        <div class="rs-foot">
          <button data-act="erase" aria-label="전날로 한 칸 돌아가 근무 지우기">${I.erase}</button>
          <button data-act="done" aria-label="저장하고 입력 끝내기">${I.done}</button>
        </div>
      </div>` : ''}`;
    st.popDate = null;
    if (tabbar) tabbar.hidden = st.editing;           // 입력 중엔 하단 탭 자리에 입력 막대
    app.style.paddingBottom = st.editing ? '0' : '';
  }

  const show = (dateStr) => { const [y, m] = dateStr.split('-').map(Number); st.y = y; st.m = m - 1; };

  function select(dateStr) { st.sel = dateStr; show(dateStr); render(); }

  function put(value) {
    if (received()?.assignments.some(s => s.date === st.sel)) return toast('관리자가 확정한 날이에요');
    saveDay(st.sel, value);                            // 있던 근무는 덮어써요 (명세 5)
    st.popDate = st.sel;
    st.sel = addDays(st.sel, 1);                       // 마지막 날 다음은 다음 달 1일 (명세 3)
    show(st.sel);
    render();
  }

  // 백스페이스처럼: 한 칸 왼쪽(전날)으로 옮기고 그날 근무를 지워요.
  function erase() {
    st.sel = addDays(st.sel, -1);
    if (received()?.assignments.some(s => s.date === st.sel)) { select(st.sel); toast('관리자가 확정한 날이에요'); return; }
    saveDay(st.sel, null);
    show(st.sel);
    render();
  }

  function firstEmptyFrom(dateStr) {
    const sched = readSchedule(localStorage);
    for (const s of received()?.assignments ?? []) sched[s.date] = FROM_APP[s.type];
    let d = dateStr;
    for (let i = 0; i < 400 && sched[d]; i += 1) d = addDays(d, 1);
    return d;
  }

  function shiftMonth(delta) {
    const d = new Date(st.y, st.m + delta, 1);
    st.y = d.getFullYear(); st.m = d.getMonth();
    render();
  }

  function openSheet(html, bind) {
    const bd = document.createElement('div');
    bd.className = 'sheet-backdrop';
    bd.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grip"></div>${html}</div>`;
    const close = () => { bd.remove(); document.removeEventListener('keydown', onEsc); };
    const onEsc = (e) => { if (e.key === 'Escape') close(); };
    bd.addEventListener('click', (e) => { if (e.target === bd) close(); });
    document.addEventListener('keydown', onEsc);
    document.body.appendChild(bd);
    bind(bd.querySelector('.sheet'), close);
    const f = bd.querySelector('button'); if (f) f.focus();
  }

  function openMonthPicker() {
    let year = st.y;
    openSheet('<div class="rs-mp"></div>', (sheet, close) => {
      const box = sheet.querySelector('.rs-mp');
      const draw = () => {
        box.innerHTML = `
          <div class="rs-mnav">
            <button class="icon-btn" data-y="-1" aria-label="이전 해">${I.left}</button>
            <span>${year}년</span>
            <button class="icon-btn" data-y="1" aria-label="다음 해">${I.right}</button>
          </div>
          <div class="rs-months">
            ${Array.from({ length: 12 }, (_, i) => `<button data-m="${i}" class="${year === st.y && i === st.m ? 'on' : ''}">${i + 1}월</button>`).join('')}
          </div>
          <button class="btn" data-today>오늘로 가기</button>`;
      };
      draw();
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.y) { year += Number(b.dataset.y); draw(); return; }
        if (b.dataset.m) { st.y = year; st.m = Number(b.dataset.m); close(); render(); return; }
        if ('today' in b.dataset) { close(); select(todayStr); }
      });
    });
  }

  let closeScore = null;
  el.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-date]');
    if (cell) { select(cell.dataset.date); return; }
    const tb = e.target.closest('[data-type]');
    if (tb) { put(tb.dataset.type); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    switch (b.dataset.act) {
      case 'confirmed': location.hash = '#week?duty=' + st.sel; break;
      case 'edit': st.editing = true; render(); break;
      case 'add': st.editing = true; select(firstEmptyFrom(st.sel)); break;
      case 'close': st.editing = false; render(); break;   // 저장은 누를 때마다 이미 끝났어요
      case 'done': st.editing = false; render(); toast('근무표를 저장했어요', '오늘 계획과 주간에 반영했어요'); break;
      case 'erase': erase(); break;
      case 'month': openMonthPicker(); break;
      case 'score': closeScore = openScoreScreen({ year: st.y, month: st.m + 1, onClose: () => { closeScore = null; } }); break;
      default:
    }
  });

  let sx = null; let sy = null;
  el.addEventListener('touchstart', (e) => {
    if (!e.target.closest('.rs-grid')) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx; const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1);
    sx = null;
  }, { passive: true });

  // 키보드: 화살표 = 날짜 이동, 입력 중 1·2·3 = 주·야·휴, Backspace = ⊗, Esc = 입력 끝
  const onKey = (e) => {
    if (closeScore || document.querySelector('.sheet-backdrop')) return;
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (move) { e.preventDefault(); select(addDays(st.sel, move)); const c = el.querySelector('.rs-cell.sel'); if (c) c.focus(); return; }
    if (!st.editing) return;
    const t = { 1: '주', 2: '야', 3: '휴' }[e.key];
    if (t) { e.preventDefault(); put(t); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); erase(); }
    if (e.key === 'Escape') { st.editing = false; render(); }
  };
  document.addEventListener('keydown', onKey);

  render();

  return () => {
    document.removeEventListener('keydown', onKey);
    if (closeScore) closeScore();
    if (tabbar) tabbar.hidden = false;
    app.style.paddingBottom = '';
  };
}
