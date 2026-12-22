// 선 아이콘 모음. 이모지는 쓰지 않아요. 담당: A (새 아이콘은 누구나 추가해도 돼요)
const P = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  glasses: '<circle cx="6.5" cy="14" r="3.5"/><circle cx="17.5" cy="14" r="3.5"/><path d="M10 14h4M3 14l1.5-6M21 14l-1.5-6"/>',
  cup: '<path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6V8z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3v2M12 3v2"/>',
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  badge: '<rect x="5" y="7" width="14" height="14" rx="2"/><path d="M9 3h6v4H9zM9 13h6M9 16.5h4"/>',
  cards: '<rect x="3" y="6" width="13" height="15" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v13"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  bars: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ship: '<path d="M3 15l2 5h14l2-5H3z"/><path d="M6 15V9h12v6M12 9V4M9 6h3"/><path d="M2 21c2 1 4 1 5 0 1 1 3 1 5 0 2 1 4 1 5 0 1 1 3 1 5 0"/>',
  stage: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M10 8l5 2-5 2zM12 16v4M8 20h8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
};
/** 쉼표 로고: 쉼표 모양 안에 물결과 작은 돛단배.
 *  물결 위(하늘)는 금색(--brand), 물결과 그 아래(바다)는 먹색(--navy), 돛은 물결 위로 조그맣게 솟아요. */
let logoId = 0;
export const logo = (size = 32) => {
  const id = `lg${logoId += 1}`;
  const comma = 'M5 14a12 12 0 0 1 24 0c0 10-7 17-18 19l6-8A12 12 0 0 1 5 14';
  return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><defs><clipPath id="${id}"><path d="${comma}"/></clipPath></defs>
    <g clip-path="url(#${id})">
      <path d="${comma}" style="fill:var(--brand)"/>
      <path d="M0 16.4L4 15q6-5 12-1t14-2L36 11V36H0z" style="fill:var(--navy)"/>
      <path d="M4 15q6-5 12-1t14-2" style="stroke:var(--navy)" stroke-width="3.4" fill="none"/>
      <path d="M17.4 12.8V6.4" style="stroke:var(--navy)" stroke-width=".8" stroke-linecap="round"/>
      <path d="M17.9 6.9L21.6 12H17.9z" style="fill:var(--navy)"/>
      <path d="M16.9 8.1L14.6 12H16.9z" style="fill:var(--navy)"/>
    </g></svg>`;
};

export const icon = (name, size = 24, label = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${P[name] || ''}</svg>`;
