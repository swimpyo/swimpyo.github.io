// 여러 화면이 같이 쓰는 응답 척도. 담당: A
// 근무 전·근무 종료에 같은 졸림 척도를 써야 관리자 앱이 "전후 2점 이상 상승"을 셀 수 있어요.

/** 졸림 5단계 (근무 전 체크, 근무 종료) */
export const SLEEPINESS_5 = [
  { value: 1, label: '또렷해요', dot: 'var(--level-green)' },
  { value: 2, label: '괜찮아요', dot: 'var(--level-green-soft)' },
  { value: 3, label: '조금 졸려요', dot: 'var(--level-yellow)' },
  { value: 4, label: '졸려요', note: '깨어 있으려면 애써야 해요', dot: 'var(--level-orange)' },
  { value: 5, label: '많이 졸려요', note: '잠과 싸우는 중이에요', dot: 'var(--level-red)' },
];

/** 휴게 (관리자 앱의 정상·지연·누락과 같은 값) */
export const REST = [
  { value: '정상', label: '제때 쉬었어요' },
  { value: '지연', label: '늦게 쉬었어요', note: '정해진 시각보다 늦게' },
  { value: '누락', label: '못 쉬었어요' },
];

/** 작업 강도 1~5 (관리자 앱의 예상·실제 강도와 같은 척도) */
export const INTENSITY_5 = [
  { value: 1, label: '아주 가벼웠어요' },
  { value: 2, label: '가벼웠어요' },
  { value: 3, label: '보통이었어요' },
  { value: 4, label: '힘들었어요' },
  { value: 5, label: '아주 힘들었어요' },
];
