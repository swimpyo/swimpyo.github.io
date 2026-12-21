// 근무 변동: 입항 지연·작업 연장. 누르는 즉시 퇴근 시각, 잘 시각, 피로 경고를 다시 계산해요. 담당: A
// 검수는 배가 들어와야 시작되고 하역이 끝나야 끝나요. 그래서 근무표대로 끝나지 않는 날이 많아요.
// 저장하면 근무표의 그 근무에 delayMin·extendMin 이 적히고, shiftRange()를 쓰는 모든 화면이 같이 바뀌어요.
import { loadStyle } from '../../ui/funnel.js';
import { icon } from '../../ui/icons.js';
import { go, homePath, query } from '../../core/router.js';
import { load, adjustShift } from '../../core/store.js';
import { nextShift } from '../../core/selectors.js';
import { planRange, addMin, fmtTime, fmtLen, hoursBetween } from '../../core/time.js';
import { planAfter } from '../../core/plan.js';
import { getChangeFatigue, LEVEL_LABEL } from '../../core/fatigue.js';
import { portStatus } from '../../data/port.js';

loadStyle(new URL('./adjust.css', import.meta.url));

const LINE = {
  green: '바뀌어도 충분히 쉴 수 있어요',
  yellow: '쉬는 시간이 줄었어요. 퇴근하면 바로 자요',
  long: '근무가 길어졌어요. 퇴근길 운전을 조심해요',
  red: '오늘은 잠이 많이 모자라요. 다음 근무 조정을 요청할 수 있어요',
};

export default function adjust(root) {
  const state = load();
  const shift = nextShift(state);
  const close = () => go(homePath());
  if (!shift) { close(); return; }
  const following = state.shifts.find((s) => s.type !== 'OFF' && s.date > shift.date) || null;
  const port = portStatus(shift);
  const plan = planRange(shift);
  const pick = { delayMin: shift.delayMin || (query().eta ? port.lateMin : 0), extendMin: shift.extendMin || 0 };
  const DELAYS = [0, 30, 60, port.lateMin].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  const EXTENDS = [0, 60, 120];
  const short = (v) => (v % 60 ? `+${v}분` : `+${v / 60}시간`);

  const draw = () => {
    const range = { start: addMin(plan.start, pick.delayMin), end: addMin(plan.end, pick.delayMin + pick.extendMin) };
    const before = planAfter(plan, following, state.profile);
    const after = planAfter(range, following, state.profile);
    const sleepH = after.sleep ? Math.round(hoursBetween(after.sleep.start, after.sleep.end) * 10) / 10 : null;
    const judged = getChangeFatigue({ restHours: after.restHours, sleepHours: sleepH, shiftHours: hoursBetween(range.start, range.end) });
    const moved = pick.delayMin + pick.extendMin;
    const chip = (name, v, label) => `<button class="adj-chip" data-k="${name}" data-v="${v}" aria-pressed="${pick[name] === v}">${label}</button>`;

    root.innerHTML = `
      <section class="funnel adjust">
        <div class="funnel-top">
          <button class="icon-btn" data-act="close-l" aria-label="뒤로">${icon('back')}</button><span></span>
          <button class="icon-btn" data-act="close" aria-label="닫기">${icon('close', 22)}</button>
        </div>
        <div class="q"><h1>근무 시간이\n바뀌었나요?</h1><p>누르면 잘 시각을 바로 다시 계산해요</p></div>

        <div class="port" aria-label="항만 상황">
          <p class="port-head">${icon('ship', 16)}<span>${port.berth} · ${port.vessel}</span></p>
          <p class="port-eta">입항 예정 <b>${fmtTime(port.eta)}</b> <span>원래 ${fmtTime(port.planned)} · ${fmtLen(port.lateMin)} 늦어요</span></p>
          <p class="port-env">대기 선박 ${port.waiting}척 · 바람 ${port.wind}m/s · ${port.temp}도 (체감 ${port.feels}도)</p>
          ${pick.delayMin !== port.lateMin ? `<button class="link" data-eta>항만 정보대로 ${fmtLen(port.lateMin)} 지연 넣기</button>` : ''}
        </div>

        <div class="adj-group"><h2>입항 지연</h2><div class="adj-row">${DELAYS.map((v) => chip('delayMin', v, v ? short(v) : '없어요')).join('')}</div></div>
        <div class="adj-group"><h2>작업 연장</h2><div class="adj-row">${EXTENDS.map((v) => chip('extendMin', v, v ? short(v) : '없어요')).join('')}</div></div>

        <div class="adj-result ${judged.level}" aria-live="polite">
          <span class="badge ${judged.level}">${LEVEL_LABEL[judged.level]}</span>
          <p class="adj-line">${moved ? LINE[judged.why === 'long' ? 'long' : judged.level] : '근무표대로예요'}</p>
          <dl>
            <div><dt>퇴근</dt><dd>${moved ? `<s>${fmtTime(before.end)}</s> ` : ''}${fmtTime(after.end)}</dd></div>
            ${after.sleep ? `<div><dt>잘 시각</dt><dd>${fmtTime(after.sleep.start)} – ${fmtTime(after.sleep.end)} <small>${sleepH}시간</small></dd></div>` : ''}
            <div><dt>커피 마감</dt><dd>${fmtTime(after.caffeine)}</dd></div>
          </dl>
          ${judged.reasons.length ? `<p class="adj-why">${judged.reasons.join(' · ')}</p>` : ''}
        </div>
        <div class="spacer"></div>
        <div class="actions"><button class="btn" data-act="save">${moved ? '이대로 계획 다시 짜기' : '확인'}</button></div>
      </section>`;
    root.querySelector('[data-act="close"]').onclick = close;
    root.querySelector('[data-act="close-l"]').onclick = close;
    root.querySelectorAll('.adj-chip').forEach((b) => { b.onclick = () => { pick[b.dataset.k] = Number(b.dataset.v); draw(); }; });
    const eta = root.querySelector('[data-eta]');
    if (eta) eta.onclick = () => { pick.delayMin = port.lateMin; draw(); };
    root.querySelector('[data-act="save"]').onclick = () => { adjustShift(shift.date, pick); close(); };
  };
  draw();
}
