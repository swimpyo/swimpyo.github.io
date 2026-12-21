// 햇빛 확인 API. 다른 코드는 이 파일의 함수만 불러요. 모든 함수는 Promise 를 돌려줘요. 담당: D
// [햇빛 확인: 가짜 DB + API] 명세 (2026-12-21)
//
// 실제 서버로 바꿀 때: 아래 세 함수의 몸통만 fetch 호출로 바꾸면 돼요. 함수 이름과 돌려주는 모양은 그대로 둬요.
//   getLightReading(timeISO)  → fetch(`/api/light?time=${encodeURIComponent(timeISO)}`).then((r) => r.json())
//   saveLightCheck(check)     → fetch('/api/light-checks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(check) }).then((r) => r.json())
//   listLightChecks(dateISO)  → fetch(`/api/light-checks?date=${dateISO}`).then((r) => r.json())

/** 'mock' = 가짜 DB(src/data/mock-light.json), 'camera' = 휴대폰 카메라로 밝기를 재요. 화면 코드는 그대로예요 */
export const LIGHT_SOURCE = 'mock';

/** 이 값 이상이면 "밝음", 미만이면 "어두움" (임시 기준) */
export const BRIGHT_LUX = 1000;

const CHECKS_KEY = 'salus.v1.lightChecks';
const MOCK_DELAY_MS = 500;
const MOCK_URL = new URL('../data/mock-light.json', import.meta.url);

export const levelOf = (lux) => (lux >= BRIGHT_LUX ? '밝음' : '어두움');
const toMs = (iso) => { const [d, hm = '00:00'] = iso.split('T'); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, m - 1, dd, h, mi).getTime(); };

let mockRows = null;
async function mockDB() {
  if (!mockRows) mockRows = await fetch(MOCK_URL).then((r) => { if (!r.ok) throw new Error(`가짜 DB를 읽지 못했어요 (${r.status})`); return r.json(); });
  return mockRows;
}

/**
 * 그 시각의 빛 측정값.
 * @param {string} timeISO 'YYYY-MM-DDTHH:MM'
 * @returns {Promise<{time:string, lux:number, level:'밝음'|'어두움'}>}
 */
export async function getLightReading(timeISO) {
  if (LIGHT_SOURCE === 'camera') {
    const lux = await measureWithCamera();
    return { time: timeISO, lux, level: levelOf(lux) };
  }
  const rows = await mockDB();
  await new Promise((r) => setTimeout(r, MOCK_DELAY_MS)); // 서버를 부르는 것처럼 잠깐 기다려요 (시연용)
  if (!rows.length) throw new Error('가짜 DB가 비어 있어요');
  const t = toMs(timeISO);
  const near = rows.reduce((best, r) => (Math.abs(toMs(r.time) - t) < Math.abs(toMs(best.time) - t) ? r : best));
  return { time: near.time, lux: near.lux, level: levelOf(near.lux) };
}

/**
 * 햇빛 확인 기록 저장 (localStorage salus.v1.lightChecks).
 * @param {{time:string, level:'밝음'|'어두움', method:'mock'|'camera'|'manual'}} check
 * @returns {Promise<{ok:true, check:object}>}
 */
export async function saveLightCheck({ time, level, method }) {
  if (!['mock', 'camera', 'manual'].includes(method)) throw new Error(`method 값 ${method}은(는) mock, camera, manual 중 하나여야 해요`);
  const check = { time, level, method, savedAt: new Date().toISOString() };
  const list = readChecks();
  list.push(check);
  localStorage.setItem(CHECKS_KEY, JSON.stringify(list));
  return { ok: true, check };
}

/**
 * 그날 기록 목록.
 * @param {string} dateISO 'YYYY-MM-DD'
 * @returns {Promise<object[]>}
 */
export async function listLightChecks(dateISO) {
  return readChecks().filter((c) => String(c.time).startsWith(dateISO));
}

function readChecks() {
  try { return JSON.parse(localStorage.getItem(CHECKS_KEY) || '[]') || []; } catch (e) { return []; }
}

/**
 * 카메라 모드: 뒤쪽 카메라 한 장면의 평균 밝기로 lux 를 대충 어림해요.
 * 휴대폰 카메라는 노출을 스스로 맞추므로 정확한 lux 가 아니에요. 밝음/어두움을 나누는 정도로만 써요 [제안].
 */
export const CAMERA_LUX_AT_WHITE = 20000; // 화면 평균 밝기가 최대(255)일 때 볼 lux [임시]
async function measureWithCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('이 기기에서는 카메라를 쓸 수 없어요');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  try {
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.srcObject = stream;
    await video.play();
    await new Promise((r) => setTimeout(r, 600)); // 노출이 자리 잡을 때까지
    const w = 64, h = 48;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    const mean = sum / (w * h) / 255;           // 0~1
    return Math.round(CAMERA_LUX_AT_WHITE * mean ** 2.2);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
