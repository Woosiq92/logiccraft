import {make,labels,names,reading} from '../data/practice/tasks.mjs'
const $=s=>document.querySelector(s), root=$('#desk'),s=root.dataset.subject,ps=s==='psat',topics=labels(s)
const app={psat:'psattriage',gsat:'matrixiq',ncs:'dailyncs'}[s]||'readmap'
const urls=['https://apps.apple.com/kr/app/id'+({psat:6781955472,gsat:6785131602,ncs:6801173685}[s]||6839471117),'https://play.google.com/store/apps/details?id=kr.logiccraft.'+app]
const android=/android/i.test(navigator.userAgent)
const key='logiccraft.v3.'+s,day=()=>Math.floor((Date.now()+32400000)/86400000),date=n=>new Date(n*86400000).toISOString().slice(0,10)
let state={runs:[],stars:[],level:1,events:{},next:0},saved=true
try{Object.assign(state,JSON.parse(localStorage.getItem(key)))}catch{saved=false}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{saved=false}}
function event(action){state.events[action]=(state.events[action]||0)+1;save();window.dispatchEvent(new CustomEvent('study_event',{detail:{subject:s,action}}))}
const page=document.createElement('dialog');page.id='study-page';page.className='lc';page.setAttribute('aria-label',names[s]+' 연습');document.body.append(page)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const btn=(label,action,cls='')=>'<button type="button" class="'+cls+'" data-do="'+action+'">'+label+'</button>'
function stores(){
 return '<div class="stores">'+(android?[1,0]:[0,1]).map(i=>'<a data-store="'+i+'" href="'+urls[i]+'"><img loading="lazy" alt="" src="/study/'+app+i+'.png">'+['App Store','Google Play'][i]+'</a>').join('')+'</div>'
}
function rate(arr){return arr.length?Math.round(arr.filter(a=>a.ok).length*100/arr.length)+'%':'—'}
function recent(when=day()){return state.runs.filter(r=>r.day>=when-6).flatMap(r=>r.rows)}
function unique(rows){return Array.from(new Map(rows.map(row=>[row.task.id,row])).values())}
function missed(){return unique(state.runs.flatMap(r=>r.rows)).filter(r=>!r.ok)}
function days(){
 const d=new Set(state.runs.map(r=>r.day));let n=day(),count=0
 if(!d.has(n))n--
 while(d.has(n--))count++
 return count
}
const counts=arr=>arr.reduce((total,r)=>total+r.rows.length,0)
let month=0
function calendar(){
 const now=new Date(day()*86400000),start=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+month,1)/86400000
 const d=new Date(start*86400000),length=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
 return '<div class="line">'+btn('이전 달','prev')+'<b>'+date(start).slice(0,7)+'</b>'+(month?btn('다음 달','nextmonth'):'')+'</div><div class="cal">'+[...'일월화수목금토'].map(x=>'<b>'+x+'</b>').join('')+'<span></span>'.repeat(d.getUTCDay())+Array.from({length},(_,i)=>{
 const rows=state.runs.filter(r=>r.day===start+i).flatMap(r=>r.rows)
 return rows.length?btn(i+1,'log:'+ (start+i),'on'):'<span>'+(i+1)+'</span>'
 }).join('')+'</div>'
}
function weakness(rows){
 const types=[...new Set(rows.map(x=>x.task.type))]
 return types.map(t=>{const set=rows.filter(r=>r.task.type===t);return {t,count:set.length,right:set.filter(r=>r.ok).length}}).sort((a,b)=>a.right/a.count-b.right/b.count)
}
function stats(rows){
 return weakness(rows).map(({t,count,right})=>'<div class="stat"><span>'+topics[t]+'</span><progress value="'+right+'" max="'+count+'"></progress><b>'+right+' / '+count+'</b></div>').join('')
}
function dashboard(open=false){
 const seven=recent(),done=state.runs.some(r=>r.daily&&r.day===day())
 root.innerHTML='<div class="line"><b>나의 학습</b><small>'+(done?'오늘의 문제 완료':'오늘의 문제 미완료')+'</small></div><div class="numbers"><div><strong>'+days()+'일</strong>연속 학습</div><div><strong>'+counts(state.runs)+'문제</strong>누적 풀이</div><div><strong>'+rate(seven)+'</strong>7일 정답률</div></div><div class="tools">'+['기초','응용','심화'].map((v,i)=>btn(v,'level:'+i,state.level===i?'on':'')).join('')+'</div><p>'+['기본 규칙부터 확인해요.','두 가지 이상의 조건을 함께 살펴보세요.','복합 사례와 추가 조건을 점검하세요.'][state.level]+' 난이도는 오늘의 문제와 변형 훈련에 적용됩니다.</p><div class="tools">'+btn('오답노트 '+missed().length,'wrong')+btn('즐겨찾기 '+state.stars.length,'stars')+btn('어제 오답','yesterday')+btn('학습 달력','calendar')+'</div><details '+(open?'open':'')+'><summary>최근 7일 분석과 기록 관리</summary>'+stats(seven)+'<p>완료한 최근 120세트와 즐겨찾기를 이 브라우저에 저장합니다. 보류한 문항도 전체 문항 수에 포함합니다.</p><p>이 기기에서 훈련 시작 '+(state.events.start||0)+'회 · 완료 '+(state.events.complete||0)+'회 · 앱 링크 클릭 '+((state.events.ios_click||0)+(state.events.android_click||0))+'회</p>'+btn('이 시험 기록 초기화','reset')+'</details>'+(!saved?'<p role="alert">브라우저 저장 공간을 사용할 수 없어 이번 화면에서만 기록됩니다.</p>':'')
}
let tasks=[],rows=[],pos=0,startTime=0,clock,daily=false,active=false,ordered=[],view,level
const secs=ms=>(ms/1000).toFixed(1)+'초'
function show(html){
 clearInterval(clock)
 page.innerHTML='<div class="frame"><div class="line bar"><b>'+names[s]+'</b>'+btn(active?'훈련 종료':'닫기','close')+'</div>'+html+'</div>'
 if(!page.open){page.showModal();document.documentElement.classList.add('training')}
 page.scrollTop=0
 const heading=page.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
}
function close(){if(active&&!confirm('진행 중인 세트를 종료할까요? 완료하지 않은 세트는 기록되지 않습니다.'))return;active=false;clearInterval(clock);page.close();document.documentElement.classList.remove('training');dashboard()}
page.oncancel=e=>{e.preventDefault();close()}
function begin(list,isToday=false){
 if(!list.length){show('<h2>아직 담긴 문제가 없습니다</h2><p>문제를 풀면서 별표로 저장하거나 틀린 문제를 모아 다시 풀어 보세요.</p>'+btn('오늘의 문제 풀기','today','on'));return}
 tasks=list;rows=[];pos=0;active=true;daily=isToday;level=state.level;event('start');ask()
}
function launch(t){
 const isDay=t===(ps?3:-1),n=isDay?day():day()+1+state.next++
 let set=make(s,t,n,state.level)
 if(!isDay){
 const seen=new Set(state.runs.slice(-8).flatMap(r=>r.rows.map(x=>x.task.id)))
 for(let i=1;i<15&&set.some(x=>seen.has(x.id));i++){
 const alt=make(s,t,n+i,state.level)
 if(alt.filter(x=>seen.has(x.id)).length<set.filter(x=>seen.has(x.id)).length)set=alt
 }
 }
 begin(set,isDay)
}
function shuffle(a){
 const ar=a.slice()
 for(let i=ar.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ar[i],ar[j]]=[ar[j],ar[i]]}
 return ar
}
function content(t,answer=''){
 const table=t.passage.includes(' | ')?t.passage.split('\n'):null
 const passage=table?table.map(line=>line.includes(' | ')?'<div class="cells">'+line.split(' | ').map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':esc(line)).join(''):esc(t.passage)
 const visual=t.visual
 const map=visual?.from?'<div class="map"><span>'+esc(visual.from)+'</span><b>↓</b><strong>'+esc(answer||'빈칸에 들어갈 개념')+'</strong><b>↓</b><span>'+esc(visual.to)+'</span></div>':''
 return (t.passage?'<div class="passage">'+passage+'</div>':'')+map+'<h2 class="'+(visual?.shape?'shape':'')+'">'+esc(t.q)+'</h2>'
}
const star=t=>state.stars.some(x=>x.id===t.id)?'★ 저장됨':'☆ 저장'
function ask(){
 const t=tasks[pos];ordered=shuffle(t.options)
 show('<div class="line"><small>'+t.tag+'　'+(pos+1)+' / '+tasks.length+'</small><b id="elapsed">0:00</b></div><progress value="'+(pos+1)+'" max="'+tasks.length+'"></progress>'+content(t)+ordered.map((o,j)=>btn('<span>'+(j+1)+'</span>'+esc(o),'choose:'+j,'choice')).join('')+'<div class="line">'+btn(star(t),'star')+btn('보류하고 넘기기','skip')+'</div>')
 startTime=performance.now()
 clock=setInterval(()=>{const n=Math.floor((performance.now()-startTime)/1000);page.querySelector('#elapsed').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')},250)
}
function answer(value){
 const task=tasks[pos],r={task,choice:value,ok:value===task.options[0],ms:Math.round(performance.now()-startTime)}
 rows.push(r)
 if(value===null){advance();return}
 show('<small>'+task.tag+' · '+secs(r.ms)+'</small><h2>'+(r.ok?'정답입니다':'다시 확인해 보세요')+'</h2>'+explain(r)+btn(pos===tasks.length-1?'결과 확인':'다음 문제','advance','on'))
}
function explain(r){
 const t=r.task
 return (t.visual?.from?'<div class="map"><span>'+esc(t.visual.from)+'</span>↓<strong>'+esc(t.options[0])+'</strong>↓<span>'+esc(t.visual.to)+'</span></div>':'')+'<div class="solution">'+(!r.ok?'<p>내 답　'+esc(r.choice??'보류')+'</p>':'')+'<strong>정답　'+esc(t.options[0])+'</strong><p>'+esc(t.why)+'</p></div>'
}
function advance(){if(++pos<tasks.length)ask();else finish()}
function finish(){
 active=false
 state.runs.push({day:day(),daily,level,rows});state.runs=state.runs.slice(-120);event('complete');dashboard()
 const slow=rows.reduce((a,b)=>a.ms>b.ms?a:b),wrong=rows.filter(r=>!r.ok),skips=rows.filter(r=>r.choice===null)
 const total=rows.reduce((n,r)=>n+r.ms,0)
 const weak=weakness(rows)[0]
 const bars=rows.map((r,i)=>'<div class="stat"><span>'+(i+1)+'번 '+(r.choice===null?'보류':r.ok?'정답':'오답')+'</span><progress value="'+r.ms+'" max="'+Math.max(1,slow.ms)+'"></progress><b>'+secs(r.ms)+'</b></div>').join('')
 show('<small>이번 세트 · '+rows.length+'문제 중 '+(rows.length-wrong.length)+'문제 정답</small><h2>정답률 '+rate(rows)+'</h2><p>총 '+secs(total)+' · 평균 '+secs(total/rows.length)+' · 보류 '+skips.length+'개</p><h3>시간 배분</h3>'+bars+'<h3>유형별 정답</h3>'+stats(rows)+'<div class="solution">가장 오래 걸린 문제는 '+(rows.indexOf(slow)+1)+'번 '+slow.task.tag+'('+secs(slow.ms)+')입니다. '+(wrong.length?topics[weak.t]+' 유형의 해설을 확인해 보세요.':'같은 유형을 다른 조건으로 풀어 보세요.')+'</div><div class="tools">'+(skips.length?btn('보류 문항 풀기','held','on'):'')+(wrong.length?btn('오답 다시 풀기','retry','on'):'')+btn('전체 해설','review')+btn(topics[weak.t]+' 연습','type:'+weak.t)+btn('새 세트','more')+'</div><h3>앱에서 이어서 공부하기</h3>'+stores())
}
function review(list,label){
 view=list
 show('<h2>'+label+'</h2>'+(list.length?btn('이 문제들 다시 풀기','repeat','on'):'<p>기록이 없습니다.</p>')+list.map((r,i)=>'<details><summary>'+(i+1)+'번 · '+r.task.tag+' · '+(r.choice===null?'보류':r.ok?'정답':'오답')+' · '+secs(r.ms)+'</summary>'+content(r.task,r.task.options[0])+'<p>'+r.task.options.map(esc).join('　/　')+'</p>'+explain(r)+'</details>').join(''))
}
function action(el){
 const [cmd,arg]=el.dataset.do.split(':'),n=Number(arg)
 switch(cmd){
 case 'today':launch(ps?3:-1);break
 case 'type':launch(n);break
 case 'level':state.level=n;save();dashboard();break
 case 'choose':answer(ordered[n]);break
 case 'skip':answer(null);break
 case 'advance':advance();break
 case 'close':close();break
 case 'star':{const t=tasks[pos];if(state.stars.some(x=>x.id===t.id))state.stars=state.stars.filter(x=>x.id!==t.id);else state.stars.push(t);save();el.textContent=star(t);break}
 case 'stars':begin(state.stars.slice());break
 case 'wrong':review(missed(),'오답노트');break
 case 'yesterday':review(unique(state.runs.filter(r=>r.day===day()-1).flatMap(r=>r.rows)).filter(x=>!x.ok),'어제의 오답');break
 case 'review':review(rows,'전체 해설');break
 case 'repeat':begin(view.map(r=>r.task));break
 case 'held':begin(rows.filter(r=>r.choice===null).map(r=>r.task));break
 case 'retry':begin(rows.filter(r=>!r.ok).map(r=>r.task));break
 case 'more':launch(ps?10+state.next%3:(tasks.at(-1).type+1)%6);break
 case 'log':review(state.runs.filter(r=>r.day===n).flatMap(r=>r.rows),date(n));break
 case 'calendar':case 'prev':case 'nextmonth':month=cmd==='calendar'?0:month+(cmd==='prev'?-1:1);show('<h2>학습 달력</h2>'+calendar()+'<p>표시된 날짜를 눌러 해설을 다시 볼 수 있습니다.</p>');break
 case 'reset':if(confirm('이 시험의 학습 기록과 즐겨찾기를 삭제할까요?')){state={runs:[],stars:[],level:1,events:{},next:0};save();dashboard()}break
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]');if(el)action(el)
 const a=e.target.closest('a')
 if(a&&/apps.apple.com|play.google.com/.test(a.hostname))event(a.hostname==='apps.apple.com'?'ios_click':'android_click')
})
if(ps){
 window.start=launch
 document.querySelectorAll('a[href*="apps.apple.com"]').forEach(a=>{if(android){a.href=urls[1];a.textContent='Google Play에서 보기'}})
}else{
 $('#today').onclick=()=>launch(-1)
 document.querySelectorAll('button[data-index]').forEach(b=>b.onclick=()=>launch(Number(b.dataset.index)))
}
$('#stores').innerHTML=stores()
dashboard()
const practice=new URLSearchParams(location.search).get('practice')
if(practice!==null&&/^\d{1,2}$/.test(practice)&&topics[Number(practice)])launch(Number(practice))
