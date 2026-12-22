// 근태 정정 요청: 어떤 기록 → 맞는 값 → 이유 → 저장. 담당: D
// 들어오는 길: 주간 탭 요일 시트의 "기록 정정 요청" (#correction?date=YYYY-MM-DD)
// 관리자 앱(쉼표 비즈)의 "정정 요청" 화면이 받는 값과 맞춰요: 실작업(끝난 시각) · 실제 강도 · 휴게
import { proofPicker, sendProof } from '../../core/proof.js';
//
// TODO (완료 기준은 README.md)
// [ ] 이유 "기타"일 때 짧은 메모
// [ ] 대기 중인 요청 취소
import { renderQuestion, renderResult } from '../../ui/funnel.js';
import { go, query } from '../../core/router.js';
import { load, addRequest, update } from '../../core/store.js';
import { lastStarted } from '../../core/selectors.js';
import { shiftRange, addMin, toISO, fmtTime, fmtDay } from '../../core/time.js';
import { INTENSITY_5, REST } from '../../data/scales.js';

const TOTAL = 4;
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
    onPick: (v) => { req.reason = v; attach(); },
    onBack: step2, onClose: back,
  });

  function attach(){
    const field=FIELDS.find(f=>f.value===req.field).label;
    const value=String(req.value)+(req.field==='intensity'?'점':'');
    const details={date,field,value,reason:req.reason};
    const request={id:'R'+date+'-'+req.field+'-'+Date.now(),...req,status:'대기',at:toISO(new Date())};
    const week=()=>go('/week?saved='+date);
    renderQuestion(root,{
      step:4,total:4,title:'정정 요청 확인',sub:date+' · '+field+' → '+value.replace('T',' ')+' · '+req.reason,
      body:'<div data-doc></div><p>관리자에게 보내면 근무일·항목·요청값·사유와 선택한 이미지가 최대 1시간 공유돼요. 가상 기록만 사용하세요.</p><p role="alert"></p>',
      primary:{label:'관리자에게 정정 요청',onClick:submit},
      secondary:{label:'이 기기에만 저장 (첨부 제외)',onClick:()=>{addRequest(request);week();}},
      onBack:step3,onClose:back
    });
    const picker=proofPicker(root.querySelector('[data-doc]'),'작업 일지 · 근태 확인',()=>[
      ['근무일',date+' · '+fmtTime(start)+' 시작'],['기록 항목',field],['일지 기재값',value.replace('T',' ')],['자료 구분','정정 요청값으로 만든 가상 일지']
    ]);
    async function submit(){
      const photo=picker(),alert=root.querySelector('[role=alert]');
      if(photo===null){alert.textContent='이미지 처리 중입니다.';return}
      const controls=root.querySelectorAll('button');controls.forEach(b=>b.disabled=true);
      alert.textContent='전송 중…';
      try{
        const result=await sendProof({op:'correction',details,photo:photo||undefined});
        sessionStorage.setItem('proof.'+request.id,result.key);
        addRequest({...request,sent:true});
        if(!alert.isConnected)return;
        renderResult(root,{level:'green',label:'전송 완료',title:'정정 요청을 보냈어요',sub:photo?'증빙 1장 첨부 · 가상 시연':'첨부 없음 · 가상 시연',primary:{label:'주간에서 보기',onClick:week}});
        const receipt=document.createElement('section');receipt.className='docReceipt';
        receipt.innerHTML='<strong>관리자 연결 코드</strong><code></code><small>1회용 · 관리자에게만 전달하세요.</small><a class="btn" target="_blank" rel="noopener noreferrer">관리자 화면 열기</a>';
        receipt.querySelector('code').textContent=result.pair;
        receipt.querySelector('a').href='https://ionholic.github.io/team7-hackathon/#inbox?proof='+encodeURIComponent(result.pair);
        const check=document.createElement('button');
        check.textContent='처리 결과 확인';
        const reply=document.createElement('small');
        reply.setAttribute('role','status');
        check.onclick=async()=>{
          check.disabled=true;
          try{
            const r=await sendProof({op:'status',key:result.key});
            if(!r.pair)receipt.querySelectorAll('code,a,strong,small:first-of-type').forEach(el=>el.hidden=true);
            if(['보류','승인','반려'].includes(r.decision)){
              reply.textContent=r.decision+' · '+r.note;
              update(s=>{const q=s.requests.find(q=>q.id===request.id);if(q)q.status=r.decision;});
            }else reply.textContent='검토 대기 중입니다.';
          }catch{reply.textContent='연결이 만료되었거나 결과를 불러올 수 없습니다.'}
          finally{check.disabled=false}
        };
        receipt.append(check,reply);
        root.querySelector('.result').append(receipt);
      }catch{
        controls.forEach(b=>b.disabled=false);alert.textContent='전송을 확인하지 못했어요. 연결을 확인한 뒤 다시 시도하세요.';
      }
    }
  }

  step1();
}
