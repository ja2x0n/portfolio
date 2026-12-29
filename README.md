<div align="center">

<br>

<img src="app/icon.png" alt="Heo Jae Won Portfolio" width="128">

<br>
<br>

<h1>Portfolio</h1>

**실생활의 불편함을 직접 찾고, 설계부터 배포까지 서비스로 풀어냅니다**

Software Engineer 허재원의 개인 포트폴리오 사이트입니다.<br>
Next.js 16 정적 사이트로 제작했으며, 한국어·영어·일본어와 라이트·다크 모드를 지원합니다.

[**포트폴리오 바로가기**](https://ja2x0n.github.io/portfolio/) · [한국어](https://ja2x0n.github.io/portfolio/ko/) · [English](https://ja2x0n.github.io/portfolio/en/) · [日本語](https://ja2x0n.github.io/portfolio/ja/)

<img src="docs/images/hero.jpg" alt="Portfolio 히어로 화면" width="800">

</div>

## 소개

- `Home → About → Values → Tech Stack → Projects → Experience → Contact` 흐름으로 구성했습니다.
- 한국어·영어·일본어(`/ko`, `/en`, `/ja`)와 라이트·다크 모드를 지원합니다.
- 히어로의 WebGL 유체 캐릭터와 풀 시트 기반 프로젝트 상세 전환 인터랙션을 제공합니다.
- FocusOn, CapTeam, 한잔해 3개 대표 프로젝트의 문제 정의·해결 방향·트러블슈팅·AI 검증 과정을 정리했습니다.

## 기술 스택

| 구분        | 기술                                             |
| ----------- | ------------------------------------------------ |
| 코어        | Next.js 16 (App Router), React 19, TypeScript    |
| 스타일      | CSS Modules, CSS Variables (`styles/tokens.css`) |
| 다국어·테마 | next-intl, next-themes                           |
| 모션·그래픽 | motion, Lenis, WebGL Shader                      |
| 테스트·배포 | Playwright (E2E), GitHub Pages, GitHub Actions   |

## 실행

```bash
npm install
npm run dev
```

개발 서버 주소는 `http://localhost:3000/portfolio/ko/`입니다.

| 명령                | 설명                           |
| ------------------- | ------------------------------ |
| `npm run dev`       | 개발 서버 실행                 |
| `npm run build`     | 정적 export 운영 빌드 (`out/`) |
| `npm run lint`      | ESLint 검사                    |
| `npm run typecheck` | TypeScript 타입 검사           |
| `npm run test:e2e`  | 운영 빌드 기준 Playwright E2E  |

## 구조

```text
app/[locale]/   페이지와 레이아웃 (홈, 프로젝트 상세)
components/     공용 UI, 모션, 히어로·섹션 컴포넌트
content/        프로젝트·경력·기술·링크 데이터
messages/       한국어·영어·일본어 문구
i18n/           next-intl 라우팅 설정
styles/         디자인 토큰, 전역 스타일
fonts/          로컬 웹폰트와 라이선스
e2e/            Playwright 테스트 및 정적 서버
public/         이미지, 로고
```
