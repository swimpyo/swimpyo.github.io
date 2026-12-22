// 첫 사용 시·설정에서 여는 3단계 익명 데이터 수집(근무환경 개선용) 동의 시트. 담당: C
import { openSheet, loadStyle, toast } from '../../ui/funnel.js';
import { load, setSettings } from '../../core/store.js';

loadStyle(new URL('./settings.css', import.meta.url));

let prompted = false;

/** 저장된 설정에서 3개 범위 동의 상태를 꺼내요. */
export function getConsentScopes(settings = load().settings) {
  if (settings.shareScopes) {
    return {
      required: !!settings.shareScopes.required,
      reaction: !!settings.shareScopes.reaction,
      fatigue: !!settings.shareScopes.fatigue,
    };
  }
  if (settings.share === true) return { required: true, reaction: false, fatigue: false };
  if (settings.share === false) return { required: false, reaction: false, fatigue: false };
  return { required: true, reaction: false, fatigue: false };
}

/** 설정 화면 한 줄 요약 문구를 만들어요. */
export function consentSummary(settings = load().settings) {
  if (settings.share === null) return '아직 정하지 않았어요';
  if (settings.share === false) return '동의 안 함 (기기 내 보관만 사용)';
  const scopes = getConsentScopes(settings);
  const opts = [];
  if (scopes.reaction) opts.push('반응속도');
  if (scopes.fatigue) opts.push('졸림 변화');
  return opts.length ? `동의함 · 필수 + ${opts.join(', ')}` : '동의함 · 필수 항목만';
}

/** 3개 범위(필수·선택·절대 미수집) 익명 데이터 동의 시트를 열어요. */
export function openConsentSheet(onDone) {
  if (document.querySelector('.sheet-backdrop')) return;
  document.querySelectorAll('.toast').forEach((t) => t.remove());

  const cur = getConsentScopes();
  const check = (name, title, desc, on) => `<li><label class="consent-check">
    <span><b>${title}</b><small>${desc}</small></span>
    <input type="checkbox" name="${name}" ${on ? 'checked' : ''}></label></li>`;
  const close = openSheet('익명 데이터 수집 동의', `
    <p class="set-p">개인을 알 수 없게 모아 근무환경 개선에만 써요.</p>
    <ul class="set-list">
      ${check('required', '근무·휴게 기록 (필수)', '근무 종료 시각, 휴게를 쉬었는지, 교대 유형', cur.required)}
      ${check('reaction', '근무 중 반응속도 (선택)', '휴게 시점을 정하는 데 써요', cur.reaction)}
      ${check('fatigue', '근무 전후 졸림 변화 (선택)', '근무표를 고치는 데 써요', cur.fatigue)}
      <li><b>익명 통계에 포함하지 않는 정보</b>이름·연락처, 잠든 시각과 깬 시각, 몸 상태</li>
      <li><b>관리자에게 근무조정을 요청할 때</b>요청자 이름, 근무 일정, 요청 사유가 전달돼요. 수면시간과 피로도 등은 사용자가 선택한 경우에만 공유해요.</li>
    </ul>
    <p class="consent-err" role="alert"></p>
    <p class="set-p">동의하지 않아도 모든 기능을 쓸 수 있고 평가·급여에 영향이 없어요. 설정에서 언제든 바꿀 수 있어요.</p>
    <div class="set-actions">
      <button class="btn" data-save>동의하기</button>
      <button class="link" data-no>동의하지 않을게요</button>
    </div>`);

  const sheet = document.querySelector('.sheet-backdrop:last-of-type .sheet');
  sheet.querySelector(':scope > .btn:last-child')?.remove();

  const errEl = sheet.querySelector('.consent-err');
  const finish = (share, shareScopes, title, sub) => {
    setSettings({ share, shareScopes });
    close();
    toast(title, sub);
    onDone?.(share, shareScopes);
  };

  sheet.querySelector('[data-save]').onclick = () => {
    const required = sheet.querySelector('[name="required"]').checked;
    const reaction = sheet.querySelector('[name="reaction"]').checked;
    const fatigue = sheet.querySelector('[name="fatigue"]').checked;
    if (!required) {
      errEl.textContent = "필수 항목을 선택하거나 '동의하지 않을게요'를 눌러 주세요";
      return;
    }
    const opts = [reaction && '반응속도', fatigue && '졸림 변화'].filter(Boolean);
    const sub = opts.length ? `필수 + 선택(${opts.join('·')}) · 설정에서 변경 가능` : '필수 항목만 · 설정에서 변경 가능';
    finish(true, { required: true, reaction, fatigue }, '익명 수집에 동의했어요', sub);
  };

  sheet.querySelector('[data-no]').onclick = () => {
    finish(false, { required: false, reaction: false, fatigue: false }, '익명 수집에 동의하지 않았어요', '이 기기에서만 안전하게 보관돼요');
  };
}

/** 첫 사용(share === null)일 때 한 번만 3단계 동의 시트를 띄워요. */
export function maybeAskConsent() {
  if (prompted || load().settings.share !== null) return;
  prompted = true;
  openConsentSheet();
}

/** 샘플 데이터 초기화 시 첫 사용 동의 안내를 다시 볼 수 있게 초기화해요. */
export function resetConsentPrompt() {
  prompted = false;
}
