# 공동개발 가이드

팀원 모두가 처음에 한 번 읽어 주세요. 15분이면 읽을 수 있어요.

---

## 0. 한눈에 보기

- **폴더 = 담당.** 각자 자기 폴더만 고쳐요. 그러면 동시에 작업해도 충돌이 거의 안 나요.
- **main은 항상 돌아가는 상태.** main에 직접 올리지 않고, 브랜치에서 작업한 뒤 PR로 합쳐요.
- **작게, 자주.** PR 하나에 화면 하나. 하루에 여러 번 합쳐요.
- **공통 파일은 A가 관리.** `src/core/`, `src/ui/`, `routes.js`, `index.html`을 바꿔야 하면 이슈로 요청해요.
- **Claude도 같은 규칙.** 저장소의 `CLAUDE.md`를 Claude가 읽고 따라요. 시작할 때 내 역할을 꼭 알려 줘요.

---

## 1. 역할 나누기

| 역할 | 맡는 것 | 폴더 | 이런 사람에게 |
|---|---|---|---|
| **A 공통** | 저장, 시간 계산, 판정 규칙, 계획 계산, 디자인 부품, PR 최종 확인 | `src/core/`, `src/ui/`, `src/data/`, `routes.js`, `index.html` | Git과 JavaScript가 가장 익숙한 사람 (팀장 겸) |
| **B 체크** | 근무 전 체크(본보기 완성), 근무 중 체크, 반응속도 테스트, 수면 입력 | `screens/precheck/`, `screens/midcheck/`, `screens/sleep/` | 화면 흐름 만들기를 좋아하는 사람 |
| **C 오늘·설정** | 오늘 탭 카드, 전체 계획, 설정, 알림 | `screens/today/`, `screens/settings/`, `core/notify.js` | 디자인 감각이 있는 사람 |
| **D 근무표·종료** | 근무표 달력, 근무 종료 흐름, 근태 정정 요청 | `screens/roster/`, `screens/shiftend/`, `screens/correction/` | 날짜·시간 다루기를 꼼꼼히 하는 사람 |
| **E 주간·관리자** | 주간 탭(수면 막대 + 경고), 회사 현황판 데모, 발표 자료 | `screens/week/`, `admin/` | 5명일 때 |

**3명이면:** A + B, C + D로 묶어요. 근무 중 체크는 B가 계속 맡아요.
**모두 함께:** `docs/`, 발표 자료, 마지막 통합 테스트.

---

## 2. 처음 한 번만: 저장소 만들기 (A가 해요)

1. GitHub에서 새 저장소 만들기 (예: `condition-coach`, Private 권장)
2. 받은 폴더를 올리기
   ```bash
   cd condition-coach
   git init
   git add .
   git commit -m "[A] 프로젝트 시작"
   git branch -M main
   git remote add origin https://github.com/<A의아이디>/condition-coach.git
   git push -u origin main
   ```
3. **팀원 초대**: Settings → Collaborators → Add people
4. **main 보호 규칙** (실수로 main에 바로 올리는 걸 막아요): Settings → Branches → Add rule
   - Branch name pattern: `main`
   - ✅ Require a pull request before merging
   - ✅ Require approvals: 1
5. **담당자 자동 지정**: `.github/CODEOWNERS` 파일에서 `#`을 지우고 팀원 아이디로 바꾸기
6. **이슈 만들기**: 각 폴더 `README.md`의 "완료 기준"을 이슈로 하나씩 등록하고 담당자 지정
7. (선택) **GitHub Pages로 데모 주소 만들기**: Settings → Pages → Branch: `main` / `(root)` → 저장. 몇 분 뒤 `https://<아이디>.github.io/condition-coach/`에서 폰으로 바로 열려요. 발표 데모에 좋아요.

---

## 3. 처음 한 번만: 내 컴퓨터 준비 (모두)

```bash
git clone https://github.com/<A의아이디>/condition-coach.git
cd condition-coach
python3 -m http.server 8000
```
브라우저에서 `http://localhost:8000`을 열고, 개발자 도구(F12)의 휴대폰 모양 버튼으로 모바일 화면을 켜요.
"오늘" 탭에서 **시작하기**를 눌러 근무 전 체크가 끝까지 되는지 확인하면 준비 끝이에요.

VS Code를 쓴다면 추천 확장(Live Server, EditorConfig)을 설치해 주세요. 들여쓰기가 모두 같아져서 쓸데없는 충돌이 줄어요.

---

## 4. 매번: 작업 한 바퀴

```bash
# 1) 최신 main 받기
git switch main
git pull

# 2) 내 브랜치 만들기  (역할/짧은-설명)
git switch -c b/midcheck-reaction

# 3) 작업하고 브라우저에서 확인

# 4) 저장하기
git add src/screens/midcheck
git commit -m "[B] 근무 중 체크 반응속도 테스트 추가"

# 5) 올리기
git push -u origin b/midcheck-reaction
```
6. GitHub에 뜨는 **Compare & pull request** 버튼 → 템플릿 체크리스트 채우기 → 리뷰어 1명
7. 리뷰어가 승인하면 **Squash and merge** → **Delete branch**
8. 다음 작업은 다시 1)부터

### 다른 사람 작업이 main에 합쳐졌을 때
```bash
git switch main && git pull
git switch 내-브랜치
git merge main
```

### 리뷰할 때 보는 것 (5분이면 충분)
- 자기 폴더만 고쳤나요?
- 브랜치를 받아서 직접 눌러 봤을 때 동작하나요? (`git fetch && git switch 브랜치이름`)
- 한 화면 한 문항, 결과는 색 하나 + 한 줄인가요?

---

## 5. Claude와 같이 개발하기

이 저장소의 `CLAUDE.md`에 규칙이 적혀 있어요. Claude Code는 저장소 폴더에서 실행하면 이 파일을 자동으로 읽어요. claude.ai 채팅에서 쓸 때는 `CLAUDE.md`, 내 폴더의 `README.md`, `precheck.js`를 같이 붙여 넣어 주세요.

### 시작할 때 이렇게 말해요 (복사해서 쓰세요)
```
나는 B 역할이야. src/screens/midcheck/ 폴더만 고칠 수 있어.
CLAUDE.md 규칙을 지켜 줘.
src/screens/midcheck/README.md 의 완료 기준대로
2단계 반응속도 테스트를 reaction.js 에 만들어 줘.
precheck.js 를 본보기로 따라 해 줘.
끝나면 무엇을 바꿨는지, 어떻게 확인하면 되는지 알려 줘.
```

### 잘 쓰는 법
- **한 번에 하나.** "근무 중 체크 전부 만들어 줘"보다 "2단계 반응속도만"이 결과가 좋아요.
- **눈으로 확인한 뒤 커밋.** Claude가 끝났다고 해도 브라우저에서 직접 눌러 봐요.
- **`git diff`로 바뀐 파일 확인.** 내 폴더 밖 파일이 바뀌었다면 되돌려요: `git restore 파일경로`
- **공통 함수가 필요하다고 하면** 그 설명을 그대로 복사해서 "공통 파일 변경 요청" 이슈로 올려요.
- **Claude끼리 충돌하지 않게.** 두 사람이 같은 파일을 Claude에게 동시에 맡기지 않아요.

---

## 6. 주의할 점

### 충돌이 잘 나는 곳
| 파일 | 왜 | 어떻게 |
|---|---|---|
| `src/core/*`, `src/ui/*` | 모두가 씀 | A만 고침. 바꿀 땐 팀 채팅에 미리 알리기 |
| `routes.js` | 주소표 | 이미 다 등록됨. 손대지 않기 |
| `components.css` | 공통 스타일 | 내 화면 전용 스타일은 내 폴더 `*.css` + `loadStyle()` |
| `README.md` 진행 상황 표 | 여럿이 체크 | A가 하루 끝에 한 번에 갱신 |

### 데이터 약속 바꾸기
`docs/data-contract.md`의 모양(필드 이름, 함수 인자)을 바꾸면 **다른 사람 화면이 조용히 깨져요.** 꼭 이슈 → 합의 → A가 한 번에 고치기 → 모두 `git pull`.

### 작게 합치기
- PR 하나 300줄 이하, 화면 하나.
- 하루 넘게 혼자 들고 있지 않기. 미완성이면 "만드는 중" 문구를 남기고라도 합쳐요(앱이 안 깨지는 선에서).

### 하면 안 되는 것
- `git push --force` (특히 main)
- 다른 사람 브랜치에 커밋
- 비밀번호·API 키·`.env` 올리기
- **실제 사람의 이름, 건강·수면 정보, 회사 내부 근무표**를 샘플 데이터에 넣기 → 지어낸 데이터만
- 다른 앱 캡처 이미지, 그림, 로고, 이름을 앱에 넣기 → 흐름만 참고
- 마지막 1시간에 새 기능 넣기 (아래 일정 참고)

### 건강 관련 문구
진단처럼 들리는 말은 쓰지 않고, 면책 문구를 꼭 넣어요 (`docs/wording.md`).

---

## 7. 충돌이 났을 때

```bash
git switch main && git pull
git switch 내-브랜치
git merge main
# CONFLICT 라고 나온 파일을 열면 이런 표시가 있어요
#   <<<<<<< HEAD        (내 것)
#   =======
#   >>>>>>> main        (main 것)
# 둘 중 맞는 것을 남기고 표시 세 줄을 지운 뒤:
git add 그파일
git commit
git push
```
모르겠으면 **혼자 고치지 말고 A를 불러요.** 내 폴더 밖 파일에서 충돌이 났다면 거의 항상 규칙을 어긴 거라, A와 같이 보는 게 빨라요.

---

## 8. 해커톤 일정 예시

| 시간 | 할 일 | 누가 |
|---|---|---|
| 시작 30분 | 이 가이드 읽기, 역할 정하기, 저장소 받기, 근무 전 체크 눌러 보기 | 모두 |
| ~ 전체의 50% | 각자 폴더 작업, 작게 자주 PR | 각자 |
| 중간 점검 (10분) | main을 받아 처음부터 끝까지 같이 눌러 보기 | 모두 |
| ~ 전체의 80% | 남은 기능, 문구 다듬기, 발표 데모 시나리오 | 각자 + E |
| **마지막 1시간** | **기능 동결.** 버그 고치기와 발표 연습만. 새 기능 금지 | 모두 |
| 발표 전 | GitHub Pages 주소로 폰에서 최종 확인, 샘플 데이터 다시 넣기 | A |

---

## 9. 체크리스트

**첫날**
- [ ] 저장소 접근 권한 받음
- [ ] `python3 -m http.server`로 앱이 열림
- [ ] 내 역할과 폴더를 앎
- [ ] 내 폴더 `README.md`의 완료 기준을 읽음

**PR 올리기 전**
- [ ] main 최신 내용을 합쳤음
- [ ] 내 폴더만 바뀜 (`git diff --stat main`)
- [ ] 처음부터 끝까지 직접 눌러 봄, 콘솔 오류 0개
- [ ] 390px 모바일 크기에서 확인

**발표 전**
- [ ] 모든 화면이 이어짐: 오늘 탭 → 근무 전 체크 → 근무 중 체크 → 근무 종료 → 오늘 계획
- [ ] 면책 문구와 공유 범위 문구가 들어감
- [ ] 판정 기준 출처를 `data-contract.md`에 달았음
