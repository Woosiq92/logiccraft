import { products } from '../src/data/products.js';

// 앱 소개 페이지와 실행 주소가 다른 경우에도 같은 카드 키를 사용한다.
export const shareRoutes = {
  ...Object.fromEntries(products.filter(p => p.slug && p.icon).map(p => [`/apps/${p.slug}/`, p.icon])),
  '/apps/wonder/': 'wonder',
  '/apps/build/': 'build',
  '/apps/semiconductor-lab/': 'semiconductor-lab',
  '/apps/documentary-score-club/': 'documentary-score-club',

  '/moon/': 'moon',
  '/jeju/': 'jeju',
  '/dimension-ladder/': 'dimension-ladder',
  '/escape-lab/': 'escape-lab',
  '/firstmix/': 'firstmix',
  '/flaw-hunt/': 'flaw-hunt',
  '/goalcast/': 'goalcast',
  '/korean-unlocked/': 'korean-unlocked',
  '/korean-unlocked/try/': 'korean-unlocked',
  '/matrixiq-test/': 'matrixiq-test',
  '/nanje-dogam/': 'nanje-dogam',
  '/prompt-dojo/': 'prompt-dojo',
  '/rocket-lab/': 'rocket-lab',
  '/s/': 'study-set',
  '/apps/haenaegi/join/': 'haenaegi',
  '/school-os/': 'school-os',
  '/semiconductor-lab/': 'semiconductor-lab',
  '/teen-ai/': 'teen-ai',

  // 가족 로드맵으로 이전한 링크
  '/apps/dadexam/': 'family-roadmap',
  '/apps/wedding-map/': 'family-roadmap',
  '/dadexam/': 'family-roadmap',
  '/wedding-map/': 'family-roadmap',
  '/family-roadmap/': 'family-roadmap',
  '/family-roadmap/dad-exam/': 'family-roadmap',
  '/family-roadmap/wedding/': 'family-roadmap',
};
