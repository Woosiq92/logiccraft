// This published IndexNow proof file is intentionally public.
// 배포가 끝난 뒤(deploy 작업 성공 후) 이번 푸시에서 바뀐 페이지만 IndexNow 로 알린다.
// - 새 페이지·바뀐 페이지: 운영 주소에서 200 이고 사이트맵에 있을 때만 보낸다.
// - 지운 페이지: 운영 주소가 404/410 일 때 보낸다(검색엔진이 다시 와서 지운 것을 확인하게).
// - <script> 태그만 바뀐 정적 html 은 내용이 그대로이므로 보내지 않는다.
// 사용: BEFORE=<이전 커밋> node scripts/notify-study.mjs [--dry-run]
import {execFileSync} from 'node:child_process'
import {readFileSync, appendFileSync} from 'node:fs'

const host = 'logiccraft.co.kr', origin = 'https://' + host
const key = 'f13532fa43c0c277ca07146dacb57556'
const keyPath = 'public/' + key + '.txt'
if (readFileSync(keyPath, 'utf8').trim() !== key) throw Error('Invalid proof')
const exams = ['ncs', 'gsat', 'leet', 'gong9', 'suneung']
const dryRun = process.argv.includes('--dry-run')
const git = (...args) => execFileSync('git', args, {encoding: 'utf8', maxBuffer: 1 << 26}).trim()
const before = process.env.BEFORE || 'HEAD^'
const after = process.env.AFTER || 'HEAD'
if (!/^(?:[a-f0-9]{40}|HEAD\^)$/.test(before)) throw Error('Invalid commit')
if (/^0+$/.test(before)) { console.log('IndexNow: 첫 푸시라 비교 대상 없음'); process.exit(0) }

const changed = new Set(), removed = new Set()
const guideUrls = () => git('ls-files', 'src/content/guides').split('\n').filter((f) => /\.md$/.test(f))
  .map((f) => f.match(/^src\/content\/guides\/([a-z0-9]+)\/([a-z0-9-]+)\.md$/)).filter(Boolean).map(([, e, s]) => `/${e}/guide/${s}/`)
// 앱 상세·가이드 페이지가 함께 쓰는 파일. 하나라도 바뀌면 그 페이지들을 모두 다시 알린다.
const appUrls = () => git('ls-files', 'src/pages/apps').split('\n').map((f) => f.match(/^src\/pages\/apps\/([a-z0-9-]+)\/index\.astro$/)).filter(Boolean).map(([, s]) => `/apps/${s}/`)
const guidePageUrls = () => git('ls-files', 'src/pages/guides').split('\n').map((f) => f.match(/^src\/pages\/guides\/([a-z0-9-]+)\.astro$/)).filter(Boolean).map(([, s]) => s === 'index' ? '/guides/' : `/guides/${s}/`)
const appShared = ['src/data/products.js', 'src/components/AppJsonLd.astro', 'src/components/Faq.astro', 'src/components/FactTable.astro', 'src/components/ProductHero.astro', 'src/components/ProductShots.astro', 'src/components/StoreButtons.astro', 'src/lib/gitDate.mjs']
const show = (rev, f) => { try { return git('show', rev + ':' + f) } catch { return '' } }
const stripScripts = (s) => s.replace(/<script\b[\s\S]*?<\/script>/g, '')

for (const line of git('diff', '--name-status', '--no-renames', before, after).split('\n').filter(Boolean)) {
  const [status, file] = line.split('\t')
  const gone = status === 'D'
  const add = (p) => (gone ? removed : changed).add(p)
  let m
  if (appShared.includes(file) || file === 'src/layouts/Layout.astro') {
    for (const u of appUrls()) changed.add(u)
    if (file === 'src/layouts/Layout.astro' || file.startsWith('src/components/Faq') || file.startsWith('src/components/FactTable')) for (const u of guidePageUrls()) changed.add(u)
    if (file === 'src/data/products.js') { changed.add('/apps/'); changed.add('/') }
    continue
  }
  if (file === keyPath) {
    changed.add('/psat/')
    for (const u of guideUrls()) if (u.startsWith('/psat/')) changed.add(u)
  } else if ((m = file.match(/^public\/(.+?)(index)?\.html$/))) {
    if (status === 'M' && stripScripts(show(before, file)) === stripScripts(show(after, file))) continue
    add('/' + m[1] + (m[2] ? '' : '.html'))
  } else if (file === 'public/psat/quiz.js') {
    changed.add('/psat/')
  } else if ((m = file.match(/^src\/content\/guides\/([a-z0-9]+)\/([a-z0-9-]+)\.md$/))) {
    add(`/${m[1]}/guide/${m[2]}/`)
    if (status !== 'M') { changed.add(`/${m[1]}/guide/`); changed.add(`/${m[1]}/`) }
  } else if (['src/data/notes.mjs', 'src/pages/[exam]/guide/[topic].astro', 'src/data/practice/tasks.mjs', 'src/data/practice/bank.mjs'].includes(file)) {
    for (const e of exams) for (let i = 1; i <= 6; i++) changed.add(`/${e}/guide/lesson-${i}/`)
    if (file.startsWith('public/study/')) for (const e of [...exams, 'psat']) changed.add(`/${e}/`)
  } else if (file.startsWith('public/study/')) {
    for (const e of [...exams, 'psat']) changed.add(`/${e}/`)
  } else if (/^src\/pages\/\[exam\]\/guide\//.test(file) || file === 'src/data/exams.mjs') {
    for (const u of guideUrls()) changed.add(u)
    for (const e of exams) changed.add(`/${e}/guide/`)
  } else if (file.startsWith('src/components/study/') || file === 'src/styles/study.css' || file === 'src/pages/[exam].astro' || file === 'src/data/study.mjs' || file.startsWith('src/data/psat-')) {
    changed.add('/psat/')
    for (const e of exams) changed.add('/' + e + '/')
  } else if ((m = file.match(/^src\/pages\/(.+)\.(astro|md)$/)) && !m[1].includes('[')) {
    const p = m[1].replace(/(^|\/)index$/, '')
    add(p ? '/' + p + '/' : '/')
  }
}
for (const p of removed) changed.delete(p)
if (!changed.size && !removed.size) { console.log('IndexNow: 바뀐 페이지 없음'); process.exit(0) }

const get = (u, opt = {}) => fetch(u, {redirect: 'manual', signal: AbortSignal.timeout(15000), ...opt})
const bust = '?v=' + git('rev-parse', '--short', after)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 운영 사이트맵(캐시 우회)에 있는 주소만 새/바뀐 페이지로 인정한다.
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
const live = new Set()
for (const sm of locs(await (await get(origin + '/sitemap-index.xml' + bust)).text())) for (const u of locs(await (await get(sm + bust)).text())) live.add(u)

const urlList = [], skipped = []
for (const p of changed) {
  const u = origin + p
  if (!live.has(u)) { skipped.push(p + ' (사이트맵에 없음)'); continue }
  let ok = false
  for (let i = 0; i < 6 && !ok; i++) { ok = (await get(u + bust).catch(() => ({status: 0}))).status === 200; if (!ok) await sleep(10000) }
  ok ? urlList.push(u) : skipped.push(p + ' (200 아님)')
}
for (const p of removed) {
  const s = (await get(origin + p + bust).catch(() => ({status: 0}))).status
  ;[404, 410].includes(s) ? urlList.push(origin + p) : skipped.push(p + ` (삭제했지만 ${s})`)
}
console.log('보낼 주소', urlList.length, '건너뜀', skipped.length)
urlList.forEach((u) => console.log('  ' + u)); skipped.forEach((s) => console.log('  - ' + s))
if (!urlList.length || dryRun) process.exit(0)

const keyLocation = origin + '/' + key + '.txt'
for (let i = 0; i < 6; i++) {
  const proof = await get(keyLocation, {signal: AbortSignal.timeout(12000)}).catch(() => null)
  if (proof?.ok && (await proof.text()).trim() === key) break
  if (i === 5) throw Error('Published proof unavailable')
  await sleep(10000)
}

// IndexNow 는 한 번에 10,000개까지. 429·5xx·네트워크 오류만 다시 시도한다.
const meaning = {200: '접수', 202: '접수(키 확인 대기)', 400: '형식 오류', 403: '키 불일치', 422: '키·주소 불일치', 429: '요청 과다'}
let status = 0
for (let attempt = 1; attempt <= 4; attempt++) {
  const res = await fetch('https://api.indexnow.org/indexnow', {method: 'POST', headers: {'Content-Type': 'application/json; charset=utf-8'},
    body: JSON.stringify({host, key, keyLocation, urlList}), signal: AbortSignal.timeout(30000)}).catch(() => ({status: 0}))
  status = res.status
  console.log(`IndexNow 시도 ${attempt}: ${status} ${meaning[status] || ''} (${urlList.length}개)`)
  if ([200, 202].includes(status) || (status >= 400 && status < 500 && status !== 429)) break
  await sleep(15000 * attempt)
}
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### IndexNow\n응답 ${status} ${meaning[status] || ''}, 제출 ${urlList.length}개, 건너뜀 ${skipped.length}개\n\n` +
    urlList.map((u) => '- ' + u).join('\n') + (skipped.length ? '\n\n건너뜀\n' + skipped.map((s) => '- ' + s).join('\n') : '') + '\n')
}
if (![200, 202].includes(status)) throw Error('Submission failed ' + status)
