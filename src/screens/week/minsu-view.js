// 설정에서만 여는 역할별 연습. 한 번의 실행에 필요한 값은 이 함수 안에서만 유지해요.
import { fmtLen, fmtTime, parse } from '../../core/time.js';
import { RULES } from '../../core/fatigue.js';
import { renderQuestion, loadStyle, openSheet } from '../../ui/funnel.js';
import { moon } from '../../ui/art.js';
import { icon } from '../../ui/icons.js';
import { minsu, minsuPreview } from './minsu.js';

loadStyle(new URL('./minsu.css', import.meta.url));

const point = s => s.mean.toFixed(1);
const time = iso => iso.slice(11);
const row = (label, value) => `<div class="ms-row"><span>${label}</span><b>${value}</b></div>`;
const note = text => `<p class="ms-tip">${text}</p>`;
const ratings = ['가뿐해요', '조금 피곤해요', '많이 피곤해요'];
const disclaimer = '공개된 수면 건강 자료를 바탕으로 한 일반 정보이며, 의료 상담이나 진단을 대신하지 않습니다. 피로나 수면 문제가 계속되면 전문의와 상담하세요.';

// 관리자는 해당 업무와 인계 정보만 봐요. 피로 점수와 수면 일지는 근무자 장면에서만 사용해요.
function handover(candidate) {
  const { duty, worker } = minsu;
  const line = (name, from, to) => row(name, fmtLen(from) + ' → ' + fmtLen(to));
  return `<div class="ms-ledger">
    <h2>집중 검수 시간</h2>
    ${line(worker.name, duty.focusBefore, duty.focusBefore - duty.minutes)}
    ${line(candidate.name, candidate.focus, candidate.focus + duty.minutes)}
  </div>`;
}

function recordsSheet(data) {
  const { check } = minsu;
  openSheet('나만 보는 가상 기록', `
    <div class="ms-sheet">
      <h3>최근 7일 중 ${data.shortDays}일은 ${RULES.sleepYellow}시간 미만이에요</h3>
      <ul>${data.records.map(({ day, minutes }) => `
        <li><span>12/${day}</span><i aria-hidden="true" style="width:${minutes / 6}%"></i>
          <span>${fmtLen(minutes)}</span></li>`).join('')}</ul>
      <p>지난 수면의 질은 ${point(data.sleepQuality)}점으로 추정해요. 잠들기까지 ${check.onset}분, 도중에 ${check.wakes}번 깨서 총 ${check.awake}분 깨어 있었어요.</p>
      <small>회사에 보내지 않아요. ${disclaimer}</small>
    </div>`);
}

function compare(data) {
  return `<div class="ms-ledger ms-compare">
    <h2>오전 6시 내 예상 피로 <small>100점 만점</small></h2>
    ${data.scenarios.map(s => `<div><span>${s.task}</span>
      <span aria-hidden="true"><i style="width:${s.fatigue.mean}%"></i></span>
      <b>${point(s.fatigue)}점</b></div>`).join('')}
    <small>같은 수면과 응답으로 비교한 예상치예요.</small>
  </div>`;
}

export function showMinsu(root, exit) {
  const { worker, duty, check, candidates, plan } = minsu;
  const workerName = '근무자 · ' + worker.name;
  const manager = '관리자 · 이서윤';
  let rating = check.rating;
  let chosen = 0;
  let target = plan.sleep;
  const panel = document.createElement('div');
  panel.className = 'ms-demo';
  root.replaceChildren(panel);

  function draw(step) {
    const data = minsuPreview(rating, target);
    const [before, after] = data.scenarios;
    const range = time(data.planned.start) + '–' + time(data.planned.end);
    const person = candidates[chosen];
    const next = () => draw(step + 1);
    const restart = () => { rating = check.rating; chosen = 0; target = plan.sleep; draw(1); };
    const review = () => openSheet('관리자의 처리 기록', `
      <div class="ms-sheet">
        <h3>1선석 · ${duty.time} ${duty.task}</h3>
        <p>조정 요청 접수 → ${person.name} 님 인수 수락 → 김민수 님 변경 확인</p>
        ${handover(person)}
        <p>두 사람 모두 오전 8시 퇴근이에요. 실제 인계와 휴게는 현장에서 따로 확인해요.</p>
      </div>`);

    function scene({ role = workerName, stamp, title, sub, body = '', action, more, onMore, finish, options, onPick }) {
      panel.dataset.role = role === manager ? 'manager' : role === workerName ? 'worker' : 'helper';
      renderQuestion(panel, {
        step, total: 9, title, sub, body: `<div class="ms-body">${body}</div>`,
        primary: action && { label: action, onClick: finish || next },
        secondary: more && { label: more, onClick: onMore },
        options, onPick, onBack: () => step > 1 ? draw(step - 1) : exit(), onClose: exit,
      });
      panel.querySelector('.step').textContent = `김민수 시연 · ${step} / 9`;
      panel.querySelector('[data-act=close]').setAttribute('aria-label', '시연 끝내고 설정으로');
      panel.querySelector('.q').insertAdjacentHTML('beforebegin', `
        <div class="ms-role">${icon(role === manager ? 'badge' : 'moon', 19)}
          <b>${role}</b><span>${stamp}</span></div>`);
      panel.querySelector('.funnel').insertAdjacentHTML('beforeend',
        '<small class="ms-safe">가상 시연 · 실제 배정이나 개인 기록은 바뀌지 않아요.</small>');
      window.scrollTo(0, 0);
      const titleEl = panel.querySelector('h1');
      titleEl.tabIndex = -1;
      titleEl.focus({ preventScroll: true });
    }

    function choose(values, current, select) {
      panel.querySelectorAll('[data-choice]').forEach((button, index) => {
        button.setAttribute('aria-pressed', values[index] === current);
        button.onclick = () => {
          select(values[index]);
          draw(step);
          panel.querySelectorAll('[data-choice]')[index].focus({ preventScroll: true });
        };
      });
    }

    switch (step) {
      case 1:
        scene({
          stamp: '12.21 · 출근 전', title: `오늘 ${fmtLen(data.last)} 잤어요.\n기록이 맞나요?`,
          sub: `${worker.station} ${worker.team} 검수원이에요. 오늘 밤엔 집중 검수 ${before.focus}시간이 예정돼 있어요.`,
          body: `<div class="ms-night">${moon(68)}<div>12월 21일 야간 근무<b>20:00 → 다음 날 08:00</b></div></div>
            <div class="ms-ledger">${row('23:00–02:00', '번호·봉인 대조')}${row(duty.time, duty.task)}</div>
            ${note(`최근 일주일 중 ${data.shortDays}일은 ${RULES.sleepYellow}시간보다 적게 잤어요.\n근무 중에 한 번 더 확인할게요.`)}`,
          action: '맞아요 · 근무 중 점검으로', more: '최근 7일 수면 보기', onMore: () => recordsSheet(data),
        });
        break;
      case 2:
        scene({
          stamp: '12.22 · 01:40', title: '지금 얼마나 피곤해요?',
          sub: '번호를 대조한 지 2시간 40분이 지났어요. 잠시 작업을 멈추고 상태를 확인해요.',
          body: `<div class="ms-quote">“눈꺼풀이 무겁고 하품이 자꾸 나요. 같은 번호를 다시 읽었어요.”<small>김민수의 응답 예시 · ${check.answer}</small></div>`,
          options: ratings.map((label, value) => ({ value, label,
            dot: ['var(--level-green)', 'var(--level-yellow)', 'var(--level-red)'][value] })),
          onPick: value => { rating = value; next(); },
        });
        break;
      case 3:
        scene({
          stamp: '나만 보는 결과', title: '새벽 재확인을 동료와\n나눠 볼까요?',
          sub: `‘${ratings[rating]}’로 답했어요. 새벽 4시부터 맡을 일을 바꿔서 비교해 봤어요.`,
          body: `${compare(data)}
            <div class="ms-request"><h2>관리자에게 보이는 요청</h2>
              <p>김민수 · 1선석 · ${duty.time}<br>표식 재확인을 다른 검수원에게 맡겨 주세요.</p>
            </div>${note('수면 시간과 피로 응답은 나만 볼 수 있어요.')}`,
          action: '업무 조정 요청하기', more: '예상 피로는 어떻게 계산해요?',
          onMore: () => openSheet('두 배정을 비교했어요', `<div class="ms-sheet">
            <p>최근 수면 ${fmtLen(data.last)}, ‘${ratings[rating]}’ 응답, 몸의 신호 ${check.signals.length}개와 12월 기상 예시를 적용했어요.</p>
            <p>${check.signals.join(' · ')}</p>
            <p>새벽 두 시간의 업무 강도는 표식 재확인 ${point(before.load)}점, 지원 대기 ${point(after.load)}점으로 추정해요. 지원 대기 중에는 호출에 응해요.</p>
            <p>쉼표 비즈의 가상 자료로 계산해요. 점수가 높을수록 부담이 크고, 개인 피로 추정의 평균 절대오차는 ${before.fatigue.mae.toFixed(1)}점이에요.</p>
            <small>회사에 보내지 않아요. ${disclaimer}</small></div>`),
        });
        break;
      case 4:
        scene({
          role: manager, stamp: '쉼표 비즈 · 요청 1건', title: '김민수 님의 검수가\nA조에서 가장 길어요',
          sub: '1선석에서 새벽 4~6시 표식 재확인을 맡을 사람을 골라 주세요. 두 사람 모두 자격이 있고 일정이 비어요.',
          body: `<div class="ms-pick" role="group" aria-label="인수 후보 선택">
              ${candidates.map(c => `<button data-choice><b>${c.name}</b>
                <small>인수 후 ${fmtLen(c.focus + duty.minutes)}</small>${icon('check', 18)}</button>`).join('')}
            </div>${handover(person)}${note('동료가 수락하기 전까지 김민수 님의 배정은 그대로예요.')}`,
          action: person.name + ' 님에게 인수 요청',
        });
        choose([0, 1], chosen, value => { chosen = value; });
        break;
      case 5:
        scene({
          role: '동료 · ' + person.name, stamp: '인수 요청', title: '새벽 두 시간의 검수를\n맡을 수 있나요?',
          sub: '김민수 님이 맡은 화물 표식을 대신 확인해요. 내 업무와 퇴근 시각을 먼저 확인해 주세요.',
          body: `<div class="ms-ledger"><h2>광양항 1선석 · ${duty.task}</h2>
            ${row('담당 시간', duty.time)}${row('내 집중 검수', fmtLen(person.focus) + ' → ' + fmtLen(person.focus + duty.minutes))}
            ${row('퇴근 시각', '오전 8시 그대로')}</div>`,
          action: '인수 수락하기', more: '관리자로 돌아가 후보 다시 고르기', onMore: () => draw(4),
        });
        break;
      case 6:
        scene({
          role: manager, stamp: '쉼표 비즈 · 인수 수락', title: '업무를 나눠서\n근무표에 반영했어요',
          sub: `${person.name} 님이 새벽 재확인을 맡아요. 김민수 님은 같은 시간에 호출에 대비해요.`,
          body: `${handover(person)}
            <div class="ms-ledger">${row('김민수 · 04~06시', '지원 대기')}${row('두 사람 퇴근', '08:00 유지')}${row('김민수 확인', '대기 중')}</div>
            ${note('지원 대기도 근무예요. 실제 인계와 휴게는 따로 확인해요.')}`,
          action: '김민수 앱에서 변경 알림 보기',
        });
        break;
      case 7:
        scene({
          stamp: '배정 변경 알림', title: '새벽 4시부터\n지원 대기로 바뀌었어요',
          sub: `${person.name} 님이 표식을 확인해요. 내 집중 검수는 ${before.focus}시간에서 ${after.focus}시간으로 줄고, 오전 8시에 퇴근해요.`,
          body: `${compare(data)}${note('지원 대기 중에도 호출을 받을 수 있어요. 정해진 휴게는 따로 챙겨요.')}`,
          action: '배정 확인 · 수면 계획 세우기',
        });
        break;
      case 8:
        scene({
          stamp: '12.22 · 08:00 퇴근', title: '다음 야간 근무 전에\n얼마나 잘까요?',
          sub: `이동과 준비에 ${fmtLen(plan.travel)}이 걸려요. ${fmtTime(parse(data.planned.start))}부터 잘 시간을 잡아 봐요.`,
          body: `<div class="ms-pick" role="group" aria-label="수면 목표">${[420, 450].map(n =>
            `<button data-choice><b>${fmtLen(n)}</b>${icon('check', 18)}</button>`).join('')}</div>
            <div class="ms-night">${moon(62)}<div>오늘의 수면 계획<b>${range}</b></div></div>
            <div class="ms-ledger">${row('기상 후 출근까지', fmtLen(data.planned.beforeShift))}${row('다음 출근', fmtTime(parse(minsu.next.date + 'T' + minsu.next.start)))}</div>
            ${note('실제로 잔 시간은 일어난 뒤 따로 기록해요.')}`,
          action: '이 시간으로 계획하기',
        });
        choose([420, 450], target, value => { target = value; });
        break;
      case 9:
        scene({
          stamp: '시연 결과', title: '집중 검수는 2시간 줄고\n퇴근 시각은 같아요',
          sub: `표식 재확인은 ${person.name} 님이 맡았어요. 다음 야간 전에는 ${fmtLen(target)}을 수면 목표로 정했어요.`,
          body: `<div class="ms-ledger">
            ${row('집중 검수', before.focus + '시간 → ' + after.focus + '시간')}
            ${row('업무 강도', point(before.load) + ' → ' + point(after.load) + '점')}
            ${row('06시 예상 피로', point(before.fatigue) + ' → ' + point(after.fatigue) + '점')}
            ${row('수면 계획', range)}
          </div>${note('점수는 가상 조건으로 추정했어요. 실제 피로 변화나 수면 결과는 아직 알 수 없어요.')}
          <button class="ms-review" data-review>${icon('badge', 19)} 관리자가 확인한 처리 기록 ${icon('right', 18)}</button>`,
          action: '시연 끝내고 설정으로', finish: exit, more: '처음부터 다시 시연하기', onMore: restart,
        });
        panel.querySelector('[data-review]').onclick = review;
        break;
    }
  }
  draw(1);
}
