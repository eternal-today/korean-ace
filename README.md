# 국어 에이스

에이스 시리즈의 국어 과목 웹앱. 설계: 프로젝트 문서 `korean-ace/docs/`

- 주소: https://eternal-today.github.io/korean-ace/
- 지금 되는 것: 오늘의 한 판, 놀이터(글자 조립·맞춤법 탐정·낱말 뜻·문장 만들기), 낱말 도감, 부모님 모드
- 아직: 이야기·책 퀴즈, 공책 받아쓰기, 토론, 에이스 홈 별·동기화 연결 (국어 별은 이 앱 안에서만 셈)

| 할 일 | 명령 |
|---|---|
| 실행 | `npm run dev` |
| 문제 자료 검사 | `npm test` |
| 타입 검사 | `npm run lint` |
| 빌드 | `npm run build` |

- 문제 자료는 `src/data/themes.ts` 한 곳. 고친 뒤 `npm test`
- `src/ace/`는 에이스 공통 파일. 지금은 `links.ts`, `SaveBar.tsx`만 그대로 가져옴
- 배포: main에 푸시하면 GitHub Pages로 자동 배포
