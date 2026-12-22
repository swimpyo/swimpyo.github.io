import { fmtLen } from '../../core/time.js';
import { sampleData } from '../../data/sample.js';
import { baseline, climates, diary, forecast, mainSleep, quality, tasks } from './estimate.js';
import { badge, dutyPanel } from './condition.js';
import { received } from '../../core/confirmed.js';

const points = s => s ? s.mean.toFixed(1) : '—';
const label = s => s ? points(s) + '점' : '추정 불가';
const dayName = d => d.date.slice(5).replace('-', '/');
const picker = (key, name, options, selected) => `
  <label>${name}<select name="${key}">${options.map((item, i) =>
    `<option value="${i}" ${i === selected ? 'selected' : ''}>${item}</option>`).join('')}</select></label>`;
const slider = (key, name, min, max, unit) => `
  <label>${name} <output for="wk-${key}"></output>${unit}
    <input type="range" name="${key}" id="wk-${key}" min="${min}" max="${max}" value="${baseline[key]}">
  </label>`;

export function showEstimates(root, days) {
  const now = new Date();
  const minutes = days.map(d => mainSleep(d, now));
  let index = minutes.findLastIndex(n => n != null);
  if (index < 0) index = 6;
  let hours = 2;
  const sample = sampleData().sleeps;
  const seeded = days.some(d => d.sleeps.some(s => sample.some(x => s.start === x.start && s.end === x.end)));
  root.innerHTML = `
    <div class="wk-confirmed"></div>
    <section class="wk-panel">
      <h2>수면의 질 <small>추정 · 100점 만점</small></h2>
      <div class="wk-reading" aria-live="polite"></div>
      <div class="wk-quality" role="group" aria-label="깬 날별 수면의 질">${days.map((d, i) =>
        `<button data-day="${i}"><b></b><span><i></i></span>${i === 6 ? '오늘' : dayName(d).slice(3) + '일'}</button>`).join('')}</div>
      <p class="wk-help">${seeded ? '예시 기록 포함 · ' : ''}깬 날 기준 가장 긴 본수면을 사용해요. 낮잠은 제외해요.</p>
      <details class="wk-conditions">
        <summary>수면·피로 가정 바꾸기</summary>
        <p>처음에는 쉼표 비즈의 예시 응답을 적용해요. 변경한 조건은 이 화면에서 7일에 똑같이 적용돼요.</p>
        ${slider('wakes', '중간에 깬 횟수', 0, 6, '회')}
        ${slider('awake', '깨어 있던 시간', 0, 75, '분')}
        ${slider('onset', '잠들기까지', 1, 75, '분')}
        ${picker('rating', '새벽 1시 40분 피로', ['가뿐해요', '조금 피곤해요', '많이 피곤해요'], baseline.rating)}
        ${slider('signals', '피로를 느낀 몸의 신호', 0, 7, '개')}
      </details>
    </section>
    <section class="wk-panel">
      <h2>야간 근무 예측 <small>쉼표 비즈 · 가상 근무</small></h2>
      <div class="wk-choices">${picker('task', '담당 업무', tasks, 1)}${picker('weather', '날씨 예시', climates, 0)}</div>
      <div class="wk-pair" aria-live="polite"></div>
      <div class="wk-character"></div>
      <p class="wk-help">새벽 4시부터 맡는 업무예요. 종료 시각을 눌러 비교해 보세요.</p>
      <div class="wk-compare" role="group" aria-label="종료 시각별 근무 강도와 내 예상 피로">${[1, 2, 3, 4].map(h =>
        `<button data-hours="${h}"><strong>0${4+h}시</strong><span><i></i><i></i></span><b></b><b></b></button>`).join('')}</div>
      <p class="wk-group"></p>
      <details>
        <summary>계산 기준과 오차 보기</summary>
        <p>세 점수 모두 100점 만점이에요. 수면은 높을수록 좋고, 근무 강도와 피로는 높을수록 부담이 커요.</p>
        <p>수면의 질은 본수면 시간과 각성·입면 조건으로 추정해요. 강도와 집단 피로는 업무와 날씨로, 내 피로는 여기에 수면과 자가 점검 가정을 더해 계산해요. 반응시간은 쓰지 않아요.</p>
        <p>관리자 시뮬레이터의 기본 근무를 가정해요. 01:40까지 실작업 216분 중 집중 160분, 대기 94분, 입항 지연 72분이에요. 04시부터 시간당 60분 일하고 지원 대기는 실작업 0분으로 봐요. 날씨는 저장된 예시예요.</p>
        <div class="wk-bounds"></div>
        <p>쉼표 비즈의 가상 자료로 만든 추정치예요. 구간은 평균의 95% 신뢰구간이며 개인별 범위와 달라요. 오차는 별도 가상 표본 120건에서 구한 평균 절대오차예요.</p>
      </details>
    </section>
    <p class="wk-help">개인 기록은 이 기기에서만 계산해요. 의료 진단이나 근무 적합성 판단에 쓸 수 없어요.</p>`;

  const linked = received();
  dutyPanel(root.querySelector('.wk-confirmed'), days);
  const field = key => root.querySelector('[name="' + key + '"]');
  const number = key => Number(field(key).value);
  function draw() {
    const awake = field('awake');
    awake.disabled = !number('wakes');
    awake.min = number('wakes');
    awake.value = awake.disabled ? 0 : Math.max(number('wakes'), number('awake'));
    root.querySelectorAll('output').forEach(out => { out.value = out.parentElement.querySelector('input').value; });
    const assumptions = Object.fromEntries(Object.keys(baseline).map(key => [key, number(key)]));
    const entries = minutes.map(n => diary(n, assumptions));
    const scores = entries.map(quality);
    const selected = scores[index];
    const duration = minutes[index];
    const note = duration == null ? '완료한 본수면 기록이 없어요' :
      fmtLen(duration) + (selected ? '' : ' · 3~10시간만 추정해요');
    root.querySelector('.wk-reading').innerHTML = `<b>${points(selected)}<small>점</small></b>
      <span>${dayName(days[index])} · ${note}<small>가정 · 도중에 ${number('wakes')}회, 총 ${number('awake')}분 깸 · 입면 ${number('onset')}분</small></span>`;
    root.querySelectorAll('[data-day]').forEach((btn, i) => {
      const q = scores[i];
      btn.setAttribute('aria-pressed', index === i);
      btn.setAttribute('aria-label', dayName(days[i]) + ' 수면의 질 ' + label(q));
      btn.querySelector('b').textContent = q ? Math.round(q.mean) : '—';
      btn.querySelector('i').style.height = (q?.mean ?? 0) + '%';
    });

    const predictions = [1, 2, 3, 4].map(h => forecast(entries[index], number('task'), number('weather'), h));
    const { load, fatigue, group } = predictions[hours - 1];
    if (!linked) root.querySelector('.wk-character').innerHTML = badge(fatigue?.mean) +
      '<p class="wk-help">가상 근무 기준 · 컨디션은 100에서 피로를 뺀 값이에요. 피로 40점부터 주의, 60점부터 휴식 권장으로 표시해요. 설정에서 확정표를 불러올 수 있어요.</p>';
    root.querySelector('.wk-pair').innerHTML = `
      <span>근무 강도<b>${points(load)}<small>점</small></b></span>
      <span>내 예상 피로<b>${points(fatigue)}<small>점</small></b></span>`;
    root.querySelectorAll('[data-hours]').forEach((btn, i) => {
      const p = predictions[i];
      btn.setAttribute('aria-pressed', i + 1 === hours);
      btn.setAttribute('aria-label', `${5+i}시 종료, 강도 ${label(p.load)}, 내 예상 피로 ${label(p.fatigue)}`);
      [p.load, p.fatigue].forEach((s, j) => {
        btn.querySelectorAll('i')[j].style.width = (s?.mean ?? 0) + '%';
        btn.querySelectorAll('b')[j].textContent = points(s);
      });
    });
    root.querySelector('.wk-group').textContent = `0${hours+4}시 종료 · 집단 예상 피로 ${label(group)}. ` +
      (fatigue ? `내 피로는 ‘${field('rating').selectedOptions[0].text}’, 몸의 신호 ${number('signals')}개를 가정했어요.`
        : '본수면 3~10시간을 기록한 날을 고르면 내 피로가 보여요.');
    root.querySelector('.wk-bounds').innerHTML = [['수면의 질', selected], ['근무 강도', load], ['내 피로', fatigue], ['집단 피로', group]]
      .filter(([, s]) => s).map(([name, s]) => `<div>${name} · ${s.lo.toFixed(1)}~${s.hi.toFixed(1)}점 · 오차 ${s.mae.toFixed(1)}점</div>`).join('');
  }
  root.oninput = draw;
  root.querySelectorAll('[data-day]').forEach(b => { b.onclick = () => { index = +b.dataset.day; draw(); }; });
  root.querySelectorAll('[data-hours]').forEach(b => { b.onclick = () => { hours = +b.dataset.hours; draw(); }; });
  draw();
}
