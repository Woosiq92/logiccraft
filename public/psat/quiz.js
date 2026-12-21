const modal=document.querySelector('dialog'),box=document.querySelector('#box')
const logic=[
['모든 연구원은 교육을 받았다. 민지는 교육을 받았다.','민지는 연구원이다.',1,'연구원이 아닌 사람도 교육을 받을 수 있습니다.'],
['모든 신청자는 번호표를 받았다. 지수는 번호표를 받지 않았다.','지수는 신청자가 아니다.',0,'조건의 대우도 참입니다.'],
['모든 심사자는 직원이다. 모든 직원은 출입증이 있다.','모든 심사자는 출입증이 있다.',0,'심사자는 직원에 포함되므로 직원의 조건이 적용됩니다.'],
['일부 학생은 선수다. 민호는 학생이다.','민호는 선수다.',1,'일부에 관한 조건으로 특정 학생의 소속을 알 수 없습니다.'],
['회의가 열리면 공지가 올라온다. 회의가 열리지 않았다.','공지가 올라오지 않았다.',1,'다른 이유로 공지가 올라올 수도 있습니다.']]
const titles=['분수 비교','증가율 계산','명제 판단','오늘의 PSAT','가중평균','비중 계산','배수 비교','단위 환산','할인 계산','거리 계산']
function start(mode){
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 let seed=mode===3?Number(day.replaceAll('-','')):Math.random()*4294967296>>>0
 const rand=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n)
 const results=[],used=new Set(),offset=rand(5)
 if(!modal.open)modal.showModal()
 dispatchEvent(new CustomEvent('lc:practice',{detail:{phase:'start',mode}}))
 function show(html){box.innerHTML=html;modal.scrollTop=0;box.querySelector('button')?.focus({preventScroll:true})}
 function next(){
 const i=results.length
 if(i===5){
 dispatchEvent(new CustomEvent('lc:practice',{detail:{phase:'complete',mode,score:results.filter(x=>x.ok).length}}))
 const skip=results.filter(x=>x.status==='건너뜀').length, slow=results.filter(x=>x.time>=30).length, rush=results.filter(x=>x.status==='오답'&&x.time<5).length
 const tip=skip>=2?'보류형 · 건너뛴 문제에서 첫 식만 다시 써 보세요.':slow>=2?'시간 과투자 가능성 · 30초가 지나면 풀이 방향을 다시 점검하세요.':rush>=2?'서두르는 편 · 답을 고르기 전에 단위와 기준값을 확인하세요.':'혼합형 · 오답과 가장 오래 걸린 문항을 비교해 보세요.'
 show('<small>이번 세트 풀이 성향</small><h2>5문제 중 '+results.filter(x=>x.ok).length+'문제 정답</h2><strong>'+tip+'</strong><details><summary>판단 기준</summary>보류 2회 이상, 30초 이상 풀이 2회 이상, 5초 미만 오답 2회 이상 순으로 확인합니다. 나머지는 혼합형입니다. 이번 연습에만 적용되는 참고 기준입니다.</details>'+results.map(x=>'<div>'+x.title+' · '+x.status+' · '+x.time+'초</div>').join('')+'<a class="cta" href="https://apps.apple.com/kr/app/id6781955472">앱에서 훈련 이어가기</a><button>다시 풀기</button>')
 box.querySelector('button').onclick=()=>start(mode);return}
 const type=mode===3?[0,1,2,4+rand(3),7+rand(3)][i]:mode,title=titles[type]
 let q,opts,key,why
 do{
 const a=2+rand(18),b=2+rand(8),r=5*(1+rand(8)),n=a*20,m=n+a*r/5
 function numeric(question,value,unit,step,formula){
 q=question;key=rand(3);opts=[0,1,2].map(j=>value+(j-key)*step+unit);why=formula+' = '+value+unit}
 switch(type){
 case 0:{let c=a+b,d=a+rand(6)+1,e=d+b+rand(4)
 if(a*e===c*d){q='';break}
 q='어느 분수가 더 클까요?';opts=[a+'/'+c,d+'/'+e];key=+(a*e<c*d);why='교차 곱을 비교하면 '+a+' × '+e+' = '+a*e+', '+d+' × '+c+' = '+d*c+'입니다.';break}
 case 1:numeric(n+'에서 '+m+'로 늘었다면 증가율은?',r,'%',2,'('+m+' − '+n+') ÷ '+n+' × 100');break
 case 2:{const [p,c,k,w]=logic[(offset+i)%5];q=p+'<br><br>“'+c+'”라는 결론이 반드시 성립할까요?';key=k;why=w;opts=['반드시 성립한다','단정할 수 없다'];break}
 case 4:numeric(a+'명의 평균은 60점, '+2*a+'명의 평균은 '+(60+3*b)+'점입니다. 전체 평균은?',60+2*b,'점',1,'(60 + 2 × '+(60+3*b)+') ÷ 3');break
 case 5:numeric(n+'명 중 '+(m-n)+'명의 비중은?',r,'%',2,(m-n)+' ÷ '+n+' × 100');break
 case 6:numeric(n*b+'원은 '+n+'원의 몇 배일까요?',b,'배',1,n*b+' ÷ '+n);break
 case 7:numeric(a+'시간 '+b*5+'분은 몇 분일까요?',a*60+b*5,'분',10,a+' × 60 + '+b*5);break
 case 8:numeric(n*100+'원을 '+r+'% 할인한 가격은?',n*(100-r),'원',100,n*100+' × '+(100-r)+' ÷ 100');break
 case 9:numeric('시속 '+6*a+'km로 '+b*10+'분간 이동한 거리는?',a*b,'km',1,6*a+' × '+b*10+' ÷ 60')
 }
 }while(!q||used.has(q+opts))
 used.add(q+opts)
 const top='<small>'+(mode===3?day+' · ':'')+title+'　'+(i+1)+' / 5</small>'
 show(top+'<h2>'+q+'</h2>'+[...opts,'건너뛰기'].map(x=>'<button>'+x+'</button>').join(''))
 const t=performance.now()
 box.querySelectorAll('button').forEach((btn,j)=>btn.onclick=()=>{
 let status=j===opts.length?'건너뜀':j===key?'정답':'오답',time=((performance.now()-t)/1000).toFixed(1)
 results.push({title,status,time,ok:j===key})
 show(top+'<h2>'+status+' · '+time+'초</h2><b>정답　'+opts[key]+'</b><p>'+why+'</p><button>'+(i===4?'결과 보기':'다음 문제')+'</button>')
 box.querySelector('button').onclick=next
 })
 }
 next()
}
const practice=new URLSearchParams(location.search).get('practice');if(/^[0-9]$/.test(practice))start(Number(practice))
