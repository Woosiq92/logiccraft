// This published IndexNow proof file is intentionally public.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
const host='logiccraft.co.kr', origin='https://'+host
const key='f13532fa43c0c277ca07146dacb57556'
const keyPath='public/'+key+'.txt'
if(readFileSync(keyPath,'utf8').trim()!==key) throw Error('Invalid proof')
const exams=['ncs','gsat','leet','gong9','suneung']
const routes=new Set()
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const before=process.env.BEFORE || 'HEAD^'
if(!/^(?:[a-f0-9]{40}|HEAD\^)$/.test(before))throw Error('Invalid commit')
const changes=git('diff','--name-only',before,'HEAD').split('\n')
for(const file of changes){
 if(['src/data/notes.mjs','src/pages/[exam]/guide/[topic].astro','src/data/practice/tasks.mjs','src/data/practice/bank.mjs'].includes(file))for(const e of exams)for(let i=1;i<=6;i++)routes.add('/'+e+'/guide/lesson-'+i+'/')
 if(file.startsWith("public/study/"))for(const e of [...exams,"psat"])routes.add("/"+e+"/")
 if(file===keyPath){
  routes.add('/psat/')
  for(let i=1;i<=30;i++)routes.add('/psat/guide-'+String(i).padStart(2,'0')+'.html')
 }
 if(file==='src/pages/[exam].astro'||file==='src/data/study.mjs')for(const e of exams)routes.add('/'+e+'/')
 if(/^public\/psat\/(guide-\d\d\.html|index\.html|quiz\.js)$/.test(file))routes.add(file.startsWith('public/psat/guide')?file.slice(6):'/psat/')
 if(/^src\/pages\/(apps\/(dailyncs|matrixiq|psattriage)\/)?index\.astro$/.test(file))routes.add(file.slice(9,-11))
 if(file==='src/pages/apps/readmap/support.astro')routes.add('/apps/readmap/support/')
}
const urlList=[...routes].map(p=>origin+p)
console.log(urlList)
if(!routes.size||process.argv.includes('--dry-run'))process.exit(0)
const keyLocation=origin+'/'+key+'.txt'
for(let i=0;i<6;i++){
 const proof=await fetch(keyLocation,{signal:AbortSignal.timeout(12000)})
 if(proof.ok&&(await proof.text()).trim()===key)break
 if(i===5)throw Error('Published proof unavailable')
 await new Promise(resolve=>setTimeout(resolve,10000))
}
const response=await fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify({host,key,keyLocation,urlList}),signal:AbortSignal.timeout(30000)})
console.log('IndexNow',response.status,urlList.length)
if(![200,202].includes(response.status))throw Error('Submission failed')
