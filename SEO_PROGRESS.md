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
| NCS 30편 | 완료 | check-guides 0건, 예제 정답 검산 |
| LEET 30편 | 완료 | check-guides 0건, 예제 정답 검산 |
| 9급 국어 30편 | 완료 | check-guides 0건, 예제 정답 검산 |
| 수능 국어 30편 | 완료 | check-guides 0건, 예제 정답 검산 |
| GSAT 30편 | 완료 | check-guides 0건, 예제 정답 검산 |
| SEO_BASELINE.md 검색 노출 조사 | 완료 | WebSearch 도구(엔진 미상) 기준. 사이트·앱 12개 키워드 모두 미노출 |
| 분석 이벤트(track.js) | 완료(전송 대기) | GA4 계정 없음 → 측정 ID 비어 있으면 외부 전송 없음, 사용자 승인 대기 |
| IndexNow 스크립트 개선 | 완료 | 추가·수정·삭제 감지, script만 바뀐 html 제외, 200·사이트맵 확인, 재시도, 작업 요약. 과거 배포 대조 40개 동일 |
| 학습 페이지 → 칼럼 링크, /guides 허브, 시험 페이지 SoftwareApplication·Breadcrumb | 완료 | 로컬 커밋 e33be12 |
| 빌드·검수·배포·운영 검증 | 완료 | 8ad0ecb main 배포(Actions 3단계 성공). 운영: 칼럼 150+PSAT 30 모두 200, canonical·Article·Breadcrumb 이상 0, 사이트맵 180편 포함, 내부 링크 5,961개 깨짐 0, 크롤러 5종 200 |
| 검색엔진 제출 | 일부 | 구글: 시험 페이지 5개 색인 요청 완료. Bing: 5개 URL 제출 완료. IndexNow 162개 200 접수(8ad0ecb). 구글 사이트맵 재제출, /ncs/guide/ 색인 요청 |

## 메모
- 기존 방문자 카운터(site.js → Railway logiccraft-counter, 일 방문자 수만)는 유지. 소스는 이 맥에 없음.
- 감사 결과 description/canonical/h1 누락은 public/ 정적 부속 앱(escape-lab, firstmix 등)뿐. 손대지 않음.
- 다른 세션 커밋 885d1da(풀이 노트 /<시험>/guide/lesson-1~6/)와 합쳤다. 칼럼 주소와 겹치지 않음. 무료 훈련 시작·완료는 그쪽 session.js 의 study_event 를 track.js 가 받아 기록(그쪽 파일 수정 없음).
- 매트릭스 인적성: /apps/matrixiq 페이지 "모든 기능 무료"와 스토어 등록정보(모의고사 1회 뒤 유료)가 다름 → 사용자 결정 필요. 칼럼 CTA 문구는 "유형 훈련과 진단은 무료"로 맞춤.
- 남은 일: 네이버 서치어드바이저(사용자), GA4 연결 여부(사용자 승인), (12-21 오후 완료: 칼럼 150편 별도 에이전트 고쳐쓰기, 135편 수정, 숫자·정답·표·링크 기계 대조 이상 0, 커밋 99fe203)
- 12-21 GA4 연결: 기존 계정 Default Account for Firebase(352937414)에 새 속성 "LogicCraft 웹사이트"(571177947), 웹 스트림 logiccraft.co.kr, 측정 ID G-HBGF505VLT. public/track.js 에서 광고 개인 맞춤·Google 신호 끔(npa=1 확인). 운영 사이트에서 page_view·guide_view 전송 204 확인, 실시간 1명 확인. 보관: 이벤트 2개월·사용자 14개월(기본값 유지).
- 웹사이트 개인정보 처리방침 /privacy/ 새로 만들고 푸터에 "개인정보" 링크 추가.
- 12-21 개선 2차: 스토어 링크 출처 표시(track.js, Apple ct=web-<시험>-<페이지>-<유입>, Play referrer utm), GA4–서치콘솔 연결, 시험 간 링크 38개, GSAT 칼럼 31~40 추가(커밋 72468ad, IndexNow 50개 200). GA4 핵심 이벤트(app_store_click·google_play_click)는 이벤트가 GA 목록에 뜨는 데 최대 24시간이라 다음에 별표로 지정해야 함. PSAT 이전은 보류: 옛 칼럼이 200자 안팎이고 /psat/ 는 다른 세션이 [exam].astro 로 관리 중 → 사용자 결정 대기.
- 12-21 PSAT 칼럼 이전 완료(가안): 새 칼럼 30편 /psat/guide/<slug>/(편당 2천여 자, 예제 검산, 별도 에이전트 고쳐쓰기, 원본 대조 이상 0), 옛 /psat/guide-NN.html 은 리디렉트 문서(대응표 docs/psat-guide-redirects.md), 사이트맵에서 옛 주소 제거, /psat/ 칼럼 목록·"칼럼 모아보기" 링크를 새 주소로. 시험 메타는 exams.mjs 의 guideExams(exams 자체는 그대로라 [exam].astro 의 /psat/ 생성과 충돌 없음). IndexNow 203개 200(커밋 0804e53). 구글 색인 요청은 일일 할당량 초과 → 내일 /psat/guide/ 요청할 것.
- 12-22 GA4 주요 이벤트 지정: app_store_click, google_play_click(속성 571177947). /psat/guide/ 는 하룻밤 사이 구글 색인 완료(요청 불필요).
