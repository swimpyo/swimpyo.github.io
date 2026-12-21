// 근무 전 체크: 수면 확인 → 졸림 → 몸 상태 → 결과. 담당: B
// ★ 본보기 화면이에요. 다른 퍼널(근무 중, 근무 종료)도 이 모양을 따라 만들어요.
import { renderQuestion, renderResult } from '../../ui/funnel.js';
import { go, homePath } from '../../core/router.js';
import { load, addCheck } from '../../core/store.js';
import { getPreFatigue, LEVEL_LABEL } from '../../core/fatigue.js';
import { nextShift, sleepSinceLastShift, consecutiveNights, restBefore } from '../../core/selectors.js';
import { toISO } from '../../core/time.js';
import { SLEEPINESS_5 } from '../../data/scales.js';
import { recordSleep } from '../../salus/sleep-records.js';

const TOTAL = 3;
const SLEEPINESS = SLEEPINESS_5;   // 근무 종료와 같은 척도 (src/data/scales.js)
const TITLE = {
  green: '오늘 컨디션 좋아요.\n안전하게 일해요',
  yellow: '근무는 괜찮아요.\n새벽 3시를 조심해요',
  red: '오늘은 무리하면\n위험해요',
};
const SUB = {
  green: '휴식 시간에 한 번 더 물어볼게요',
  yellow: '휴식 시간에 한 번 더 물어볼게요',
  red: '교대나 업무 조정을 요청할 수 있어요. 요청해도 평가와 급여에 영향이 없어요',
};

export default function precheck(root) {
  const state = load();
  const shift = nextShift(state);
  const answers = { sleepHours: sleepSinceLastShift(state) };
  const close = () => go(homePath());

  // 1단계: 기록에서 불러온 수면 시간을 "맞아요" 한 번으로 확인
  // 직전 근무 뒤 수면 기록이 없으면 수면 입력(#sleep)으로 보내고, 저장하면 여기로 돌아와요.
  const step1 = () => (answers.sleepHours > 0 ? confirmSleep() : noRecord());

  const noRecord = () => renderQuestion(root, {
    step: 1, total: TOTAL,
    title: '아직 수면 기록이\n없어요',
    sub: '몇 시에 잤는지 먼저 알려 주세요',
    primary: { label: '기록할게요', onClick: () => go('/sleep?next=precheck') },
    secondary: { label: '시간만 고를게요', onClick: fixSleep },
    onBack: close, onClose: close,
  });

  const confirmSleep = () => renderQuestion(root, {
    step: 1, total: TOTAL,
    title: `오늘 ${answers.sleepHours}시간 잤네요.\n맞나요?`,
    sub: '수면 기록에서 불러왔어요',
    body: `<div style="padding:40px 24px 0;display:flex;align-items:baseline;gap:6px">
             <span style="font-size:64px;font-weight:700;letter-spacing:-2px">${answers.sleepHours}</span>
             <span style="font-size:22px;font-weight:700">시간</span></div>`,
    primary: { label: '맞아요', onClick: step2 },
    secondary: { label: '고칠게요', onClick: fixSleep },
    onBack: close, onClose: close,
  });

  // 수면 시간을 고칠 때: 잠든 시각과 깬 시각을 적어요 (2026-12-21). 수면 기록으로 저장돼 그래프에도 반영돼요
  const fixSleep = () => {
    const last = [...load().sleeps].filter((x) => !x.nap && new Date(x.end) <= new Date()).pop();
    const hm = (iso) => iso.slice(11, 16);
    renderQuestion(root, {
      step: 1, total: TOTAL, title: '언제 자고\n언제 일어났어요?', sub: '잠든 시각과 깬 시각을 넣어 주세요',
      body: `<div class="time-pair">
          <label>잠든 시각<input type="time" name="sleepStart" value="${last ? hm(last.start) : '23:00'}" required></label>
          <label>깬 시각<input type="time" name="sleepEnd" value="${last ? hm(last.end) : '07:00'}" required></label>
        </div>
        <p class="time-pair-err" role="alert"></p>`,
      primary: { label: '저장', onClick: saveSleep },
      onBack: step1, onClose: close,
    });
  };
  const saveSleep = () => {
    const err = root.querySelector('.time-pair-err');
    const sv = root.querySelector('[name=sleepStart]').value;
    const ev = root.querySelector('[name=sleepEnd]').value;
    if (!sv || !ev) { err.textContent = '두 시각을 모두 넣어 주세요'; return; }
    if (sv === ev) { err.textContent = '잠든 시각과 깬 시각이 같아요'; return; }
    // 깬 시각: 지금 이전에서 가장 가까운 그 시각. 잠든 시각: 깬 시각 앞 24시간 안
    const now = new Date();
    const end = new Date(now); end.setHours(...ev.split(':').map(Number), 0, 0);
    if (end > now) end.setDate(end.getDate() - 1);
    const start = new Date(end); start.setHours(...sv.split(':').map(Number), 0, 0);
    if (start >= end) start.setDate(start.getDate() - 1);
    const saved = recordSleep({ start, end }, { start, end }, false);
    if (!saved.ok) { err.textContent = `저장하지 못했어요: ${saved.reason}`; return; }
    const since = sleepSinceLastShift(load());
    answers.sleepHours = since > 0 ? since : Math.round(((end - start) / 3600000) * 10) / 10;
    step2();
  };

  // 2단계: 졸림. 누르면 바로 다음으로
  const step2 = () => renderQuestion(root, {
    step: 2, total: TOTAL, title: '지금 얼마나\n졸려요?', sub: '누르면 바로 다음으로 넘어가요',
    options: SLEEPINESS,
    onPick: (v) => { answers.sleepiness = v; step3(); },
    onBack: step1, onClose: close,
  });

  // 3단계: 몸 상태
  const step3 = () => renderQuestion(root, {
    step: 3, total: TOTAL, title: '몸은 괜찮아요?',
    options: [
      { value: false, label: '괜찮아요' },
      { value: true, label: '불편한 곳이 있어요', note: '두통, 근육통, 감기 기운 등' },
    ],
    onPick: (v) => { answers.bodyIssue = v; result(); },
    onBack: step2, onClose: close,
  });

  // 결과: 색 하나 + 한 줄. 근거는 "왜?" 를 눌러야 보여요.
  const result = () => {
    const judged = getPreFatigue({
      ...answers,
      restHours: shift ? restBefore(state, shift) : null,
      consecutiveNights: consecutiveNights(state, shift),
    });
    addCheck({ at: toISO(new Date()), kind: 'pre', level: judged.level, answers });
    renderResult(root, {
      level: judged.level, label: LEVEL_LABEL[judged.level],
      title: TITLE[judged.level], sub: SUB[judged.level],
      primary: { label: '확인', onClick: close },
      why: { label: `왜 ${LEVEL_LABEL[judged.level]}인가요?`, reasons: judged.reasons },
    });
  };

  step1();
}
