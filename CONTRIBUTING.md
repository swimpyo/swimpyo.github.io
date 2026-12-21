# 기여 규칙 요약

자세한 설명은 [docs/collaboration-guide.md](docs/collaboration-guide.md)에 있어요. 여기는 한 장 요약이에요.

## 브랜치
- `main`: 항상 실행되는 상태. **직접 push 금지**, PR로만 합쳐요.
- 작업 브랜치 이름: `역할/짧은-설명`
  - 예: `b/midcheck-reaction`, `d/roster-calendar`, `a/plan-nap-rule`, `docs/guide-fix`

## 커밋 메시지
`[역할] 무엇을 했는지` 한 줄. 해요체 대신 짧은 명사형도 괜찮아요.
```
[B] 근무 중 체크 반응속도 테스트 추가
[D] 근무표 달력에서 OFF 입력 처리
[A] 낮잠 추천 시각 계산 수정
```

## PR
1. 작업 전: `git switch main && git pull`
2. 브랜치 만들고 작업 → 커밋 → `git push -u origin 브랜치이름`
3. GitHub에서 PR 열기 → 템플릿 체크리스트 채우기 → 리뷰어 1명 지정
4. 리뷰 승인 후 **Squash and merge** → 브랜치 삭제
5. 다른 사람이 합쳐지면 각자 `git switch main && git pull` 후 자기 브랜치에 `git merge main`

## 꼭 지킬 것
- 자기 담당 폴더만 고치기 (표는 CLAUDE.md)
- 공통 파일(`src/core/`, `src/ui/`, `routes.js`, `index.html`)을 바꿔야 하면 이슈 먼저
- PR 하나에 화면 하나, 300줄 이하 권장
- 합치기 전에 브라우저에서 직접 눌러 보고 콘솔 오류 0개
