/* 문제 그림. 전부 계산으로 그린다. 검은 선 = 아는 것, 강조색(.q) = 문제가 묻는 것. viewBox 200x200 */
(function(){
const L=(a,b,c,d,k='')=>`<line x1="${a.toFixed(2)}" y1="${b.toFixed(2)}" x2="${c.toFixed(2)}" y2="${d.toFixed(2)}" class="${k}"/>`;
const C=(x,y,r,k='')=>`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}" class="${k}"/>`;
const PA=(p,k='',z)=>`<path d="M${p.map(q=>q[0].toFixed(2)+' '+q[1].toFixed(2)).join('L')}${z?'Z':''}" class="${k}"/>`;
const T=(x,y,s,k='')=>`<text x="${x}" y="${y}" class="${k}">${s}</text>`;
const N=20000,sv=new Uint8Array(N+1).fill(1);sv[0]=sv[1]=0;for(let i=2;i*i<=N;i++)if(sv[i])for(let j=i*i;j<=N;j+=i)sv[j]=0;
const pr=n=>sv[n]===1, TAU=Math.PI*2;
const pol=(x,y,r,a)=>[x+r*Math.cos(a),y+r*Math.sin(a)];
const F={};
F.congruent_number=()=>{const k=24,x=20,y=118,w=20/3*k,h=1.5*k;
 return PA([[x,y],[x+w,y],[x+w,y-h]],'qf',1)+PA([[x,y],[x+w,y],[x+w,y-h]],'',1)+PA([[x+w-7,y],[x+w-7,y-7],[x+w,y-7]],'t')
 +T(x+w/2,y+15,'20/3','m')+T(x+w+5,y-h/2+3,'3/2','s')+T(x+w/2-12,y-h/2-9,'41/6','m')+T(x+w*.68,y-7,'5','m q b')};
F.riemann=()=>{ // |zeta(1/2+it)| : Borwein 가속
 const n=40;let d=[],s=0,f=1;const lf=[0];for(let i=1;i<=2*n;i++)lf[i]=lf[i-1]+Math.log(i);
 for(let i=0;i<=n;i++){s+=Math.exp(Math.log(n)+lf[n+i-1]+i*Math.log(4)-lf[n-i]-lf[2*i]);d[i]=s}
 const z=t=>{let a=0,b=0;for(let k=0;k<n;k++){const c=(k%2?-1:1)*(d[k]-d[n])/Math.sqrt(k+1),h=-t*Math.log(k+1);a+=c*Math.cos(h);b+=c*Math.sin(h)}
  a/=-d[n];b/=-d[n];const r=Math.SQRT2,h=-t*Math.log(2),u=1-r*Math.cos(h),v=-r*Math.sin(h);return Math.hypot(a,b)/Math.hypot(u,v)};
 const p=[];for(let i=0;i<=400;i++){const t=i/8;p.push([10+i*.45,150-z(t)*28])}
 return L(10,150,190,150,'t')+PA(p)+[14.1347,21.022,25.0109,30.4249,32.9351,37.5862,40.9187,43.3271,48.0052,49.7738].map(t=>C(10+t*3.6,150,2.6,'qd')).join('')};
F.collatz=()=>{let n=27,a=[n];while(n>1){n=n%2?3*n+1:n/2;a.push(n)}const m=Math.max(...a);
 const p=a.map((v,i)=>[12+i*176/(a.length-1),172-v/m*140]);return L(12,172,188,172,'t')+PA(p)+C(...p[p.length-1],3.2,'qd')};
F.twin_prime=()=>{let x=0,y=0,dx=1,dy=0,st=1,o='',n=1;const c=4.5;const put=()=>{if(pr(n)){const tw=pr(n+2)||(n>2&&pr(n-2));o+=C(100+x*c,100+y*c,tw?1.9:1.1,tw?'qd':'d')}};
 put();while(st<40){for(let k=0;k<2;k++){for(let i=0;i<st;i++){x+=dx;y+=dy;n++;put()}[dx,dy]=[dy,-dx]}st++}return o};
F.goldbach=()=>{let o='';for(let n=4;n<=1400;n+=4){let g=0;for(let p=2;p<=n/2;p++)if(pr(p)&&pr(n-p))g++;o+=C(12+n/1400*176,172-g*2.35,1.2,g<4?'qd':'d')}return L(12,174,188,174,'t')+o};
F.inscribed_square=()=>{const p=[];const r=a=>64*(1+Math.sin(2*a)*(.2+.24*Math.cos(a-.6)+.1*Math.sin(3*a)));for(let i=0;i<360;i++)p.push(pol(100,104,r(i*TAU/360+0),i*TAU/360+.3));
 const s=[0,1,2,3].map(k=>pol(100,104,64,k*TAU/4+.3));return PA(p,'',1)+PA(s,'q',1)+s.map(q=>C(...q,3,'qd')).join('')};
F.hadwiger_nelson=()=>{const s=88,O=[100,30],h=a=>{const A=pol(...O,s,a-Math.PI/6),B=pol(...O,s,a+Math.PI/6);return[A,B,[A[0]+B[0]-O[0],A[1]+B[1]-O[1]]]};
 const t=Math.asin(1/(2*Math.sqrt(3))),a=h(Math.PI/2-t),b=h(Math.PI/2+t),e=(p,q,k)=>L(...p,...q,k);
 return [a,b].map(v=>e(O,v[0])+e(O,v[1])+e(v[0],v[1])+e(v[0],v[2])+e(v[1],v[2])).join('')+e(a[2],b[2],'q')+[O,...a,...b].map(p=>C(...p,4,'w')).join('')};
F.kepler=()=>{let o='';const r=20;for(let i=0;i<4;i++)for(let j=0;j<=i;j++)o+=C(100+(j-i/2)*2*r,48+i*r*Math.sqrt(3),r);return o};
F.honeycomb=()=>{let o='';const r=17;for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const x=100+(i+(j&1)/2)*r*Math.sqrt(3),y=100+j*r*1.5;if(Math.hypot(x-100,y-100)>72)continue;o+=PA([0,1,2,3,4,5].map(k=>pol(x,y,r,k*TAU/6+TAU/12)),'',1)}return o};
F.perfect_cuboid=()=>{const x=26,y=70,w=110,h=86,a=38,b=-30;const P=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],Q=P.map(p=>[p[0]+a,p[1]+b]);
 return PA(P,'',1)+PA([P[0],Q[0],Q[1],P[1]])+PA([Q[1],Q[2],P[2]])+PA([Q[0],Q[3],Q[2]],'t')+L(...P[3],...Q[3],'t')+L(...P[3],...Q[1],'q')+T(x+w/2,y+h+15,'240','m')+T(x-5,y+h/2+4,'117','e')+T(x+w+24,y+h-4,'44','s')+T(78,92,'?','m q b')};
F.mertens_gap=()=>{const M=2000,mu=new Int8Array(M+1).fill(1);for(let i=2;i<=M;i++)if(pr(i)){for(let j=i;j<=M;j+=i)mu[j]*=-1;for(let j=i*i;j<=M;j+=i*i)mu[j]=0}
 let s=0;const p=[],u=[],v=[];for(let n=1;n<=M;n++){s+=mu[n];const x=12+n/M*176;if(n%3==0)p.push([x,100-s*1.6]);if(n%20==1){u.push([x,100-Math.sqrt(n)*1.6]);v.push([x,100+Math.sqrt(n)*1.6])}}return PA(u,'t')+PA(v,'t')+PA(p)};
F.gilbreath=()=>{let a=[];for(let i=2;a.length<26;i++)if(pr(i))a.push(i);let o='',r=0;while(a.length>1){a=a.slice(1).map((v,i)=>Math.abs(v-a[i]));a.forEach((v,i)=>{if(v)o+=C(20+i*6.6+r*3.3,26+r*6.2,i?Math.min(2.6,.8+v*.35):2.7,i?'d':'qd')});r++}return o};
F.sunflower=()=>{let o='';for(let k=0;k<3;k++){const a=k*TAU/3-TAU/4,c=pol(100,104,36,a);o+=`<ellipse cx="${c[0]}" cy="${c[1]}" rx="52" ry="27" transform="rotate(${a*360/TAU} ${c[0]} ${c[1]})"/>`;o+=C(...pol(100,104,58,a+.17),2.6,'d')+C(...pol(100,104,62,a-.17),2.6,'d')}return o+C(97,104,3,'qd')+C(104,102,3,'qd')};
F.lonely_runner=()=>{const t=.2,v=[1,2,3,4];return C(100,100,66)+C(100,34,5,'qd')+v.map(s=>C(...pol(100,100,66,-TAU/4+s*t*TAU),4,'d')).join('')+PA([...Array(15)].map((_,i)=>pol(100,100,78,-TAU/4-TAU*.2+i/14*TAU*.4)),'q')};
F.hadamard=()=>{let o='';const c=10.4;for(let i=0;i<16;i++)for(let j=0;j<16;j++){let b=i&j,k=0;while(b){k^=b&1;b>>=1}if(!k)o+=`<rect x="${(17+j*c).toFixed(1)}" y="${(17+i*c).toFixed(1)}" width="${c}" height="${c}" class="d"/>`}return o+`<rect x="17" y="17" width="${16*c}" height="${16*c}"/>`};
F.double_bubble=()=>{const r=48,h=r*Math.sqrt(3)/2,A=[],B=[];for(let i=0;i<=60;i++){const a=TAU/6+i/60*TAU*2/3;A.push(pol(76,100,r,a));B.push(pol(124,100,r,Math.PI-a))}return PA(A)+PA(B)+L(100,100-h,100,100+h)};
F.pi_normal=()=>{const D=700,u=10n**BigInt(D+10),at=x=>{let t=u/BigInt(x),s=t,k=1n,g=1;const q=BigInt(x*x);while(t){t/=q;k+=2n;g=-g;s+=BigInt(g)*(t/k)}return s};
 const ds=(4n*(4n*at(5)-at(239))).toString().slice(0,D);let x=0,y=0;const p=[[0,0]];for(const c of ds){const a=+c*TAU/10-TAU/4;x+=Math.cos(a);y+=Math.sin(a);p.push([x,y])}
 const X=p.map(q=>q[0]),Y=p.map(q=>q[1]),a=Math.min(...X),b=Math.max(...X),c=Math.min(...Y),d=Math.max(...Y),k=160/Math.max(b-a,d-c);const q=p.map(v=>[100+(v[0]-(a+b)/2)*k,100+(v[1]-(c+d)/2)*k]);return PA(q,'n')+C(...q[q.length-1],3.2,'qd')};
F.legendre=()=>{let o='';for(let n=1;n<=24;n++){const y=14+n*7;o+=L(18,y,18+n*6.8,y,'t');for(let m=n*n;m<=(n+1)**2;m++)if(pr(m))o+=C(18+(m-n*n)*3.4,y,1.7,'d')}return o};
F.kakeya=()=>{const p=[],f=a=>[100+26*(2*Math.cos(a)+Math.cos(2*a)),100+26*(2*Math.sin(a)-Math.sin(2*a))];for(let i=0;i<240;i++)p.push(f(i*TAU/240));
 const g=(a,k)=>{const A=f(-a/2),B=f(-a/2+Math.PI);return L(...A,...B,k)};return PA(p,'',1)+[.5,1.2,1.9,2.6,3.3,4,4.7,5.4].map(a=>g(a,'t')).join('')+g(.9,'q')};
F.moore57=()=>{let o='',a=[],b=[];for(let i=0;i<5;i++){a.push(pol(100,104,72,i*TAU/5-TAU/4));b.push(pol(100,104,36,i*TAU/5-TAU/4))}for(let i=0;i<5;i++)o+=L(...a[i],...a[(i+1)%5])+L(...a[i],...b[i])+L(...b[i],...b[(i+2)%5]);return o+[...a,...b].map(p=>C(...p,4,'w')).join('')};
F.fermat=()=>{const p=[];for(let i=-60;i<=60;i++){const x=i/60*1.75;p.push([100+x*44,100-Math.cbrt(1-x*x*x)*44])}return L(16,100,184,100,'t')+L(100,16,100,184,'t')+PA(p)+C(144,100,3.2,'d')+C(100,56,3.2,'d')};
F.moving_sofa=()=>{const u=40,r=2/Math.PI*u,X=100,Y=124,p=[];for(let i=0;i<=30;i++)p.push(pol(X-r,Y-u,0,0));const q=[[X-r-u,Y]];for(let i=0;i<=30;i++)q.push(pol(X-r,Y,u,Math.PI+i/30*Math.PI/2));for(let i=0;i<=30;i++)q.push(pol(X+r,Y,u,-Math.PI/2+i/30*Math.PI/2));for(let i=0;i<=40;i++)q.push(pol(X,Y,r,-i/40*Math.PI));
 return PA(q,'qf',1)+PA(q,'q',1)+L(10,Y-u,190,Y-u,'t')+L(10,Y,190,Y,'t')};
F.happy_ending=()=>{const p=[[34,60],[150,38],[170,140],[62,160],[96,84]];return PA([p[0],p[1],p[2],p[3]],'q',1)+p.map(q=>C(...q,4,'d')).join('')};
F.n2plus1=()=>{let o='';for(let n=1;n<=100;n++){const i=n-1,p=pr(n*n+1);o+=C(19+i%10*18,19+(i/10|0)*18,p?5.5:1.6,p?'qd':'d')}return o};
F.euler_gamma=()=>{const X=x=>16+(x-1)*24,Y=y=>170-y*136;let o='';for(let n=1;n<=7;n++){const p=[[X(n),Y(1/n)],[X(n+1),Y(1/n)]];for(let i=20;i>=0;i--){const x=n+i/20;p.push([X(x),Y(1/x)])}o+=PA(p,'qf',1)+PA([[X(n),170],[X(n),Y(1/n)],[X(n+1),Y(1/n)],[X(n+1),170]],'t')}
 const c=[];for(let i=0;i<=140;i++){const x=1+i/20;c.push([X(x),Y(1/x)])}return o+PA(c)+L(16,170,184,170)};
F.erdos_straus=()=>{const R=(y,l,k)=>{let x=20,o='';l.forEach(v=>{const w=v[0]*200;o+=`<rect x="${x}" y="${y}" width="${w}" height="34" class="${k}"/>`+T(x+w/2,y+21,v[1],'m');x+=w});return o};return R(52,[[.8,'4/5']],'')+R(104,[[.5,'1/2'],[.2,'1/5'],[.1,'1/10']],'q')};
F.ramsey55=()=>{const p=[0,1,2,3,4].map(i=>pol(100,106,78,i*TAU/5-TAU/4));let o='';for(let i=0;i<5;i++)o+=L(...p[i],...p[(i+1)%5])+L(...p[i],...p[(i+2)%5],'q');return o+p.map(q=>C(...q,4.5,'w')).join('')};
F.kissing5=()=>C(100,100,27,'qf')+C(100,100,27,'q')+[0,1,2,3,4,5].map(i=>C(...pol(100,100,54,i*TAU/6),27)).join('');
F.four_color=()=>C(100,100,78)+C(100,100,32)+[0,1,2].map(i=>{const a=i*TAU/3-TAU/4;return L(...pol(100,100,32,a),...pol(100,100,78,a))}).join('')+[1,2,3].map(i=>T(...pol(100,104,55,i*TAU/3-TAU/4-TAU/6).map(v=>v.toFixed(1)),i,'m b')).join('')+T(100,105,4,'m q b');
F.p_np=()=>{const a=[],b=[];for(let i=0;i<8;i++){a.push(pol(100,100,80,i*TAU/8+TAU/16));b.push(pol(100,100,42,i*TAU/8+TAU/16))}let o='';for(let i=0;i<8;i++){const j=(i+1)%8;o+=L(...a[i],...a[j],'t')+L(...b[i],...b[(i+1)%8],'t')+L(...a[i],...b[i],'t')}
 const w=[];for(let i=0;i<8;i+=2)w.push(a[i],b[i],b[i+1],a[i+1]);return o+PA(w,'q',1)+[...a,...b].map(p=>C(...p,4,'w')).join('')};
F.borsuk=()=>C(100,100,74)+[0,1,2].map(i=>L(100,100,...pol(100,100,74,i*TAU/3-TAU/4),'q')).join('');
F.erdos_distinct=()=>{let o='';const s=new Set();for(let i=0;i<5;i++)for(let j=0;j<5;j++){const k=i*i+j*j;if(k&&!s.has(k)){s.add(k);o+=L(28,172,28+i*36,172-j*36,'q')}}for(let i=0;i<5;i++)for(let j=0;j<5;j++)o+=C(28+i*36,172-j*36,4,'d');return o};
F.graceful_tree=()=>{const n=[[50,60,0],[150,60,4],[24,138,5],[76,138,3],[128,138,1],[176,138,2]],e=[[0,1],[0,2],[0,3],[1,4],[1,5]];
 return e.map(([a,b])=>{const p=n[a],q=n[b];return L(p[0],p[1],q[0],q[1])+C((p[0]+q[0])/2,(p[1]+q[1])/2,8,'wn')+T((p[0]+q[0])/2,(p[1]+q[1])/2+4,Math.abs(p[2]-q[2]),'m q')}).join('')+n.map(p=>C(p[0],p[1],13,'w')+T(p[0],p[1]+4,p[2],'m')).join('')};
F.keller=()=>{let o='';const s=36,h=[0,14,25,8,19];for(let i=0;i<5;i++)for(let j=-1;j<6;j++){const y0=Math.max(10,10+j*s+h[i]),y1=Math.min(190,10+(j+1)*s+h[i]);if(y1>y0)o+=`<rect x="${10+i*s}" y="${y0}" width="${s}" height="${y1-y0}"/>`}
 return o+`<rect x="82" y="${10+s+25}" width="36" height="36" class="qf"/><rect x="82" y="${10+2*s+25}" width="36" height="36" class="qf"/>`+L(82,10+2*s+25,118,10+2*s+25,'q')};
F.fermat_primes=()=>{const p=[...Array(17)].map((_,i)=>pol(100,100,80,i*TAU/17-TAU/4));return C(100,100,80,'t')+PA(p,'',1)+p.map(q=>C(...q,3,'qd')).join('')};
F.singmaster=()=>{let o='';for(let n=0;n<=16;n++){let c=1;for(let k=0;k<=n;k++){o+=C(100+(k-n/2)*10.6,16+n*10.4,c===120?4.4:1.7,c===120?'qd':'d');c=c*(n-k)/(k+1)}}return o};
F.aliquot=()=>{const a=[30];while(a[a.length-1]>1){const n=a[a.length-1];let s=0;for(let i=1;i<n;i++)if(n%i===0)s+=i;a.push(s)}const p=a.map((v,i)=>[14+i*172/(a.length-1),172-v/259*140]);return L(14,172,186,172,'t')+PA(p)+p.map(q=>C(...q,2.6,'d')).join('')+C(...p[p.length-1],4,'qd')};
F.magic_square_squares=()=>{const v=['373²','289²','565²','360721','425²','23²','205²','527²','222121'];let o='';v.forEach((t,i)=>{const x=16+i%3*56,y=16+(i/3|0)*56,q=i===3||i===8;o+=(q?`<rect x="${x}" y="${y}" width="56" height="56" class="qf"/>`:'')+`<rect x="${x}" y="${y}" width="56" height="56"/>`+T(x+28,y+32,t,q?'m q':'m')});return o};
F.cramer=()=>{let o='',l=2;const u=[];for(let n=3;n<=12000;n++)if(pr(n)){o+=L(12+n/12000*176,172,12+n/12000*176,172-(n-l)*1.7,'n');l=n}for(let n=20;n<=12000;n+=60)u.push([12+n/12000*176,172-Math.log(n)**2*1.7]);return o+PA(u,'q')};
F.hirsch=()=>{const A=[[34,70],[130,70],[130,166],[34,166]],B=A.map(p=>[p[0]+38,p[1]-36]);return PA(A,'',1)+PA([A[0],B[0],B[1],A[1]])+PA([B[1],B[2],A[2]])+PA([B[0],B[3],B[2]],'t')+L(...A[3],...B[3],'t')+PA([A[3],A[2],A[1],B[1]],'q')+C(...A[3],4.5,'qd')+C(...B[1],4.5,'qd')};
F.sendov_conj=()=>{const z=[[.62,.6],[-.9,.15],[.1,-.85]],s=[z[0][0]+z[1][0]+z[2][0],z[0][1]+z[1][1]+z[2][1]],m=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],q=[m(z[0],z[1]),m(z[1],z[2]),m(z[0],z[2])].reduce((a,b)=>[a[0]+b[0],a[1]+b[1]]);
 const d=m(s,s).map((v,i)=>v-3*q[i]),r=Math.sqrt(Math.hypot(...d)),t=Math.atan2(d[1],d[0])/2,w=[r*Math.cos(t),r*Math.sin(t)],P=p=>[100+p[0]*78,100-p[1]*78];
 return C(100,100,78)+z.map(p=>C(...P(p),4.5,'d')).join('')+[1,-1].map(k=>C(...P([(s[0]+k*w[0])/3,(s[1]+k*w[1])/3]),4.5,'qd')).join('')};
F.hilbert16=()=>{const run=(x,y,n)=>{const p=[];for(let i=0;i<n;i++){const h=.01,f=(a,b)=>[b,(1-a*a)*b-a],k=f(x,y),l=f(x+h/2*k[0],y+h/2*k[1]);x+=h*l[0];y+=h*l[1];if(i%6===0)p.push([x,y])}return p},S=p=>p.map(q=>[100+q[0]*32,100-q[1]*29]);
 return PA(S(run(.1,0,2200)),'n')+PA(S(run(2.7,2.7,900)),'n')+PA(S(run(...run(2,0,6000).pop(),668)),'q',1)};
F.cap_set=()=>{let o='';const s=new Set(['0,0','0,1','1,0','1,1']);for(let i=0;i<3;i++)for(let j=0;j<3;j++){const q=s.has(i+','+j);o+=C(44+i*56,44+j*56,q?13:5,q?'qd':'d')}return o};
const CAP={
 "congruent_number": "넓이가 5인 직각삼각형. 세 변이 모두 유리수다.",
 "riemann": "실수부가 1/2인 직선 위에서 본 제타 함수의 크기. 주황 점이 처음 나오는 영점 열 개다.",
 "collatz": "27에서 시작하면 111단계 만에 1에 닿는다.",
 "twin_prime": "수를 나선으로 늘어놓고 소수만 찍었다. 주황이 쌍둥이 소수다.",
 "goldbach": "가로는 짝수, 세로는 그 수를 두 소수의 합으로 쓰는 방법의 수.",
 "inscribed_square": "닫힌 곡선과, 네 꼭짓점이 모두 그 위에 놓인 정사각형.",
 "hadwiger_nelson": "이어진 두 점의 거리는 모두 같다. 이 일곱 점은 세 가지 색으로 칠할 수 없다.",
 "kepler": "과일 가게에서 쌓는 방식. 케플러가 가장 빽빽하다고 본 쌓기다.",
 "honeycomb": "평면을 같은 넓이로 나눌 때 경계가 가장 짧은 모양.",
 "perfect_cuboid": "모서리와 면의 대각선은 모두 정수다. 속을 가로지르는 주황 선만 정수가 아니다.",
 "mertens_gap": "2000까지의 메르텐스 함수. 회색 곡선은 추측이 말한 한계다.",
 "gilbreath": "소수의 차를 구하고, 그 차의 차를 거듭 구한다. 주황 점은 모두 1이다.",
 "sunflower": "세 집합 가운데 어느 둘을 골라도 겹치는 부분이 똑같다.",
 "lonely_runner": "주자 다섯 명. 주황 주자에게서 모두가 한 바퀴의 5분의 1 이상 떨어진 순간이다.",
 "hadamard": "16×16 하다마르 행렬. 어느 두 줄을 견주어도 같은 칸이 정확히 절반이다.",
 "double_bubble": "부피가 같은 두 거품을 가장 작은 면으로 감쌌을 때의 단면.",
 "pi_normal": "π의 숫자 700개를 열 방향으로 바꿔 따라간 길.",
 "legendre": "한 줄이 이웃한 두 제곱수 사이다. 점은 그 안의 소수다.",
 "kakeya": "바늘이 한 바퀴 돌 수 있는 도형. 넓이는 이보다 더 줄일 수 있다.",
 "moore57": "차수가 3인 무어 그래프. 차수 57짜리가 있는지는 모른다.",
 "fermat": "x³+y³=1의 곡선. 두 좌표가 모두 유리수인 점은 이 둘뿐이다.",
 "moving_sofa": "해머즐리가 1968년에 찾은 소파. 폭 1인 복도의 모퉁이를 돌 수 있고 넓이는 약 2.207이다.",
 "happy_ending": "어느 세 점도 한 직선 위에 있지 않은 점 다섯 개. 그중 넷은 늘 볼록 사각형을 이룬다.",
 "n2plus1": "1부터 100까지의 n. 큰 점은 n²+1이 소수인 자리다.",
 "euler_gamma": "계단과 곡선 사이의 주황 넓이를 끝없이 더하면 오일러 상수가 된다.",
 "erdos_straus": "4/5는 1/2, 1/5, 1/10의 합이다.",
 "ramsey55": "다섯 명이면 같은 색 삼각형을 피할 수 있다. 여섯 명부터는 피할 수 없다.",
 "kissing5": "2차원의 답은 6이다. 5차원의 답은 모른다.",
 "four_color": "네 지역이 서로 모두 맞닿아 세 가지 색으로는 모자란 지도.",
 "p_np": "모든 점을 한 번씩 지나는 길. 맞는지 확인하기는 쉽지만 찾기는 어렵다.",
 "borsuk": "원판을 셋으로 나누면 조각마다 지름이 원래보다 작아진다.",
 "erdos_distinct": "점 25개를 격자로 놓으면 서로 다른 거리는 14가지다.",
 "graceful_tree": "점에 0부터 5까지 붙였더니 선마다 두 수의 차가 1부터 5까지 한 번씩 나온다.",
 "keller": "평면을 같은 정사각형으로 덮으면 변 하나를 온전히 맞댄 두 개가 꼭 있다.",
 "fermat_primes": "17은 페르마 소수다. 그래서 정십칠각형을 자와 컴퍼스로 그릴 수 있다.",
 "singmaster": "파스칼 삼각형의 17번째 줄까지. 주황이 120이 나오는 자리다.",
 "aliquot": "30에서 시작해 약수의 합을 거듭 구하면 1에 닿는다.",
 "magic_square_squares": "가로·세로·대각선의 합이 모두 같다. 주황 두 칸만 제곱수가 아니다.",
 "cramer": "12000까지 이웃한 소수의 간격. 주황은 로그의 제곱이다.",
 "hirsch": "정육면체에서 가장 먼 두 꼭짓점은 모서리 세 개면 이어진다.",
 "sendov_conj": "검은 점은 세제곱 다항식의 근, 주황 점은 미분해서 0이 되는 자리.",
 "hilbert16": "어디서 출발해도 주황 고리로 끌려간다.",
 "cap_set": "아홉 칸에서 네 점을 골랐다. 양 끝이 이어진 판에서도 셋이 한 줄에 놓이지 않는다."
};
const memo={};
// 같은 그림을 다시 계산하지 않는다. 검색창에 글자를 칠 때마다 목록 전체를 새로 그리기 때문이다.
window.FIG={ids:Object.keys(F),cap:CAP,has:id=>!!F[id],svg:id=>F[id]?(memo[id]=memo[id]||`<svg class="fig" viewBox="0 0 200 200" role="img" aria-label="${CAP[id]}">${F[id]()}</svg>`):''};
})();
