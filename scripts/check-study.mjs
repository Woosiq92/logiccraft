import assert from 'node:assert/strict'
import {names,make,labels} from '../src/data/practice/tasks.mjs'
import {notes} from '../src/data/notes.mjs'
let total=0
for(const s of Object.keys(names)){
 const daily=s==='psat'?3:-1
 if(s!=='psat')assert.equal(notes[s].length,6)
 for(const l of [0,1,2]){
 const sets=new Set()
 for(let n=0;n<365;n++){
 const q=make(s,daily,n,l)
 if(n<100)sets.add(JSON.stringify(q.map(x=>x.id)))
 for(let t=daily===-1?-1:0;t<labels(s).length;t++){
 const qs=make(s,t,n,l)
 assert.equal(new Set(qs.map(x=>x.id)).size,s==='psat'?5:3)
 for(const x of qs){
 total++
 assert.ok(x.q&&x.why&&x.tag&&x.options.length>=2)
 assert.ok(!/NaN|undefined/.test(JSON.stringify(x)))
 assert.equal(new Set(x.options).size,x.options.length)
 if(t===0&&s==='psat'){
 const [[a,b],[c,d]]=x.options.map(o=>o.split('/').map(Number))
 assert.ok(a*d>b*c)
 }
 }
 }
 }
 assert.equal(sets.size,100,s)
 }
 console.log(s,'passed')
}
console.log('Checked',total,'questions including variations')
