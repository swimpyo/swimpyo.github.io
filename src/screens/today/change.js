import { proofPicker } from '../../core/proof.js';
import { go, query } from '../../core/router.js';
import { keyFor, changeCall, forgetChange, managerUrl } from '../../core/change.js';
import { loadStyle } from '../../ui/funnel.js';
import { icon } from '../../ui/icons.js';
import { moon } from '../../ui/art.js';
loadStyle(new URL('./change.css', import.meta.url));
const states = {
  requested: '관리자가 요청을 검토해요',
  offered: '대기근무자의 답변을 기다려요',
  accepted: '관리자 최종 확정 대기',
  final: '근무표가 변경됐어요',
  cancelled: '요청을 취소했어요',
};
const button = (id, text, style = 'btn') =>
  `<button class="${style}" data-step="${id}">${text}</button>`;
const link = (url, text, style = 'btn') => `<a class="${style}" href="${url}">${text}</a>`;
// Only fictional snapshots. Never read personal device data.
const options = [
  ['status', '컨디션 상태', '나쁨', 'poor'],
  ['sleepMinutes', '최근 수면 시간', '4시간 20분', 260],
  ['fatigue', '자가 피로도', '8 / 10', 8],
  ['trend', '지난 7일 컨디션', '12/15–21 · 좋음 → 나쁨', [3, 3, 2, 3, 2, 2, 1]],
  ['note', '추가 의견', '직접 작성'],
];
const sharingForm = `<fieldset class="shareFields">
  <legend>관리자에게 공유할 정보 (선택)</legend>
  <small>가상 기록입니다. 대기근무자에게는 보이지 않으며 확정·취소 시 삭제돼요. 요청은 1시간 후 만료돼요.</small>
  <label><input type="checkbox" name="allShares">전체 선택</label>
  ${options.map(([key, label, value]) => `<label><input type="checkbox" name="${key}" data-share><span>${label}</span><b>${value}</b></label>`).join('')}
  <textarea hidden aria-label="추가 의견" maxlength="200" rows="3" placeholder="시연용 의견만 작성하세요. 실제 개인정보는 입력하지 마세요. (200자)"></textarea>
  </fieldset>
  <section class="sharePreview"><strong>전송 전 미리보기</strong><div aria-live="polite"></div></section>`;
function sharing(root) {
  const boxes = [...root.querySelectorAll('[data-share]')];
  const all = root.querySelector('[name=allShares]');
  const note = root.querySelector('textarea');
  const reason = root.querySelector('[name=reason]:checked').value;
  const summary = ['김민수 · 12월 22일 야간 · ' + reason];
  const shared = {};
  options.forEach(([key, label, display, value], i) => {
    if (!boxes[i].checked) return;
    const text = key === 'note' ? note.value.trim() : display;
    if (!text) return;
    shared[key] = value ?? text;
    summary.push(
      label +
        ' · ' +
        (key === 'trend' ? value.map((n) => ['', '나쁨', '보통', '좋음'][n]).join(' → ') : text),
    );
  });
  note.hidden = !root.querySelector('[name=note]').checked;
  all.checked = boxes.every((b) => b.checked);
  all.indeterminate = !all.checked && boxes.some((b) => b.checked);
  const count = Object.keys(shared).length;
  const attached=!!root.querySelector('.docPicker img[src]');
  if(attached)summary.push('증빙 이미지 1장');
  if (!count) summary.push('컨디션 정보 없이 요청합니다.');
  root.querySelector('.sharePreview div').textContent = summary.join('\n');
  root.querySelector('[data-step=request]').textContent = count || attached
    ? '관리자에게 조정 요청'
    : '공유 없이 요청';
  return count ? { reason, shared } : { reason };
}
export default function change(root) {
  const standby = location.hash.startsWith('#standby');
  const role = standby ? 'standby' : 'worker';
  let photo=()=>"";
  let code = query().code?.toUpperCase(),
    state,
    busy = false,
    active = true,
    review = false,
    error = '',
    declined = false;
  const container = document.createElement('section');
  container.className = 'shiftRequest';
  root.replaceChildren(container);
  const joinedHere = () => sessionStorage.getItem('shift-change.link.' + role) === 'here';
  const draw = () => {
    if (!active) return;
    const stage = state?.stage;
    const done = stage === 'final';
    let title = '',
      body = '',
      actions = '',
      tag = '',
      note = '';
    const shift = `<div class="changeSlot">${moon(50)}<div><small>12월 22일 · A선 컨테이너 검수</small><strong>20:00 – 익일 08:00</strong></div><span>강도 4/5</span></div>`;
    if (!state && standby) {
      title = declined ? '배정을 거절했어요' : '대체 근무 요청 확인';
      note = declined
        ? '기존 대기 일정은 그대로 유지돼요.'
        : '관리자 화면의 대기근무자용 코드를 입력해 주세요.';
      if (!declined)
        body =
          '<label>연결 코드<input name="code" autocomplete="off" maxlength="12" placeholder="12자리 코드"></label>';
      actions =
        (declined ? '' : button('join', '요청 확인')) +
        (declined && joinedHere()
          ? link(managerUrl, '관리자로 돌아가기', 'link')
          : button('retry', '코드 다시 입력', 'link'));
    } else if (!state) {
      tag = '<span class="changeFlag">컨디션 나쁨</span>';
      title = review ? '어떤 이유로 조정이 필요한가요?' : '오늘 근무를 조정할까요?';
      note = review
        ? '이름과 근무 일정, 요청 사유는 기본으로 전송돼요. 컨디션 정보는 원하는 항목만 선택하세요.'
        : '고강도 근무가 3회 이어졌어요. 대체 근무자를 요청할 수 있어요.';
      body =
        shift +
        (review
          ? `<fieldset><legend>요청 사유</legend>${['누적 업무 피로', '휴식 필요', '개인 사정'].map((v, i) => `<label><input type="radio" name="reason" value="${v}" ${i === 0 ? 'checked' : ''}>${v}</label>`).join('')}</fieldset>
            <div data-doc></div>${sharingForm}`
          : '<div class="changePrivate"><span>지난 수면<b>4시간 20분</b></span><span>자가 피로도<b>8 / 10</b></span></div><small>가상 기록 · 다음 화면에서 공유할 항목을 선택할 수 있어요.</small>');
      actions = review
        ? button('request', '관리자에게 조정 요청') + button('back', '이전', 'link')
        : button('review', '근무 조정 요청하기') + link('#standby', '대기근무자 코드 입력', 'link');
    } else {
      title = standby && stage === 'offered' ? '대체 근무가 가능하세요?' : states[stage];
      tag = `<span class="changeFlag ${done ? 'complete' : 'waiting'}">${done ? '확정' : stage === 'accepted' ? '수락 완료' : stage === 'cancelled' ? '취소' : '조정 중'}</span>`;
      body = shift;
      if (done) {
        title = standby ? '대체 근무가 확정됐어요' : '오늘 야간 근무가 휴무로 바뀌었어요';
        note = standby
          ? '대기에서 A선 야간 검수로 변경됐어요.'
          : 'A선 검수는 ' + state.name + ' 님이 맡아요.';
        body = `<div class="changeResult"><small>12월 22일 · 변경 전 → 변경 후</small><strong>${standby ? '대기 → 야간 검수' : '야간 검수 → 휴무'}</strong>${standby ? '20:00 – 익일 08:00' : '기존 근무 20:00 – 익일 08:00 해제'}</div>`;
        actions =
          link('#roster?change=' + role, '변경된 근무표 확인') +
          (joinedHere() ? link(managerUrl, '관리자 화면', 'link') : '');
      } else if (stage === 'cancelled') {
        note = '원래 야간 근무를 유지해요.';
      } else if (standby) {
        note =
          stage === 'offered'
            ? '대기 중인 ' +
              state.name +
              ' 님에게 온 제안이에요. 수락한 뒤 관리자가 확정하면 근무표가 바뀌어요.'
            : '관리자가 확정할 때까지 대기 일정이 유지돼요.';
        if (stage === 'offered')
          actions = button('accept', '대체 근무 수락') + button('decline', '이번 배정 거절', 'link');
        if (joinedHere())
          actions += link(managerUrl, '관리자 화면으로', stage === 'accepted' ? 'btn' : 'link');
      } else {
        note =
          '신청 사유 · ' +
          state.reason +
          (state.shared ? ' · 선택 정보 ' + Object.keys(state.shared).length + '건 공유' : '') +
          ' / 확정 전까지 기존 근무가 유지돼요.';
        if (state.pair)
          body += `<div class="changeCode">관리자 창 연결 코드<code>${state.pair}</code><small>일회용 · 같은 탭에서는 아래 버튼을 눌러요.</small></div>`;
        actions =
          state.pair || joinedHere()
            ? link(managerUrl + (state.pair ? '?code=' + state.pair : ''), '관리자 화면 열기')
            : '<small>관리자와 연결됐어요. 이 화면에 결과가 자동으로 표시돼요.</small>';
        if (stage === 'requested') actions += button('cancel', '요청 취소', 'link');
      }
      if (done || stage === 'cancelled') actions += button('reset', '이 탭에서 시연 종료', 'link');
    }
    container.innerHTML = `<div class="changeHead"><button class="icon-btn" data-step="home" aria-label="오늘로 돌아가기">${icon('back')}</button><span>가상 근무 · ${standby ? state?.name || '대기근무자' : '김민수'}</span></div>
      ${tag}<h1>${title}</h1><p>${note}</p>${body}
      <div role="alert"></div><div class="changeActions">${actions}</div>`;
    if (container.querySelector('.shareFields')) {
      photo=proofPicker(container.querySelector('[data-doc]'),'근무 교체 요청 확인서',()=>[
        ['근무자','김민수 · 야간조'],['근무 일시','12월 22일 20:00 – 익일 08:00'],
        ['담당 업무','A선 컨테이너 검수'],['배정 내역','최근 고강도 작업 3회 연속 · 교체 검토 요청']
      ],()=>sharing(container));
      sharing(container);
    }
    const toManager = container.querySelector('a[href*="?code="]');
    if (toManager) toManager.onclick = () => sessionStorage.setItem('shift-change.link.worker', 'here');
    container.querySelector('[role=alert]').textContent = error;
  };
  async function run(op, fields = {}) {
    if (busy || !active) return;
    busy = true;
    const old = state;
    if (op !== 'read') container.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try {
      const data = await changeCall(role, op, { version: state?.version, ...fields });
      if (!active) return;
      if (op === 'request') sessionStorage.removeItem('shift-change.link.worker');
      if (op === 'join') {
        sessionStorage.setItem('shift-change.link.standby', code ? 'here' : 'manual');
        history.replaceState(null, '', '#standby');
        code = '';
      }
      if (op === 'decline') {
        forgetChange(role);
        declined = true;
        state = null;
      } else state = data;
      if (op !== 'read' || error || old?.version !== state?.version || old?.pair !== state?.pair) {
        error = '';
        draw();
      }
    } catch (e) {
      if (!active) return;
      if (e.message === 'expired') {
        forgetChange(role);
        state = null;
      }
      if (e.message === 'code') code = '';
      error =
        {
          local: '첨부 전송은 공개 시연 사이트에서 사용할 수 있어요.',
          code: '코드가 만료됐거나 이미 사용됐어요.',
          expired: '연결이 종료됐어요. 새 요청을 확인해 주세요.',
          stale: '상태가 변경됐어요. 다시 확인해 주세요.',
        }[e.message] || '연결을 확인하고 다시 시도해 주세요.';
      if (!container.querySelector('[role=alert]') || old !== state) draw();
      container.querySelector('[role=alert]').textContent = error;
      container.querySelectorAll('button').forEach((b) => (b.disabled = false));
    } finally {
      busy = false;
    }
  }
  container.oninput = (event) => {
    if (!container.querySelector('.shareFields')) return;
    if (event.target.name === 'allShares')
      container.querySelectorAll('[data-share]').forEach((box) => (box.checked = event.target.checked));
    sharing(container);
  };
  container.onclick = (e) => {
    const op = e.target.closest('[data-step]')?.dataset.step;
    if (!op || busy) return;
    error = '';
    if (op === 'retry') {
      declined = false;
      draw();
      return;
    }
    if (op === 'home') return go('/today');
    if (op === 'reset') {
      forgetChange(role);
      sessionStorage.removeItem('shift-change.link.' + role);
      return go('/today');
    }
    if (op === 'review' || op === 'back') {
      review = op === 'review';
      draw();
      return;
    }
    if (op === 'request') {
      const image=photo();
      if(image===null){ container.querySelector('[role=alert]').textContent='이미지 처리 중입니다.';return; }
      return run(op,{...sharing(container),...(image?{photo:image}:{})});
    }
    if (op === 'join')
      return run(op, { code: container.querySelector('[name=code]').value.trim().toUpperCase() });
    run(op);
  };
  container.textContent = '근무표를 확인하고 있어요…';
  if (standby && code) {
    forgetChange(role);
    run('join', { code });
  } else if (keyFor(role)) run('read');
  else draw();
  const poll = () => {
    if (
      !document.hidden &&
      keyFor(role) &&
      !declined &&
      (!state || !['cancelled', 'final'].includes(state.stage))
    )
      run('read');
  };
  const timer = setInterval(poll, 1500);
  document.addEventListener('visibilitychange', poll);
  return () => {
    active = false;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', poll);
  };
}
