// 수면 입력: "몇 시에 잤어요?" 한 문항. 일어난 시각은 "지금"으로 미리 채워요. 담당: B
// 들어오는 길: 오늘 탭(아침에 일어난 뒤 카드), 근무 전 체크(기록이 없을 때 → ?next=precheck), 주간 탭
//
// TODO (완료 기준은 README.md)
// [ ] 오늘 탭의 "몇 시에 잤어요?" 카드에서 들어오기 (C와 맞추기)
// [ ] 낮잠 기록 (?nap=1 이면 낮잠으로 저장)
// [ ] 선택지에 없는 시각 직접 고르기
import { renderQuestion, renderResult } from '../../ui/funnel.js';
import { go, query } from '../../core/router.js';
import { addSleep } from '../../core/store.js';
import { RULES } from '../../core/fatigue.js';
import { toISO, addMin, fmtTime } from '../../core/time.js';

const TOTAL = 1;
const HOURS = [9, 8, 7, 6, 5, 4];             // 선택지: 이만큼 잤다면 잠든 시각
const WAKE_AGO = [0, 30, 60, 120, 180];       // 일어난 시각 고르기: 지금, 30분 전 …

/** 30분 단위로 내림 */
const floor30 = (dt) => { const d = new Date(dt); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() < 30 ? 0 : 30); return d; };

const TITLE = {
  green: '충분히 잤어요',
  yellow: '조금 부족해요.\n출근 전 낮잠을 챙겨요',
  red: '많이 부족해요.\n출근 전 낮잠을 꼭 챙겨요',
};

export default function sleep(root) {
  const { next } = query();
  const back = () => go(next === 'precheck' ? '/precheck' : '/today');
  let wake = floor30(new Date());
  let wakeAgo = 0;

  // 1문항: 몇 시에 잤어요? (선택지마다 몇 시간 잤는지 같이 보여 줘요)
  const ask = () => renderQuestion(root, {
    step: 1, total: TOTAL,
    title: '몇 시에 잤어요?',
    sub: wakeAgo ? `${fmtTime(wake)}에 일어났어요` : '지금 일어났다고 보고 계산해요',
    options: HOURS.map((h) => ({ value: h, label: fmtTime(addMin(wake, -h * 60)), note: `${h}시간 잤어요` })),
    onPick: (h) => save(h),
    secondary: { label: '일어난 시각이 달라요', onClick: askWake },
    onBack: back, onClose: back,
  });

  // 일어난 시각 고치기 (같은 1/1 문항 안에서)
  const askWake = () => renderQuestion(root, {
    step: 1, total: TOTAL,
    title: '몇 시에 일어났어요?',
    options: WAKE_AGO.map((m) => {
      const t = addMin(floor30(new Date()), -m);
      return { value: m, label: fmtTime(t), note: m === 0 ? '지금' : m < 60 ? `${m}분 전` : `${m / 60}시간 전` };
    }),
    onPick: (m) => { wakeAgo = m; wake = addMin(floor30(new Date()), -m); ask(); },
    onBack: ask, onClose: back,
  });

  const save = (h) => {
    addSleep({ start: toISO(addMin(wake, -h * 60)), end: toISO(wake), nap: false });
    const level = h >= RULES.sleepYellow ? 'green' : h >= RULES.sleepRed ? 'yellow' : 'red';
    renderResult(root, {
      level, label: `${h}시간`,
      title: TITLE[level],
      sub: '주간 탭에서 한 주를 볼 수 있어요',
      primary: next === 'precheck'
        ? { label: '체크 이어서 하기', onClick: () => go('/precheck') }
        : { label: '주간 그래프에서 보기', onClick: () => go(`/week?saved=${toISO(wake).slice(0, 10)}`) },
    });
  };

  ask();
}
