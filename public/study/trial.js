const root=document.querySelector('#desk'),s=root.dataset.subject,start=document.querySelector('#today')
const [name,app,id,benefit]=({
 psat:['데일리 PSAT','psattriage',6781955472,'문제를 계속 풀지, 넘길지 판단하는 훈련을 이어가세요.'],
 ncs:['데일리 NCS','dailyncs',6801173685,'문항 수와 시간을 정하고 회차별 기록을 비교하세요.'],
 gsat:['매트릭스 인적성','matrixiq',6785131602,'도형과 수리 추론에서 약한 유형을 집중 연습하세요.']
})[s]||['지도독해','readmap',6839471117,'앱에서 지문의 개념과 관계를 직접 지도로 만들어 보세요.']
const urls=['https://apps.apple.com/kr/app/id'+id,'https://play.google.com/store/apps/details?id=kr.logiccraft.'+app]
const android=/android/i.test(navigator.userAgent)
const key='lc.trial.1.'+s
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const btn=(label,action,cls='')=>'<button type="button" class="'+cls+'" data-act="'+action+'">'+label+'</button>'
const stores='<div class="stores">'+(android?[1,0]:[0,1]).map(i=>'<a href="'+urls[i]+'" data-platform="'+i+'"><img loading="lazy" src="/study/'+app+i+'.png" alt="">'+['App Store','Google Play'][i]+'</a>').join('')+'</div>'
document.querySelector('#stores').innerHTML=stores
const dialog=document.createElement('dialog')
dialog.style.setProperty('--tone',getComputedStyle(root).getPropertyValue('--tone'));dialog.id='study-page';dialog.className='lc';dialog.setAttribute('aria-label',name+' 무료 체험');document.body.append(dialog)
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const previous=read('logiccraft.v3.'+s)
let data,state=read(key),clock,since,pos,answering=false,paused=false
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
function emit(action){window.dispatchEvent(new CustomEvent('study_event',{detail:{subject:s,action}}))}
function home(){
 root.innerHTML=(state?.done?'<b>체험 완료 · '+score()+'</b> '+btn('결과 보기','result'):'')+(previous?.runs?.length?'<details><summary>이전 학습 기록 보기</summary>'+previous.runs.slice().reverse().map(r=>'<details><summary>'+new Date(r.day*86400000).toISOString().slice(0,10)+' · '+r.rows.length+'문항</summary>'+r.rows.map(x=>'<p>'+esc(x.task.q)+'<br>내 답　'+esc(x.choice??'보류')+'<br>정답　'+esc(x.task.options[0])+'<br>'+esc(x.task.why)+'</p>').join('')+'</details>').join('')+'</details>':'')
 root.hidden=!root.innerHTML
 start.textContent=state?.done?'다시 체험하기':state?'체험 이어하기':data.length+'문제 체험하기'
}
const score=()=>state.rows.filter((r,i)=>r?.pick===data[i].a).length+' / '+data.length+' 정답'
function show(html,mode='feedback'){
 dialog.dataset.mode=mode
 clearInterval(clock)
 dialog.innerHTML='<div class="frame"><div class="line bar"><b>'+name+'</b>'+btn(mode==='work'?'저장하고 닫기':'닫기','close')+'</div>'+html+'</div>'
 if(!dialog.open){dialog.showModal();document.documentElement.classList.add('training')}
 dialog.scrollTop=0
 const h=dialog.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
}
function shuffle(row){
 const a=row.opts.map((_,i)=>i)
 for(let i=a.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function startTrial(){
 if(state?.feedback&&!state.done){pos=state.pos;feedback();return}
 if(!state||state.done){state={rows:[],order:data.map(shuffle),pos:0,done:false};emit('start')}
 pos=state.pos;ask()
}
const seconds=ms=>(ms/1000).toFixed(1)+'초'
function stop(){
 if(answering){const r=state.rows[pos];r.ms+=Date.now()-since;answering=false;save()}
 clearInterval(clock)
}
function close(){paused=false;stop();dialog.close();document.documentElement.classList.remove('training');home()}
dialog.oncancel=e=>{e.preventDefault();close()}
function pause(){
 if(!answering)return
 stop();paused=true
}
function resume(){
 if(!paused||document.hidden||!dialog.open)return
 paused=false;ask()
}
window.addEventListener('pagehide',pause)
window.addEventListener('pageshow',resume)
document.addEventListener('visibilitychange',()=>document.hidden?pause():resume())
function option(x){return s==='gsat'&&data.some(t=>t.opts.includes(x))?x:esc(x)}
function material(t,i){
 const table=t.table
 let text=t.html&&s==='gsat'?'<div class="figure">'+t.html+'</div>':''
 if(table)text+='<div class="sheet"><b>'+esc(table[0])+'</b><table>'+[table[1],...table[2]].filter(r=>r.length).map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</table></div>'
 if(t.p)text+='<div class="passage">'+t.p.split('\n').map((p,k)=>t.proof==null?esc(p):btn((k+1)+'　'+esc(p),'mark:'+k,'para '+(state.rows[i]?.proof===k?'selected':''))).join('\n')+'</div>'
 return text
}
function ask(){
 const t=data[pos],r=state.rows[pos]??={pick:null,ms:0}
 state.feedback=false;state.pos=pos;save()
 const nav='<div class="line meta"><small>'+esc(t.kind)+'　'+(pos+1)+' / '+data.length+'</small><time id="elapsed">'+seconds(r.ms)+'</time></div>'
 const long=t.proof!=null
 const label=long?'지문':t.table?'자료':t.html?'도형':'조건'
 const info=long?'<p class="hint">답의 근거가 되는 문단을 눌러 표시할 수 있어요.</p>':''
 const controls='<div class="jump">'+btn(label+' 보기','panel:0','selected')+btn('문제 보기','panel:1')+'</div>'
 const materialPane='<div class="reference">'+info+material(t,pos)+'</div>'
 const choices=state.order[pos].map((v,j)=>btn('<span>'+(j+1)+'</span>'+option(t.opts[v]),'pick:'+v,'choice')).join('')
 const action='<div class="send">'+(pos?btn('이전','prev'):'')+btn('보류','skip')+'<button data-act="submit" class="on" disabled>정답 확인</button></div>'
 show(nav+'<progress aria-label="진행 상황" value="'+(pos+1)+'" max="'+data.length+'"></progress>'+(long?controls:'')+'<div class="workspace '+(long?'long':'')+'">'+materialPane+'<div class="response"><h2>'+esc(t.stem)+'</h2>'+choices+action+'</div></div>','work')
 dialog.querySelectorAll('.jump button,.choice,.para').forEach(el=>el.setAttribute('aria-pressed',String(el.classList.contains('selected'))))
 if(long){
  const ref=dialog.querySelector('.reference')
  ref.scrollTop=r.scroll||0
  ref.onscroll=()=>{if(ref.offsetHeight)r.scroll=ref.scrollTop}
 }
 if(r.draft!=null)selectOption(r.draft)
 since=Date.now();answering=true
 clock=setInterval(()=>{dialog.querySelector('#elapsed').textContent=seconds(r.ms+Date.now()-since)},250)
}
function selectOption(v){
 const r=state.rows[pos];r.draft=v
 dialog.querySelectorAll('.choice').forEach(b=>{
  const on=b.dataset.act==='pick:'+v
  b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))
 })
 dialog.querySelector('[data-act="submit"]').disabled=false
 save()
}
function explain(i){
 const t=data[i],r=state.rows[i],order=state.order[i]
 const why=t.why.replace(/[①②③④⑤]/g,c=>'①②③④⑤'[order.indexOf('①②③④⑤'.indexOf(c))]||c)
 const ans=v=>v==null?'보류':(order.indexOf(v)+1)+'번 · '+option(t.opts[v])
 return '<div class="solution"><div>내 답　'+ans(r.pick)+'</div><strong>정답　'+ans(t.a)+'</strong>'+(t.proof!=null?'<p>'+(r.proof==null?'':r.proof===t.proof?'근거를 잘 찾았어요. ':'표시한 문단과 비교하세요. ')+'핵심 근거는 '+(t.proof+1)+'문단입니다.</p>':'')+'<p>'+esc(why)+'</p>'+(t.traps?.[t.opts[r.pick]]?'<p>'+esc(t.traps[t.opts[r.pick]])+'</p>':'')+'</div>'
}
function choose(v){
 if(!answering)return
 stop()
 const r=state.rows[pos]
 if(!('first' in r))r.first=v
 r.pick=v;delete r.draft;save()
 if(v===null){next();return}
 state.feedback=true;save();feedback()
}
function feedback(){
 const r=state.rows[pos],ok=r.pick===data[pos].a
 const more=data.some((_,i)=>!state.rows[i]||!('first' in state.rows[i]))
 show('<div class="verdict '+(ok?'correct':'incorrect')+'"><small>'+esc(data[pos].kind)+' · '+seconds(r.ms)+'</small><h2>'+(ok?'정답입니다':'풀이를 확인하세요')+'</h2></div>'+explain(pos)+'<details><summary>문제와 근거 다시 보기</summary>'+material(data[pos],pos)+'<p>'+esc(data[pos].stem)+'</p></details>'+btn(more?'다음 문제':'결과 보기','next','on forward'))
}
function next(){
 let i=data.findIndex((_,j)=>!state.rows[j]||!('first' in state.rows[j]))
 if(i<0){result();return}
 pos=i;ask()
}
function result(){
 stop()
 if(!state.done)emit('complete')
 state.done=true;state.feedback=false;save();home()
 const rows=state.rows,held=rows.findIndex(x=>x.pick===null),answered=rows.filter(x=>x.pick!==null).length
 const right=rows.filter((x,i)=>x.pick===data[i].a).length,first=rows.filter((x,i)=>x.first===data[i].a).length
 const total=rows.reduce((a,b)=>a+b.ms,0)
 const ratio=answered?Math.round(100*right/answered):0
 const ring='<div class="gauge" style="--score:'+ratio+'%"><b>'+(answered?ratio+'%':'—')+'</b></div>'
 show(ring+'<small>대표 '+rows.length+'문항 · 총 '+seconds(total)+'</small><h2>'+(answered?'제출한 '+answered+'문제 중 '+right+'문제 정답':'모두 보류했습니다')+'</h2><p>첫 시도 정답 '+first+'개 · 현재 보류 '+(rows.length-answered)+'개</p>'+(held<0?'':btn('보류 문제 풀기','again:'+held,'on'))+'<div class="solution continue"><strong>'+name+' 앱에서 계속하기</strong><p>'+benefit+'</p>'+stores+'</div><h3>시간 배분과 해설</h3>'+rows.map((r,i)=>'<details><summary>'+(i+1)+'번 · '+(r.pick==null?'보류':r.pick===data[i].a?'정답':'오답')+' · '+seconds(r.ms)+'</summary><progress max="'+Math.max(total,1)+'" value="'+r.ms+'"></progress>'+material(data[i],i)+'<p>'+esc(data[i].stem)+'</p>'+state.order[i].map((v,j)=>'<div>'+(j+1)+'. '+option(data[i].opts[v])+'</div>').join('')+explain(i)+btn('다시 풀기','again:'+i)+'</details>').join('')+'<p>같은 문항은 한 번만 집계합니다. 재풀이 시간은 합산됩니다.</p>','result')
}
document.addEventListener('click',e=>{
 const link=e.target.closest('[data-platform]');if(link)emit(link.dataset.platform==='1'?'android_click':'ios_click')
 const b=e.target.closest('[data-act]');if(!b)return
 const [cmd,arg]=b.dataset.act.split(':'),v=Number(arg)
 if(cmd==='close')close()
 if(cmd==='pick'&&answering)selectOption(v)
 if(cmd==='submit'&&answering&&state.rows[pos].draft!=null)choose(state.rows[pos].draft)
 if(cmd==='panel'){
  const pane=dialog.querySelector('.reference')
  if(v===1)state.rows[pos].scroll=pane.scrollTop
  dialog.querySelector('.workspace').classList.toggle('answer',v===1)
  dialog.querySelectorAll('.jump button').forEach((x,i)=>{x.classList.toggle('selected',i===v);x.setAttribute('aria-pressed',String(i===v))})
  if(v===0)pane.scrollTop=state.rows[pos].scroll||0
  dialog.scrollTop=0
 }
 if(cmd==='skip')choose(null)
 if(cmd==='next')next()
 if(cmd==='prev'||cmd==='again'){stop();pos=cmd==='prev'?pos-1:v;ask()}
 if(cmd==='result')result()
 if(cmd==='mark'&&answering){const on=!b.classList.contains('selected');state.rows[pos].proof=on?v:null;dialog.querySelectorAll('.para').forEach(x=>{x.classList.toggle('selected',on&&x===b);x.setAttribute('aria-pressed',String(on&&x===b))});save()}
})
document.addEventListener('keydown',e=>{if(answering&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&/^[1-5]$/.test(e.key))dialog.querySelectorAll('.choice')[+e.key-1]?.getClientRects().length&&dialog.querySelectorAll('.choice')[+e.key-1].click()})
fetch('/study/'+s+'-trial.json').then(r=>r.json()).then(q=>{
 data=q;home();start.disabled=false;start.onclick=startTrial
 if(location.hash==='#trial'||new URLSearchParams(location.search).has('practice')){
  if(state?.done)result();else startTrial()
  if(location.hash==='#trial')history.replaceState(history.state,'',location.pathname+location.search)
 }
}).catch(()=>{start.textContent='체험을 불러오지 못했습니다. 새로고침';start.disabled=false;start.onclick=()=>location.reload()})
