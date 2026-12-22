// 설정: 받을 카드 켜고 끄기, 하루 최대 알림, 알림 권한, 익명 집계 참여, 샘플 데이터. 담당: C
// 오늘 탭 오른쪽 위 톱니바퀴로 들어와요. 하단 탭이 없으니 왼쪽 위 뒤로 버튼으로 나가요.
//
// TODO (완료 기준은 README.md)
// [ ] 카드 4종(수면·빛·카페인·낮잠) 스위치 → setSettings({ cards })
// [ ] 근무 전·근무 중 체크는 "항상 켜짐" 으로만 표시 (끌 수 없음)
// [ ] 알림 권한 요청 버튼 (core/notify.js 의 askPermission)
import { go } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { loadStyle, toast } from '../../ui/funnel.js';
import { load } from '../../core/store.js';
import { reseed } from '../../data/sample.js';
import { seedLightDemo } from '../../salus/demo.js';
import { received, importFile, forget } from '../../core/confirmed.js';
import { consentSummary, openConsentSheet, resetConsentPrompt } from './consent.js';

loadStyle(new URL('./settings.css', import.meta.url));

export default function settings(root) {
  const draw = () => {
    const s = load().settings;
    const feed = received();
    root.innerHTML = `<section class="set">
      <div class="set-head">
        <button class="icon-btn" data-back aria-label="오늘 탭으로">${icon('back')}</button>
        <h1>설정</h1></div>

      <h2>개인정보 · 익명 수집 동의</h2>
      <button class="set-row" data-share>
        <span><b>익명 데이터 수집 설정 (근무 개선용)</b><small>${consentSummary(s)}</small></span>${icon('right', 20)}
      </button>

      <h2>관리자 연동</h2>
      <button class="set-row" data-import>
        <span><b>확정 근무표 불러오기</b><small>${feed ? feed.month + ' · 새 파일로 교체' : '쉼표 비즈에서 저장한 개인 확정표 · JSON'}</small></span>${icon('right', 20)}
      </button>
      <input type="file" accept=".json,application/json" hidden data-file>
      ${feed ? '<button class="link" data-forget>확정표 연결 해제 · 내 근무표로 돌아가기</button>' : ''}
      <button class="set-row" data-go="/biz-test">
        <span><b>관리자 연동 테스트</b><small>가상 근무로 휴게 지원을 확인해요</small></span>${icon('right', 20)}
      </button>

      <h2>발표 시연</h2>
      <button class="btn" data-go="/demo">시연 시작 · 잠금화면 푸시</button>
      <button class="link" data-demo-light>햇빛 확인 시연 근무표 넣기</button>
      <button class="link" data-reset>샘플 데이터 다시 넣기</button></section>`;
    root.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
    root.querySelector('[data-back]').onclick = () => go('/today');
    root.querySelector('[data-reset]').onclick = () => { resetConsentPrompt(); reseed(); toast('샘플 데이터를 다시 넣었어요'); go('/today'); };
    root.querySelector('[data-share]').onclick = () => openConsentSheet(() => draw());
    const file = root.querySelector('[data-file]');
    root.querySelector('[data-import]').onclick = () => file.click();
    file.onchange = async () => {
      const item = file.files[0];
      if (!item) return;
      try {
        if (item.size > 65536) throw Error('size');
        importFile(JSON.parse(await item.text()));
        go('/week');
      } catch { toast('파일을 확인해 주세요', '강도가 포함된 개인 확정표만 불러올 수 있어요'); }
      file.value = '';
    };
    const remove = root.querySelector('[data-forget]');
    if (remove) remove.onclick = () => { forget(); draw(); toast('개인 근무표로 돌아왔어요'); };
    // 12/21 주 · 12/22 휴 · 12/23 휴 · 12/24 주 (src/data/mock-light.json 시각과 맞음)
    root.querySelector('[data-demo-light]').onclick = () => { seedLightDemo(); toast('햇빛 시연 근무표를 넣었어요'); go('/today'); };
  };

  draw();
}
