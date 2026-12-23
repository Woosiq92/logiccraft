import { products } from '../src/data/products.js';
import { shareCopy } from './share-copy.mjs';

const names = {
  ...Object.fromEntries(products.filter(p => p.icon).map(p => [p.icon, p.name])),
  haenaegi: '해내기', 'study-set':'슥터디', dadexam:'아빠자격시험', 'wedding-map':'웨딩맵',
  wonder: 'Synergeion Wonder', build: 'Synergeion Build',
  'imyong-interview': '교논 트레이너 · 임용 면접',
  'documentary-score-club': 'Documentary Score Club',
  jeju: '제주 동네 병원 지도', 'dimension-ladder': '차원 사다리',
  'korean-unlocked': 'Korean Unlocked', 'semiconductor-lab': '반도체 실험실',
  'rocket-lab': '한국형 로켓 입문', 'prompt-dojo': '프롬프트 도장',
  'nanje-dogam': '난제도감', 'escape-lab': '수학·과학 방탈출',
  'flaw-hunt': '데이터 결함 사냥', 'matrixiq-test': '매트릭스 · 오늘의 도전',
};
export function cardData(key) {
  const name = names[key];
  if (!name || !shareCopy[key]) throw Error('Missing share data: ' + key);
  const [first, second, description] = shareCopy[key];
  return { name, first, second, description, alt: name + ' · ' + first + ' ' + second };
}
