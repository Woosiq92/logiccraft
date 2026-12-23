import { products } from '../src/data/products.js';

// 스토어에 출시한 모바일 앱의 소개 페이지만 변경한다.
export const shareRoutes = {
  ...Object.fromEntries(products.filter(p => p.type === 'app' && p.slug && (p.ios || p.play))
    .map(p => [`/apps/${p.slug}/`, p.icon])),
  '/apps/wonder/': 'wonder',
  '/apps/build/': 'build',
};
