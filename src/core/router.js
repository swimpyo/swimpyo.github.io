// 해시 주소(#today)로 화면을 바꾸는 아주 작은 라우터. 담당: A
import { defaultRoute } from '../screens/routes.js';

let current = null;

/** 다른 화면으로 이동. 예: go('/precheck') → 주소는 #precheck
 *  값을 넘길 땐 go('/sleep?next=precheck') 처럼 붙이고, 받는 화면에서 query() 로 읽어요. */
export function go(path) {
  location.hash = '#' + path.replace(/^\//, '');
}

/** 주소 뒤에 붙은 값. #sleep?next=precheck → { next: 'precheck' } */
export function query() {
  const i = location.hash.indexOf('?');
  return i < 0 ? {} : Object.fromEntries(new URLSearchParams(location.hash.slice(i + 1)));
}

/** 퍼널을 닫을 때 돌아갈 곳. 시연 모드(#xxx?from=demo)에서 열었으면 시연 화면으로 돌아가요. */
export function homePath() {
  return query().from === 'demo' ? '/demo' : '/today';
}

export function startRouter(routes, root, onChange) {
  const show = () => {
    const path = '/' + location.hash.replace(/^#\/?/, '').split('?')[0];
    const key = path === '/' ? defaultRoute : path;
    const route = routes[key] || routes[defaultRoute];
    if (current && typeof current.cleanup === 'function') current.cleanup();
    document.querySelectorAll('.sheet-backdrop').forEach((el) => el.remove()); // 열려 있던 시트 닫기
    root.innerHTML = '';
    root.scrollTop = 0;
    // 각 화면은 render(root) 를 갖고, 필요하면 정리 함수를 돌려줘요.
    const cleanup = route.render(root);
    current = { cleanup };
    onChange({ path: key, ...route });
  };
  window.addEventListener('hashchange', show);
  const refresh = () => {
    if (['', '#today', '#week', '#settings', '#roster'].includes(location.hash.split('?')[0])
        && !document.querySelector('.rs.editing, .sheet-backdrop')) show();
  };
  window.addEventListener('confirmed-change', refresh);
  window.addEventListener('storage', e => { if (e.key === 'swimpyo.confirmed.v1') refresh(); });
  show();
}
