import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { shareRoutes } from './share-routes.mjs';
import { cardData } from './share-data.mjs';

for (const slug of readdirSync('src/pages/apps')) {
  if (existsSync('src/pages/apps/'+slug+'/index.astro')) assert.ok(shareRoutes['/apps/'+slug+'/'],slug);
}
for (const [route,key] of Object.entries(shareRoutes)) {
  const source = readFileSync('dist'+route+'index.html','utf8');
  const head = source.split('</head>')[0];
  const meta = name => {
    const matches = [...head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/gi)].filter(m=>m[1]===name);
    assert.equal(matches.length,1,route+' '+name);
    return matches[0][2];
  };
  assert.equal(meta('og:url'),'https://logiccraft.co.kr'+route);
  assert.equal(meta('og:title'),cardData(key).name);
  assert.equal(meta('og:description'),cardData(key).description);
  assert.equal(meta('twitter:card'),'summary_large_image');
  for (const field of ['title','image','description','image:alt']) assert.equal(meta('og:'+field),meta('twitter:'+field));
  const image = new URL(meta('og:image'));
  assert.equal(image.pathname,'/og/'+key+'.png');
  assert.ok(image.searchParams.get('v'));
  assert.ok(readFileSync('dist'+image.pathname).equals(readFileSync('public'+image.pathname)));
}
console.log('Verified '+Object.keys(shareRoutes).length+' share routes');
