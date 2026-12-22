// 관리자 연동 테스트는 가상 배정 한 건만 사용해요. 개인 근무표와 컨디션 저장소는 읽지 않아요.
import { createBridge } from '../../core/demoBridge.js';
import { go } from '../../core/router.js';
import { renderQuestion, renderResult, loadStyle } from '../../ui/funnel.js';
import { icon } from '../../ui/icons.js';
import { moon } from '../../ui/art.js';

loadStyle(new URL('./biz-test.css', import.meta.url));

const ADMIN = 'https://ionholic.github.io/team7-hackathon/#worker-test';
const PLAN = 60;
const today = () => go('/today');

const shift = `
  <div class="bt-shift">
    ${moon(64)}
    <div>
      <small>가상 근무 · A조 김민수</small>
      <b>12월 22일 야간</b>
      <span>오후 8:00 → 다음 날 오전 8:00</span>
    </div>
    <div class="bt-break">
      <span>${icon('clock', 17)} 예정 휴게</span>
      <b>다음 날 오전 2:00 – 3:00</b>
    </div>
  </div>`;

function showResult(root, data, leave) {
  const missing = PLAN - data.minutes;
  renderResult(root, {
    level: missing ? 'yellow' : 'green',
    label: `${data.minutes}분 휴게`,
    title: missing ? `계획보다 ${missing}분 부족해요` : '계획한 한 시간을 쉬었어요',
    sub: missing ? '남은 휴게 시간을 관리자와 다시 정해요.' : '계획한 휴게를 모두 기록했어요.',
    primary: { label: '테스트 끝내기', onClick: leave },
  });
  const result = root.querySelector('.result');
  result.insertAdjacentHTML('afterbegin', '<small>관리자 연동 테스트 · 김민수의 가상 기록</small>');
  result.insertAdjacentHTML('beforeend', `
    <div class="bt-summary">
      <div class="bt-track" aria-hidden="true"><i></i></div>
      <span></span>
      <p></p>
    </div>`);
  result.querySelector('.bt-track i').style.width = (data.minutes / PLAN * 100) + '%';
  result.querySelector('.bt-summary span').textContent = `실제 휴게 ${data.minutes}분 / 계획 ${PLAN}분`;
  result.querySelector('.bt-summary p').textContent = `${data.support} 님에게 ${data.start} 인계 → ${data.end} 복귀`;
}

export default function bizTest(root) {
  const bridge = createBridge('worker');
  const panel = document.createElement('div');
  panel.className = 'biz-test';
  root.replaceChildren(panel);
  const leave = () => bridge.leave();
  const exit = () => {
    if (window.confirm('이 기기에서 진행 중인 테스트를 끝낼까요?')) leave();
  };

  let last;
  function draw({ data, error, busy, connected, pair }) {
    // 같은 응답을 다시 받아도 키보드 초점과 코드 선택을 유지해요.
    const key = JSON.stringify([data, error, connected, pair]);
    if (last !== key) {
      last = key;
      if (data?.status === 'done') {
        showResult(panel, data, leave);
        panel.querySelector('.actions').insertAdjacentHTML('beforeend', '<button class="link" data-home>오늘로 돌아가기</button>');
        panel.querySelector('[data-home]').onclick = today;
      } else {
        const code = !connected && /^[A-Za-z0-9]{10}$/.test(pair) ? pair : '';
        const openAdmin = () => location.assign(ADMIN + (code ? '?pair=' + encodeURIComponent(code) : ''));
        const waiting = ['requested', 'assigned', 'confirmed'].includes(data?.status);
        const expired = waiting && !connected && !code && !error;
        const steps = {
          intro: [1, '쉬는 동안 누가\n호출을 받아 줄까요?', '가상 근무 한 건으로 지원을 요청하고 실제로 쉰 시간을 확인해 봐요.', '가상 배정 불러오기', () => bridge.start()],
          ready: [2, '휴게 시간에도\n무전이 계속 와요', '호출을 대신 받을 사람이 필요해요. 관리자에게 교대 지원을 요청해요.', '교대 지원 요청', () => bridge.request()],
          requested: [3, '교대 지원을 요청했어요', connected ? '관리자 앱이 연결됐어요. 지원자가 정해지면 여기에 표시돼요.' : '관리자 앱을 열어 호출을 맡을 지원자를 배정해 주세요.', '관리자 앱 열기', openAdmin],
          expired: [3, '연결 코드가 만료됐어요', '테스트를 다시 시작하고 교대 지원을 요청해 주세요.', '테스트 다시 시작', () => bridge.start()],
          assigned: [4, `${data?.support} 님이\n호출을 맡아 줘요`, '변경된 배정을 확인해 주세요. 실제로 쉰 시간은 인계한 시각부터 기록해요.', '변경된 배정 확인', () => bridge.confirm()],
          confirmed: [5, '배정을 확인했어요', '관리자 앱에서 인계와 복귀를 기록하면 여기서 휴게 시간을 볼 수 있어요.', '관리자 앱 열기', openAdmin],
        };
        const [step, title, sub, label, onClick] = steps[expired ? 'expired' : data?.status || 'intro'];
        const pairing = waiting && code ? `
          <div class="bt-code">
            <span>다른 기기로 연결할 때 · 일회용 코드</span>
            <code>${code}</code>
            <small>시작 후 10분 안에 쉼표 비즈의 ‘근로자 연동 테스트’에 입력해요.</small>
          </div>` : '';
        const note = connected && ['requested', 'confirmed'].includes(data?.status)
          ? '<p class="bt-note">다른 기기를 연결했다면 그 기기에서 진행해 주세요. 결과가 자동으로 표시돼요.</p>'
          : data
          ? '<p class="bt-note">가상 배정만 공유해요. 실제 연락은 가지 않아요.</p>'
          : '<p class="bt-note">테스트는 1시간 동안 이어져요. 가상 배정과 휴게 기록만 공유해요. 내 근무표와 수면·건강 정보는 보내지 않아요.</p>';
        renderQuestion(panel, {
          step, total: 5, title, sub, body: shift + pairing + note,
          primary: { label, onClick },
          secondary: data || error ? { label: '새로고침', onClick: () => bridge.refresh() }
            : { label: '컨디션 공유 · 근무 조정 요청', onClick: () => go('/shift-change') },
          onBack: today, onClose: data ? exit : today,
        });
        panel.querySelector('.step').textContent = `관리자 연동 테스트 · ${step}/5`;
        const back = panel.querySelector('[data-act=back]');
        back.setAttribute('aria-label', '오늘로 돌아가기');
        const close = panel.querySelector('[data-act=close]');
        if (data) {
          close.setAttribute('aria-label', '테스트 끝내기');
          close.textContent = '종료';
        } else {
          close.style.visibility = 'hidden';
        }
      }
      if (error) {
        const warn = document.createElement('p');
        warn.className = 'bt-error';
        warn.setAttribute('role', 'alert');
        warn.textContent = error;
        panel.querySelector('.actions').prepend(warn);
      }
    }
    panel.setAttribute('aria-busy', String(busy));
    panel.querySelectorAll('[data-act=primary], [data-act=secondary], [data-act=close]').forEach((button) => {
      button.disabled = busy;
    });
  }
  return bridge.watch(draw);
}
