// 설정: 받을 카드 켜고 끄기, 하루 최대 알림, 알림 권한, 익명 수집 동의. 담당: C
// 오늘 탭 오른쪽 위 톱니바퀴로 들어와요. 하단 탭이 없으니 왼쪽 위 뒤로 버튼으로 나가요.
//
import { go, query } from '../../core/router.js';
import { showMinsu } from '../week/minsu-view.js';
import { icon } from '../../ui/icons.js';
import { loadStyle, toast } from '../../ui/funnel.js';
import { load, setSettings } from '../../core/store.js';
import { consentSummary, openConsentSheet } from './consent.js';

loadStyle(new URL('./settings.css', import.meta.url));

const ALARMS = [
  ['sleep', '수면', '잘 시각, 휴대폰 내려놓기'],
  ['nap', '낮잠', '근무 전 낮잠'],
  ['light', '햇빛·빛', '햇빛 쬐기, 퇴근길 빛 줄이기'],
  ['caffeine', '카페인', '근무 시작 커피, 카페인 마감'],
];

export default function settings(root) {
  if (query().demo === 'minsu') return showMinsu(root, () => go('/settings'));
  const draw = () => {
    const s = load().settings;
    root.innerHTML = `<section class="set">
      <div class="set-head">
        <button class="icon-btn" data-back aria-label="오늘 탭으로">${icon('back')}</button>
        <h1>설정</h1></div>

      <h2>알림</h2>
      ${ALARMS.map(([key, name, desc]) => `<label class="set-row set-switch">
        <span><b>${name}</b><small>${desc}</small></span>
        <input type="checkbox" role="switch" data-card="${key}" aria-label="${name} 알림" ${s.cards[key] !== false ? 'checked' : ''}>
      </label>`).join('')}

      <h2>개인정보 · 익명 수집 동의</h2>
      <button class="set-row" data-share>
        <span><b>익명 데이터 수집 설정 (근무 개선용)</b><small>${consentSummary(s)}</small></span>${icon('right', 20)}
      </button>
      <h2>발표 시연</h2>
      <button class="set-row ms-start" data-minsu>
        ${icon('moon', 24)}
        <span><b>김민수 시연 시작</b><small>피로 점검 → 업무 조정 → 수면 계획</small></span>${icon('right', 20)}
      </button></section>`;
    root.querySelector('[data-minsu]').onclick = () => go('/settings?demo=minsu');
    root.querySelector('[data-back]').onclick = () => go('/today');
    root.querySelectorAll('[data-card]').forEach((el) => {
      el.onchange = () => {
        setSettings({ cards: { ...load().settings.cards, [el.dataset.card]: el.checked } });
        const name = ALARMS.find(([key]) => key === el.dataset.card)[1];
        toast(`${name} 알림을 ${el.checked ? '켰어요' : '껐어요'}`);
      };
    });
    root.querySelector('[data-share]').onclick = () => openConsentSheet(() => draw());
  };

  draw();
}
