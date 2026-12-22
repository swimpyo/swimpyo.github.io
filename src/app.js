// 앱 시작점. 공통 담당(A)만 고칩니다.
// 새 화면은 src/screens/routes.js 에 이미 등록돼 있어요. 여기는 손대지 않아도 됩니다.
import { startRouter } from './core/router.js';
import { routes } from './screens/routes.js';
import { renderTabbar } from './ui/tabbar.js';
import { ensureSeed } from './data/sample.js';
import { listenForDuty } from './core/confirmed.js';

ensureSeed();
listenForDuty();
startRouter(routes, document.getElementById('app'), (route) => {
  renderTabbar(document.getElementById('tabbar'), route);
});
