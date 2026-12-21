// 칼럼 검사기. 사용: node scripts/check-guides.mjs [exam]
// 분량, 필수 요소, 분야, 관련 글, 내부 링크, 칼럼끼리 겹치는 문장을 본다.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { guideExams as exams } from '../src/data/exams.mjs'

const base = 'src/content/guides'
const only = process.argv[2]
const all = []
for (const exam of Object.keys(exams)) {
  if (!existsSync(`${base}/${exam}`)) continue
  for (const f of readdirSync(`${base}/${exam}`).filter((f) => f.endsWith('.md'))) {
    const raw = readFileSync(`${base}/${exam}/${f}`, 'utf8')
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
    if (!m) { all.push({ exam, slug: f, errors: ['frontmatter 없음'] }); continue }
    const fm = Object.fromEntries(m[1].split('\n').filter((l) => /^\w+:/.test(l)).map((l) => [l.split(':')[0], l.slice(l.indexOf(':') + 1).trim()]))
    all.push({ exam, slug: f.replace(/\.md$/, ''), fm, body: m[2], errors: [] })
  }
}

const sentences = new Map()
for (const g of all) {
  if (!g.body) continue
  for (const s of g.body.replace(/<[^>]+>/g, ' ').split(/(?<=[.?])\s+/).map((s) => s.trim()).filter((s) => s.length >= 25)) {
    if (!sentences.has(s)) sentences.set(s, [])
    sentences.get(s).push(`${g.exam}/${g.slug}`)
  }
}

let bad = 0
for (const g of all.filter((g) => !only || g.exam === only)) {
  const e = g.errors
  if (g.body) {
    const { fm, body, exam } = g
    const len = body.replace(/<[^>]+>|[#>|*`\-]/g, '').replace(/\n+/g, ' ').length
    if (len < 1600) e.push(`본문 ${len}자(1600자 이상 필요)`)
    if (len > 4200) e.push(`본문 ${len}자(4200자 이하 권장)`)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug)) e.push('slug 는 영문 소문자-하이픈')
    for (const k of ['title', 'description', 'category', 'order', 'related', 'updated']) if (!fm[k]) e.push(`${k} 없음`)
    if (fm.description && (fm.description.length < 50 || fm.description.length > 170)) e.push(`description ${fm.description.length}자(50~170)`)
    if (fm.category && !exams[exam].categories.includes(fm.category)) e.push(`분야 "${fm.category}" 는 목록에 없음: ${exams[exam].categories.join(', ')}`)
    const rel = (fm.related || '').replace(/[\[\]]/g, '').split(',').map((s) => s.trim()).filter(Boolean)
    if (rel.length < 2 || rel.length > 4) e.push('related 2~4개')
    for (const r of rel) if (!all.some((x) => x.exam === exam && x.slug === r)) e.push(`related "${r}" 파일 없음`)
    if (rel.includes(g.slug)) e.push('related 에 자기 자신')
    if (!/<details>/.test(body) || !/<summary>/.test(body)) e.push('예제 정답 <details><summary> 없음')
    if (!body.includes(`](/${exam}/)`)) e.push(`무료 훈련 링크 [](/${exam}/) 없음`)
    for (const [, href] of body.matchAll(/\]\((\/[^)\s]*)\)/g)) {
      const mm = href.match(/^\/(psat|ncs|leet|gong9|suneung|gsat)\/guide\/([a-z0-9-]+)\/$/)
      if (mm && !all.some((x) => x.exam === mm[1] && x.slug === mm[2])) e.push(`본문 링크 ${href} 대상 없음`)
      if (!mm && href !== `/${exam}/` && !/^\/(psat|ncs|leet|gong9|suneung|gsat)\/(guide\/)?$/.test(href)) e.push(`확인 안 된 내부 링크 ${href}`)
    }
    if (/^#\s/m.test(body)) e.push('본문에 # (h1) 금지, ## 부터')
    if (/\*\*/.test(body)) e.push('볼드 ** 금지')
    const h2 = (body.match(/^## /gm) || []).length
    if (h2 < 3) e.push(`## 소제목 ${h2}개(3개 이상)`)
    for (const [s, where] of sentences) if (where.length > 1 && where.includes(`${exam}/${g.slug}`)) e.push(`겹치는 문장: "${s.slice(0, 40)}…" ${where.join(', ')}`)
  }
  const titleDup = all.filter((x) => x.fm && g.fm && x.fm.title === g.fm.title)
  if (titleDup.length > 1) e.push('제목 중복')
  if (e.length) { bad++; console.log(`✗ ${g.exam}/${g.slug}\n  - ${e.join('\n  - ')}`) }
}
const counted = all.filter((g) => !only || g.exam === only)
console.log(`\n${counted.length}편 검사, 문제 있는 칼럼 ${bad}편`)
for (const ex of Object.keys(exams)) {
  const list = all.filter((g) => g.exam === ex && g.fm)
  const orders = list.map((g) => Number(g.fm.order)).sort((a, b) => a - b)
  const dup = orders.filter((o, i) => orders[i - 1] === o)
  if (list.length) console.log(`${ex}: ${list.length}편${dup.length ? ' · order 중복 ' + dup.join(',') : ''}`)
}
process.exit(bad ? 1 : 0)
