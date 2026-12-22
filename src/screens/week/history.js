import { estimateDuty } from './duty-score.js';
import { fmtLen } from '../../core/time.js';

// 동일한 날짜와 교대 유형을 짝지은 가상 기록. 개인 저장소를 읽거나 갱신하지 않는다.
const days = Array.from({length:365}, (_, i) => {
  const date = new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10);
  const month = Number(date.slice(5,7));
  const day = Number(date.slice(8));
  const night = i%7 === 1 || i%7 === 2;
  function shift(after) {
    const progress = after ? 0.4 + 0.6*i/364 : 0;
    const grade = Math.max(1, 2 + (i*7 + Math.floor(i/9))%4 - Number((i*43)%100 < 72*progress));
    const minutes = 285 + (i*53)%116 + Math.round(77*progress);
    const pause = (i*37)%100 < 53 + progress*39;
    const duty = {date,grade,type:night?'N':'D',start:night?'22:00':'08:00',end:night?'06:00':'16:00'};
    return {grade,minutes,pause,score:100-estimateDuty(duty,minutes).fatigue};
  }
  const off = [3,6].includes(i%7);
  return {month,day,before:off?null:shift(false),after:off?null:shift(true)};
});

function summary(rows, key) {
  const list = rows.map(r=>r[key]).filter(Boolean);
  if (!list.length) return null;
  const mean = field => list.reduce((n,r)=>n+Number(r[field]),0)/list.length;
  return {count:list.length,score:Math.round(mean('score')),grade:mean('grade').toFixed(1),
    minutes:Math.round(mean('minutes')),pause:Math.round(mean('pause')*100)};
}
function pair(rows) {
  return {before:summary(rows,'before'),after:summary(rows,'after')};
}
const periods = ['주간','월간','연간'];
const short = r => r.month+'/'+r.day;
export function periodData(mode,index) {
  // 매주 7일, 매월 1일부터 7일씩, 연간은 달별로 묶는다.
  const rows = mode===0 ? days.slice(index*7,index*7+7) : mode===1 ? days.filter(r=>r.month===index+1) : days;
  const groups = new Map();
  rows.forEach((r,i)=>{
    const label = mode===0 ? short(r) : mode===1 ? (Math.floor(i/7)+1)+'주' : r.month+'';
    if (!groups.has(label)) groups.set(label,[]);
    groups.get(label).push(r);
  });
  const bins = Array.from(groups,([label,rs])=>({
    label,range:rs.length===1?short(rs[0]):short(rs[0])+'–'+short(rs.at(-1)),...pair(rs)
  }));
  const title = ['2026년 '+short(rows[0])+(rows.length>1?' – '+short(rows.at(-1)):''), '2026년 '+(index+1)+'월','2026년'][mode];
  return {title,bins,...pair(rows)};
}

const sign = n => (n>0?'+':'')+n;
export function showHistory(root) {
  let mode=0;
  const indices=[50,11,0];
  const limits=[52,11,0];
  function render() {
    const index=indices[mode];
    const {title,bins,before,after}=periodData(mode,index);
    const count=bins.length;
    const x=i=>(i+.5)*300/count;
    const line=(key,stroke)=>`<polyline points="${bins.map((r,i)=>r[key]?x(i)+','+(100-r[key].score):'').join(' ')}" fill="none" stroke="${stroke}" stroke-width="2.5" ${key==='before'?'stroke-dasharray="4 4"':''}/>
      ${bins.map((r,i)=>r[key]?`<circle cx="${x(i)}" cy="${100-r[key].score}" r="3.6" fill="${stroke}" />`:'').join('')}`;
    const metric=(name,field,format)=>`<div><small>${name}</small><strong>${format(after[field])}</strong><small>전 ${format(before[field])}</small></div>`;
    root.innerHTML=`
      <div class="wh-tabs" role="group" aria-label="기록 기간">${periods.map((s,i)=>`<button data-period="${i}" aria-pressed="${mode===i}">${s}</button>`).join('')}</div>
      <div class="wh-nav"><button aria-label="이전 기간" data-step="-1" ${index===0?'disabled':''}>‹</button>
        <b>${title}</b><button aria-label="다음 기간" data-step="1" ${index===limits[mode]?'disabled':''}>›</button></div>
      <section class="wk-panel">
        <h2>컨디션 변화 <small>가상 기록 · 근무 ${after.count}일</small></h2>
        <div class="wh-score"><span>${before.score} → <strong>${after.score}</strong>점</span><b>${sign(after.score-before.score)}점</b></div>
        <div class="wh-key"><span>사용 전 ’25</span><span>사용 후 ’26</span><span>사용 후 강도</span></div>
        <div class="wh-graph">
          <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
            ${line('before','var(--sub)')}${line('after','var(--go)')}
          </svg>
          <div class="wh-axis"><span>100</span><span>50</span><span>0</span><span>5</span><span>0</span></div>
          ${bins.map((r,i)=>`<button data-bin="${i}" aria-label="${r.range} ${r.after?'사용 전 '+r.before.score+'점, 사용 후 '+r.after.score+'점, 강도 '+r.after.grade:'휴무'}">
            ${r.after?'':'휴'}<i style="height:${(r.after?.grade||0)*10}px"></i><span>${r.label}</span></button>`).join('')}
        </div>
        <div class="wh-tip" aria-live="polite"></div>
        <div class="wh-stats">${metric('평균 강도','grade',n=>n+'/5')}${metric('출근 전 수면','minutes',fmtLen)}${metric('휴게 준수율','pause',n=>n+'%')}</div>
        <p class="wk-help">2026년 1월부터 앱을 쓴 가상 사례예요. 작년 같은 기간과 비교했어요. ${mode===2?'가로축은 월이에요.':mode===1?'1일부터 7일씩 묶었어요.':''} 그래프를 누르면 구간별 기록을 볼 수 있어요.</p>
        <details><summary>계산 기준</summary><p>8시간 교대 근무일에 한해 확정표와 같은 방식으로 근무 강도·야간 여부·수면을 반영했어요. 컨디션은 100에서 예상 피로를 뺀 값이에요. 휴게 준수율은 제때 쉰 근무일의 비율이에요. 개인 입력과 분리된 예시로 앱의 실제 효과를 뜻하지 않아요.</p></details>
      </section>`;
    function choose(i) {
      const r=bins[i];
      root.querySelectorAll('[data-bin]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.bin===i));
      root.querySelector('.wh-tip').textContent=r.range+' · '+(r.after?
        '컨디션 '+r.before.score+' → '+r.after.score+'점 · 강도 '+r.before.grade+' → '+r.after.grade:'휴무 · 점수 제외');
    }
    choose(bins.findLastIndex(r=>r.after));
    root.querySelectorAll('[data-bin]').forEach(b=>b.onclick=()=>choose(+b.dataset.bin));
    root.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{indices[mode]+=+b.dataset.step;render()});
    root.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{mode=+b.dataset.period;render()});
  }
  render();
}
