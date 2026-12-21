// 설정: 받을 카드 켜고 끄기, 하루 최대 알림, 알림 권한, 익명 집계 참여, 샘플 데이터. 담당: C
// 오늘 탭 오른쪽 위 톱니바퀴로 들어와요. 하단 탭이 없으니 왼쪽 위 뒤로 버튼으로 나가요.
//
// TODO (완료 기준은 README.md)
// [ ] 카드 4종(수면·빛·카페인·낮잠) 스위치 → setSettings({ cards })
// [ ] 근무 전·근무 중 체크는 "항상 켜짐" 으로만 표시 (끌 수 없음)
// [ ] 알림 권한 요청 버튼 (core/notify.js 의 askPermission)
import { go } from '../../core/router.js';
import { icon } from '../../ui/icons.js';
import { openSheet, loadStyle } from '../../ui/funnel.js';
import { load, setSettings } from '../../core/store.js';
import { reseed } from '../../data/sample.js';
import { seedLightDemo } from '../../salus/demo.js';

loadStyle(new URL('./settings.css', import.meta.url));

const SHARE_TEXT = { true: '참여 중', false: '참여 안 함', null: '아직 정하지 않았어요' };

export default function settings(root) {
  const draw = () => {
    const { share } = load().settings;
    root.innerHTML = `<section class="set">
      <div class="set-head">
        <button class="icon-btn" data-back aria-label="오늘 탭으로">${icon('back')}</button>
        <h1>설정</h1></div>
      <p class="set-sub">받을 카드 설정은 만드는 중이에요.</p>

      <h2>익명 집계</h2>
      <button class="set-row" data-share>
        <span><b>회사 집계에 참여</b><small>${SHARE_TEXT[share]}</small></span>${icon('right', 20)}
      </button>

      <h2>개발·발표용 바로가기</h2>
      <button class="btn light" data-go="/precheck">근무 전 체크</button>
      <button class="btn light" data-go="/midcheck">근무 중 체크</button>
      <button class="btn light" data-go="/shiftend">근무 종료</button>
      <button class="btn light" data-go="/sleep">수면 입력</button>
      <button class="btn light" data-go="/correction">근태 정정 요청</button>
      <button class="btn light" data-demo-light>햇빛 확인 시연 근무표 넣기</button>
      <button class="link" data-reset>샘플 데이터 다시 넣기</button></section>`;
    root.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
    root.querySelector('[data-back]').onclick = () => go('/today');
    root.querySelector('[data-reset]').onclick = () => { reseed(); go('/today'); };
    root.querySelector('[data-share]').onclick = askShare;
    // 12/21 주 · 12/22 휴 · 12/23 휴 · 12/24 주 (src/data/mock-light.json 시각과 맞음)
    root.querySelector('[data-demo-light]').onclick = () => { seedLightDemo(); go('/today'); };
  };

  // 무엇을 보내고 무엇을 안 보내는지 먼저 보여 주고 고르게 해요 (docs/flow.md "관리자 전달")
  const askShare = () => {
    const close = openSheet('회사 집계에 참여할까요?', `
      <p class="set-p">근무를 마칠 때 답한 내용 중 아래만 익명 통계에 보태요. 관리자는 10명 이상 모인 묶음의 숫자만 봐요.</p>
      <ul class="set-list">
        <li><b>보태는 것</b>근무 전후 졸림 변화, 휴게를 쉬었는지, 끝난 시각</li>
        <li><b>보내지 않는 것</b>수면 기록, 몸 상태, 근무 중 반응속도</li>
      </ul>
      <p class="set-p">언제든 여기서 바꿀 수 있어요. 참여하지 않아도 평가와 급여에 영향이 없어요.<br>지금은 시연이라 실제로 보내지 않아요.</p>
      <div class="set-actions">
        <button class="btn" data-yes>참여할게요</button>
        <button class="link" data-no>참여하지 않을게요</button>
      </div>`);
    const pick = (v) => { setSettings({ share: v }); close(); draw(); };
    document.querySelector('.sheet [data-yes]').onclick = () => pick(true);
    document.querySelector('.sheet [data-no]').onclick = () => pick(false);
    document.querySelector('.sheet > .btn:last-child').remove(); // 시트 기본 "닫기" 대신 두 선택지만
  };

  draw();
}
