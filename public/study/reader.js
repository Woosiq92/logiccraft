(()=>{
 const article=document.querySelector('.study-read article,body.psat-read article')
 if(!article)return
 const h=article.querySelector('h1')
 const bar=document.createElement('div')
 bar.className='readbar'
 bar.style.setProperty('--readtone',article.style.getPropertyValue('--accent')||'#5144d7')
 document.body.append(bar)
 const tools=document.createElement('div')
 tools.className='reader-tools'
 tools.innerHTML='<span>글자 크기</span><button type="button">기본</button><button type="button">크게</button>'
 h.after(tools)
 const buttons=tools.querySelectorAll('button')
 function size(on){
  document.body.classList.toggle('large-read',on)
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(on))))
  update()
 }
 function update(){
  const r=article.getBoundingClientRect()
  bar.style.transform='scaleX('+Math.max(0,Math.min(1,(innerHeight-r.top)/r.height))+')'
 }
 buttons.forEach((b,i)=>b.onclick=()=>{size(!!i);try{localStorage.setItem('lc.readsize',String(i))}catch{}})
 let large=false
 try{large=localStorage.getItem('lc.readsize')==='1'}catch{}
 size(large)
 window.addEventListener('scroll',update,{passive:true})
 window.addEventListener('resize',update)
})()
