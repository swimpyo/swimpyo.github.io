// 모든 화면 주소를 미리 등록해 둔 표예요.
// 각자 자기 폴더의 파일만 고치면 되고, 이 표는 고치지 않아도 됩니다.
// 주소를 새로 만들어야 하면 PR에 이유를 적고 공통 담당(A)에게 리뷰를 받으세요.
//
// 하단 탭: 오늘 / 주간 / 근무표. 설정은 오늘 탭 오른쪽 위 톱니바퀴로 들어가요.
// tab 이 null 인 화면은 하단 탭을 숨기고, 화면 안의 뒤로·닫기로 나가요.
import today from './today/today.js';
import change from './today/change.js';
import bizTest from './today/biz-test.js';
import plan from './today/plan-sheet.js';
import precheck from './precheck/precheck.js';
import midcheck from './midcheck/midcheck.js';
import shiftend from './shiftend/shiftend.js';
import sleep from './sleep/sleep.js';
import week from './week/week.js';
import correction from './correction/correction.js';
import roster from './roster/roster.js';
import settings from './settings/settings.js';
import demo from './demo/demo.js';
import tools from './settings/tools.js';
import adjust from './adjust/adjust.js';

export const routes = {
  '/today':    { render: today,    tab: 'today' },     // 오늘 탭 (지금 할 일)
  '/shift-change': {render:change, tab:null},
  '/standby': {render:change, tab:null},
  '/biz-test': { render: bizTest,  tab: null },        // 가상 배정 한 건으로 관리자 연동 테스트
  '/plan':     { render: plan,     tab: 'today' },     // 전체 계획 시트
  '/precheck': { render: precheck, tab: null },        // 근무 전 체크 (한 문항씩)
  '/midcheck': { render: midcheck, tab: null },        // 근무 중 체크
  '/shiftend': { render: shiftend, tab: null },        // 근무 종료 → 다음 근무 → 수면 추천
  '/sleep':    { render: sleep,    tab: null },        // 수면 입력 (몇 시에 잤어요?) · ?next=precheck
  '/week':     { render: week,     tab: 'week' },      // 주간 탭: 수면 막대 + 경고 한 줄
  '/correction': { render: correction, tab: null },    // 근태 정정 요청 · ?date=YYYY-MM-DD
  '/roster':   { render: roster,   tab: 'roster' },    // 근무표
  '/settings': { render: settings, tab: null },        // 받을 카드, 알림 (오늘 탭 톱니바퀴)
  '/adjust':   { render: adjust,   tab: null },        // 근무 변동: 입항 지연·작업 연장 → 바로 다시 계산 · ?eta=1
  '/tools':    { render: tools,    tab: null },        // 발표 도구 (오늘 탭, 톱니바퀴 옆 아이콘)
  '/demo':     { render: demo,     tab: null },        // 발표 시연: 잠금화면 + 푸시 (docs/demo-flow.md)
};
export const defaultRoute = '/today';
