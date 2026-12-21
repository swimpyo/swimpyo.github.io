// 햇빛 확인 시연용 근무표. 설정 > 개발·발표용 바로가기에서 넣어요. 담당: D
// src/data/mock-light.json 의 시각은 이 근무표의 햇빛 카드(12/22, 12/23 05:10–05:40)에 맞춰 있어요.
// 첫 번째(12/22)는 어두움 lux 150, 두 번째(12/23)는 밝음 lux 8000.
import { writeDay, KEYS } from './salus-glue.js';
import { DEFAULT_SHIFT_TIMES } from './src/js/input.js';
import { addShift } from '../core/store.js';

export const LIGHT_DEMO = { '2026-12-21': '주', '2026-12-22': '휴', '2026-12-23': '휴', '2026-12-24': '주' };

/** 시연용 근무표를 넣어요. 이 4일만 덮어쓰고 다른 날은 그대로 둬요. 햇빛 확인 기록은 비워요 */
export function seedLightDemo() {
  let custom = {};
  try { custom = JSON.parse(localStorage.getItem(KEYS.shiftTimes) || '{}') || {}; } catch (e) { custom = {}; }
  const times = { ...DEFAULT_SHIFT_TIMES, ...custom };
  for (const [date, v] of Object.entries(LIGHT_DEMO)) {
    writeDay(localStorage, date, v);
    const t = v === '휴' ? { start: '00:00', end: '00:00' } : times[{ 주: 'D', 야: 'N' }[v]];
    addShift({ date, start: t.start, end: t.end, type: { 주: 'D', 야: 'N', 휴: 'OFF' }[v] });
  }
  localStorage.removeItem('salus.v1.lightChecks');
}
