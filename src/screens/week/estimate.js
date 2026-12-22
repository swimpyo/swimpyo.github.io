// 쉼표 비즈 focus/estimate.ts와 동일한 야간 시나리오. 출처와 버전은 night-models.js 참고.
// 개인 반응검사 평균과 비즈의 중앙값은 호환되지 않으므로 검사 없는 private 모형을 쓴다.
import bundle from './night-models.js';

export const tasks = bundle.tasks;
export const climates = ['12월 예보', '온화', '더위', '비', '바람', '추위'];
export const baseline = { wakes: 2, awake: 25, onset: 20, rating: 2, signals: 2 };
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const score = n => Math.max(0, Math.min(100, n));
function predict(name, inputs) {
  const { keys, beta, cov, mae } = bundle.models[name];
  const x = keys.map(key => inputs[key]);
  const y = dot(beta, x);
  const margin = bundle.crit * Math.sqrt(Math.max(0, dot(x, cov.map(row => dot(row, x)))));
  return { mean: score(y), lo: score(y - margin), hi: score(y + margin), mae };
}

// 주간 그래프에서 깬 날을 기준으로 가장 긴 본수면 한 번만 선택한다.
export function mainSleep(day, now) {
  const durations = day.sleeps.filter(s => !s.nap && new Date(s.end) <= now)
    .map(s => Math.round((new Date(s.end) - new Date(s.start)) / 60000)).filter(n => n > 0);
  return durations.length ? Math.max(...durations) : null;
}

export function diary(sleep, { wakes, awake, onset, rating, signals }) {
  const valid = Object.entries({ sleep, wakes, awake, onset }).every(([key, n]) => {
    const [min, max] = bundle.ranges[key];
    return Number.isInteger(n) && n >= min && n <= max;
  });
  if (!valid || (wakes === 0) !== (awake === 0) || ![0, 1, 2].includes(rating)
    || !Number.isInteger(signals) || signals < 0 || signals > 7) return null;
  return { intercept: 1, short: Math.max(0, 7 - sleep / 60), long: Math.max(0, sleep / 60 - 8),
    wakes, awake: awake / 10, onset: onset / 10, rating, signals };
}

export const quality = entry => entry && predict('quality', entry);

// 01:40 시점까지 작업 216분, 집중 160분, 대기 94분, 지연 72분. 04시부터 1~4시간을 비교.
export function forecast(entry, task, weather, hours) {
  const key = Object.keys(bundle.weather)[weather];
  if (!(bundle.support[task + '_' + hours] >= 10 && bundle.weatherSupport[key]?.[hours - 1] >= 10)) return null;
  const { temp, wind, rain } = bundle.weather[key][hours - 1];
  const exposure = [0.6, 1, 1, 0.16][task];
  const cold = Math.max(0, 8 - temp) * exposure, heat = Math.max(0, temp - 23) * exposure;
  const wet = Math.log1p(rain) * exposure;
  const work = {
    intercept: 1, number: +(task === 0), mark: +(task === 1), bulk: +(task === 2),
    hours, active: task === 3 ? 0 : hours, work: 216 / 60, focus: 160 / 60, wait: 94 / 60,
    second: 0, late: 72 / 60, cold, heat, wind: wind * exposure, rain: wet,
    thermalHours: (cold + heat) * (hours - 2), rainHours: wet * (hours - 2),
  };
  return { load: predict('load', work), group: predict('group', work),
    fatigue: entry && predict('private', { ...work, ...entry }) };
}
