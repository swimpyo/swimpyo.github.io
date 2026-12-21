// 근무 중 체크: 졸림(3개) → 반응속도 5번 → 결과. 담당: B
// 본보기: src/screens/precheck/precheck.js
// 와이어프레임: docs/flow.md 의 "근무 중 체크"
//
// "작업 중이라 나중에 할게요" 와 중간에 닫기는 아무 기록 없이 오늘 탭으로 가요.
// 판정은 getMidFatigue() (기준은 RULES), 저장은 addCheck({ kind:'mid' }).
//
// TODO (완료 기준은 README.md)
// [ ] 평소 반응속도(profile.baselineMs)를 처음 몇 번의 기록으로 내 값에 맞추기 (지금은 285ms 고정)
// [ ] 알림을 누르면 바로 이 화면으로 (C의 notify.js 와 맞추기)
import { renderQuestion, renderResult, loadStyle } from '../../ui/funnel.js';
import { go, homePath } from '../../core/router.js';
import { load, addCheck } from '../../core/store.js';
import { getMidFatigue, LEVEL_LABEL } from '../../core/fatigue.js';
import { toISO } from '../../core/time.js';
import { renderReaction } from './reaction.js';

loadStyle(new URL('./midcheck.css', import.meta.url));

const TOTAL = 2;
const COUNT = 5;
const SLEEPINESS_3 = [
  { value: 1, label: '또렷해요', dot: 'var(--level-green)' },
  { value: 2, label: '조금 졸려요', dot: 'var(--level-yellow)' },
  { value: 3, label: '많이 졸려요', dot: 'var(--level-red)' },
];
const TITLE = {
  green: '괜찮아요.\n지금처럼 해요',
  yellow: '잠깐 쉬어 가요.\n다음 검수는 동료와 함께 확인해요',
  red: '지금은 쉬어야 해요.\n혼자 하는 작업은 멈춰요',
};
const SUB = {
  green: '물 한 잔 마시고 이어서 해요',
  yellow: '휴식 때 10~20분만 눈 붙여요. 깬 뒤 첫 검수는 한 번 더 확인해요',
  red: '2인 교차 검수나 교대를 요청할 수 있어요. 요청해도 평가와 급여에 영향이 없어요',
};

export default function midcheck(root) {
  const state = load();
  const answers = {};
  let stop = null;
  const close = () => go(homePath());

  // 1단계: 졸림. 작업 중이면 나중에
  const step1 = () => {
    stop?.(); stop = null;
    renderQuestion(root, {
      step: 1, total: TOTAL, title: '지금 얼마나\n졸려요?', sub: '누르면 바로 반응속도 확인으로 넘어가요',
      options: SLEEPINESS_3,
      onPick: (v) => { answers.sleepiness = v; step2(); },
      secondary: { label: '작업 중이라 나중에 할게요', onClick: close },
      onBack: close, onClose: close,
    });
  };

  // 2단계: 반응속도 5번. 질문 틀 아래에 큰 판을 붙여요
  const step2 = () => {
    renderQuestion(root, {
      step: 2, total: TOTAL, title: '초록색이 되면\n바로 눌러요',
      body: `<div class="rx-wrap">
        <button class="rx-pad" type="button" aria-live="assertive" aria-label="반응속도 판"></button>
        <div class="rx-dots" aria-hidden="true">${'<i></i>'.repeat(COUNT)}</div>
      </div>`,
      onBack: step1, onClose: () => { stop?.(); close(); },
    });
    const dots = root.querySelectorAll('.rx-dots i');
    stop = renderReaction(root.querySelector('.rx-pad'), {
      count: COUNT,
      onProgress: (n) => dots.forEach((d, i) => d.classList.toggle('on', i < n)),
      onDone: (r) => { Object.assign(answers, r); result(); },
    });
    root.querySelector('.rx-pad').focus();
  };

  // 결과: 색 하나 + 한 줄 + 버튼 하나. 숫자는 "왜?" 시트에만
  const result = () => {
    stop = null;
    const judged = getMidFatigue({ sleepiness: answers.sleepiness, avgMs: answers.avgMs, misses: answers.misses, baselineMs: state.profile.baselineMs });
    addCheck({ at: toISO(new Date()), kind: 'mid', level: judged.level, answers });
    const detail = answers.avgMs != null
      ? `반응 평균 ${answers.avgMs}ms · 평소 ${state.profile.baselineMs}ms`
      : '5번 모두 놓쳤어요';
    renderResult(root, {
      level: judged.level, label: LEVEL_LABEL[judged.level],
      title: TITLE[judged.level], sub: SUB[judged.level],
      primary: { label: '확인', onClick: close },
      why: { label: `왜 ${LEVEL_LABEL[judged.level]}인가요?`, reasons: [...judged.reasons, detail] },
    });
  };

  step1();
  return () => { stop?.(); };   // 화면을 떠나면 타이머 정리 (router 가 불러요)
}
