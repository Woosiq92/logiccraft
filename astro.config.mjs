// @ts-check
import { shareCards } from './scripts/share-meta.mjs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import {gitDate, pageFile} from './src/lib/gitDate.mjs';

// Custom domain at root → no `base` needed.
export default defineConfig({
  site: 'https://logiccraft.co.kr',
  // 가족 로드맵으로 합친 옛 주소. /dadexam/ 과 /wedding-map/ 은 public 정적 폴더라 거기 넘김 페이지를 둔다.
  redirects: {
    '/apps/dadexam': '/apps/family-roadmap',
    '/apps/wedding-map': '/apps/family-roadmap',
  },
  // public/ 아래 정적 sub-app은 Astro가 스캔하지 않으므로 sitemap에 수동 등록
  integrations: [shareCards, sitemap({
    filter: (page) => !page.startsWith('https://logiccraft.co.kr/robotrail/'),   // 앱 공유 링크용 중간 페이지
    customPages: [
      'https://logiccraft.co.kr/prompt-dojo/',
      'https://logiccraft.co.kr/goalcast/',
      'https://logiccraft.co.kr/rocket-lab/',
      'https://logiccraft.co.kr/semiconductor-lab/',
      'https://logiccraft.co.kr/school-os/',
      'https://logiccraft.co.kr/matrixiq-test/',
      'https://logiccraft.co.kr/escape-lab/',
    ],
    // lastmod = 그 페이지 원본 파일의 마지막 커밋 시각. 원본을 못 찾는 주소(정적 sub-app 등)는 넣지 않는다.
    serialize(item) {
      const file = pageFile(new URL(item.url).pathname);
      const date = file && gitDate(file);
      if (date) item.lastmod = date;
      return item;
    },
  })],
});
