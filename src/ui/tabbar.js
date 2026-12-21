// 하단 탭 3개. 한 문항 화면(퍼널)에서는 숨겨요. 담당: A
import { icon } from './icons.js';

// 설정은 탭이 아니라 오늘 탭 오른쪽 위 톱니바퀴로 들어가요.
const TABS = [['today', '/today', 'cards', '오늘'], ['week', '/week', 'bars', '주간'], ['roster', '/roster', 'cal', '근무표']];

export function renderTabbar(el, route) {
  el.hidden = !route.tab;
  el.innerHTML = TABS.map(([id, href, ic, label]) =>
    `<a href="#${href.slice(1)}" ${route.tab === id ? 'aria-current="page"' : ''}>${icon(ic, 22)}<span>${label}</span></a>`).join('');
}
