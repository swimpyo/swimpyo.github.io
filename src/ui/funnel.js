// "한 화면 한 문항" 을 만드는 도우미. 모든 질문 화면은 이걸로 만들어요. 담당: A
// 사용 예는 src/screens/precheck/precheck.js 를 보세요.
import { icon } from './icons.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * 질문 하나를 그려요. 선택지를 누르면 바로 onPick 이 불려서 다음 문항으로 넘어가요.
 * @param {HTMLElement} root
 * @param {{
 *   step:number, total:number, title:string, sub?:string,
 *   options?: {value:any, label:string, note?:string, dot?:string}[],  // note 는 오른쪽 (i) 를 누르면 보여요
 *   onPick?: (value:any) => void,
 *   body?: string,                       // 선택지 대신 넣을 내용 (예: 큰 숫자)
 *   primary?: {label:string, onClick:()=>void},
 *   secondary?: {label:string, onClick:()=>void},
 *   onBack: () => void, onClose: () => void,
 * }} q
 */
export function renderQuestion(root, q) {
  root.innerHTML = `
    <section class="funnel">
      <div class="funnel-top">
        <button class="icon-btn" data-act="back" aria-label="뒤로">${icon('back')}</button>
        <span class="step" aria-label="${q.total}단계 중 ${q.step}단계"></span>
        <button class="icon-btn" data-act="close" aria-label="닫기">${icon('close', 22)}</button>
      </div>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${q.total}" aria-valuenow="${q.step}"><i style="width:${(q.step / q.total) * 100}%"></i></div>
      <div class="q"><h1>${esc(q.title)}</h1>${q.sub ? `<p>${esc(q.sub)}</p>` : ''}</div>
      ${q.body || ''}
      ${q.options ? `<div class="options">${q.options.map((o, i) => (o.note ? `
        <div class="option-row">
          <button class="option" data-i="${i}">
            ${o.dot ? `<span class="dot" style="background:${o.dot}"></span>` : ''}
            <span class="label"><b>${esc(o.label)}</b></span>
          </button>
          <button class="option-info" data-info="${i}" aria-label="${esc(o.label)} 설명" aria-expanded="false" aria-controls="opt-note-${i}">${icon('info', 20)}</button>
          <button class="option-go" data-i="${i}" aria-label="${esc(o.label)} 고르기" tabindex="-1">${icon('right', 20)}</button>
          <p class="option-note" id="opt-note-${i}" hidden>${esc(o.note)}</p>
        </div>` : `
        <button class="option" data-i="${i}">
          ${o.dot ? `<span class="dot" style="background:${o.dot}"></span>` : ''}
          <span class="label"><b>${esc(o.label)}</b></span>
          ${icon('right', 20)}
        </button>`)).join('')}</div>` : ''}
      <div class="spacer"></div>
      ${q.primary || q.secondary ? `<div class="actions">
        ${q.primary ? `<button class="btn" data-act="primary">${esc(q.primary.label)}</button>` : ''}
        ${q.secondary ? `<button class="link" data-act="secondary">${esc(q.secondary.label)}</button>` : ''}
      </div>` : ''}
    </section>`;

  root.querySelector('[data-act="back"]').onclick = q.onBack;
  root.querySelector('[data-act="close"]').onclick = q.onClose;
  root.querySelectorAll('.option, .option-go').forEach((b) => { b.onclick = () => q.onPick(q.options[Number(b.dataset.i)].value); });
  // 부가 설명은 선택지 오른쪽 (i) 를 눌러야 보여요. (i) 는 고르기가 아니라 설명만 펼쳐요
  root.querySelectorAll('.option-info').forEach((b) => {
    b.onclick = () => {
      const note = root.querySelector(`#opt-note-${b.dataset.info}`);
      note.hidden = !note.hidden;
      b.setAttribute('aria-expanded', String(!note.hidden));
    };
  });
  if (q.primary) root.querySelector('[data-act="primary"]').onclick = q.primary.onClick;
  if (q.secondary) root.querySelector('[data-act="secondary"]').onclick = q.secondary.onClick;
  root.querySelector('h1').focus?.();
}

/**
 * 결과 화면: 색 하나 + 한 줄 + 버튼 하나. 근거는 "왜?" 를 눌러야 보여요.
 * @param {HTMLElement} root
 * @param {{level:'green'|'yellow'|'red', label:string, title:string, sub?:string,
 *          primary:{label:string,onClick:()=>void}, why?:{label:string, reasons:string[]}}} r
 */
export function renderResult(root, r) {
  root.innerHTML = `
    <section class="result">
      <div class="badge ${r.level}">${esc(r.label)}</div>
      <h1>${esc(r.title)}</h1>
      ${r.sub ? `<p>${esc(r.sub)}</p>` : ''}
    </section>
    <div class="actions">
      <button class="btn" data-act="primary">${esc(r.primary.label)}</button>
      ${r.why ? `<button class="link" data-act="why">${esc(r.why.label)}</button>` : ''}
    </div>`;
  root.querySelector('[data-act="primary"]').onclick = r.primary.onClick;
  if (r.why) root.querySelector('[data-act="why"]').onclick = () => openSheet('이렇게 판단했어요', `
      <ul style="padding-left:18px;line-height:1.8;font-size:15px">${r.why.reasons.map((x) => `<li>${esc(x)}</li>`).join('') || '<li>특별히 걱정되는 점이 없어요</li>'}</ul>
      <p style="font-size:13px;color:var(--sub);line-height:1.6">기록은 이 기기에만 저장돼요. 회사에 보내지 않아요.<br>의료 상담이나 진단이 아닌 일반 정보예요.</p>`);
}

/** 아래에서 올라오는 시트. 닫기 함수를 돌려줘요. */
export function openSheet(title, html) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="grip"></div><h2 style="margin:0 0 12px;font-size:20px">${esc(title)}</h2>${html}
    <button class="btn" style="margin-top:16px">닫기</button></div>`;
  const close = () => wrap.remove();
  wrap.onclick = (e) => { if (e.target === wrap) close(); };
  wrap.querySelector('.btn').onclick = close;
  document.body.appendChild(wrap);
  return close;
}

/**
 * 저장·수정 뒤 "반영됐어요" 알림. 화면을 옮겨도 남아 있다가 2.6초 뒤 사라져요.
 * @param {string} title 한 줄 (예: '근무 시간을 바꿨어요')
 * @param {string} [sub] 무엇이 바뀌었는지 (예: '잘 시각 오전 9:10')
 */
export function toast(title, sub = '') {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="toast-mark">${icon('check', 18)}</span><span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, 2600);
}

/** 화면 폴더의 CSS 를 한 번만 불러와요. 예: loadStyle(new URL('./today.css', import.meta.url)) */
export function loadStyle(url) {
  const href = String(url);
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = href;
  document.head.appendChild(l);
}
