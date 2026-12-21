// 전체 계획: 며칠치 카드를 한 줄씩 보여 주는 화면. 담당: C
// TODO: 오늘·내일 두 날로 묶어서 보여 주기 (와이어프레임 "전체 계획 시트")
import { icon } from '../../ui/icons.js';
import { go } from '../../core/router.js';
import { load } from '../../core/store.js';
import { getDayPlan } from '../../core/plan.js';
import { nextShift, lastShift } from '../../core/selectors.js';
import { shiftRange, fmtTime } from '../../core/time.js';

export default function planSheet(root) {
  const state = load();
  const next = nextShift(state);
  const last = lastShift(state);
  const cards = next ? getDayPlan(next, last ? shiftRange(last).end : null, state.profile) : [];
  root.innerHTML = `
    <section style="padding:12px 24px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <h1 style="margin:0;font-size:22px">전체 계획</h1>
        <button class="icon-btn" aria-label="닫기">${icon('close', 22)}</button>
      </div>
      ${cards.map((c) => `<div style="padding:12px 0;border-bottom:1px solid var(--line)">
        <b style="font-size:15px">${fmtTime(c.start)}${c.end ? ' → ' + fmtTime(c.end) : ''}</b>
        <div style="font-size:13px;color:var(--sub)">${c.title}</div></div>`).join('')}
    </section>`;
  root.querySelector('.icon-btn').onclick = () => go('/today');
}
