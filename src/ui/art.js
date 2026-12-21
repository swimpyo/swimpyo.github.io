// 판화(에칭) 느낌의 선 그림. 오래된 천문도·달 그림의 분위기만 빌려 새로 그린 그림이에요. 담당: A
// 색은 currentColor 를 따라가요. 카드나 화면에서 color 만 바꾸면 돼요.
let uid = 0;
const hatch = (id, gap = 3, angle = 0) =>
  `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><path d="M0 0V${gap}" stroke="currentColor" stroke-width=".7"/></pattern>`;

/** 잠든 초승달 얼굴 (수면·낮잠) */
export function moon(size = 120) {
  const id = `m${uid += 1}`;
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
    <defs>${hatch(`${id}h`, 3.2, 35)}<clipPath id="${id}c"><path d="M78 14A48 48 0 1 0 104 82 38 38 0 0 1 78 14Z"/></clipPath></defs>
    <path d="M78 14A48 48 0 1 0 104 82 38 38 0 0 1 78 14Z" stroke-width="1.6"/>
    <g clip-path="url(#${id}c)"><rect x="0" y="60" width="120" height="60" fill="url(#${id}h)" opacity=".55"/></g>
    <path d="M38 58q7 6 14 0" stroke-width="1.6"/><path d="M33 52q3-2 6-1" stroke-width="1.1"/>
    <path d="M47 76q4 2 8 0" stroke-width="1.3"/>
    <path d="M98 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" stroke-width="1"/><path d="M16 98l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" stroke-width="1"/>
  </svg>`;
}

/** 빛살을 두른 해 얼굴 (햇빛 쬐기) */
export function sun(size = 120) {
  const rays = Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2; const r1 = 32; const r2 = i % 2 ? 46 : 56;
    return `<path d="M${60 + Math.cos(a) * r1} ${60 + Math.sin(a) * r1}L${60 + Math.cos(a) * r2} ${60 + Math.sin(a) * r2}"/>`;
  }).join('');
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
    <g stroke-width=".9">${rays}</g>
    <circle cx="60" cy="60" r="27" stroke-width="1.6"/><circle cx="60" cy="60" r="23" stroke-width=".7" stroke-dasharray="1.5 2.5"/>
    <path d="M48 56q4 4 8 0M64 56q4 4 8 0" stroke-width="1.4"/><path d="M60 58v7l-2 1" stroke-width="1.1"/><path d="M54 71q6 4 12 0" stroke-width="1.4"/>
  </svg>`;
}

/** 절반이 어두운 달 (빛 줄이기) */
export function dusk(size = 120) {
  const id = `d${uid += 1}`;
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
    <defs>${hatch(`${id}h`, 2.6, 0)}<clipPath id="${id}c"><path d="M60 22a38 38 0 0 1 0 76z"/></clipPath></defs>
    <circle cx="60" cy="60" r="38" stroke-width="1.6"/>
    <g clip-path="url(#${id}c)"><rect x="60" y="20" width="40" height="80" fill="url(#${id}h)"/></g>
    <path d="M40 56q5 4 10 0" stroke-width="1.4"/><path d="M42 74q6 3 12 0" stroke-width="1.3"/>
    <circle cx="60" cy="60" r="46" stroke-width=".6" stroke-dasharray="2 4"/>
  </svg>`;
}

/** 시곗바늘이 있는 천문 다이얼 (근무 전 체크·근무) */
export function dial(size = 120) {
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2; const r2 = i % 6 ? 44 : 40;
    return `<path d="M${60 + Math.cos(a) * 48} ${60 + Math.sin(a) * 48}L${60 + Math.cos(a) * r2} ${60 + Math.sin(a) * r2}"/>`;
  }).join('');
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
    <circle cx="60" cy="60" r="52" stroke-width="1.4"/><circle cx="60" cy="60" r="48" stroke-width=".7"/>
    <g stroke-width="1">${ticks}</g>
    <circle cx="60" cy="60" r="20" stroke-width="1.2"/><path d="M60 60L60 26M60 60l18 10" stroke-width="1.6"/><circle cx="60" cy="60" r="2.4" fill="currentColor"/>
  </svg>`;
}

/** 김이 오르는 찻잔 (카페인 마감) */
export function cup(size = 120) {
  return `<svg class="art" width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M30 56h52v10a26 26 0 0 1-52 0z" stroke-width="1.6"/><path d="M82 62h6a9 9 0 0 1 0 18h-9" stroke-width="1.4"/>
    <path d="M24 96h64" stroke-width="1.4"/><path d="M38 70q6 12 18 16M44 66q4 10 14 13" stroke-width=".8"/>
    <path d="M46 46q-5-7 0-13t0-13M58 46q-5-7 0-13t0-13M70 46q-5-7 0-13t0-13" stroke-width="1.1"/>
  </svg>`;
}

/** 카드 종류별 그림 */
export const artFor = (type, size) => ({ sleep: moon, nap: moon, light: dusk, sun, caffeine: cup }[type] || dial)(size);

/** 작은 별 장식 줄 (구분선) */
export const ornament = () => `<div class="ornament" aria-hidden="true"><i></i><svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 0l1.6 5.4L14 7l-5.4 1.6L7 14l-1.6-5.4L0 7l5.4-1.6z" fill="currentColor"/></svg><i></i></div>`;
