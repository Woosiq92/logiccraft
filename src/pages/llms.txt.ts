// /llms.txt — AI 검색이 읽기 쉬운 회사·앱 목록. products.js 에서 빌드 때 만든다(손으로 고치지 않는다).
import {products} from '../data/products.js';

const site = 'https://logiccraft.co.kr';
const pages = new Set(Object.keys(import.meta.glob('./apps/*/index.astro')).map((f) => f.split('/')[2]));
const urlOf = (p) => (p.slug && pages.has(p.slug) ? `${site}/apps/${p.slug}/` : p.web ? new URL(p.web, site).href : null);
const line = (p) => `- ${p.name} — ${p.chip} — ${p.desc.replace(/\s+/g, ' ')} — ${urlOf(p) || '(주소 없음)'}`;
const listed = products.filter((p) => p.section === 'edu' || p.section === 'daily');

export function GET() {
  const body = [
    '# 로직크래프트 (LogicCraft)',
    '',
    '> 로직크래프트(LogicCraft)는 사고력·판단력을 키우는 앱과 학습 플랫폼을 만드는 회사입니다.',
    '',
    `- 홈페이지: ${site}/`,
    `- 앱 목록: ${site}/apps/`,
    '- YouTube 채널(미래배움공간 시너지언): https://www.youtube.com/channel/UCL1rZt_QpZnwPask8twaUDg',
    '',
    '## 교육',
    ...listed.filter((p) => p.section === 'edu').map(line),
    '',
    '## 일상',
    ...listed.filter((p) => p.section === 'daily').map(line),
    '',
  ].join('\n');
  return new Response(body, {headers: {'Content-Type': 'text/plain; charset=utf-8'}});
}
