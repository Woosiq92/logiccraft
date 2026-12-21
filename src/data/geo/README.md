# 앱별 GEO 내용 (src/data/geo/<slug>.json)

설계: ../../../docs/GEO_DESIGN.md (4B). 페이지 렌더는 나중에 한 컴포넌트가 이 파일을 읽어 붙인다.

{
  "slug": "psattriage",
  "definition": "데일리 PSAT은 7급·5급 공무원 PSAT 수험생이 ... 하도록 돕는 iOS·Android 앱이다.",  // 한 문장, AI가 그대로 떼어 갈 정의문
  "facts": [ { "label": "대상", "value": "...", "source": "출처(파일 경로나 URL)" } ],      // 5~8줄: 대상·플랫폼·가격·분량·업데이트·만든 곳
  "scenes": [ { "title": "...", "body": "상황 → 앱에서 하는 일 → 결과, 2~3문장" } ],          // 3개
  "differs": [ "다른 방법과 다른 점, 사실 문장" ],                                            // 2~4개, 남의 앱 이름 깎기 금지
  "faqs": [ { "q": "...", "a": "결론 먼저, 2~4문장" } ],                                       // 5~8개, docs/geo-queries.csv 질문 포함
  "citations": [ { "title": "공식 자료 이름", "url": "https://..." } ],                        // 시험 공고·기관 자료 등 1개 이상(가능하면)
  "hold": "있으면 렌더 안 함(이유)",
  "notes": "검수 메모: 확인 못 한 숫자, 바꾼 이유 (렌더 안 됨)"
}
