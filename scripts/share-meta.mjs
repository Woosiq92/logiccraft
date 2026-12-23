import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { shareRoutes } from './share-routes.mjs';
import { cardData } from './share-data.mjs';

const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');

// Run after Astro has copied public/ and written its redirects. Never inspect URL
// fragments or invitation parameters when composing a public preview.
export function applyShare(html, key, url, image) {
  const {name, description, alt} = cardData(key);
  const tags = {
    'og:type':'website', 'og:site_name':'로직크래프트', 'og:url':url,
    'og:title':name, 'og:description':description, 'og:image':image,
    'og:image:width':'1200', 'og:image:height':'630', 'og:image:alt':alt,
    'twitter:card':'summary_large_image', 'twitter:title':name,
    'twitter:description':description, 'twitter:image':image, 'twitter:image:alt':alt,
  };
  const markup = Object.entries(tags).map(([tag,value]) =>
    `<meta ${tag.startsWith('og:')?'property':'name'}="${tag}" content="${escape(value)}">`).join('\n');
  // Astro generates compact redirect HTML with an implicit head.
  if (html.startsWith('<!doctype html><title>Redirecting to:')) {
    html = html.replace('<title>', '<head><meta charset="utf-8"><title>').replace('<body>', '</head><body>');
  }
  if (!/<head\b[^>]*>/i.test(html)) throw Error('Missing head: '+url);
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, head => {
    const clean = head.replace(/<meta\s+[^>]*(?:property|name)=["']((?:og|twitter):[^"']+)["'][^>]*>/gi,
      (match, name) => Object.hasOwn(tags,name) ? '' : match);
    return clean.replace(/<meta\s+charset=[^>]*>|<head\b[^>]*>(?![\s\S]*<meta\s+charset=)/i,
      match => match+'\n'+markup+'\n');
  });
}

export const shareCards = {
  name:'app-share-cards',
  hooks:{
    'astro:build:done'({dir,logger}) {
      for (const [path,key] of Object.entries(shareRoutes)) {
        const file = new URL('.'+path+'index.html',dir);
        const png = readFileSync(new URL('og/'+key+'.png',dir));
        if (png.readUInt32BE(16)!==1200 || png.readUInt32BE(20)!==630) throw Error('Bad card: '+key);
        const version = createHash('sha256').update(png).digest('hex').slice(0,10);
        const url = 'https://logiccraft.co.kr'+path;
        const image = 'https://logiccraft.co.kr/og/'+key+'.png?v='+version;
        const html = applyShare(readFileSync(file,'utf8'),key,url,image);
        if (!html.includes(image) || html.split('property="og:image"').length!==2) throw Error('Invalid preview: '+path);
        writeFileSync(file,html);
      }
      logger.info('Applied '+Object.keys(shareRoutes).length+' app previews');
    }
  }
};
