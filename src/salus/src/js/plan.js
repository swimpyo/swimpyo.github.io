// 전체 계산을 한 번에 돌리는 입구 (rules.md §0-1: 입력 → 계산 → 산출)
import { fmtHM, fmtDate, fmtMD } from './time.js';
import { normalizeInput, buildShifts } from './input.js';
import { planSleeps } from './sleep.js';
import { planLight, CARD_ORDER } from './light.js';
import { buildModelSleeps, runModel, weekStartOf } from './model.js';
import { fatigueWarnings } from './fatigue.js';
import { planCaffeine } from './caffeine.js';

/** §3-1, §3-2 안내 글 [제안, 팀이 고침] */
export function guideText(card) {
  const s = card.start != null ? fmtHM(card.start) : '';
  const e = card.end != null ? fmtHM(card.end) : '';
  switch (card.kind) {
    case 'main': return `${s}–${e}에 잡니다. 다음 출근 준비까지 시간이 맞춰져 있습니다.`;
    // 쉬는 날 밤잠: 명세 §3-1 표에 안내 글이 없음 → 임시 글 [보고서 B-4]
    case 'offNight': return `${s}–${e}에 잡니다.`;
    case 'offRest': return `쉬는 날입니다. ${s}–${e}에 잡니다.`; // [제안] A-6
    case 'morning': return `퇴근 뒤 ${s}부터 잡니다. 늦어도 ${fmtHM(card.maxEnd)}에는 일어납니다.`;
    case 'napBeforeFirstNight': return `밤 근무 전에 ${s}–${e} 낮잠을 잡니다.`;
    case 'napBetweenNights': return `다음 밤 근무 전에 ${s}–${e} 낮잠을 잡니다.`;
    case 'sun': return `${s}–${e}에 밖에 나가 햇빛을 봅니다.`;
    case 'condSun': return '일어난 뒤 30분 동안 햇빛을 봅니다.';
    case 'dark': return `${s}부터 방을 어둡게 하고 화면 밝기를 낮춥니다.`;
    case 'commuteShade': return `퇴근길(${s}–${e})에는 선글라스로 햇빛을 피합니다.`;
    case 'shift': return `${card.label} 근무 ${s}–${e}`;
    default: return '';
  }
}

/** 낮잠을 늘렸을 때 덧붙이는 글 [제안, docs/nap-boost.md] */
export function boostText(b) {
  const h = Math.floor(b.deficitMin / 60), m = b.deficitMin % 60;
  const lack = `${h ? `${h}시간` : ''}${h && m ? ' ' : ''}${m ? `${m}분` : ''}`;
  return `앞 24시간 잠이 ${lack} 모자라 낮잠을 ${b.addedMin}분 늘렸습니다. 깬 뒤 밝은 빛을 보고 세수하면 멍한 시간이 줄어듭니다.`;
}

/** "못 잤어요" 구간과 이만큼 겹치면 그 추천 잠을 뺌 [제안] */
export const SKIP_MATCH_MIN = 30;

/** §3-3 ② 피로 경고 글 */
export const fatigueText = (w) => `${fmtMD(w.start)} ${fmtHM(w.start)}–${fmtHM(w.end)} 피로가 높을 때입니다. 운전·위험 작업은 피합니다.`;

/**
 * 계산 전체.
 * raw: normalizeInput 참고. 추가로
 *   graphStart: 'YYYY-MM-DD HH:MM' 또는 분 (선택). 없으면 today가 든 주의 첫날.
 *   today: 'YYYY-MM-DD' (선택). 없으면 근무표 첫날.
 *   skippedSleeps: [{ start:'YYYY-MM-DD HH:MM', end }] (선택) "못 잤어요"로 표시한 추천 잠.
 *     그래프에 넣을 잠에서, 이 구간과 30분 이상 겹치는 추천 잠을 뺍니다 [제안, handoff.md §5-3 남은 점]
 *   lightCardsForModel / sleepsForModel: 테스트에서 그래프 입력을 직접 넣을 때 (선택)
 */
export function computePlan(raw) {
  const input = normalizeInput(raw);
  const shifts = buildShifts(input);
  const { sleeps, notes: sleepNotes } = planSleeps(input, shifts);
  const { cards: lightCards, notes: lightNotes } = planLight(input, shifts, sleeps);

  // 카드 목록 (근무 + 잠 + 빛), 시각순, 같은 시각은 §2-5-3 순서
  const cards = [
    ...shifts.map((s) => ({ kind: 'shift', label: s.type, start: s.start, end: s.end, group: 'shift' })),
    ...sleeps.flatMap((s) => s.chunks.map(([a, b], i) => ({
      kind: s.kind, label: s.label, start: a, end: s.kind === 'morning' ? null : b,
      maxEnd: s.kind === 'morning' ? s.maxEnd : null, part: s.chunks.length > 1 ? i + 1 : null, group: 'sleep',
      boost: s.boost || null,
    }))),
    ...lightCards.map((c) => ({ kind: c.kind, label: c.label, start: c.start, end: c.end, deadline: c.deadline ?? null, group: c.kind })),
  ];
  const rank = (c) => (c.group === 'sleep' ? CARD_ORDER.sleep : CARD_ORDER[c.group] ?? 9);
  cards.sort((a, b) => a.start - b.start || rank(a) - rank(b));
  for (const c of cards) {
    c.date = fmtDate(c.start);
    c.text = guideText(c);
    if (c.boost) c.text += ' ' + boostText(c.boost);
  }

  // 카페인 (부록 가-4): 구간 안 첫 근무 카드 안에 넣거나, W에 따로 카드
  const caffeine = planCaffeine(input.personal, cards.filter((c) => c.group === 'sleep'), shifts);
  for (const k of caffeine) {
    if (k.place === 'shift') {
      const sc = cards.find((c) => c.kind === 'shift' && c.start === k.shiftStart);
      sc.caffeine = k; sc.text += ` · ${k.text}`;
    } else {
      cards.push({ kind: 'caffeine', label: '카페인', start: k.W, end: null, deadline: k.cutoff, group: 'caffeine',
        date: fmtDate(k.W), text: k.text, caffeine: k });
    }
  }
  cards.sort((a, b) => a.start - b.start || rank(a) - rank(b));

  // 그래프 (§2-7)
  const today = raw.today ? input.days.find((d) => d.date === raw.today)?.dayStart : input.days[0].dayStart;
  const windowStart = raw.graphStart != null
    ? (typeof raw.graphStart === 'number' ? raw.graphStart : parseDTsimple(raw.graphStart))
    : weekStartOf(today ?? input.days[0].dayStart, input.options.weekStartsOn);
  const skipped = (raw.skippedSleeps || []).map((k) => ({
    start: typeof k.start === 'number' ? k.start : parseDTsimple(k.start),
    end: typeof k.end === 'number' ? k.end : parseDTsimple(k.end),
  }));
  const modelSleeps = raw.sleepsForModel
    || buildModelSleeps(sleeps, input.sleepRecords, input.options.morningSleepModelMin)
      .filter((m) => m.source === 'record' || !skipped.some((k) => Math.min(m.end, k.end) - Math.max(m.start, k.start) >= SKIP_MATCH_MIN));
  const graph = runModel({
    modelSleeps,
    lightCards: raw.lightCardsForModel || lightCards,
    shifts,
    windowStart,
  });
  const warnings = fatigueWarnings(graph.points, shifts, input.personal.commuteOutMin)
    .map((w) => ({ ...w, text: fatigueText(w) }));

  return {
    input, shifts, sleeps, lightCards, caffeine, cards, modelSleeps, graph, warnings,
    notes: [...sleepNotes, ...lightNotes, ...input.rejectedRecords.map((r) => `기록 저장 안 함: ${r.reason}`)],
  };
}

function parseDTsimple(s) {
  const [d, hm] = s.split(' ');
  const [y, m, dd] = d.split('-').map(Number);
  const [h, mi] = (hm || '00:00').split(':').map(Number);
  return Date.UTC(y, m - 1, dd, h, mi) / 60000;
}
