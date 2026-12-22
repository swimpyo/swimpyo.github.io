// 알림. 해커톤에서는 "앱이 열려 있을 때" 브라우저 알림으로 흉내 내요. 담당: C
// 진짜 푸시(앱을 꺼도 오는 알림)는 서버와 Service Worker 가 필요해서 다음 단계로 둡니다.

const QUIET = ['sleep', 'nap']; // 이 카드의 시간 동안은 알림을 보내지 않아요

export async function askPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'default') return Notification.requestPermission();
  return Notification.permission;
}

/** 설정의 알림 스위치 하나가 함께 켜고 끄는 카드들 */
const GROUP = { screen: 'sleep', coffee: 'caffeine' };
export const isCardOn = (cards, type) => cards[GROUP[type] || type] !== false;

/** 카드 목록을 알림 목록으로 바꿔요. 수면 중에는 빼고, 하루 최대 개수를 넘으면 뒤에서 잘라요. */
export function toNotifications(cards, settings) {
  const quiet = cards.filter((c) => QUIET.includes(c.type) && c.end);
  const inQuiet = (t) => quiet.some((q) => t > q.start && t < q.end);
  return cards
    .filter((c) => isCardOn(settings.cards, c.type))
    .filter((c) => !inQuiet(c.start))
    .slice(0, settings.maxPushPerDay)
    .map((c) => ({ at: c.start, title: c.title, type: c.type }));
}

/** 앱이 열려 있는 동안 시간이 되면 알림을 띄워요. 정리 함수를 돌려줘요. */
export function scheduleInApp(notifications) {
  const timers = notifications
    .map((n) => ({ n, wait: n.at - Date.now() }))
    .filter(({ wait }) => wait > 0 && wait < 24 * 3600000)
    .map(({ n, wait }) => setTimeout(() => {
      if ('Notification' in window && Notification.permission === 'granted') new Notification('쉼표', { body: n.title });
    }, wait));
  return () => timers.forEach(clearTimeout);
}
