/* Montaje de las piezas, topología y análisis. */
/* Une las piezas de todos los archivos, las centra y las pasa a "sopa" de triángulos Float32 (9 números por triángulo) */
function monta(L,o={}){const bb=[1/0,1/0,1/0,-1/0,-1/0,-1/0],Y=o.yup?[1,0,0,0,0,0,1,0,0,-1,0,0,0,0,0,1]:null,k=o.k||1,E=k!==1?[k,0,0,0,0,k,0,0,0,0,k,0,0,0,0,1]:null;
  for(const p of L){p.M=mmul(E,mmul(Y,p.M||null));const M=p.M,A=p.gcode?p.gcode.S:p.S||p.V||p.puntos||p.lineas;
    for(let i=0;i+2<A.length;i+=3){let x=A[i],y=A[i+1],z=A[i+2];if(M){const a=M[0]*x+M[4]*y+M[8]*z+M[12],b=M[1]*x+M[5]*y+M[9]*z+M[13];z=M[2]*x+M[6]*y+M[10]*z+M[14];x=a;y=b;}
      if(x-x!==0||y-y!==0||z-z!==0)continue;if(x<bb[0])bb[0]=x;if(y<bb[1])bb[1]=y;if(z<bb[2])bb[2]=z;if(x>bb[3])bb[3]=x;if(y>bb[4])bb[4]=y;if(z>bb[5])bb[5]=z;}}
  if(!(bb[3]>=bb[0]))throw Error("El archivo no contiene geometría.");
  const O=o.O||[(bb[0]+bb[3])/2,(bb[1]+bb[4])/2,bb[2]],R=[];let malos=0;
  for(const p of L){const M=p.M,q={nx:p.nx||0,nombre:p.nombre||"Pieza",color:p.color||null,tex:p.tex||null,metal:p.metal,rug:p.rug,rec:p.rec||0},A=p.gcode?p.gcode.S:p.S||p.V||p.puntos||p.lineas;
    const tr=(A,I)=>{const n=I?I.length:A.length/3,P=new Float32Array(n*3);for(let i=0;i<n;i++){const j=(I?I[i]:i)*3;let x=A[j],y=A[j+1],z=A[j+2];if(M){const a=M[0]*x+M[4]*y+M[8]*z+M[12],b=M[1]*x+M[5]*y+M[9]*z+M[13];z=M[2]*x+M[6]*y+M[10]*z+M[14];x=a;y=b;}P[i*3]=x-O[0];P[i*3+1]=y-O[1];P[i*3+2]=z-O[2];}return P;};
    if(p.gcode){q.gcode={...p.gcode,S:tr(A)};R.push(q);continue;}
    if(p.puntos){q.puntos=tr(A);if(p.C)q.C=p.C;R.push(q);continue;}
    if(p.lineas){q.lineas=tr(A);R.push(q);continue;}
    const I=p.I;q.P=tr(A,I);const n=q.P.length/3;
    const exp=(V,k,T)=>{if(!V)return null;const r=new T(n*k);for(let i=0;i<n;i++)for(let c=0;c<k;c++)r[i*k+c]=V[(I?I[i]:i)*k+c];return r;};
    q.N=p.N||exp(p.VN,3,Float32Array);q.UV=p.UV||exp(p.VU,2,Float32Array);q.C=p.C||exp(p.VC,4,Uint8Array);q.fid=p.fid||null;
    const det=M?M[0]*(M[5]*M[10]-M[9]*M[6])-M[4]*(M[1]*M[10]-M[9]*M[2])+M[8]*(M[1]*M[6]-M[5]*M[2]):1;
    if(q.N&&M){const s=Math.sign(det)||1;for(let i=0;i<q.N.length;i+=3){const x=q.N[i],y=q.N[i+1],z=q.N[i+2];
      /* cofactores: la normal se transforma con la inversa traspuesta */
      const X=((M[5]*M[10]-M[9]*M[6])*x-(M[1]*M[10]-M[9]*M[2])*y+(M[1]*M[6]-M[5]*M[2])*z)*s,Yy=(-(M[4]*M[10]-M[8]*M[6])*x+(M[0]*M[10]-M[8]*M[2])*y-(M[0]*M[6]-M[4]*M[2])*z)*s,Z=((M[4]*M[9]-M[8]*M[5])*x-(M[0]*M[9]-M[8]*M[1])*y+(M[0]*M[5]-M[4]*M[1])*z)*s;q.N[i]=X;q.N[i+1]=Yy;q.N[i+2]=Z;}}
    if(det<0){const g=(A,k)=>{if(A)for(let t=0;t<n;t+=3)for(let c=0;c<k;c++){const a=(t+1)*k+c,b=(t+2)*k+c,x=A[a];A[a]=A[b];A[b]=x;}};g(q.P,3);g(q.N,3);g(q.UV,2);g(q.C,4);}
    const m=limpia(q);if(m){malos+=m;q.malos=m;if(!q.P.length)continue;}
    R.push(q);}
  if(!R.length)throw Error("El archivo no contiene geometría.");
  return{L:R,O,bb,malos};
}
/* Quita los triángulos con coordenadas imposibles (NaN, infinito o un vértice que no existe) y dice cuántos eran */
function limpia(q){const P=q.P,nt=P.length/9;let n=0;const mal=t=>{let s=0;for(let k=t*9;k<t*9+9;k++)s+=P[k]-P[k];return s!==0;};for(let t=0;t<nt;t++)if(mal(t))n++;if(!n)return 0;
  const ok=[];for(let t=0;t<nt;t++)if(!mal(t))ok.push(t);for(const[c,k]of[["P",9],["N",9],["UV",6],["C",12],["fid",1]]){const A=q[c];if(!A)continue;const r=new A.constructor(ok.length*k);ok.forEach((t,i)=>r.set(A.subarray(t*k,t*k+k),i*k));q[c]=r;}return n;}
/* Topología: une vértices, busca vecinos, aristas vivas, errores y normales suaves */
function topo(P,o={}){const nt=P.length/9,nc=nt*3;let mx=[-1/0,-1/0,-1/0],mn=[1/0,1/0,1/0];
  for(let i=0;i<P.length;i+=3)for(let c=0;c<3;c++){const v=P[i+c];if(v<mn[c])mn[c]=v;if(v>mx[c])mx[c]=v;}
  const F=new Float32Array(nc);let vol=0,area=0,deg=0;const cm=[0,0,0];
  for(let t=0,i=0;t<nt;t++,i+=9){const ax=P[i],ay=P[i+1],az=P[i+2],ux=P[i+3]-ax,uy=P[i+4]-ay,uz=P[i+5]-az,vx=P[i+6]-ax,vy=P[i+7]-ay,vz=P[i+8]-az,x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z);
    if(l>1e-14){F[t*3]=x/l;F[t*3+1]=y/l;F[t*3+2]=z/l;}else deg++;area+=l/2;const d=(ax*x+ay*y+az*z)/6;vol+=d;cm[0]+=d*(ax+P[i+3]+P[i+6])/4;cm[1]+=d*(ay+P[i+4]+P[i+7])/4;cm[2]+=d*(az+P[i+5]+P[i+8])/4;}
  const inf={tri:nt,vol,area,cm:vol?cm.map(x=>x/vol):[0,0,0],mn,mx,deg},R={inf};
  if(nt>(o.max||4e6)){R.grande=1;return R;}
  const dg=Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])||1,q=1/(dg*1e-6);
  let tz=1024;while(tz<nc)tz*=2;const H=new Int32Array(tz).fill(-1),W=new Uint32Array(nc),K=new Int32Array(nc);let nv=0;const G=new Int32Array(nc*3);
  for(let i=0;i<nc;i++){const x=Math.round((P[i*3]-mn[0])*q),y=Math.round((P[i*3+1]-mn[1])*q),z=Math.round((P[i*3+2]-mn[2])*q);let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791));h=(h^h>>>15)&tz-1;
    for(;;){const e=H[h];if(e<0){H[h]=nv;G[nv*3]=x;G[nv*3+1]=y;G[nv*3+2]=z;K[nv]=i;W[i]=nv++;break;}if(G[e*3]===x&&G[e*3+1]===y&&G[e*3+2]===z){W[i]=e;break;}h=h+1&tz-1;}}
  /* aristas */
  H.fill(-1);const A=new Int32Array(nc).fill(-1),n2=new Uint8Array(nc),B=new Uint8Array(nt);let ab=0,nm=0,inv=0,viv=0,ar=0;const uf=new Int32Array(nv);for(let i=0;i<nv;i++)uf[i]=i;const raiz=x=>{while(uf[x]!==x)x=uf[x]=uf[uf[x]];return x;};
  for(let t=0;t<nt;t++){const a=W[t*3],b=W[t*3+1],c=W[t*3+2];if(a===b||b===c||a===c){if(F[t*3]||F[t*3+1]||F[t*3+2])deg++;continue;}let r=raiz(a);uf[raiz(b)]=r;r=raiz(a);uf[raiz(c)]=r;
    for(let i=0;i<3;i++){const h=t*3+i,p=W[h],s=W[t*3+(i+1)%3],lo=p<s?p:s,hi=p<s?s:p;let k=(Math.imul(lo,73856093)^Math.imul(hi,19349663));k=(k^k>>>13)&tz-1;
      for(;;){const e=H[k];if(e<0){H[k]=h;n2[h]=1;ar++;break;}const ep=W[e],es=W[(e/3|0)*3+(e%3+1)%3];if((ep<es?ep:es)===lo&&(ep<es?es:ep)===hi){if(n2[e]===1){A[e]=h;A[h]=e;}if(n2[e]<255)n2[e]++;n2[h]=0;break;}k=k+1&tz-1;}}}
  const cv=Math.cos((o.ang||28)*Math.PI/180);
  for(let h=0;h<nc;h++){const t=h/3|0,op=(h%3+2)%3;if(n2[h]===1){ab++;B[t]|=9<<op;}else if(n2[h]>2){nm++;B[t]|=9<<op;}const g=A[h];if(n2[h]===2&&W[h]===W[g])inv++;if(g>=0&&g>h){const u=g/3|0,d=F[t*3]*F[u*3]+F[t*3+1]*F[u*3+1]+F[t*3+2]*F[u*3+2];if(d<cv||o.fid&&o.fid[t]!==o.fid[u]){viv++;B[t]|=1<<op;B[u]|=1<<(g%3+2)%3;}}}
  const oc=ocultos(P,W,A,n2,F,raiz,nv,dg,o.fondo);if(o.fondo)R.x={F,n2,oc};for(const t of oc.T)B[t]|=56;
  let cu=0;const us=new Uint8Array(nv);for(let i=0;i<nc;i++)us[W[i]]=1;for(let i=0;i<nv;i++)if(us[i]&&uf[i]===i)cu++;
  /* normales por esquina, empaquetadas en 4 bytes; el cuarto guarda las aristas */
  const N=new Int8Array(nc*4);
  if(o.N){const S=o.N;for(let i=0;i<nc;i++){const l=Math.hypot(S[i*3],S[i*3+1],S[i*3+2])||1;for(let c=0;c<3;c++)N[i*4+c]=Math.round(S[i*3+c]/l*127);N[i*4+3]=B[i/3|0];}}
  else{const st=new Uint32Array(nv+1),an=new Float32Array(nc);for(let i=0;i<nc;i++)st[W[i]+1]++;for(let i=0;i<nv;i++)st[i+1]+=st[i];const ls=new Uint32Array(nc),po=st.slice(0,nv);for(let i=0;i<nc;i++)ls[po[W[i]]++]=i;
    for(let t=0;t<nt;t++)for(let i=0;i<3;i++){const a=(t*3+i)*3,b=(t*3+(i+1)%3)*3,c=(t*3+(i+2)%3)*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],l=Math.hypot(ux,uy,uz)*Math.hypot(vx,vy,vz);an[t*3+i]=l?Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy+uz*vz)/l))):0;}
    const cs=Math.cos((o.suave||38)*Math.PI/180);
    for(let i=0;i<nc;i++){const t=(i/3|0)*3,fx=F[t],fy=F[t+1],fz=F[t+2],v=W[i],a=st[v],b=st[v+1],s=Math.max(1,Math.floor((b-a)/96));let x=0,y=0,z=0;for(let j=a;j<b;j+=s){const c=ls[j],u=(c/3|0)*3;if(F[u]*fx+F[u+1]*fy+F[u+2]*fz>cs){const w=an[c];x+=F[u]*w;y+=F[u+1]*w;z+=F[u+2]*w;}}const l=Math.hypot(x,y,z);
      if(l>1e-9){x/=l;y/=l;z/=l;}else{x=fx;y=fy;z=fz;}N[i*4]=Math.round(x*127);N[i*4+1]=Math.round(y*127);N[i*4+2]=Math.round(z*127);N[i*4+3]=B[i/3|0];}}
  Object.assign(inf,{nv,ab,nm,inv,cu,vn:oc.vn,iv:oc.iv,cr:oc.cr,par:oc.par,viv:viv/Math.max(1,ar)});return Object.assign(R,{N,W,A});
}
/* Defectos que no se ven contando aristas: vértices que unen dos superficies (vn), cuerpos del revés (iv) y cuerpos que se cruzan o están dentro de otro (cr).
   par=1: la malla es muy grande y no se han podido comparar los cuerpos entre sí. T: triángulos que hay que señalar.
   fondo: revisión a fondo, sin límite de tiempo ni de tamaño. D: cuerpo de cada triángulo; Lv: esquinas de vn; Lc: parejas de triángulos que se cruzan; Br y Bd: cuerpos del revés y metidos en otro */
function ocultos(P,W,A,n2,F,raiz,nv,dg,fondo){const nc=W.length,nt=nc/3,r={vn:0,iv:0,cr:0,par:0,T:[],Lv:[],Lc:[],Br:[],Bd:[]},nx=h=>h%3===2?h-2:h+1;
  /* 1. Las esquinas de un vértice sano forman un solo abanico. Los vértices de aristas múltiples ya están contados ahí */
  {const u=new Int32Array(nc);for(let i=0;i<nc;i++)u[i]=i;const z=x=>{while(u[x]!==x)x=u[x]=u[u[x]];return x;},no=new Uint8Array(nv);
    for(let h=0;h<nc;h++){if(n2[h]>2){no[W[h]]=1;no[W[nx(h)]]=1;}const g=A[h];if(g<=h)continue;const a=nx(h),b=nx(g);if(W[h]===W[g]){u[z(h)]=z(g);u[z(a)]=z(b);}else{u[z(h)]=z(b);u[z(a)]=z(g);}}
    const q=new Int32Array(nv).fill(-1);for(let i=0;i<nc;i++){const v=W[i],t=(i/3|0)*3;if(no[v]||W[t]===W[t+1]||W[t+1]===W[t+2]||W[t]===W[t+2])continue;const k=z(i);if(q[v]<0)q[v]=k;else if(q[v]!==k){no[v]=1;r.vn++;if(r.T.length<5e4)r.T.push(t/3);if(fondo)r.Lv.push(i);}}}
  /* 2. Datos de cada cuerpo */
  const id=new Int32Array(nv).fill(-1),D=r.D=new Int32Array(nt).fill(-1);let n=0;for(let t=0;t<nt;t++){const a=W[t*3],b=W[t*3+1],c=W[t*3+2];if(a===b||b===c||a===c)continue;const k=raiz(a);if(id[k]<0)id[k]=n++;D[t]=id[k];}
  const V=new Float64Array(n),ab=new Uint8Array(n),X=new Float64Array(n*6),un=new Int32Array(n).fill(-1);for(let i=0;i<n;i++){X[i*6]=X[i*6+1]=X[i*6+2]=1/0;X[i*6+3]=X[i*6+4]=X[i*6+5]=-1/0;}
  for(let t=0,i=0;t<nt;t++,i+=9){const k=D[t];if(k<0)continue;if(un[k]<0)un[k]=t;V[k]+=(P[i]*(P[i+4]*P[i+8]-P[i+5]*P[i+7])+P[i+1]*(P[i+5]*P[i+6]-P[i+3]*P[i+8])+P[i+2]*(P[i+3]*P[i+7]-P[i+4]*P[i+6]))/6;for(let j=0;j<3;j++){if(n2[t*3+j]===1)ab[k]=1;for(let c=0;c<3;c++){const v=P[i+j*3+c];if(v<X[k*6+c])X[k*6+c]=v;if(v>X[k*6+3+c])X[k*6+3+c]=v;}}}
  if(n<2){if(n&&!ab[0]&&V[0]<0){r.iv=1;r.Br.push(0);}return r;}
  /* 3. Solo se comparan los cuerpos cerrados cuyas cajas se pisan */
  const e=dg*1e-5,O=Array.from({length:n},(_,i)=>i).filter(i=>!ab[i]).sort((a,b)=>X[a*6]-X[b*6]),ve=new Map(),mete=(a,b)=>{let s=ve.get(a);if(!s)ve.set(a,s=new Set());s.add(b);};let np=0;
  for(let i=0;i<O.length&&np<2e5;i++){const a=O[i]*6;for(let j=i+1;j<O.length;j++){const b=O[j]*6;if(X[b]>X[a+3]-e)break;if(X[b+1]<X[a+4]-e&&X[a+1]<X[b+4]-e&&X[b+2]<X[a+5]-e&&X[a+2]<X[b+5]-e){mete(O[i],O[j]);mete(O[j],O[i]);np++;}}}
  for(let k=0;k<n;k++)if(!ve.has(k)&&!ab[k]&&V[k]<0){r.iv++;r.Br.push(k);}
  if(!np)return r;if(nt>15e5&&!fondo||np>=2e5){r.par=1;return r;}
  const T=arbol(P),t0=performance.now(),cr=new Set(),lim=fondo?1/0:2500;
  /* 4. Cruces: una arista de un cuerpo atraviesa una cara de otro */
  const pasa=atraviesa(P,F,A,e);
  for(let t=0;t<nt;t++){if(!(t&255)&&performance.now()-t0>lim){r.par=1;break;}const k=D[t],s=k<0?null:ve.get(k);if(!s||r.T.length>5e4&&!fondo)continue;const i=t*9,m=(c,f)=>f(P[i+c],P[i+3+c],P[i+6+c]);
    T.caja(m(0,Math.min),m(1,Math.min),m(2,Math.min),m(0,Math.max),m(1,Math.max),m(2,Math.max),u=>{const q=D[u];if(q>k&&s.has(q)&&(pasa(t,u)||pasa(u,t))){cr.add(k);cr.add(q);fondo?r.Lc.push(t,u):r.T.push(t,u);}});}
  /* 5. Sentido de cada cuerpo: cuántas veces lo envuelven los demás. Un hueco interior bien hecho mira hacia dentro y está dentro de otro */
  const por=[];for(const k of ve.keys())if(!ab[k]&&!cr.has(k))por.push(k);const pr=new Map(por.map(k=>[k,[]]));for(let t=0;t<nt;t++){const l=D[t]>=0&&pr.get(D[t]);if(l&&l.length<12)l.push(t);}
  const dx=.3713906764,dy=.5570860145,dz=.7427813527;
  for(const k of por){if(performance.now()-t0>lim*2){r.par=1;break;}let w=null;for(const t of pr.get(k)){let s=0,roza=0;const i=t*9;T.todos((P[i]+P[i+3]+P[i+6])/3,(P[i+1]+P[i+4]+P[i+7])/3,(P[i+2]+P[i+5]+P[i+8])/3,dx,dy,dz,-e,(u,d,q)=>{if(D[u]===k||D[u]<0||ab[D[u]])return;if(d<e)roza=1;s+=q;});if(!roza){w=s;break;}}
    if(w===null)continue;const s=V[k]<0?-1:1;if(s<0&&w<=0||s>0&&w<0){r.iv++;r.Br.push(k);}else if(s>0&&w>0||w>1){cr.add(k);r.Bd.push(k);}}
  /* un cuerpo que cruza a otro y mira hacia dentro está del revés si la mayor parte de su superficie queda al aire */
  const du=[...cr].filter(k=>V[k]<0&&!ab[k]);if(du.length&&!r.par){const q=new Map(du.map(k=>[k,[]]));for(let t=0;t<nt;t++){const l=q.get(D[t]);if(l)l.push(t);}
    for(const[k,l]of q){let a=0,b=0;for(let j=0;j<l.length;j+=Math.max(1,l.length/32)){const i=l[j|0]*9;let s=0,roza=0;T.todos((P[i]+P[i+3]+P[i+6])/3,(P[i+1]+P[i+4]+P[i+7])/3,(P[i+2]+P[i+5]+P[i+8])/3,dx,dy,dz,-e,(u,d,o)=>{if(D[u]===k||D[u]<0||ab[D[u]])return;if(d<e)roza=1;s+=o;});if(!roza)s>0?b++:a++;}if(a>b){r.iv++;r.Br.push(k);}}}
  r.cr=cr.size;return r;}
/* Devuelve pasa(s,t): ¿alguna arista del triángulo s atraviesa el triángulo t? e: distancia mínima a cada lado para no confundir un roce con un cruce */
function atraviesa(P,F,A,e){
  const plano=(t,j)=>{const g=A[t*3+j];if(g<0)return false;const u=(g/3|0)*3;t*=3;return F[t]*F[u]+F[t+1]*F[u+1]+F[t+2]*F[u+2]>.999999;};
  return(s,t)=>{const i=s*9,o=t*9,nx=F[t*3],ny=F[t*3+1],nz=F[t*3+2],w=nx*P[o]+ny*P[o+1]+nz*P[o+2],d0=nx*P[i]+ny*P[i+1]+nz*P[i+2]-w,d1=nx*P[i+3]+ny*P[i+4]+nz*P[i+5]-w,d2=nx*P[i+6]+ny*P[i+7]+nz*P[i+8]-w;if(d0<=e&&d1<=e&&d2<=e||d0>=-e&&d1>=-e&&d2>=-e)return false;
    for(let j=0;j<3;j++){const a=j?j===1?d1:d2:d0,b=j?j===1?d2:d0:d1;if(!(a>e&&b<-e||a<-e&&b>e))continue;const f=a/(a-b),p=i+j*3,q=i+(j+1)%3*3,x=P[p]+(P[q]-P[p])*f-P[o],y=P[p+1]+(P[q+1]-P[p+1])*f-P[o+1],z=P[p+2]+(P[q+2]-P[p+2])*f-P[o+2],ax=P[o+3]-P[o],ay=P[o+4]-P[o+1],az=P[o+5]-P[o+2],bx=P[o+6]-P[o],by=P[o+7]-P[o+1],bz=P[o+8]-P[o+2],aa=ax*ax+ay*ay+az*az,m=ax*bx+ay*by+az*bz,bb=bx*bx+by*by+bz*bz,pa=x*ax+y*ay+z*az,pb=x*bx+y*by+z*bz,D=aa*bb-m*m;if(!(D>0))continue;
      const u=(pa*bb-pb*m)/D,v=(pb*aa-pa*m)/D,g=1-u-v,M=1e-5;if(u<-M||v<-M||g<-M)continue;/* a menos de e del borde de la cara: solo cuenta si la cara sigue plana al otro lado. Los pesos se comparan con la altura del triángulo sobre cada lado */
      const Mu=Math.max(M,e*Math.sqrt(bb/D)),Mv=Math.max(M,e*Math.sqrt(aa/D)),Mg=Math.max(M,e*Math.sqrt((aa+bb-2*m)/D)),c=(u<Mu?1:0)+(v<Mv?1:0)+(g<Mg?1:0);if(c>1||c&&!plano(t,v<Mv?0:g<Mg?1:2))continue;return true;}return false;};}
/* Separa los cuerpos sueltos de una malla */
function cuerpos(W,nt){let nv=0;for(let i=0;i<W.length;i++)if(W[i]>=nv)nv=W[i]+1;const u=new Int32Array(nv);for(let i=0;i<nv;i++)u[i]=i;const r=x=>{while(u[x]!==x)x=u[x]=u[u[x]];return x;};for(let t=0;t<nt;t++){u[r(W[t*3+1])]=r(W[t*3]);u[r(W[t*3+2])]=r(W[t*3]);}
  const m=new Map(),L=[];for(let t=0;t<nt;t++){const k=r(W[t*3]);let l=m.get(k);if(!l)m.set(k,l=[]),L.push(l);l.push(t);}return L.sort((a,b)=>b.length-a.length);}

/* ---------- Árbol de cajas para rayos y distancias ---------- */
function arbol(P){const n=P.length/9,I=new Uint32Array(n),C=new Float32Array(n*3);for(let t=0;t<n;t++){I[t]=t;for(let c=0;c<3;c++)C[t*3+c]=(P[t*9+c]+P[t*9+3+c]+P[t*9+6+c])/3;}
  const mxn=Math.max(2,Math.ceil(n/2)*2+8),B=new Float32Array(mxn*6),L=new Int32Array(mxn),K=new Int32Array(mxn);let nn=1;const pila=[0,0,n];
  while(pila.length){const f=pila.pop(),a=pila.pop(),k=pila.pop();let x0=1/0,y0=1/0,z0=1/0,x1=-1/0,y1=-1/0,z1=-1/0;const m0=[1/0,1/0,1/0],m1=[-1/0,-1/0,-1/0];
    for(let i=a;i<f;i++){const t=I[i],o=t*9;for(let q=0;q<9;q+=3){const x=P[o+q],y=P[o+q+1],z=P[o+q+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}for(let c=0;c<3;c++){const v=C[t*3+c];if(v<m0[c])m0[c]=v;if(v>m1[c])m1[c]=v;}}
    B[k*6]=x0;B[k*6+1]=y0;B[k*6+2]=z0;B[k*6+3]=x1;B[k*6+4]=y1;B[k*6+5]=z1;
    if(f-a<=4||nn+2>mxn){L[k]=a;K[k]=f-a;continue;}
    const d=[m1[0]-m0[0],m1[1]-m0[1],m1[2]-m0[2]],e=d[0]>=d[1]&&d[0]>=d[2]?0:d[1]>=d[2]?1:2,me=(m0[e]+m1[e])/2;let i=a,j=f-1;while(i<=j){if(C[I[i]*3+e]<me)i++;else{const w=I[i];I[i]=I[j];I[j--]=w;}}if(i===a||i===f)i=a+f>>1;
    L[k]=nn;K[k]=0;pila.push(nn,a,i,nn+1,i,f);nn+=2;}
  const ps=new Int32Array(128);
  /* rayo: distancia al primer triángulo; sal=1 solo cuenta las caras vistas por detrás (salida de la pieza) */
  const rayo=(ox,oy,oz,dx,dy,dz,t0,tm,sal)=>{let s=0,r=tm;ps[s++]=0;const ix=1/dx,iy=1/dy,iz=1/dz;rayo.t=-1;
    while(s){const k=ps[--s],o=k*6;let a=(B[o]-ox)*ix,b=(B[o+3]-ox)*ix,lo=a<b?a:b,hi=a<b?b:a;a=(B[o+1]-oy)*iy;b=(B[o+4]-oy)*iy;lo=Math.max(lo,a<b?a:b);hi=Math.min(hi,a<b?b:a);a=(B[o+2]-oz)*iz;b=(B[o+5]-oz)*iz;lo=Math.max(lo,a<b?a:b);hi=Math.min(hi,a<b?b:a);if(!(hi>=lo)||hi<t0||lo>r)continue;
      if(!K[k]){ps[s++]=L[k];ps[s++]=L[k]+1;continue;}
      for(let i=L[k];i<L[k]+K[k];i++){const t=I[i]*9,ax=P[t],ay=P[t+1],az=P[t+2],e1=P[t+3]-ax,e2=P[t+4]-ay,e3=P[t+5]-az,f1=P[t+6]-ax,f2=P[t+7]-ay,f3=P[t+8]-az,px=dy*f3-dz*f2,py=dz*f1-dx*f3,pz=dx*f2-dy*f1,de=e1*px+e2*py+e3*pz;if(sal?de>-1e-20:Math.abs(de)<1e-20)continue;const id=1/de,tx=ox-ax,ty=oy-ay,tz=oz-az,u=(tx*px+ty*py+tz*pz)*id;if(u<-1e-6||u>1.000001)continue;const qx=ty*e3-tz*e2,qy=tz*e1-tx*e3,qz=tx*e2-ty*e1,v=(dx*qx+dy*qy+dz*qz)*id;if(v<-1e-6||u+v>1.000001)continue;const w=(f1*qx+f2*qy+f3*qz)*id;if(w>t0&&w<r){r=w;rayo.t=I[i];}}}
    return r;};
  const dc=(o,x,y,z)=>{const a=Math.max(B[o]-x,0,x-B[o+3]),b=Math.max(B[o+1]-y,0,y-B[o+4]),c=Math.max(B[o+2]-z,0,z-B[o+5]);return a*a+b*b+c*c;};
  /* distancia al punto más cercano, con signo según la cara */
  const cerca=(x,y,z)=>{let s=0,r=1/0,sg=1;ps[s++]=0;while(s){const k=ps[--s];if(dc(k*6,x,y,z)>=r)continue;if(!K[k]){const a=L[k],da=dc(a*6,x,y,z),db=dc(a*6+6,x,y,z);if(da<db){ps[s++]=a+1;ps[s++]=a;}else{ps[s++]=a;ps[s++]=a+1;}continue;}
      for(let i=L[k];i<L[k]+K[k];i++){const t=I[i]*9,q=ptTri(x,y,z,P,t);const d=q[0];if(d<r-1e-12){r=d;const ux=P[t+3]-P[t],uy=P[t+4]-P[t+1],uz=P[t+5]-P[t+2],vx=P[t+6]-P[t],vy=P[t+7]-P[t+1],vz=P[t+8]-P[t+2];sg=(x-q[1])*(uy*vz-uz*vy)+(y-q[2])*(uz*vx-ux*vz)+(z-q[3])*(ux*vy-uy*vx)<0?-1:1;}}}return Math.sqrt(r)*sg;};
  /* todos los cruces de un rayo: f(triángulo, distancia, +1 si sale o −1 si entra) */
  const todos=(ox,oy,oz,dx,dy,dz,t0,f)=>{let s=0;ps[s++]=0;const ix=1/dx,iy=1/dy,iz=1/dz;while(s){const k=ps[--s],o=k*6;let a=(B[o]-ox)*ix,b=(B[o+3]-ox)*ix,lo=Math.min(a,b),hi=Math.max(a,b);a=(B[o+1]-oy)*iy;b=(B[o+4]-oy)*iy;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));a=(B[o+2]-oz)*iz;b=(B[o+5]-oz)*iz;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(!(hi>=lo-1e-9*Math.abs(lo))||hi<t0)continue;
      if(!K[k]){ps[s++]=L[k];ps[s++]=L[k]+1;continue;}
      for(let i=L[k];i<L[k]+K[k];i++){const t=I[i]*9,ax=P[t],ay=P[t+1],az=P[t+2],e1=P[t+3]-ax,e2=P[t+4]-ay,e3=P[t+5]-az,f1=P[t+6]-ax,f2=P[t+7]-ay,f3=P[t+8]-az,px=dy*f3-dz*f2,py=dz*f1-dx*f3,pz=dx*f2-dy*f1,de=e1*px+e2*py+e3*pz;if(Math.abs(de)<1e-20)continue;const id=1/de,tx=ox-ax,ty=oy-ay,tz=oz-az,u=(tx*px+ty*py+tz*pz)*id;if(u<0||u>1)continue;const qx=ty*e3-tz*e2,qy=tz*e1-tx*e3,qz=tx*e2-ty*e1,v=(dx*qx+dy*qy+dz*qz)*id;if(v<0||u+v>1)continue;const w=(f1*qx+f2*qy+f3*qz)*id;if(w>t0)f(I[i],w,de<0?1:-1);}}};
  /* triángulos cuyas cajas tocan una caja */
  const caja=(x0,y0,z0,x1,y1,z1,f)=>{let s=0;ps[s++]=0;while(s){const k=ps[--s],o=k*6;if(B[o]>x1||B[o+3]<x0||B[o+1]>y1||B[o+4]<y0||B[o+2]>z1||B[o+5]<z0)continue;if(!K[k]){ps[s++]=L[k];ps[s++]=L[k]+1;continue;}
      for(let i=L[k];i<L[k]+K[k];i++){const t=I[i],q=t*9;if(Math.min(P[q],P[q+3],P[q+6])>x1||Math.max(P[q],P[q+3],P[q+6])<x0||Math.min(P[q+1],P[q+4],P[q+7])>y1||Math.max(P[q+1],P[q+4],P[q+7])<y0||Math.min(P[q+2],P[q+5],P[q+8])>z1||Math.max(P[q+2],P[q+5],P[q+8])<z0)continue;f(t);}}};
  return{rayo,cerca,todos,caja};}
const _q=[0,0,0,0];
function ptTri(x,y,z,P,t){const ax=P[t],ay=P[t+1],az=P[t+2],bx=P[t+3]-ax,by=P[t+4]-ay,bz=P[t+5]-az,cx=P[t+6]-ax,cy=P[t+7]-ay,cz=P[t+8]-az,px=x-ax,py=y-ay,pz=z-az;const d1=bx*px+by*py+bz*pz,d2=cx*px+cy*py+cz*pz,bb=bx*bx+by*by+bz*bz,bc=bx*cx+by*cy+bz*cz,cc=cx*cx+cy*cy+cz*cz;let u,v;
  const d3=d1-bb,d4=d2-bc,d5=d1-bc,d6=d2-cc;
  if(d1<=0&&d2<=0){u=v=0;}else if(d3>=0&&d4<=d3){u=1;v=0;}else if(d6>=0&&d5<=d6){u=0;v=1;}else{const vc=d1*d4-d3*d2,vb=d5*d2-d1*d6,va=d3*d6-d5*d4;
    if(vc<=0&&d1>=0&&d3<=0){u=d1/(d1-d3);v=0;}else if(vb<=0&&d2>=0&&d6<=0){u=0;v=d2/(d2-d6);}else if(va<=0&&d4-d3>=0&&d5-d6>=0){v=(d4-d3)/(d4-d3+d5-d6);u=1-v;}else{const s=1/(va+vb+vc);u=vb*s;v=vc*s;}}
  const X=ax+bx*u+cx*v,Y=ay+by*u+cy*v,Z=az+bz*u+cz*v;_q[0]=(x-X)**2+(y-Y)**2+(z-Z)**2;_q[1]=X;_q[2]=Y;_q[3]=Z;return _q;}
/* Divide los triángulos grandes para que el mapa de color tenga detalle */
function subdivide(P,lado,max){const s=crece(Float32Array),pl=[];const l2=lado*lado;let f=P.length/9;
  for(let i=0;i<P.length;i+=9){pl.push([P[i],P[i+1],P[i+2],P[i+3],P[i+4],P[i+5],P[i+6],P[i+7],P[i+8]]);while(pl.length){const t=pl.pop(),a=(t[0]-t[3])**2+(t[1]-t[4])**2+(t[2]-t[5])**2,b=(t[3]-t[6])**2+(t[4]-t[7])**2+(t[5]-t[8])**2,c=(t[6]-t[0])**2+(t[7]-t[1])**2+(t[8]-t[2])**2,m=Math.max(a,b,c);
      if(m<=l2||f>=max){s.a3(t[0],t[1],t[2]);s.a3(t[3],t[4],t[5]);s.a3(t[6],t[7],t[8]);continue;}
      const k=m===a?0:m===b?3:6,k2=(k+3)%9,k3=(k+6)%9,x=(t[k]+t[k2])/2,y=(t[k+1]+t[k2+1])/2,z=(t[k+2]+t[k2+2])/2;f++;
      pl.push([t[k],t[k+1],t[k+2],x,y,z,t[k3],t[k3+1],t[k3+2]],[x,y,z,t[k2],t[k2+1],t[k2+2],t[k3],t[k3+1],t[k3+2]]);}}
  return s.fin();}
/* Espesor: rayo hacia dentro desde el centro de cada triángulo */
/* E: −1 si el rayo no sale de la pieza, −2 si las dos caras forman más de 30° (cerca de una arista no hay pared que medir). Con más de «tope» triángulos se mide uno de cada k */
function espesor(P,dg,T=arbol(P),tope=1/0){let S=subdivide(P,dg/70,Math.max(26e4,Math.min(9e5,P.length/9))),n=S.length/9;const k=Math.max(1,Math.ceil(n/tope)),eps=dg*1e-5;if(k>1){const m=Math.floor(n/k),q=new Float32Array(m*9);for(let i=0;i<m;i++)q.set(S.subarray(i*k*9,i*k*9+9),i*9);S=q;n=m;}const E=new Float32Array(n);
  for(let t=0,i=0;t<n;t++,i+=9){const ux=S[i+3]-S[i],uy=S[i+4]-S[i+1],uz=S[i+5]-S[i+2],vx=S[i+6]-S[i],vy=S[i+7]-S[i+1],vz=S[i+8]-S[i+2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.hypot(x,y,z);if(!l){E[t]=-1;continue;}x/=l;y/=l;z/=l;
    const d=T.rayo((S[i]+S[i+3]+S[i+6])/3-x*eps,(S[i+1]+S[i+4]+S[i+7])/3-y*eps,(S[i+2]+S[i+5]+S[i+8])/3-z*eps,-x||1e-12,-y||1e-12,-z||1e-12,eps,dg*2,1);if(!(d<dg*2)){E[t]=-1;continue;}const j=T.rayo.t*9,ax=P[j+3]-P[j],ay=P[j+4]-P[j+1],az=P[j+5]-P[j+2],bx=P[j+6]-P[j],by=P[j+7]-P[j+1],bz=P[j+8]-P[j+2],nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;E[t]=nx*x+ny*y+nz*z<-.866*Math.hypot(nx,ny,nz)?d+eps:-2;}
  return{S,E,k};}
function desvio(PA,PB,dg){const S=subdivide(PA,dg/60,Math.max(16e4,Math.min(5e5,PA.length/9))),T=arbol(PB),n=S.length/9,E=new Float32Array(n);let mx=0,mn=0,sa=0,sd=0,sq=0;
  for(let t=0,i=0;t<n;t++,i+=9){const d=T.cerca((S[i]+S[i+3]+S[i+6])/3,(S[i+1]+S[i+4]+S[i+7])/3,(S[i+2]+S[i+5]+S[i+8])/3);E[t]=d;if(d>mx)mx=d;if(d<mn)mn=d;const ux=S[i+3]-S[i],uy=S[i+4]-S[i+1],uz=S[i+5]-S[i+2],vx=S[i+6]-S[i],vy=S[i+7]-S[i+1],vz=S[i+8]-S[i+2],a=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);sa+=a;sd+=a*Math.abs(d);sq+=a*d*d;}
  return{S,E,mx,mn,media:sd/sa,rms:Math.sqrt(sq/sa)};}
/* Corte por un plano n·p=w: segmentos del contorno, área y perímetro */
function corta(Ps,n,w){const g=crece(Float32Array);let ar=0,pe=0;for(const P of Ps)for(let i=0;i<P.length;i+=9){const a=P[i]*n[0]+P[i+1]*n[1]+P[i+2]*n[2]-w,b=P[i+3]*n[0]+P[i+4]*n[1]+P[i+5]*n[2]-w,c=P[i+6]*n[0]+P[i+7]*n[1]+P[i+8]*n[2]-w,sa=a>0,sb=b>0,sc=c>0;if(sa===sb&&sb===sc)continue;
    const pt=(j,k,u,v)=>{const f=u/(u-v);return[P[j]+(P[k]-P[j])*f,P[j+1]+(P[k+1]-P[j+1])*f,P[j+2]+(P[k+2]-P[j+2])*f];};let p,q;
    if(sa!==sb&&sa!==sc){p=pt(i,i+3,a,b);q=pt(i,i+6,a,c);if(!sa){const z=p;p=q;q=z;}}else if(sb!==sa&&sb!==sc){p=pt(i+3,i+6,b,c);q=pt(i+3,i,b,a);if(!sb){const z=p;p=q;q=z;}}else{p=pt(i+6,i,c,a);q=pt(i+6,i+3,c,b);if(!sc){const z=p;p=q;q=z;}}
    g.a3(p[0],p[1],p[2]);g.a3(q[0],q[1],q[2]);ar+=(p[1]*q[2]-p[2]*q[1])*n[0]+(p[2]*q[0]-p[0]*q[2])*n[1]+(p[0]*q[1]-p[1]*q[0])*n[2];pe+=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);}
  return{seg:g.fin(),area:Math.abs(ar)/2,per:pe};}
/* Encadena los segmentos del corte en contornos cerrados */
function encadena(s,tol){const k=(i)=>Math.round(s[i]/tol)+","+Math.round(s[i+1]/tol)+","+Math.round(s[i+2]/tol),m=new Map(),n=s.length/6,us=new Uint8Array(n),L=[];const pon=(q,i)=>{const l=m.get(q);l?l.push(i):m.set(q,[i]);};for(let i=0;i<n;i++){pon(k(i*6),i*2);pon(k(i*6+3),i*2+1);}
  for(let i=0;i<n;i++){if(us[i])continue;us[i]=1;const c=[[s[i*6],s[i*6+1],s[i*6+2]],[s[i*6+3],s[i*6+4],s[i*6+5]]],ini=k(i*6);let q=k(i*6+3);for(;;){if(q===ini){c.pop();c.cer=1;break;}const l=(m.get(q)||[]).find(e=>!us[e>>1]);if(l===undefined)break;us[l>>1]=1;const o=(l>>1)*6+(l&1?0:3);c.push([s[o],s[o+1],s[o+2]]);q=k(o);}if(c.length>2||!c.cer)L.push(c);}return L;}

/* ---------- Mensajes del Worker ---------- */
const enWorker=typeof document==="undefined";
if(enWorker){let deco=null,mani=null;
  /* Manifold solo se descarga para unir cuerpos */
  const MANI=async()=>{if(!mani){const b="https://cdn.jsdelivr.net/npm/manifold-3d@4.0.0/",m=await(await import(b+"manifold.js")).default({locateFile:f=>b+f});m.setup();mani=m;}return mani;};
  /* nat: el error lo ha dado el navegador o una biblioteca, no uno de nuestros mensajes; la página decide qué contar */
  const DECO=async k=>{try{return await DECO1(k);}catch(x){throw Error("No se ha podido descargar el descompresor de este GLB. Comprueba la conexión.");}},DECO1=async k=>{if(k==="meshopt"){importScripts("https://cdn.jsdelivr.net/npm/meshoptimizer@0.22.0/meshopt_decoder.js");await MeshoptDecoder.ready;return MeshoptDecoder;}
    const b="https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/";importScripts(b+"draco_wasm_wrapper.js");const D=await DracoDecoderModule({locateFile:f=>b+f});
    return(u,at,A)=>{const dc=new D.Decoder(),bf=new D.DecoderBuffer();bf.Init(new Int8Array(u.buffer,u.byteOffset,u.length),u.length);const m=new D.Mesh();if(!dc.DecodeBufferToMesh(bf,m).ok())throw Error("No se ha podido descomprimir la malla Draco.");const nv=m.num_points(),nf=m.num_faces(),x={},f=(id,k)=>{const a=dc.GetAttributeByUniqueId(m,id),r=new D.DracoFloat32Array();dc.GetAttributeFloatForAllPoints(m,a,r);const o=new Float32Array(nv*k);for(let i=0;i<o.length;i++)o[i]=r.GetValue(i);D.destroy(r);return o;};
      x.V=f(at.POSITION,3);if(at.NORMAL!==undefined)x.VN=f(at.NORMAL,3);if(at.TEXCOORD_0!==undefined)x.VU=f(at.TEXCOORD_0,2);const I=x.I=new Uint32Array(nf*3),t=new D.DracoInt32Array();for(let i=0;i<nf;i++){dc.GetFaceFromMesh(m,i,t);I[i*3]=t.GetValue(0);I[i*3+1]=t.GetValue(1);I[i*3+2]=t.GetValue(2);}D.destroy(t);D.destroy(m);D.destroy(bf);D.destroy(dc);return x;};};
  const env=(id,r)=>{const T=new Set(),v=o=>{if(!o||typeof o!=="object")return;if(ArrayBuffer.isView(o)){if(o.byteLength>1024)T.add(o.buffer);return;}if(o instanceof ArrayBuffer){T.add(o);return;}for(const k in o)v(o[k]);};v(r);postMessage({id,r},[...T]);};
  const acaba=(id,L,o)=>{const m=monta(L,o);if(m.malos)L.avisos=[(m.malos===1?"Se ha descartado 1 triángulo":`Se han descartado ${m.malos.toLocaleString("es-ES")} triángulos`)+" con coordenadas no válidas: el archivo está dañado.",...(L.avisos||[])];const n=m.L.reduce((s,p)=>s+(p.P?p.P.length/9:0),0);let h=0;for(const p of m.L){if(p.P){postMessage({id,paso:"Preparando la malla",f:h/n});const t=topo(p.P,{N:p.N,fid:p.fid});p.N=t.N||null;p.W=t.W;p.A=t.A;p.inf=t.inf;p.inf.mal=p.malos||0;p.inf.nx=p.nx||0;p.grande=t.grande;delete p.fid;h+=p.P.length/9;}}env(id,{L:m.L,O:m.O,bb:m.bb,avisos:L.avisos||[],fijo:L.fijo,mm:L.mm||0,yup:o.yup?1:0});};
  onmessage=async e=>{const{id,op,d}=e.data;try{
    if(op==="lee"){postMessage({id,paso:"Leyendo el archivo",f:0});const{M,rec}=await reparte(d.F),pr=[],aj=[];if(!M.length)throw Error("No hay ningún modelo 3D que se pueda abrir en el archivo.");for(const f of M)(PROPIOS.includes(ext(f.n))?pr:aj).push(f);
      const jun=[];let o={},av=[],mm=1,fijo=0;for(const f of pr){const r=await lee(f,rec,DECO);const k=r.yup?(r.esc||1):1,Y=r.yup?[k,0,0,0,0,0,k,0,0,-k,0,0,0,0,0,1]:null;for(const p of r){if(Y)p.M=mmul(Y,p.M||null);if(pr.length>1&&r.length===1)p.nombre=sinExt(f.n);p.arch=f.n;jun.push(p);}av.push(...(r.avisos||[]));if(!r.mm&&!r.yup)mm=0;fijo=fijo||r.fijo;}
      if(aj.length){env(id,{faltan:aj,rec:Object.fromEntries(Object.entries(rec).filter(([k])=>!M.some(f=>base(f.n)===k))),jun,av,mm});return;}
      jun.avisos=[...new Set(av)];jun.mm=mm;jun.fijo=fijo;acaba(id,jun,{O:d.O});}
    else if(op==="monta"){d.L.avisos=d.avisos;d.L.mm=d.mm;acaba(id,d.L,d.o||{});}
    else if(op==="topo"){const t=topo(d.P,{});env(id,{P:d.P,...t});}
    else if(op==="cuerpos"){const nt=d.P.length/9,L=cuerpos(d.W,nt);let resto=0;if(L.length>300){const q=L.splice(299);resto=q.length;L.push(q.flat());}const R=L.map(l=>{const P=new Float32Array(l.length*9),C=d.C?new Uint8Array(l.length*12):null;l.forEach((t,i)=>{P.set(d.P.subarray(t*9,t*9+9),i*9);if(C)C.set(d.C.subarray(t*12,t*12+12),i*12);});const x=topo(P,{});return{P,C,...x};});if(resto)R[299].resto=resto;env(id,R);}
    else if(op==="exporta"){const r=await Exportar.crea(d.f,d.n,d.L,(paso,f)=>postMessage({id,paso,f}));postMessage({id,r});}
    else if(op==="fondo"){const av=(paso,f)=>postMessage({id,paso,f});av("Uniendo vértices",0);const t=topo(d.P,{fondo:1});if(t.grande)throw Error("la malla es demasiado grande para revisarla");env(id,Diagnostico.analiza(d.P,t,av));}
    else if(op==="repara"){const r=await Reparacion.repara(d.P,d.W,d.C||null,d.UV||null,d.dia,d.o,MANI,(paso,f)=>postMessage({id,paso,f})),t=r.T;delete r.T;env(id,t?{...r,T:1,N:t.N,W:t.W,A:t.A,inf:t.inf}:r);}
    else if(op==="espesor")env(id,espesor(d.P,d.dg));
    else if(op==="informe")env(id,Informe.analiza(d.P,d.W,(paso,f)=>postMessage({id,paso,f})));
    else if(op==="puente")env(id,Puente.prepara(d.L,(paso,f)=>postMessage({id,paso,f})));
    else if(op==="desvio")env(id,desvio(d.A,d.B,d.dg));
    else throw Error("operación desconocida: "+op);
  }catch(x){postMessage({id,e:String(x&&x.message||x||"error desconocido"),nat:!x||x.constructor!==Error||/^(Malformed|DRACO)/i.test(x.message)?1:0});}};}
