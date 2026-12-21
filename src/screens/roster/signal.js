// 근무표 점수 화면의 임시 기준을 한 곳에 모았어요. 바꿀 때는 여기만 고치면 돼요. 담당: D
// 값은 handoff.md 그래프 모델 결과(plan.graph.points 의 pressure, 0~1)를 그대로 씁니다. 새로 계산하지 않아요.

/** 피로도 신호등: 근무 중 수면 압력 평균 기준 (0.4 / 0.6) */
export const PRESSURE_SIGNAL = [
  { key: 'green', color: '초록', label: '낮음', below: 0.4 },     // pressure < 0.4
  { key: 'yellow', color: '노랑', label: '보통', below: 0.6 },    // 0.4 ≤ pressure < 0.6
  { key: 'red', color: '빨강', label: '높음', below: Infinity },  // pressure ≥ 0.6
];

/** 근무표 점수 등급 (임시 기준) */
export const SCORE_GRADE = [
  { key: 'green', label: '양호', min: 80 },
  { key: 'yellow', label: '주의', min: 60 },
  { key: 'red', label: '무리', min: -Infinity },
];

/** 색은 tokens.css 의 신호등 토큰 (바탕, 글자) */
export const SIGNAL_COLOR = {
  green: { bg: 'var(--signal-green)', ink: 'var(--signal-green-ink)' },
  yellow: { bg: 'var(--signal-yellow)', ink: 'var(--signal-yellow-ink)' },
  red: { bg: 'var(--signal-red)', ink: 'var(--signal-red-ink)' },
};

/** 피로 경고 안내 (rules.md §3-3 ②) */
export const RED_TEXT = '피로가 높을 때입니다. 운전·위험 작업은 피합니다.';
export const EMPTY_TEXT = '근무표를 넣으면 피로도가 보입니다';

export const signalOf = (pressure) => PRESSURE_SIGNAL.find((s) => pressure < s.below);
export const gradeOf = (score) => SCORE_GRADE.find((g) => score >= g.min);
export const gradeText = () => SCORE_GRADE.map((g, i) => (i === 0 ? `${g.min} 이상 ${g.label}`
  : g.min === -Infinity ? `${SCORE_GRADE[i - 1].min} 미만 ${g.label}` : `${g.min}–${SCORE_GRADE[i - 1].min - 1} ${g.label}`)).join(' / ');
