# 이식 설계서 — 시안 B2 "따뜻한 교실" (2026-12-02)

기준 목업: `_design/mockup-b2-classroom.html` (A·B·C 중 B 채택, 다듬은 판).
메시지는 바꾸지 않는다: "생각하는 힘을 키우는 공간을 만듭니다".

## 사용자 지시
- 제품 목록은 iOS·Android 스토어에서 서비스 중인 앱만 둔다.
  기준 = `products.js`에서 `type==='app'`이고 `ios`나 `play` 링크가 있는 항목.
  2026-12-02 실측: 10개 모두 두 스토어에서 200 응답(가짜 id는 404로 대조함).
- 웹·Mac 도구는 목록(홈·/apps)에서만 뺀다. `/apps/<slug>/` 착지 페이지와 `public/` 웹앱은 지우지 않는다. 공유 링크와 OG가 걸려 있어서다.

## 역할 분담
- 목업에서 가져오는 것: 색·모서리·그림자 토큰, 헤더의 알약형 메뉴, 홈 섹션 구성(히어로 장면 카드·여정 5단계·캠퍼스 카드·제품 그리드·영상과 책 띠), 푸터 모양.
- 현재 코드에서 지키는 것: Layout의 SEO·JSON-LD·OG, `products.js` 단일 소스, 캠퍼스 코드 모달과 그 JS(logicschool.co.kr 해시 전달), `site.js`(헤더·햄버거·reveal), Footer의 사업자 표시(BIZ)와 방문자 수, StoreButtons, 법적 페이지.

## 단계
1. 토큰: `global.css`의 `:root` 색을 크림·웜 잉크로 바꾼다. 법적 페이지가 쓰는 별칭(`--accent`·`--sub`·`--border`·`--bg`)은 이름을 유지한다.
   - 검증: 법적 페이지 하나와 앱 상세 하나를 렌더해 글자 대비와 링크가 보이는지 본다.
2. 헤더·버튼·푸터 CSS: 마크업은 그대로 두고 CSS만 바꾼다(Nav·Footer는 전 페이지 공용).
3. 홈 `index.astro`: 목업 구조로 다시 쓴다. constellation 캔버스는 홈에서 뺀다. 제품 그리드는 products.js에서 필터해 만든다(하드코딩 금지).
4. `/apps`: 목록 필터를 스토어 앱만으로 바꾸고 h1 숫자를 자동으로 센다. page-hero는 어두운 남색 띠에서 크림 톤으로 바꾼다.
5. about·contact·guides: 토큰과 page-hero 변경만 받는지 렌더로 확인한다.

## 검증
- puppeteer-core 실렌더(1440·390, isMobile)로 목업과 산출물을 같은 화면끼리 비교한다. 가로 넘침은 `scrollWidth - clientWidth`로 잰다.
- `npm run build` 통과.

## 회귀 체크리스트
- 법적 페이지(/apps/*/privacy·terms·support·delete-data)가 읽히는가
- 앱 상세 페이지 16개가 깨지지 않는가(각 페이지가 자체 `<style>`로 edu-* 클래스를 갖고 있다)
- 캠퍼스 입장 모달이 열리고, 코드가 logicschool.co.kr/#code= 로 넘어가는가
- 모바일 햄버거 메뉴가 열리는가
- 푸터의 사업자 정보·전화가 남아 있는가(토스 검수 요건)
- 터치 타깃 44px 이상, 본문 대비 4.5:1 이상
