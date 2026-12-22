// 발표 도구: 시연 시작, 샘플 데이터 다시 넣기, 처음 상태로 초기화, 관리자 연동. 담당: C
// 오늘 탭 오른쪽 위, 톱니바퀴 옆 아이콘으로 들어와요.
import { go, query } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { loadStyle, toast } from '../../ui/funnel.js';
import { reseed, factoryReset } from '../../data/sample.js';
import { seedLightDemo } from '../../salus/demo.js';
import { resetConsentPrompt } from './consent.js';
import { showMinsu } from '../week/minsu-view.js';

loadStyle(new URL('./settings.css', import.meta.url));

export default function tools(root) {
  if (query().demo === 'minsu') return showMinsu(root, () => go('/tools'));
  root.innerHTML = `<section class="set">
    <div class="set-head">
      <button class="icon-btn" data-back aria-label="오늘 탭으로">${icon('back')}</button>
      <h1>발표 도구</h1></div>
    <button class="btn" data-demo>시연 시작 · 잠금화면 푸시</button>
    <button class="set-row ms-start" data-minsu>
      ${icon('moon', 24)}
      <span><b>김민수 시연 시작</b><small>피로 점검 → 업무 조정 → 수면 계획</small></span>${icon('right', 20)}
    </button>
    <button class="btn light" data-change>컨디션 나쁨 · 근무 조정 시연</button>
    <button class="btn light" data-reset>샘플 데이터 다시 넣기</button>
    <button class="btn light" data-wipe>처음 상태로 초기화</button>
    <button class="link" data-demo-light>햇빛 확인 시연 근무표 넣기</button>

    <h2>관리자 연동</h2>
    <a class="set-row" href="${location.port === '8292' ? 'http://127.0.0.1:8291/#worker-test' : 'https://ionholic.github.io/team7-hackathon/#worker-test'}">
      <span><b>관리자 연동 테스트</b><small>관리자 화면에서 연동 테스트 열기</small></span>${icon('right', 20)}
    </a></section>`;
  const on = (sel, fn) => { root.querySelector(sel).onclick = fn; };
  on('[data-back]', () => go('/today'));
  on('[data-minsu]', () => go('/tools?demo=minsu'));
  on('[data-change]', () => go('/shift-change'));
  on('[data-demo]', () => go('/demo'));
  on('[data-reset]', () => { resetConsentPrompt(); reseed(); toast('샘플 데이터를 다시 넣었어요'); go('/today'); });
  on('[data-wipe]', () => {
    if (!window.confirm('저장한 기록과 설정을 모두 지울까요?')) return;
    factoryReset();
    window.location.hash = '#today';
    window.location.reload();
  });
  // 12/21 주 · 12/22 휴 · 12/23 휴 · 12/24 주 (src/data/mock-light.json 시각과 맞음)
  on('[data-demo-light]', () => { seedLightDemo(); toast('햇빛 시연 근무표를 넣었어요'); go('/today'); });
}
