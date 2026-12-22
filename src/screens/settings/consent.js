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
  const close = openSheet('익명 데이터 수집 동의', `
    <p class="consent-banner">수집되는 모든 정보는 <b>개인을 알 수 없는 익명 데이터</b>로만 모아 <b>근무환경 개선</b>을 위해서만 사용해요.</p>

    <div class="consent-group">
      <div class="consent-head">
        <strong>1. 반드시 수집이 필요한 정보</strong>
        <span class="consent-tag req">필수 · 익명</span>
      </div>
      <label class="consent-check">
        <input type="checkbox" name="required" ${cur.required ? 'checked' : ''}>
        <span><b>근무·휴게 기본 운영 기록</b><small>근무 종료 시각, 휴게 여부(정상·지연·누락), 교대 유형 · 인력 및 휴게 개선에 꼭 필요한 최소 정보</small></span>
      </label>
    </div>

    <div class="consent-group">
      <div class="consent-head">
        <strong>2. 선택적 수집 정보</strong>
        <span class="consent-tag opt">선택 · 익명</span>
      </div>
      <label class="consent-check">
        <input type="checkbox" name="reaction" ${cur.reaction ? 'checked' : ''}>
        <span><b>근무 중 반응속도</b><small>통계적 분석을 통한 야간·연장 근무 피로 패턴 및 휴게 시점 개선</small></span>
      </label>
      <label class="consent-check">
        <input type="checkbox" name="fatigue" ${cur.fatigue ? 'checked' : ''}>
        <span><b>근무 전후 졸림 변화</b><small>교대 전후 피로 상승 구간 분석 및 근무표 개선</small></span>
      </label>
    </div>

    <div class="consent-group never">
      <div class="consent-head">
        <strong>3. 절대 수집하지 않을 정보</strong>
        <span class="consent-tag never">절대 미수집</span>
      </div>
      <p class="consent-never-txt">이름·연락처 등 개인 식별 정보, 수면 상세 기록(잠든/깬 시각), 몸 상태·증상 체크는 <b>이 기기 안에만 보관</b>하며 절대 수집·전송하지 않아요.</p>
    </div>

    <p class="consent-err" role="alert"></p>
    <p class="set-p">동의하지 않아도 앱의 모든 기능을 쓸 수 있고 평가·급여에 영향이 없어요. 설정에서 언제든 바꿀 수 있어요. (시연 중이라 실제로 외부 전송하지 않아요)</p>
    <div class="set-actions">
      <button class="btn" data-save>선택한 내용으로 동의하기</button>
      <button class="link" data-no>동의하지 않고 기기에서만 쓰기</button>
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
      errEl.textContent = "필수 익명 항목에 동의하거나 아래 '동의하지 않고 기기에서만 쓰기'를 눌러 주세요";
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
