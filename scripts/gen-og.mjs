// macOS: npm install --no-save playwright-core, then node scripts/gen-og.mjs [icon]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cardData } from './share-data.mjs';
import { shareCopy } from './share-copy.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = new URL('../public/', import.meta.url);
mkdirSync(new URL('og/', root), {recursive:true});
const palettes = [
  ['#eff2ff','#304add','certnote etymo-swipe matrixiq matrixiq-test teen-ai windeck psattriage'],
  ['#e4f7f0','#007465','build classtools our-tree robotrail school-os jeju synergeion-village'],
  ['#fff0e2','#a53d0b','firstgo knowledgetree wonder cook-ladder eduessay imyong-interview readmap'],
  ['#ffeff3','#be2456','ourfootprint family-roadmap stage-radar yangmyeon'],
  ['#f2edff','#6335ca','dailyncs firstmix topbattle dimension-ladder prompt-dojo'],
];
const marks = {
  haenaegi:'해', 'documentary-score-club':'♫', jeju:'✚', 'dimension-ladder':'4D',
  'korean-unlocked':'한', 'escape-lab':'?', 'flaw-hunt':'01'
};
function artwork(key) {
  if (marks[key]) return '<div class="tile">'+marks[key]+'</div>';
  const path = {'study-set':'icons/etymo-swipe.png','prompt-dojo':'prompt-dojo/icon-192.png','nanje-dogam':'nanje-dogam/icon.svg',
    'matrixiq-test':'icons/matrixiq.png'}[key] || 'icons/'+key+'.png';
  const data = readFileSync(new URL(path,root)).toString('base64');
  return '<img class="tile" src="data:image/'+(path.endsWith('.svg')?'svg+xml':'png')+';base64,'+data+'">';
}
function html(key) {
  const [bg, ink] = palettes.find(p=>p[2].split(' ').includes(key)) || ['#e6f3ff','#15569e'];
  return `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:${bg};font-family:"Apple SD Gothic Neo",Arial,sans-serif;color:#10192c}
    main{position:absolute;left:78px;top:0;height:630px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;white-space:nowrap}
    strong{font-size:49px;color:${ink};letter-spacing:-1.5px;margin-bottom:34px}
    b{font-size:86px;line-height:1.18;letter-spacing:-.052em}
    aside{position:absolute;width:680px;height:680px;left:679px;top:-25px;border-radius:50%;background:${ink}12;box-shadow:0 0 0 62px ${ink}08}
    .tile{position:absolute;right:88px;top:129px;width:372px;height:372px;border-radius:83px;box-shadow:0 30px 54px -16px ${ink}58;object-fit:cover}
    div.tile{display:grid;place-items:center;background:linear-gradient(135deg,${ink},#101932);font:800 206px Arial;color:white}
    .stockwatch{background:white}.stockwatch aside{display:none}
    .stockwatch img{box-shadow:none;border-radius:0;width:540px;height:540px;right:10px;top:104px}
    .stockwatch strong{color:#284cff}
  </style><body class="${key}"><aside></aside>${artwork(key)}<main><strong></strong><b></b><b></b></main>`;
}
const keys = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(shareCopy);
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const queue = [...keys];
  await Promise.all(Array.from({length:Math.min(3,keys.length)},async()=>{
    const page = await browser.newPage({viewport:{width:1200,height:630}});
    while(queue.length) {
      const key = queue.shift();
      const {name,first,second} = cardData(key);
      await page.setContent(html(key));
      await page.evaluate(async lines=>{
        await Promise.all([...document.images].map(img=>img.decode()));
        const nodes = [...document.querySelector('main').children];
        nodes.forEach((n,i)=>n.textContent=lines[i]);
        for(const group of [nodes.slice(0,1),nodes.slice(1)]) {
          let size = parseFloat(getComputedStyle(group[0]).fontSize);
          while(group.some(n=>n.offsetWidth>620) && size>36) {
            size--;
            group.forEach(n=>n.style.fontSize=size+'px');
          }
        }
        if(document.querySelector('main').scrollWidth>620) throw Error('Card overflow: '+lines);
      },[name,first,second]);
      writeFileSync(new URL('og/'+key+'.png',root),await page.screenshot());
      console.log(key);
    }
  }));
} finally { await browser.close(); }
