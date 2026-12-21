# SEO·칼럼 확장 진행 기록

작업 브랜치: `seo/columns-1221` (worktree `/Users/woosik/logiccraft-site-seo`, origin/main 2a5fd45 에서 시작)
컨텍스트가 바뀌면 이 파일과 `docs/guide-writing.md` 를 먼저 읽고 이어서 한다.

## 이미 끝난 것 (2026-12-21 오전)
- 구글 서치콘솔: 도메인 속성 sc-domain:logiccraft.co.kr(DNS 인증) 이미 있음. sitemap-index.xml 재제출. /psat/, /psat/guide-01.html 색인 요청, 홈 재크롤링 요청.
- Bing: https://logiccraft.co.kr/ 등록, public/BingSiteAuth.xml 로 인증(커밋 2a5fd45). 사이트맵 제출, URL 32개 제출(/psat/, 칼럼 30, 홈).
- 네이버 서치어드바이저: 크롬 확장에서 접근 차단 → 사용자 직접.
- IndexNow: 다른 세션이 키 f13532fa43c0c277ca07146dacb57556 + scripts/notify-study.mjs 배포, 40개 202.

## 이번 작업 단계
| 단계 | 상태 | 메모 |
|---|---|---|
| 칼럼 인프라(content collection, /[exam]/guide/, 목록·검색·필터·목차·이전/다음·관련 글) | 완료 | src/content.config.ts, src/pages/[exam]/guide/, src/data/exams.mjs |
| 집필 지침·검사기 | 완료 | docs/guide-writing.md, scripts/check-guides.mjs, 기준본 ncs/math-speed.md |
| NCS 30편 | 진행 중 | 에이전트 집필 |
| LEET 30편 | 진행 중 | 에이전트 집필 |
| 9급 국어 30편 | 진행 중 | 에이전트 집필 |
| 수능 국어 30편 | 진행 중 | 에이전트 집필 |
| GSAT 30편 | 진행 중 | 에이전트 집필 |
| SEO_BASELINE.md 검색 노출 조사 | 완료 | WebSearch 도구(엔진 미상) 기준. 사이트·앱 12개 키워드 모두 미노출 |
| 분석 이벤트(track.js) | 완료(전송 대기) | GA4 계정 없음 → 측정 ID 비어 있으면 외부 전송 없음, 사용자 승인 대기 |
| IndexNow 스크립트 개선 | 완료 | 추가·수정·삭제 감지, script만 바뀐 html 제외, 200·사이트맵 확인, 재시도, 작업 요약. 과거 배포 대조 40개 동일 |
| 학습 페이지 → 칼럼 링크, /guides 허브, 시험 페이지 SoftwareApplication·Breadcrumb | 완료 | 로컬 커밋 e33be12 |
| 빌드·검수·배포·운영 검증 | 대기 | |
| 검색엔진 제출 | 일부 | 구글: 시험 페이지 5개 색인 요청 완료. Bing: 5개 URL 제출 완료. 칼럼 150편은 배포 후 IndexNow 자동 |

## 메모
- 기존 방문자 카운터(site.js → Railway logiccraft-counter, 일 방문자 수만)는 유지. 소스는 이 맥에 없음.
- 감사 결과 description/canonical/h1 누락은 public/ 정적 부속 앱(escape-lab, firstmix 등)뿐. 손대지 않음.
