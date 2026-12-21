// 근태 정정 요청: 어떤 기록 → 맞는 값 → 이유 → 저장. 담당: D
// 들어오는 길: 주간 탭 요일 시트의 "기록 정정 요청" (#correction?date=YYYY-MM-DD)
// 관리자 앱(쉼표 비즈)의 "정정 요청" 화면이 받는 값과 맞춰요: 실작업(끝난 시각) · 실제 강도 · 휴게
// 지금은 이 기기에만 저장돼요. 관리자 앱과 연결하는 건 서버가 필요해요.
//
// TODO (완료 기준은 README.md)
// [ ] 이유 "기타"일 때 짧은 메모
// [ ] 대기 중인 요청 취소
import { renderQuestion, renderResult } from '../../ui/funnel.js';
import { go, query } from '../../core/router.js';
import { load, addRequest } from '../../core/store.js';
import { lastStarted } from '../../core/selectors.js';
import { shiftRange, addMin, toISO, fmtTime, fmtDay } from '../../core/time.js';
import { INTENSITY_5, REST } from '../../data/scales.js';

const TOTAL = 3;
const FIELDS = [
  { value: 'end', label: '끝난 시각' },
  { value: 'intensity', label: '작업 강도', note: '얼마나 힘들었는지' },
  { value: 'rest', label: '휴게' },
];
const REASONS = [
  { value: '현장 일지와 달라요', label: '현장 일지와 달라요' },
  { value: '대기 시간이 섞였어요', label: '대기 시간이 섞였어요' },
  { value: '날씨·재확인으로 길어졌어요', label: '날씨·재확인으로 길어졌어요' },
  { value: '기타', label: '기타' },
];

export default function correction(root) {
  const state = load();
  const date = query().date || (lastStarted(state) || {}).date;
  const shift = state.shifts.find((s) => s.date === date && s.type !== 'OFF');
  const back = () => go('/week');
  if (!shift) {
    renderResult(root, { level: 'green', label: '근무 없음', title: '이날은 근무가 없어요', primary: { label: '확인', onClick: back } });
    return;
  }
  const { start, end } = shiftRange(shift);
  const req = { date, field: null, value: null, reason: null };

  const step1 = () => renderQuestion(root, {
    step: 1, total: TOTAL, title: '어떤 기록이\n달라요?', sub: `${fmtDay(start)} ${shift.type} 근무`,
    options: FIELDS,
    onPick: (v) => { req.field = v; step2(); },
    onBack: back, onClose: back,
  });

  const valueOptions = () => {
    if (req.field === 'end') {
      return [0, 30, 60, 90, 120].map((m) => ({ value: toISO(addMin(end, m)), label: fmtTime(addMin(end, m)), note: m ? `예정보다 ${m}분 늦게` : '예정대로' }));
    }
    return req.field === 'intensity' ? INTENSITY_5 : REST;
  };
  const step2 = () => renderQuestion(root, {
    step: 2, total: TOTAL,
    title: { end: '실제로 몇 시에\n끝났어요?', intensity: '실제로 얼마나\n힘들었어요?', rest: '휴게는 실제로\n어땠어요?' }[req.field],
    options: valueOptions(),
    onPick: (v) => { req.value = v; step3(); },
    onBack: step1, onClose: back,
  });

  const step3 = () => renderQuestion(root, {
    step: 3, total: TOTAL, title: '왜 다른가요?',
    options: REASONS,
    onPick: (v) => { req.reason = v; save(); },
    onBack: step2, onClose: back,
  });

  const save = () => {
    addRequest({ id: `R${date}-${req.field}-${Date.now()}`, ...req, status: '대기', at: toISO(new Date()) });
    renderResult(root, {
      level: 'green', label: '저장',
      title: '정정 요청을\n저장했어요',
      sub: '지금은 이 기기에만 있어요. 요청해도 평가와 급여에 영향이 없어요',
      primary: { label: '주간에서 보기', onClick: () => go(`/week?saved=${date}`) },
    });
  };

  step1();
}
