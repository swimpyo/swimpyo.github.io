// 근무 종료: 끝난 시각 → 휴게 → 지금 졸림 → 다음 근무 확인 → 수면 추천. 담당: D
// 본보기: src/screens/precheck/precheck.js
//
// 관리자 앱(쉼표 비즈)이 쓰는 값과 맞춰요.
//  - 휴게: 정상 / 지연 / 누락
//  - 졸림: 근무 전 체크와 같은 5단계 → "근무 전후 2점 이상 상승"을 셀 수 있어요
//  - 실제 종료 시각: 근무의 actualEnd
// 회사로 보내는 건 설정의 "익명 집계 참여"에 동의한 경우에만이에요 (지금은 이 기기에만 저장).
//
// TODO (완료 기준은 README.md)
// [ ] "더 늦게" 대신 시각 직접 고르기
// [ ] 휴게 "늦게"일 때 몇 분 늦었는지 묻기 (관리자 앱의 지연 분)
import { renderQuestion, renderResult } from '../../ui/funnel.js';
import { go, homePath, query } from '../../core/router.js';
import { load, addReport } from '../../core/store.js';
import { RULES } from '../../core/fatigue.js';
import { getDayPlan } from '../../core/plan.js';
import { lastStarted, preCheckFor } from '../../core/selectors.js';
import { shiftRange, addMin, toISO, fmtTime, fmtDay, hoursBetween } from '../../core/time.js';
import { SLEEPINESS_5, REST } from '../../data/scales.js';

const TOTAL = 4;

export default function shiftend(root) {
  const state = load();
  const close = () => go(homePath());
  // 시연(?date=YYYY-MM-DD)에서는 푸시에 나온 근무를 물어요. 평소에는 가장 최근에 시작한 근무예요
  const shift = state.shifts.find((s) => s.type !== 'OFF' && s.date === query().date) || lastStarted(state);
  if (!shift) {
    renderResult(root, { level: 'green', label: '근무 없음', title: '끝난 근무가 없어요', sub: '근무표에 근무를 넣어 주세요',
      primary: { label: '근무표로 가기', onClick: () => go('/roster') } });
    return;
  }
  const { end } = shiftRange(shift);
  const pre = preCheckFor(state, shift);
  const answers = { lateMin: 0 };
  const next = state.shifts.filter((s) => s.type !== 'OFF' && s.date > shift.date)[0] || null;

  // 1단계: 끝난 시각 (예정 종료 기준)
  // 예정 종료가 지났으면 몇 분 지났는지 같이 알려 줘요 (시연에서는 ?over=40 으로 흉내 내요)
  const overNow = query().over != null ? Number(query().over) : Math.round((Date.now() - end) / 60000);
  const step1 = () => renderQuestion(root, {
    step: 1, total: TOTAL, title: '수고했어요.\n몇 시에 끝났어요?',
    sub: overNow > 10 && overNow < 12 * 60 ? `예정 종료 ${fmtTime(end)}에서 ${overNow}분 지났어요` : `${fmtTime(end)}에 끝날 예정이었어요`,
    options: [
      { value: 0, label: '제시간에 끝났어요', note: fmtTime(end) },
      { value: 30, label: '30분 늦게', note: fmtTime(addMin(end, 30)) },
      { value: 60, label: '1시간 늦게', note: fmtTime(addMin(end, 60)) },
      { value: 'more', label: '더 늦게' },
    ],
    onPick: (v) => (v === 'more' ? later() : (answers.lateMin = v, overtime())),
    onBack: close, onClose: close,
  });

  const later = () => renderQuestion(root, {
    step: 1, total: TOTAL, title: '얼마나 늦게\n끝났어요?',
    options: [90, 120, 180].map((m) => ({ value: m, label: `${m / 60}시간 늦게`.replace('1.5시간', '1시간 30분'), note: fmtTime(addMin(end, m)) })),
    onPick: (v) => { answers.lateMin = v; overtime(); },
    onBack: step1, onClose: close,
  });

  // 연장 근무 안내: 예정보다 늦게 끝났을 때만 한 번 보여 줘요
  const overtime = () => {
    if (!answers.lateMin) return step2();
    const h = Math.floor(answers.lateMin / 60); const m = answers.lateMin % 60;
    const len = `${h ? `${h}시간` : ''}${h && m ? ' ' : ''}${m ? `${m}분` : ''}`;
    return renderQuestion(root, {
      step: 1, total: TOTAL, title: `예정보다 ${len}\n더 일했어요`,
      sub: '연장 근무로 같이 기록할게요. 다음 근무까지 쉬는 시간이 그만큼 줄어드니, 오늘은 조금 더 서둘러 쉬어요',
      primary: { label: '알겠어요', onClick: step2 },
      onBack: step1, onClose: close,
    });
  };

  // 2단계: 휴게
  const step2 = () => renderQuestion(root, {
    step: 2, total: TOTAL, title: '휴게 시간에\n쉬었어요?', sub: '회사가 정한 휴게 시간 기준이에요',
    options: REST,
    onPick: (v) => { answers.rest = v; step3(); },
    onBack: step1, onClose: close,
  });

  // 3단계: 지금 졸림 (근무 전 체크와 같은 척도)
  const step3 = () => renderQuestion(root, {
    step: 3, total: TOTAL, title: '지금 얼마나\n졸려요?',
    sub: pre ? '근무 전 체크와 비교해요' : '누르면 바로 다음으로 넘어가요',
    options: SLEEPINESS_5,
    onPick: (v) => { answers.sleepiness = v; save(); step4(); },
    onBack: step2, onClose: close,
  });

  const save = () => addReport({
    date: shift.date,
    endAt: toISO(addMin(end, answers.lateMin)),
    overtimeMin: answers.lateMin,
    rest: answers.rest,
    restDelay: 0,
    sleepinessBefore: pre ? pre.answers.sleepiness ?? null : null,
    sleepinessAfter: answers.sleepiness,
  });

  // 4단계: 다음 근무 확인
  const step4 = () => {
    if (!next) return done();
    const r = shiftRange(next);
    return renderQuestion(root, {
      step: 4, total: TOTAL, title: `다음 근무는\n${fmtDay(r.start)}이에요`,
      sub: `${next.type} 근무 · ${fmtTime(r.start)} → ${fmtTime(r.end)}`,
      primary: { label: '맞아요', onClick: done },
      secondary: { label: '근무표에서 고칠게요', onClick: () => go('/roster') },
      onBack: step3, onClose: close,
    });
  };

  // 완료: 수면 추천 한 줄. 하루 계획은 "왜?" 시트에서
  const done = () => {
    const endAt = addMin(end, answers.lateMin);
    const plan = next ? getDayPlan(next, endAt, state.profile) : [];
    const sleep = plan.find((c) => c.type === 'sleep');
    if (!sleep) {
      renderResult(root, { level: 'green', label: '쉬는 날', title: '푹 쉬어요', sub: '다음 근무가 정해지면 수면 시각을 알려 드릴게요',
        primary: { label: '좋아요', onClick: close } });
      return;
    }
    const h = Math.round(hoursBetween(sleep.start, sleep.end) * 10) / 10;
    const level = h >= RULES.sleepYellow ? 'green' : h >= RULES.sleepRed ? 'yellow' : 'red';
    renderResult(root, {
      level, label: `${h}시간`,
      title: `${fmtTime(sleep.start)}에 자면\n${h}시간 잘 수 있어요`,
      sub: `${fmtTime(sleep.end)}에 일어나는 계획이에요`,
      primary: { label: '좋아요', onClick: close },
      why: { label: '오늘 계획 보기', reasons: plan.map((c) => `${fmtTime(c.start)}${c.end ? ` → ${fmtTime(c.end)}` : ''} · ${c.title}`) },
    });
  };

  step1();
}
