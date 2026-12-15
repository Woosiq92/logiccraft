/* 난제도감 — 색인 코퍼스 (기계 수집 + 사람 판정)
 *
 * 정독 코퍼스(problems.js)와 층이 다르다. 여기에는 해설을 쓰지 않는다.
 * 제목·분야·출처 링크뿐이며, 앱은 이 항목을 열 때 "해설 없음"을 정직하게 표시한다.
 * 정독으로 승격하면 여기서 지운다(같은 문제가 두 층에 동시에 있으면 tests/data.test.js 가 막는다).
 *
 * 갱신: node scripts/fetch-sources.mjs → 후보 diff 출력 → 사람이 판정해 이 파일에 반영.
 * 스크레이퍼가 이 파일을 직접 덮어쓰지 않는다(오보 방지).
 * generated: seed / 검토일 2026-07-31 / 2026-08-28 승격 35건 제거(정독 120편 완성).
 * 남은 3건은 기존 편들과의 관계가 얇아 승격을 보류했다. 색인 보충은 fetch-sources 재실행 후 사람 판정으로.
 */
window.INDEX_CORPUS = [
  // 해석·미분방정식
  { id: 'x_lieb',        ko: '리브–씨링 상수 문제',        en: 'Lieb–Thirring constant', field: 'ana' },
  { id: 'x_arnold',      ko: '아널드 확산',              en: 'Arnold diffusion', field: 'ana' },
  // 논리·집합
  { id: 'x_regularity',  ko: '규칙성 성질과 결정성',       en: 'Regularity properties and determinacy', field: 'logic' },
];
