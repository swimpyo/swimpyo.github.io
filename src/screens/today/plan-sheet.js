// 하루 계획: 지금부터 다음 근무까지를 세로 시간줄로 보여 줘요. 담당: C
// 긴 일(잠, 근무)은 시간에 비례해 길게, 짧은 일은 점 하나. "지금" 선이 어디쯤인지 한눈에 보여요.
import { icon } from '../../ui/icons.js';
import { go } from '../../core/router.js';
import { load } from '../../core/store.js';
import { loadStyle } from '../../ui/funnel.js';
import { getDayPlan } from '../../core/plan.js';
import { isCardOn } from '../../core/notify.js';
import { nextShift, lastShift } from '../../core/selectors.js';
import { shiftRange, fmtTime, fmtDay, fmtLen } from '../../core/time.js';

loadStyle(new URL('./plan-sheet.css', import.meta.url));

const ICON = { light: 'glasses', screen: 'phone', sleep: 'moon', nap: 'moon', check: 'check', shift: 'badge', coffee: 'cup', caffeine: 'cup', sun: 'sun' };
const TONE = { sleep: 'night', nap: 'night', light: 'dusk', screen: 'dusk', shift: 'work', check: 'work' };
const PX_PER_HOUR = 22;   // 긴 일의 높이 (시간에 비례)
const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export default function planSheet(root) {
  const state = load();
  const next = nextShift(state);
  const last = lastShift(state);
  const now = new Date();
  const cards = next
    ? getDayPlan(next, last ? shiftRange(last).end : null, state.profile)
      .filter((c) => isCardOn(state.settings.cards, c.type))
    : [];
  // "지금" 선을 넣을 자리: 지금보다 늦게 시작하는 첫 일 앞 (진행 중이면 그 일 안에)
  const nowAt = cards.findIndex((c) => c.start > now);
  const row = (c, k) => {
    const len = c.end ? (c.end - c.start) / 60000 : 0;
    const live = c.end && c.start <= now && now < c.end;
    const done = (c.end || c.start) < now && !live;
    const tall = len >= 60 ? Math.round((len / 60) * PX_PER_HOUR) : 0;
    const fill = live ? Math.round(((now - c.start) / (c.end - c.start)) * 100) : 0;
    return `${k === nowAt && !cards.some((x) => x.end && x.start <= now && now < x.end) ? nowLine() : ''}
      <li class="tl ${TONE[c.type] || 'plain'} ${done ? 'done' : ''} ${live ? 'live' : ''}">
        <time>${hm(c.start)}${c.end ? `<small>${hm(c.end)}</small>` : ''}</time>
        <span class="tl-node">${icon(ICON[c.type] || 'clock', 16)}</span>
        <div class="tl-body" style="${tall ? `min-height:${tall}px` : ''}">
          ${live ? `<i class="tl-fill" style="height:${fill}%"></i>` : ''}
          <b>${c.title}</b>
          ${len ? `<small>${fmtLen(Math.round(len))}${live ? ' · 지금 하는 중' : ''}</small>` : ''}
        </div>
      </li>`;
  };
  const nowLine = () => `<li class="tl-now" aria-label="지금 ${fmtTime(now)}"><time>${hm(now)}</time><span></span><b>지금</b></li>`;

  root.innerHTML = `
    <section class="plan">
      <header class="plan-head">
        <div><p>${next ? `${fmtDay(shiftRange(next).start)} ${next.type} 근무까지` : ''}</p><h1>하루 계획</h1></div>
        <button class="icon-btn" aria-label="닫기">${icon('close', 22)}</button>
      </header>
      ${cards.length ? `<ol class="timeline">${cards.map(row).join('')}${nowAt === -1 && !cards.some((x) => x.end && x.start <= now && now < x.end) ? nowLine() : ''}</ol>`
        : '<p class="plan-empty">등록된 근무가 없어요</p>'}
    </section>`;
  root.querySelector('.icon-btn').onclick = () => go('/today');
  // 지금 하는 일(또는 지금 선)이 보이게 내려 줘요
  root.querySelector('.tl.live, .tl-now')?.scrollIntoView({ block: 'center' });
}
