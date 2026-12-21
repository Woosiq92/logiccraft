// 페이지 원본 파일의 마지막 커밋 시각(ISO). 사이트맵 lastmod 와 앱 JSON-LD dateModified 가 함께 쓴다.
// 얕은 클론(fetch-depth 1)에서는 모든 파일이 같은 날짜가 되어 틀린 값이므로 아예 넣지 않는다.
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'

const git = (...args) => execFileSync('git', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim()
let usable
export function gitDate(file) {
  try {
    if (usable === undefined) usable = git('rev-parse', '--is-shallow-repository') === 'false'
    return usable ? git('log', '-1', '--format=%cI', '--', file) || null : null
  } catch {
    usable = false
    return null
  }
}

// 주소 → 그 페이지를 만드는 원본 파일. 못 찾으면 null(lastmod 를 넣지 않는다).
export function pageFile(pathname) {
  const p = pathname.replace(/^\/+|\/+$/g, '')
  const guide = p.match(/^([a-z0-9]+)\/guide\/([a-z0-9-]+)$/)
  const cands = guide ? [`src/content/guides/${guide[1]}/${guide[2]}.md`]
    : [`src/pages/${p}/index.astro`.replace('//', '/'), `src/pages/${p}.astro`, `src/pages/${p}.md`]
  return cands.find((f) => existsSync(f)) || null
}
