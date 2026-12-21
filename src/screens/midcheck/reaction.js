// 반응속도 테스트 (5번). 담당: B
//  - 회색 판에서 1~3초 무작위로 기다렸다가 초록(var(--go))으로 바꿔요
//  - 초록일 때 누른 시간(ms)을 모아요. 1.5초 안에 안 누르면 놓친 것으로 세요
//  - 초록 전에 누르면 "조금 빨랐어요" 를 보여 주고 그 회차를 다시 해요
//  - 끝나면 onDone({ avgMs, misses, times })  · avgMs 는 맞힌 회차의 평균 (모두 놓치면 null)
//  - 돌려주는 stop() 으로 타이머를 모두 정리해요 (화면을 떠날 때)
//
// 판은 손가락·장갑으로 누르기 쉽게 크게 만들고, 키보드(스페이스·엔터)로도 누를 수 있어요.

const WAIT_MIN = 1000;
const WAIT_MAX = 3000;
const MISS_MS = 1500;
const SHOW_MS = 700;     // 회차 사이에 결과를 잠깐 보여 주는 시간

/**
 * @param {HTMLElement} pad  누를 판 (button)
 * @param {{ count?:number, onProgress?:(n:number)=>void, onDone:(r:{avgMs:number|null, misses:number, times:number[]})=>void }} opt
 * @returns {() => void} stop
 */
export function renderReaction(pad, { count = 5, onProgress, onDone }) {
  const times = [];
  let misses = 0;
  let state = 'idle';           // idle → wait → go → (shown | early) → wait …
  let goAt = 0;
  let timers = [];
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const done = () => times.length + misses;

  const show = (cls, big, small = '') => {
    pad.className = `rx-pad ${cls}`;
    pad.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`;
  };

  const next = () => {
    clear();
    if (done() >= count) {
      state = 'end';
      const avgMs = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
      onDone({ avgMs, misses, times });
      return;
    }
    state = 'wait';
    show('wait', '기다려요', '초록색이 되면 바로 눌러요');
    later(() => {
      state = 'go';
      goAt = performance.now();
      show('go', '지금!');
      later(() => {                 // 1.5초 안에 안 누르면 놓친 것
        if (state !== 'go') return;
        misses += 1;
        state = 'shown';
        onProgress?.(done());
        show('miss', '놓쳤어요', '괜찮아요. 다음 회차로 넘어가요');
        later(next, SHOW_MS + 300);
      }, MISS_MS);
    }, WAIT_MIN + Math.random() * (WAIT_MAX - WAIT_MIN));
  };

  const press = () => {
    if (state === 'idle') { next(); return; }
    if (state === 'wait') {        // 너무 빨리 눌렀어요 → 이 회차 다시
      clear();
      state = 'early';
      show('early', '조금 빨랐어요', '초록색이 될 때까지 기다려요');
      later(next, SHOW_MS + 500);
      return;
    }
    if (state === 'go') {
      const ms = Math.round(performance.now() - goAt);
      clear();
      times.push(ms);
      state = 'shown';
      onProgress?.(done());
      show('hit', `${ms}`, 'ms');
      later(next, SHOW_MS);
    }
  };

  // pointerdown 이 click 보다 빨라서 시간을 더 정확히 재요. 키보드는 스페이스·엔터.
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
  pad.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); }
  });
  pad.addEventListener('click', (e) => e.preventDefault());

  show('idle', '눌러서 시작', `${count}번 해요 · 30초쯤 걸려요`);
  return () => { clear(); state = 'end'; };
}
