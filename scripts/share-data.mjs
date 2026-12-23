import { products } from '../src/data/products.js';
import { shareCopy } from './share-copy.mjs';

const names = {
  ...Object.fromEntries(products.filter(p => p.icon).map(p => [p.icon, p.name])),
  wonder: 'Synergeion Wonder', build: 'Synergeion Build',
  'imyong-interview': '교논 트레이너 · 임용 면접',
};
export function cardData(key) {
  const name = names[key];
  if (!name || !shareCopy[key]) throw Error('Missing share data: ' + key);
  const [first, second, description] = shareCopy[key];
  return { name, first, second, description, alt: name + ' · ' + first + ' ' + second };
}
