# 국어 에이스

에이스 시리즈의 국어 과목 웹앱. 설계: 프로젝트 문서 `korean-ace/docs/`

- 주소: https://eternal-today.github.io/korean-ace/
- 지금 되는 것: 오늘의 한 판, 놀이터(글자 조립·맞춤법 탐정·낱말 뜻·문장 만들기), 공책 받아쓰기, 토론 한 판, 낱말 도감, 부모님 모드
- 이야기·책 퀴즈: 이야기는 `src/data/stories.ts`. 부모님이 찍어 넣은 우리 집 책은 문제만 그 기기에 저장

| 할 일 | 명령 |
|---|---|
| 실행 | `npm run dev` |
| 문제 자료 검사 | `npm test` |
| 타입 검사 | `npm run lint` |
| 빌드 | `npm run build` |

- 문제 자료는 `src/data/themes.ts` 한 곳. 고친 뒤 `npm test`
- 읽어 주는 소리: 기기 음성 또는 저장해 둔 Gemini 목소리 (`src/engine/voice.ts`, 부모님 화면 "소리"에서 묶음으로 맡기고 받음)
- `src/ace/`는 에이스 여섯 저장소가 똑같이 쓰는 공통 파일 (별 지갑, 동기화, 놀이터 횟수). 고치면 여섯 곳에 같이 복사
- 배포: main에 푸시하면 GitHub Pages로 자동 배포
