/* Visor 3D de EXPERTOS3D: lectores de archivos. Sin dependencias. Corre en un Worker y también en la página. */
const DEC=new TextDecoder();
const crece=T=>{let a=new T(3072),n=0;const mas=k=>{if(n+k>a.length){const b=new T(Math.max(a.length*2,n+k));b.set(a);a=b;}};
  return{a:x=>{mas(1);a[n++]=x;},a3:(x,y,z)=>{mas(3);a[n]=x;a[n+1]=y;a[n+2]=z;n+=3;},get n(){return n;},v:i=>a[i],fin:()=>a.slice(0,n)};};
const P10=Array.from({length:23},(_,i)=>10**i);
/* Lector de texto por bytes: mucho más rápido que split() en archivos de cientos de MB */
class Tok{
  constructor(b){this.u=b instanceof Uint8Array?b:new Uint8Array(b);this.i=0;this.n=this.u.length;}
  ws(){const u=this.u;while(this.i<this.n){const c=u[this.i];if(c<=32||c===44)this.i++;else break;}return this.i<this.n;}
  esp(){const u=this.u;while(this.i<this.n){const c=u[this.i];if(c<=32&&c!==10)this.i++;else break;}return this.i<this.n&&u[this.i]!==10;}
  num(){this.ws();const u=this.u,n=this.n;let i=this.i,c=u[i],s=1,m=0,d=0,k=0,ex=0,hay=0;
    if(c===45){s=-1;c=u[++i];}else if(c===43)c=u[++i];
    while(i<n&&c>=48&&c<=57){if(d<17){m=m*10+c-48;if(m)d++;}else ex++;hay=1;c=u[++i];}
    if(c===46){c=u[++i];while(i<n&&c>=48&&c<=57){if(d<17){m=m*10+c-48;if(m)d++;k++;}hay=1;c=u[++i];}}
    if(!hay){this.pal();return NaN;}
    if(c===101||c===69){let j=i+1,es=1,e=0;c=u[j];if(c===45){es=-1;c=u[++j];}else if(c===43)c=u[++j];if(c>=48&&c<=57){while(j<n&&c>=48&&c<=57){e=e*10+c-48;c=u[++j];}i=j;ex+=es*e;}}
    this.i=i;ex-=k;if(ex)m=ex<0?(ex>=-22?m/P10[-ex]:m*Math.pow(10,ex)):(ex<=22?m*P10[ex]:m*Math.pow(10,ex));return s*m;}
  ent(){const u=this.u;let c=u[this.i],s=1,v=0;if(c===45){s=-1;c=u[++this.i];}else if(c===43)c=u[++this.i];let h=0;while(c>=48&&c<=57){v=v*10+c-48;h=1;c=u[++this.i];}return h?s*v:0;}
  pal(){this.ws();const a=this.i,u=this.u;while(this.i<this.n&&u[this.i]>32)this.i++;return DEC.decode(u.subarray(a,this.i));}
  sal(){const u=this.u;while(this.i<this.n&&u[this.i]>32)this.i++;}
  lin(){const j=this.u.indexOf(10,this.i);this.i=j<0?this.n:j+1;}
  resto(){const a=this.i;this.lin();return DEC.decode(this.u.subarray(a,this.i)).trim();}
}
const texto=b=>{const u=new Uint8Array(b);return u[0]===255&&u[1]===254?new TextDecoder("utf-16le").decode(u):DEC.decode(u);};
const ext=n=>{const m=/\.([a-z0-9]+)$/i.exec(n);return m?m[1].toLowerCase():"";};
const base=n=>decodeURIComponent(n.replace(/%(?![0-9a-f]{2})/gi,"%25")).replace(/\\/g,"/").split("/").pop().toLowerCase();
const sinExt=n=>n.split(/[\\/]/).pop().replace(/\.[^.]+$/,"");
const hex=(h,a=1)=>{h=h.replace("#","");return[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255,h.length>7?parseInt(h.slice(6,8),16)/255:a];};

/* Los formatos de texto con marca de final permiten saber si el archivo se ha quedado a medias */
const CORTO="El archivo no llega hasta el final: puede faltar parte del modelo. Vuelve a descargarlo o a exportarlo.";
const acabaEn=(u,re)=>re.test(DEC.decode(u.subarray(Math.max(0,u.length-4096))));

/* ---------- STL ---------- */
function leeSTL(b,nom){
  const u=new Uint8Array(b),d=new DataView(b),nt=b.byteLength>=84?d.getUint32(80,true):0;
  const cab=DEC.decode(u.subarray(0,Math.min(400,u.length)));
  const bin=nt>0&&84+50*nt<=b.byteLength&&(84+50*nt===b.byteLength||!/^\s*solid[\s\S]*facet/i.test(cab));
  if(bin){const S=new Float32Array(nt*9);let C=null,nx=0;const mg=/COLOR=/.test(DEC.decode(u.subarray(0,80))),ic=DEC.decode(u.subarray(0,80)).indexOf("COLOR=");
    const def=mg?[u[ic+6],u[ic+7],u[ic+8]]:[157,178,206];
    for(let t=0,o=84,k=0;t<nt;t++,o+=50){for(let j=12;j<48;j+=4)S[k++]=d.getFloat32(o+j,true);
      /* normal guardada que apunta al lado contrario del que marca el orden de los vértices */
      {const i=k-9,a=S[i+3]-S[i],b=S[i+4]-S[i+1],c=S[i+5]-S[i+2],e=S[i+6]-S[i],f=S[i+7]-S[i+1],g=S[i+8]-S[i+2],x=b*g-c*f,y=c*e-a*g,z=a*f-b*e,m=d.getFloat32(o,true),n=d.getFloat32(o+4,true),q=d.getFloat32(o+8,true);if(x*m+y*n+z*q<-.5*Math.hypot(x,y,z)*Math.hypot(m,n,q))nx++;}
      const a=d.getUint16(o+48,true),va=mg?!(a&32768):!!(a&32768);
      if(va&&(!mg||a)){if(!C){C=new Uint8Array(nt*12);for(let q=0;q<C.length;q+=4){C[q]=def[0];C[q+1]=def[1];C[q+2]=def[2];C[q+3]=255;}}
        const x=a&31,y=a>>5&31,z=a>>10&31,c=mg?[x,y,z]:[z,y,x];for(let q=0;q<3;q++){const w=t*12+q*4;C[w]=c[0]*8.2;C[w+1]=c[1]*8.2;C[w+2]=c[2]*8.2;}}}
    return[{nombre:sinExt(nom),S,C,nx}];}
  /* binario con menos datos de los que anuncia: descarga o copia a medias */
  if(nt>0&&84+50*nt>b.byteLength&&!/facet/i.test(cab)&&u.subarray(84,484).some(x=>x===0)){const f=x=>x.toLocaleString("es-ES");throw Error(`El archivo STL está incompleto: anuncia ${f(nt)} triángulos y solo contiene ${f(Math.max(0,Math.floor((b.byteLength-84)/50)))}. Vuelve a descargarlo o a exportarlo.`);}
  const t=new Tok(u),L=[];let a=null;
  while(t.ws()){const c=u[t.i]|32;
    if(c===118){t.sal();if(!a)L.push(a={nombre:sinExt(nom),s:crece(Float32Array)});a.s.a3(t.num(),t.num(),t.num());}
    else if(c===115){t.sal();const r=t.resto();L.push(a={nombre:r.slice(0,60)||sinExt(nom),s:crece(Float32Array)});}
    else t.sal();}
  const r=L.filter(p=>p.s.n>8).map(p=>{const S=p.s.fin();return{nombre:p.nombre,S:S.subarray(0,S.length-S.length%9)};});
  if(!r.length)throw Error("El archivo STL está vacío o dañado.");if(!acabaEn(u,/end\s*solid/i))r.avisos=[CORTO];return r;
}

/* ---------- OBJ + MTL ---------- */
function leeMTL(s){const M={};let m=null;for(const l of s.split(/\r?\n/)){const p=l.trim().split(/\s+/),k=p[0].toLowerCase();
  if(k==="newmtl")M[l.trim().slice(6).trim()]=m={color:[.8,.8,.8,1]};else if(!m)continue;
  else if(k==="kd")m.color=[+p[1],+p[2],+p[3],m.color[3]];else if(k==="d")m.color[3]=+p[p.length-1];else if(k==="tr")m.color[3]=1-p[1];
  else if(k==="map_kd")m.tex=base(l.trim().slice(6).trim().split(/\s(?=\S+$)/).pop());}return M;}
function leeOBJ(b,nom,rec){
  const t=new Tok(b),u=t.u,V=crece(Float64Array),T=crece(Float32Array),N=crece(Float32Array),G=new Map();let col=null,mats={},ob="",mt="",g=null,li=null;const av=[];
  const pon=()=>{const k=ob+"\u0001"+mt;g=G.get(k);if(!g)G.set(k,g={nombre:ob,mt,c:crece(Int32Array)});};
  const vi=[],ti=[],ni=[];
  while(t.ws()){const c=u[t.i],c2=u[t.i+1];
    if(c===118&&c2<=32){t.i++;V.a3(t.num(),t.num(),t.num());if(t.esp()){const r=t.num();if(t.esp()){const gg=t.num(),bb=t.num();if(!col)col=crece(Float32Array);while(col.n<V.n-3)col.a3(.7,.7,.7);col.a3(r,gg,bb);}}t.lin();}
    else if(c===118&&c2===116){t.i+=2;T.a(t.num());T.a(t.num());t.lin();}
    else if(c===118&&c2===110){t.i+=2;N.a3(t.num(),t.num(),t.num());t.lin();}
    else if(c===102&&c2<=32){t.i++;if(!g)pon();let n=0;const nv=V.n/3,nt=T.n/2,nn=N.n/3;
      while(t.esp()){if(u[t.i]===35)break;let a=t.ent(),x=0,y=0;if(u[t.i]===47){t.i++;if(u[t.i]!==47)x=t.ent();if(u[t.i]===47){t.i++;y=t.ent();}}
        if(!a){t.sal();continue;}vi[n]=a<0?nv+a:a-1;ti[n]=x?(x<0?nt+x:x-1):-1;ni[n]=y?(y<0?nn+y:y-1):-1;n++;}
      for(let i=2;i<n;i++)for(const k of[0,i-1,i])g.c.a3(vi[k],ti[k],ni[k]);t.lin();}
    else if(c===108&&c2<=32){t.i++;li=li||crece(Float64Array);const nv=V.n/3;let q=-1;while(t.esp()){let a=t.ent();t.sal();if(!a)continue;a=a<0?nv+a:a-1;if(q>=0){li.a3(V.v(q*3),V.v(q*3+1),V.v(q*3+2));li.a3(V.v(a*3),V.v(a*3+1),V.v(a*3+2));}q=a;}t.lin();}
    else if((c===111||c===103)&&c2<=32){t.i++;ob=t.resto().slice(0,80);pon();}
    else{const l=t.resto();if(l.startsWith("usemtl")){mt=l.slice(6).trim();pon();}
      else if(l.startsWith("mtllib")){const f=rec[base(l.slice(6).trim())];if(f)Object.assign(mats,leeMTL(texto(f)));else av.push("Falta el archivo de materiales"+(/\uFFFD/.test(l.slice(6).trim())?" (.mtl)":" "+l.slice(6).trim())+": ábrelo junto con el OBJ para ver los colores.");}}}
  if(!Object.keys(mats).length)for(const k in rec)if(k.endsWith(".mtl"))Object.assign(mats,leeMTL(texto(rec[k])));
  let L=[...G.values()].filter(x=>x.c.n);if(L.length>600){const J=new Map();for(const x of L){let y=J.get(x.mt);if(!y)J.set(x.mt,y={nombre:x.mt||sinExt(nom),mt:x.mt,cs:[]});y.cs.push(x.c.fin());}
    L=[...J.values()].map(y=>{const n=y.cs.reduce((s,a)=>s+a.length,0),a=new Int32Array(n);let o=0;for(const c of y.cs){a.set(c,o);o+=c.length;}return{nombre:y.nombre,mt:y.mt,c:{n,v:i=>a[i]}};});}
  const max=V.n/3,out=L.map(x=>{const n=x.c.n/3,S=new Float64Array(n*3),C=col?new Uint8Array(n*4):null;let NN=N.n?new Float32Array(n*3):null,UV=null;const m=mats[x.mt]||{},tex=m.tex&&rec[m.tex];if(tex&&T.n)UV=new Float32Array(n*2);
    for(let i=0;i<n;i++){const a=x.c.v(i*3),q=x.c.v(i*3+1),w=x.c.v(i*3+2);if(a>=max||a<0)throw Error("El archivo OBJ está dañado: una cara apunta a un punto que no existe.");
      S[i*3]=V.v(a*3);S[i*3+1]=V.v(a*3+1);S[i*3+2]=V.v(a*3+2);
      if(NN){if(w<0)NN=null;else{NN[i*3]=N.v(w*3);NN[i*3+1]=N.v(w*3+1);NN[i*3+2]=N.v(w*3+2);}}
      if(UV&&q>=0){UV[i*2]=T.v(q*2);UV[i*2+1]=1-T.v(q*2+1);}
      if(C){for(let k=0;k<3;k++){const f=a*3+k<col.n?col.v(a*3+k):.7;C[i*4+k]=f<=1?f*255:f;}C[i*4+3]=255;}}
    if(m.tex&&!tex)av.push("Falta la textura "+m.tex+": ábrela junto con el OBJ.");
    return{nombre:x.nombre||x.mt||sinExt(nom),S,N:NN,UV,C,color:tex?[1,1,1,m.color?m.color[3]:1]:m.color,tex:tex?{b:tex}:null};});
  if(li)out.push({nombre:"Líneas",lineas:li.fin()});
  if(!out.length&&V.n)out.push({nombre:sinExt(nom),puntos:V.fin()});
  if(!out.length)throw Error("El archivo OBJ no contiene geometría.");out.avisos=[...new Set(av)].slice(0,4);return out;
}

/* ---------- PLY ---------- */
function leePLY(b,nom){
  const u=new Uint8Array(b),h=DEC.decode(u.subarray(0,Math.min(u.length,65536))),f=h.search(/end_header\r?\n/);if(f<0)throw Error("El archivo PLY no tiene una cabecera válida.");
  const cab=h.slice(0,f).split(/\r?\n/);let ini=f+10;if(u[ini]===13)ini++;ini++;let fmt="ascii";const E=[];
  for(const l of cab){const p=l.trim().split(/\s+/);if(p[0]==="format")fmt=p[1];else if(p[0]==="element")E.push({n:p[1],c:+p[2],p:[]});else if(p[0]==="property")E[E.length-1].p.push(p[1]==="list"?{l:p[2],t:p[3],n:p[4]}:{t:p[1],n:p[2]});}
  const TM={char:["getInt8",1],int8:["getInt8",1],uchar:["getUint8",1],uint8:["getUint8",1],short:["getInt16",2],int16:["getInt16",2],ushort:["getUint16",2],uint16:["getUint16",2],int:["getInt32",4],int32:["getInt32",4],uint:["getUint32",4],uint32:["getUint32",4],float:["getFloat32",4],float32:["getFloat32",4],double:["getFloat64",8],float64:["getFloat64",8]};
  const d=new DataView(b),le=fmt!=="binary_big_endian",asc=fmt==="ascii";let o=ini;const tk=asc?new Tok(u):null;if(tk)tk.i=ini;
  const lee=asc?()=>{if(tk.i>=tk.n)throw Error("El archivo PLY está incompleto. Vuelve a descargarlo o a exportarlo.");return tk.num();}:t=>{const m=TM[t];const v=d[m[0]](o,le);o+=m[1];return v;};
  let V=null,N=null,C=null,I=crece(Uint32Array),FC=null,esc255=1;
  for(const e of E){
    if(e.n==="vertex"){const ix=k=>e.p.findIndex(p=>p.n===k),x=ix("x"),y=ix("y"),z=ix("z"),nx=ix("nx"),r=Math.max(ix("red"),ix("diffuse_red"),ix("r")),al=ix("alpha"),w=new Float64Array(e.p.length);
      V=new Float64Array(e.c*3);if(nx>=0)N=new Float32Array(e.c*3);if(r>=0){C=new Uint8Array(e.c*4);esc255=/float|double/.test(e.p[r].t)?255:1;}
      for(let i=0;i<e.c;i++){for(let k=0;k<w.length;k++){const p=e.p[k];if(p.l){const n=lee(p.l);for(let q=0;q<n;q++)lee(p.t);}else w[k]=lee(p.t);}
        V[i*3]=w[x];V[i*3+1]=w[y];V[i*3+2]=w[z];if(N){N[i*3]=w[nx];N[i*3+1]=w[nx+1];N[i*3+2]=w[nx+2];}
        if(C){C[i*4]=w[r]*esc255;C[i*4+1]=w[r+1]*esc255;C[i*4+2]=w[r+2]*esc255;C[i*4+3]=al>=0?w[al]*esc255:255;}}}
    else if(e.n==="face"){const r=e.p.findIndex(p=>p.n==="red");if(r>=0&&!C)FC=crece(Uint8Array);const q=[];
      for(let i=0;i<e.c;i++){let n=0,cr=[0,0,0];for(let k=0;k<e.p.length;k++){const p=e.p[k];if(p.l){const m=lee(p.l),es=/vert/.test(p.n);for(let j=0;j<m;j++){const v=lee(p.t);if(es)q[j]=v;}if(es)n=m;}else{const v=lee(p.t);if(k>=r&&k<r+3)cr[k-r]=v;}}
        for(let j=2;j<n;j++){I.a3(q[0],q[j-1],q[j]);if(FC)for(let c=0;c<3;c++){FC.a3(cr[0],cr[1],cr[2]);FC.a(255);}}}}
    else for(let i=0;i<e.c;i++)for(const p of e.p){if(p.l){const n=lee(p.l);for(let q=0;q<n;q++)lee(p.t);}else lee(p.t);}
  }
  if(!V)throw Error("El archivo PLY no contiene puntos.");
  if(!I.n)return[{nombre:sinExt(nom),puntos:V,C}];
  return[{nombre:sinExt(nom),V,I:I.fin(),VN:N,VC:C,C:FC?FC.fin():null}];
}

/* ---------- OFF ---------- */
function leeOFF(b,nom){const u=new Uint8Array(b).slice();for(let i=0;i<u.length;i++)if(u[i]===35)while(i<u.length&&u[i]!==10)u[i++]=32;
  const t=new Tok(u),k=t.pal();if(!/OFF$/i.test(k))t.i=0;const nv=t.num(),nf=t.num(),roto=()=>{throw Error("El archivo OFF está dañado o incompleto. Vuelve a descargarlo o a exportarlo.");};t.num();if(!(nv>=0&&nf>=0&&nv+nf<=u.length))roto();const co=/^C/i.test(k),V=new Float64Array(nv*3),I=crece(Uint32Array),C=co?new Uint8Array(nv*4):null;
  for(let i=0;i<nv;i++){if(t.i>=t.n)roto();V[i*3]=t.num();V[i*3+1]=t.num();V[i*3+2]=t.num();if(co)for(let c=0;c<4;c++){const v=t.num();C[i*4+c]=v<=1&&v%1?v*255:v;}else t.lin();}
  for(let i=0;i<nf;i++){if(t.i>=t.n)roto();const n=t.num(),q=[];if(n>nv)roto();for(let j=0;j<n;j++){const v=t.num();if(!(v>=0&&v<nv))roto();q.push(v);}for(let j=2;j<n;j++)I.a3(q[0],q[j-1],q[j]);t.lin();}
  return[{nombre:sinExt(nom),V,I:I.fin(),VC:C}];}

/* ---------- ZIP ---------- */
async function infla(u){const s=new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"));return new Uint8Array(await new Response(s).arrayBuffer());}
function indiceZip(b){const u=new Uint8Array(b),d=new DataView(b);let e=u.length-22;while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error("El archivo comprimido está dañado o incompleto.");
  let n=d.getUint16(e+10,true),o=d.getUint32(e+16,true);
  if(o===0xFFFFFFFF||n===0xFFFF){let l=e-20;if(l>=0&&d.getUint32(l,true)===0x07064b50){const z=Number(d.getBigUint64(l+8,true));n=Number(d.getBigUint64(z+32,true));o=Number(d.getBigUint64(z+48,true));}}
  const L=[];for(let i=0;i<n&&o+46<=u.length;i++){if(d.getUint32(o,true)!==0x02014b50)break;const met=d.getUint16(o+10,true);let tc=d.getUint32(o+20,true),tn=d.getUint32(o+24,true),pos=d.getUint32(o+42,true);const ln=d.getUint16(o+28,true),lx=d.getUint16(o+30,true),lc=d.getUint16(o+32,true),nom=DEC.decode(u.subarray(o+46,o+46+ln));
    for(let x=o+46+ln,f=x+lx;x+4<=f;){const id=d.getUint16(x,true),sz=d.getUint16(x+2,true);if(id===1){let y=x+4;if(tn===0xFFFFFFFF){tn=Number(d.getBigUint64(y,true));y+=8;}if(tc===0xFFFFFFFF){tc=Number(d.getBigUint64(y,true));y+=8;}if(pos===0xFFFFFFFF)pos=Number(d.getBigUint64(y,true));}x+=4+sz;}
    L.push({n:nom,tn,cif:d.getUint16(o+8,true)&1,lee:async()=>{const a=pos+30+d.getUint16(pos+26,true)+d.getUint16(pos+28,true),c=u.subarray(a,a+tc);return met===0?c.slice():met===8?infla(c):Promise.reject(Error("El archivo comprimido usa un método que el navegador no admite."));}});
    o+=46+ln+lx+lc;}
  return L;}

/* ---------- 3MF (también proyectos de Bambu Studio y OrcaSlicer) ---------- */
const atr=(s,k)=>{const i=s.indexOf(" "+k+"=");if(i<0)return null;const q=s[i+k.length+2],a=i+k.length+3;return s.slice(a,s.indexOf(q,a));};
const ent=s=>s&&s.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi,(m,e)=>({amp:"&",lt:"<",gt:">",quot:'"',apos:"'"}[e]||String.fromCodePoint(e[1]==="x"?parseInt(e.slice(2),16):+e.slice(1))));
const mat3=s=>{if(!s)return null;const a=s.trim().split(/\s+/).map(Number);return a.length<12?null:[a[0],a[1],a[2],0,a[3],a[4],a[5],0,a[6],a[7],a[8],0,a[9],a[10],a[11],1];};
const mmul=(a,b)=>{if(!a)return b;if(!b)return a;const r=new Array(16);for(let c=0;c<4;c++)for(let f=0;f<4;f++)r[c*4+f]=a[f]*b[c*4]+a[4+f]*b[c*4+1]+a[8+f]*b[c*4+2]+a[12+f]*b[c*4+3];return r;};
function modelo3mf(s){const R={obj:{},gr:{},build:[],u:1};let o=null,g=null,V=null,I=null,PC=null,i=0;const n=s.length;
  while((i=s.indexOf("<",i))>=0){let j=s.indexOf(">",i);if(j<0)break;const t=s.slice(i+1,j);i=j+1;const c0=t.charCodeAt(0);if(c0===47||c0===63||c0===33)continue;
    const k=(/^[\w:.-]+/.exec(t)||[""])[0].split(":").pop();
    if(k==="vertex"){V.a3(+atr(t,"x"),+atr(t,"y"),+atr(t,"z"));}
    else if(k==="triangle"){I.a3(+atr(t,"v1"),+atr(t,"v2"),+atr(t,"v3"));const p=atr(t,"p1");if(p!==null){const gid=atr(t,"pid")||o.pid,q2=atr(t,"p2"),q3=atr(t,"p3");if(!PC){PC=o.pc=new Map();}PC.set(I.n/3-1,[gid,+p,q2===null?+p:+q2,q3===null?+p:+q3]);}}
    else if(k==="model"){R.u={micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000}[atr(t,"unit")||"millimeter"]||1;}
    else if(k==="basematerials"||k==="colorgroup"){R.gr[atr(t,"id")]=g=[];}
    else if(k==="base")g.push(hex(atr(t,"displaycolor")||"#9DB2CE"));
    else if(k==="color"&&g)g.push(hex(atr(t,"color")||"#9DB2CE"));
    else if(k==="object"){o=R.obj[atr(t,"id")]={id:atr(t,"id"),nombre:ent(atr(t,"name")),pid:atr(t,"pid"),pi:+(atr(t,"pindex")||0),tipo:atr(t,"type"),comp:[]};V=o.V=crece(Float64Array);I=o.I=crece(Uint32Array);PC=null;}
    else if(k==="component")o.comp.push({id:atr(t,"objectid"),path:atr(t,"p:path")||(/ [\w]+:path="([^"]+)"/.exec(t)||[])[1],M:mat3(atr(t,"transform"))});
    else if(k==="item")R.build.push({id:atr(t,"objectid"),path:(/ [\w]+:path="([^"]+)"/.exec(t)||[])[1],M:mat3(atr(t,"transform")),imp:atr(t,"printable")});
  }return R;}
async function lee3MF(b,nom){
  const Z=indiceZip(b),por=n=>Z.find(f=>f.n.replace(/^\//,"").toLowerCase()===n.replace(/^\//,"").toLowerCase()),T=async f=>DEC.decode(await f.lee());
  const gc=Z.find(f=>/plate_\d+\.gcode$/i.test(f.n));
  let raiz=null;const rel=por("_rels/.rels");if(rel){const s=await T(rel),m=[...s.matchAll(/<Relationship\b[^>]*>/g)].map(x=>x[0]).find(x=>/3dmodel"/.test(x));if(m)raiz=por(atr(m,"Target")||"");}
  raiz=raiz||por("3D/3dmodel.model")||Z.find(f=>/\.model$/i.test(f.n));if(!raiz){if(gc)return leeGCODE(await gc.lee(),nom);throw Error("El archivo 3MF no contiene ningún modelo.");}
  const D={};const carga=async p=>{const k=p.replace(/^\//,"").toLowerCase();if(!D[k]){const f=por(p);if(!f)return null;D[k]=modelo3mf(await T(f));}return D[k];};
  const R=await carga(raiz.n);
  /* colores y nombres del laminador */
  const ex={},nm={};let fil=null;const cfg=por("Metadata/model_settings.config"),prj=por("Metadata/project_settings.config");
  if(cfg){const s=await T(cfg);for(const m of s.matchAll(/<object id="(\d+)"[\s\S]*?<\/object>/g)){const ob=m[0],eo=/^[\s\S]*?key="extruder" value="(\d+)"/.exec(ob.split("<part")[0]),no=/key="name" value="([^"]*)"/.exec(ob);if(no)nm[m[1]]=ent(no[1]);if(eo)ex[m[1]]=+eo[1];
    for(const p of ob.matchAll(/<part id="(\d+)"[^>]*subtype="([^"]*)"[\s\S]*?<\/part>/g)){const e=/key="extruder" value="(\d+)"/.exec(p[0]),pn=/key="name" value="([^"]*)"/.exec(p[0]);const kk=m[1]+"/"+p[1];if(e)ex[kk]=+e[1];if(pn)nm[kk]=ent(pn[1]);if(p[2]!=="normal_part")ex[kk]=-1;}}}
  if(prj){try{fil=JSON.parse(await T(prj)).filament_colour;}catch(e){}}
  const out=[];
  const mete=async(Doc,id,M,dueno,prof)=>{const o=Doc&&Doc.obj[id];if(!o||prof>12)return;if(o.tipo==="support"||o.tipo==="surface"&&0)return;
    if(o.I.n){const kk=dueno+"/"+id,e=ex[kk]??ex[dueno];if(e===-1)return;const V=o.Vf||(o.Vf=o.V.fin()),I=o.If||(o.If=o.I.fin());let color=null,C=null;
      if(o.pid&&Doc.gr[o.pid])color=Doc.gr[o.pid][o.pi];if(!color&&fil&&fil[(e||1)-1])color=hex(fil[(e||1)-1]);
      if(o.pc){const nt=I.length/3,dc=(color||[.62,.7,.81,1]).map(x=>x*255);C=new Uint8Array(nt*12);for(let i=0;i<C.length;i++)C[i]=dc[i&3];let un=null,var1=0;for(const[t,p]of o.pc){const g=Doc.gr[p[0]];if(!g)continue;for(let q=0;q<3;q++){const c=g[p[q+1]];if(!c)continue;if(!un)un=c;else if(un!==c)var1=1;for(let z=0;z<4;z++)C[t*12+q*4+z]=c[z]*255;}}
        if(un&&!var1&&o.pc.size===nt){color=un;C=null;}if(!un)C=null;}
      out.push({nombre:nm[kk]||o.nombre||nm[dueno]||sinExt(nom),V,I,M:mmul(M,null),C,color});}
    for(const c of o.comp){const D2=c.path?await carga(c.path):Doc;await mete(D2,c.id,mmul(M,c.M),dueno,prof+1);}};
  const it=R.build.length?R.build:Object.values(R.obj).filter(o=>o.I.n).map(o=>({id:o.id}));
  for(const x of it){const D2=x.path?await carga(x.path):R;await mete(D2,x.id,x.M,x.id,0);}
  if(!out.length){if(gc)return leeGCODE(await gc.lee(),nom);throw Error("El archivo 3MF no contiene geometría.");}
  if(R.u!==1){const E=[R.u,0,0,0,0,R.u,0,0,0,0,R.u,0,0,0,0,1];for(const p of out)p.M=mmul(E,p.M);}
  out.mm=1;return out;
}

/* ---------- AMF ---------- */
async function leeAMF(b,nom){const u=new Uint8Array(b);let s;if(u[0]===80&&u[1]===75)s=DEC.decode(await indiceZip(b)[0].lee());else s=texto(b);
  const uni={inch:25.4,meter:1000,foot:304.8,feet:304.8,micron:.001}[(/<amf[^>]*unit="(\w+)"/i.exec(s)||[])[1]]||1,out=[],mc={};
  const co=x=>{const c=/<color>\s*<r>([^<]+)<\/r>\s*<g>([^<]+)<\/g>\s*<b>([^<]+)<\/b>/.exec(x);return c?[+c[1],+c[2],+c[3],1]:undefined;};for(const m of s.matchAll(/<material id="([^"]+)"[\s\S]*?<\/material>/g))mc[m[1]]=co(m[0]);
  for(const o of s.split("<object ").slice(1)){const V=crece(Float64Array);let r=/<x>\s*([^<]+)<\/x>\s*<y>\s*([^<]+)<\/y>\s*<z>\s*([^<]+)<\/z>/g,m;while((m=r.exec(o)))V.a3(m[1]*uni,m[2]*uni,m[3]*uni);const vf=V.fin();
    for(const v of o.split("<volume").slice(1)){const I=crece(Uint32Array);r=/<v1>\s*(\d+)\s*<\/v1>\s*<v2>\s*(\d+)\s*<\/v2>\s*<v3>\s*(\d+)/g;while((m=r.exec(v)))I.a3(+m[1],+m[2],+m[3]);if(I.n)out.push({nombre:ent((/type="name">([^<]+)</.exec(o)||[])[1])||sinExt(nom),V:vf,I:I.fin(),color:mc[(/^[^>]*materialid="([^"]+)"/.exec(v)||[])[1]]||co(v.split("<triangle>")[0])||co(o.split("<mesh")[0])});}}
  if(!out.length)throw Error("El archivo AMF no contiene geometría.");if(!/<\/amf>/i.test(s.slice(-4096)))out.avisos=[CORTO];out.mm=1;return out;}

/* ---------- glTF / GLB ---------- */
async function leeGLTF(b,nom,rec,deco){
  let J,BIN=null;const d=new DataView(b);
  if(d.getUint32(0,true)===0x46546C67){let o=12;while(o<b.byteLength){const l=d.getUint32(o,true),t=d.getUint32(o+4,true);if(t===0x4E4F534A)J=JSON.parse(DEC.decode(new Uint8Array(b,o+8,l)));else if(t===0x004E4942)BIN=b.slice(o+8,o+8+l);o+=8+l;}}else J=JSON.parse(texto(b));
  if(!J)throw Error("El archivo GLB está dañado.");const av=[];
  const uri=s=>{if(/^data:/.test(s)){const q=s.indexOf(","),z=atob(s.slice(q+1)),u=new Uint8Array(z.length);for(let i=0;i<u.length;i++)u[i]=z.charCodeAt(i);return u.buffer;}const f=rec[base(s)];if(!f)throw Error("Falta el archivo "+s+". Selecciónalo junto con el glTF.");return f;};
  const B=(J.buffers||[]).map((x,i)=>x.uri?uri(x.uri):(i===0?BIN:null));
  const usa=(J.extensionsUsed||[]),dr=usa.includes("KHR_draco_mesh_compression"),mo=usa.find(x=>/_meshopt_compression$/.test(x));let DR=null,MO=null;if(dr)DR=await deco("draco");if(mo)MO=await deco("meshopt");
  const bvC={},bv=i=>{if(bvC[i])return bvC[i];const v=J.bufferViews[i],m=v.extensions&&(v.extensions[mo]);if(m&&MO){const z=new Uint8Array(m.count*m.byteStride);MO.decodeGltfBuffer(z,m.count,m.byteStride,new Uint8Array(B[m.buffer],m.byteOffset||0,m.byteLength),m.mode,m.filter);return bvC[i]={b:z.buffer,o:0,s:v.byteStride,l:z.length};}return bvC[i]={b:B[v.buffer],o:v.byteOffset||0,s:v.byteStride,l:v.byteLength};};
  const NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},CT={5120:[Int8Array,1,127],5121:[Uint8Array,1,255],5122:[Int16Array,2,32767],5123:[Uint16Array,2,65535],5125:[Uint32Array,4,1],5126:[Float32Array,4,1]};
  const acc=i=>{const a=J.accessors[i],n=NC[a.type],[T,z,mx]=CT[a.componentType],R=a.componentType===5125||a.type==="SCALAR"&&!a.normalized&&a.componentType!==5126?new Uint32Array(a.count*n):new Float32Array(a.count*n);
    const pon=(vw,off,ct,cnt,dst)=>{const st=vw.s||n*ct[1],dv=new DataView(vw.b,vw.o+off),G={5120:"getInt8",5121:"getUint8",5122:"getInt16",5123:"getUint16",5125:"getUint32",5126:"getFloat32"}[a.componentType];for(let k=0;k<cnt;k++)for(let c=0;c<n;c++){let v=dv[G](k*st+c*ct[1],true);if(a.normalized)v=Math.max(v/mx,-1);R[dst(k)*n+c]=v;}};
    if(a.bufferView!==undefined)pon(bv(a.bufferView),a.byteOffset||0,[T,z],a.count,k=>k);
    if(a.sparse){const s=a.sparse,vi=bv(s.indices.bufferView),dv=new DataView(vi.b,vi.o+(s.indices.byteOffset||0)),q=CT[s.indices.componentType],G={5121:"getUint8",5123:"getUint16",5125:"getUint32"}[s.indices.componentType],vv=bv(s.values.bufferView);pon({b:vv.b,o:vv.o,s:0},s.values.byteOffset||0,[T,z],s.count,k=>dv[G](k*q[1],true));}
    return R;};
  const quat=(q,t,s)=>{const[x,y,z,w]=q,[a,b2,c]=s;return[(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b2,(1-2*(x*x+z*z))*b2,2*(y*z+x*w)*b2,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,t[0],t[1],t[2],1];};
  const loc=n=>n.matrix||quat(n.rotation||[0,0,0,1],n.translation||[0,0,0],n.scale||[1,1,1]),glob=[];
  const anda=(i,M)=>{const n=J.nodes[i],g=mmul(M,loc(n));glob[i]=g;(n.children||[]).forEach(c=>anda(c,g));};
  const esc=J.scenes?J.scenes[J.scene||0]:null,ra=esc?esc.nodes||[]:(J.nodes||[]).map((_,i)=>i);ra.forEach(i=>anda(i,null));
  const img=i=>{const t=J.textures[i],src=t.source??(t.extensions&&(t.extensions.EXT_texture_webp||t.extensions.EXT_texture_avif||{}).source);if(src===undefined)return null;const m=J.images[src];if(m.bufferView!==undefined){const v=bv(m.bufferView);return{b:v.b.slice(v.o,v.o+v.l),m:m.mimeType,k:src};}try{return{b:uri(m.uri),k:src};}catch(e){av.push(e.message);return null;}};
  const out=[],memo={};
  for(let i=0;i<(J.nodes||[]).length;i++){const n=J.nodes[i];if(n.mesh===undefined||!glob[i])continue;const me=J.meshes[n.mesh];
    me.primitives.forEach((p,ip)=>{const key=n.mesh+"/"+ip,modo=p.mode??4;let g=memo[key];
      if(!g){g=memo[key]={};const A=p.attributes,D=p.extensions&&p.extensions.KHR_draco_mesh_compression;
        if(D){const v=bv(D.bufferView),x=DR(new Uint8Array(v.b,v.o,v.l),D.attributes,A);Object.assign(g,x);}
        else{g.V=acc(A.POSITION);if(A.NORMAL!==undefined)g.VN=acc(A.NORMAL);if(A.TEXCOORD_0!==undefined)g.VU=acc(A.TEXCOORD_0);if(A.COLOR_0!==undefined){const c=acc(A.COLOR_0),k=J.accessors[A.COLOR_0].type==="VEC3"?3:4,z=new Uint8Array(c.length/k*4);for(let q=0,w=0;q<c.length;q+=k,w+=4){for(let e=0;e<3;e++)z[w+e]=Math.pow(Math.min(1,c[q+e]),1/2.2)*255;z[w+3]=k===4?c[q+3]*255:255;}g.VC=z;}
          g.I=p.indices!==undefined?acc(p.indices):null;}
        if(p.attributes.JOINTS_0!==undefined&&n.skin!==undefined){g.J=acc(p.attributes.JOINTS_0);g.W=acc(p.attributes.WEIGHTS_0);}
        const nv=g.V.length/3;let I=g.I||Uint32Array.from({length:nv},(_,q)=>q);
        if(modo===5||modo===6){const z=crece(Uint32Array);for(let q=2;q<I.length;q++)modo===6?z.a3(I[0],I[q-1],I[q]):q&1?z.a3(I[q-1],I[q-2],I[q]):z.a3(I[q-2],I[q-1],I[q]);I=z.fin();}g.I=I;}
      const mt=J.materials&&J.materials[p.material]||{},pb=mt.pbrMetallicRoughness||{},sg=mt.extensions&&mt.extensions.KHR_materials_pbrSpecularGlossiness,bt=pb.baseColorTexture||sg&&sg.diffuseTexture;
      const s=x=>Math.pow(Math.max(0,Math.min(1,x)),1/2.2),f=pb.baseColorFactor||sg&&sg.diffuseFactor||[1,1,1,1];let tex=bt?img(bt.index):null,M=glob[i],V=g.V;const tr=bt&&bt.extensions&&bt.extensions.KHR_texture_transform;let VU=g.VU;
      if(tex&&tr&&VU){const o=tr.offset||[0,0],e=tr.scale||[1,1],r=tr.rotation||0,c=Math.cos(r),w=Math.sin(r);VU=VU.slice();for(let q=0;q<VU.length;q+=2){const a=VU[q]*e[0],z=VU[q+1]*e[1];VU[q]=a*c+z*w+o[0];VU[q+1]=z*c-a*w+o[1];}}
      if(g.J){const sk=J.skins[n.skin],ib=sk.inverseBindMatrices!==undefined?acc(sk.inverseBindMatrices):null,JM=sk.joints.map((j,q)=>mmul(glob[j]||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],ib?Array.from(ib.subarray(q*16,q*16+16)):null));V=new Float32Array(g.V.length);
        for(let q=0;q<V.length/3;q++){const x=g.V[q*3],y=g.V[q*3+1],z=g.V[q*3+2];for(let e=0;e<4;e++){const w=g.W[q*4+e];if(!w)continue;const m=JM[g.J[q*4+e]];V[q*3]+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);V[q*3+1]+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);V[q*3+2]+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);}}M=null;}
      const nb=(n.name||me.name||mt.name||sinExt(nom))+(me.primitives.length>1&&mt.name?" · "+mt.name:"");
      if(modo<4){if(modo===0)out.push({nombre:nb,puntos:V,C:g.VC,M});return;}
      out.push({nombre:nb,V,I:g.I,VN:g.J?null:g.VN,VU:tex?VU:null,VC:g.VC,tex,M,color:[s(f[0]),s(f[1]),s(f[2]),mt.alphaMode==="BLEND"?f[3]:1],metal:pb.metallicFactor??(p.material===undefined?0:tex?.0:1),rug:pb.roughnessFactor??.6,rec:mt.alphaMode==="MASK"?(mt.alphaCutoff??.5):0});});}
  if(!out.length)throw Error("El archivo no contiene ninguna malla.");out.yup=1;out.esc=1000;out.avisos=[...new Set(av)];return out;
}

/* ---------- Nubes de puntos XYZ / PTS / ASC ---------- */
function leeXYZ(b,nom){const t=new Tok(b),V=crece(Float64Array);let C=null,n=0;while(t.ws()){const c=t.u[t.i];if(c===35||c===47||c>57){t.lin();continue;}const v=[];while(t.esp()&&v.length<10){v.push(t.num());if(t.u[t.i]===59)t.i++;}t.lin();if(v.length<3||v.slice(0,3).some(isNaN))continue;V.a3(v[0],v[1],v[2]);n++;
    const k=v.length>=9?6:v.length===7?4:v.length===6&&v.slice(3).every(x=>x>=0&&x%1===0)?3:0;if(k){C=C||crece(Uint8Array);while(C.n<(n-1)*4)C.a(160);C.a3(v[k],v[k+1],v[k+2]);C.a(255);}}
  if(!n)throw Error("No se han encontrado puntos en el archivo.");return[{nombre:sinExt(nom),puntos:V.fin(),C:C&&C.n===n*4?C.fin():null}];}

/* ---------- G-code ---------- */
const TIPOS=[["Pared exterior","#F97316",/outer|external|WALL-OUTER/i],["Pared interior","#FACC15",/inner|perimeter|WALL-INNER/i],["Relleno","#DC2626",/infill|FILL|sparse/i],["Relleno sólido","#A855F7",/solid|SKIN|top|bottom|surface/i],["Soporte","#22C55E",/support/i],["Falda y adhesión","#0EA5E9",/skirt|brim|raft|wipe|prime|tower/i],["Otros","#94A3B8",/./]];
const tipoG=s=>{if(/internal solid|solid infill|top|bottom|skin|bridge/i.test(s))return 3;for(let i=0;i<TIPOS.length;i++)if(i!==3&&TIPOS[i][2].test(s))return i;return 6;};
function leeGCODE(b,nom){const t=new Tok(b),u=t.u,S=crece(Float32Array),Y=crece(Uint8Array),capas=[];let x=0,y=0,z=0,e=0,rel=0,erel=0,ty=6,zc=null,fil=0,tiempo=null,dist=0,k=1,viaj=0,f=0,seg=0,alto=0,marca=0;
  const linea=(X,Yy,Z,tipo,x0,y0,z0)=>{S.a3(x0,y0,z0);S.a3(X,Yy,Z);Y.a(tipo);};
  while(t.i<t.n){if(!t.ws())break;const c=u[t.i];
    if(c===59){t.i++;const s=t.resto();let m;if((m=/^(?:TYPE:|\s*FEATURE:|\s*feature )\s*(.+)/i.exec(s)))ty=tipoG(m[1]);else if(/^(LAYER:|LAYER_CHANGE|\s*CHANGE_LAYER|\s*layer \d+)/i.test(s))marca=1;
      else if(!tiempo&&(m=/(?:estimated printing time[^=:]*[=:]\s*|total estimated time:\s*)([\dhmsd ]+)/i.exec(s)))tiempo=m[1].trim();else if(!tiempo&&(m=/^TIME:(\d+)/.exec(s)))tiempo=Math.floor(m[1]/3600)+"h "+Math.round(m[1]%3600/60)+"m";continue;}
    const g=c|32;t.i++;const cod=t.ent();if(u[t.i]===46){t.i++;t.ent();}
    if(g===103&&cod<=3){let X=x,YY=y,Z=z,E=null,I=0,J=0;while(t.esp()){const l=u[t.i]|32;if(u[t.i]===59)break;t.i++;const v=t.num();if(l===120)X=rel?x+v*k:v*k;else if(l===121)YY=rel?y+v*k:v*k;else if(l===122)Z=rel?z+v*k:v*k;else if(l===101)E=v*k;else if(l===105)I=v*k;else if(l===106)J=v*k;else if(l===102)f=v;}
      let de=0;if(E!==null){de=erel?E:E-e;e=erel?e:E;}const mov=X!==x||YY!==y,L=Math.hypot(X-x,YY-y,Z-z);if(f)seg+=L/f*60;
      if(de>0&&mov){if(zc===null||Math.abs(Z-zc)>.005&&(marca||Z>zc+.02||Z<zc-.02)){if(zc===null||Z!==zc){capas.push(Y.n,Z);}zc=Z;marca=0;}
        fil+=de;dist+=L;if(cod<2)linea(X,YY,Z,ty,x,y,z);else{const cx=x+I,cy=y+J,r=Math.hypot(I,J);let a=Math.atan2(y-cy,x-cx),a2=Math.atan2(YY-cy,X-cx);if(cod===2){if(a2>=a)a2-=2*Math.PI;}else if(a2<=a)a2+=2*Math.PI;const n=Math.max(2,Math.min(90,Math.ceil(Math.abs(a2-a)*r/.6)));let px=x,py=y;for(let i=1;i<=n;i++){const w=a+(a2-a)*i/n,qx=i===n?X:cx+r*Math.cos(w),qy=i===n?YY:cy+r*Math.sin(w);linea(qx,qy,Z,ty,px,py,Z);px=qx;py=qy;}}}
      else if(de>0)fil+=de;x=X;y=YY;z=Z;t.lin();}
    else{if(g===103){if(cod===90)rel=0,erel=erel;else if(cod===91)rel=1;else if(cod===20)k=25.4;else if(cod===21)k=1;else if(cod===92){while(t.esp()){const l=u[t.i]|32;if(u[t.i]===59)break;t.i++;const v=t.num();if(l===101)e=v;}}else if(cod===28){x=y=z=0;}}else if(g===109){if(cod===82)erel=0;else if(cod===83)erel=1;}t.lin();}}
  if(!Y.n)throw Error("No se han encontrado movimientos de impresión en el G-code.");
  return Object.assign([{nombre:sinExt(nom),gcode:{S:S.fin(),T:Y.fin(),capas,fil,tiempo:tiempo||Math.floor(seg/3600)+"h "+Math.round(seg%3600/60)+"m",exacto:!!tiempo}}],{mm:1,fijo:1});}

/* ---------- DXF ---------- */
const ACI=n=>({1:[.86,.15,.15],2:[.85,.65,0],3:[.1,.65,.25],4:[0,.62,.75],5:[.15,.35,.92],6:[.75,.2,.75],8:[.45,.45,.45],9:[.65,.65,.65]}[n]||(n>9&&n<250?(()=>{const h=(Math.floor(n/10)-1)*15/60,x=1-Math.abs(h%2-1),v=[.85,.65,.5,.35,.25][n%10>>1];return[[1,x,0],[x,1,0],[0,1,x],[0,x,1],[x,0,1],[1,0,x]][Math.floor(h)%6].map(q=>q*v);})():[.2,.24,.32]));
function leeDXF(b,nom){const s=texto(b);if(s.startsWith("AutoCAD Binary"))throw Error("Es un DXF binario. Guárdalo como DXF ASCII y vuelve a abrirlo.");
  const L=s.split(/\r\n|\r|\n/),P=[];for(let i=0;i+1<L.length;i+=2)P.push([parseInt(L[i]),L[i+1].trim()]);
  let i=0,uni=1;const cap={},blq={},sec={};const ents=fin=>{const R=[];while(i<P.length){const[c,v]=P[i];if(c!==0){i++;continue;}if(fin.includes(v))break;const e={t:v,d:[]};i++;while(i<P.length&&P[i][0]!==0)e.d.push(P[i++]);R.push(e);}return R;};
  while(i<P.length){const[c,v]=P[i];if(c===0&&v==="SECTION"){const n=P[i+1][1];i+=2;
      if(n==="HEADER"){while(i<P.length&&P[i][0]!==0){if(P[i][1]==="$INSUNITS")uni={1:25.4,2:304.8,4:1,5:10,6:1000,8:25.4e-6,13:.001}[+P[i+1][1]]||0;i++;}}
      else if(n==="TABLES"){for(const e of ents(["ENDSEC"]))if(e.t==="LAYER"){const q=k=>(e.d.find(x=>x[0]===k)||[])[1];cap[q(2)]={c:+q(62)};}}
      else if(n==="BLOCKS"){while(i<P.length&&P[i][1]!=="ENDSEC"){if(P[i][0]===0&&P[i][1]==="BLOCK"){i++;const h={};while(P[i]&&P[i][0]!==0){h[P[i][0]]=h[P[i][0]]??P[i][1];i++;}blq[h[2]]={b:[+h[10]||0,+h[20]||0,+h[30]||0],e:ents(["ENDBLK"])};}else i++;}}
      else if(n==="ENTITIES")sec.e=ents(["ENDSEC"]);}else i++;}
  if(!sec.e)throw Error("El DXF no contiene entidades.");
  const li={},ca={};const K=(o,k,T)=>o[k]||(o[k]=crece(T));let otros=0;
  const dib=(E,M,prof,herC,herL)=>{const T=p=>M?[M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]]:p;
    for(let ie=0;ie<E.length;ie++){const e=E[ie],q=(k,d=0)=>{const x=e.d.find(x=>x[0]===k);return x?+x[1]:d;},la0=(e.d.find(x=>x[0]===8)||[0,"0"])[1],la=la0==="0"&&herL?herL:la0,c62=q(62,256),c=c62===256?Math.abs(cap[la]?cap[la].c:7):c62===0?herC||7:Math.abs(c62);if(cap[la]&&cap[la].c<0)continue;const clave=la+"\u0001"+c;
      const oz=e.d.find(x=>x[0]===230&&+x[1]<0),F=p=>T(oz?[-p[0],p[1],p[2]]:p),seg=(a,z)=>{const x=T(a),y=T(z),w=K(li,clave,Float64Array);w.a3(...x);w.a3(...y);},segF=(a,z)=>{const x=F(a),y=F(z),w=K(li,clave,Float64Array);w.a3(...x);w.a3(...y);},tri=(a,z,y)=>{const w=K(ca,clave,Float64Array);w.a3(...T(a));w.a3(...T(z));w.a3(...T(y));};
      const arco=(cx,cy,z,r,a0,a1)=>{if(a1<=a0)a1+=2*Math.PI;const n=Math.max(4,Math.ceil((a1-a0)/(Math.PI/36)));let p=null;for(let j=0;j<=n;j++){const a=a0+(a1-a0)*j/n,o=[cx+r*Math.cos(a),cy+r*Math.sin(a),z];if(p)segF(p,o);p=o;}};
      const poli=(V,cer,z)=>{const n=V.length;for(let j=0;j<(cer?n:n-1);j++){const A=V[j],B=V[(j+1)%n];if(!A[2]){segF([A[0],A[1],A[3]??z],[B[0],B[1],B[3]??z]);continue;}const w=A[2],dx=B[0]-A[0],dy=B[1]-A[1],h=(1-w*w)/(4*w)*1,cx=(A[0]+B[0])/2-dy*h,cy=(A[1]+B[1])/2+dx*h,r=Math.hypot(A[0]-cx,A[1]-cy),a0=Math.atan2(A[1]-cy,A[0]-cx),a1=Math.atan2(B[1]-cy,B[0]-cx);w>0?arco(cx,cy,z,r,a0,a1):arco(cx,cy,z,r,a1,a0);}};
      switch(e.t){
        case"LINE":seg([q(10),q(20),q(30)],[q(11),q(21),q(31)]);break;
        case"CIRCLE":arco(q(10),q(20),q(30),q(40),0,2*Math.PI);break;
        case"ARC":arco(q(10),q(20),q(30),q(40),q(50)*Math.PI/180,q(51)*Math.PI/180);break;
        case"LWPOLYLINE":{const V=[];for(const[k,v]of e.d){if(k===10)V.push([+v,0,0]);else if(k===20&&V.length)V[V.length-1][1]=+v;else if(k===42&&V.length)V[V.length-1][2]=+v;}poli(V,q(70)&1,q(38));break;}
        case"POLYLINE":{const V=[],fl=q(70),X=[];while(E[ie+1]&&E[ie+1].t==="VERTEX"){const w=E[++ie],g=(k)=>{const x=w.d.find(x=>x[0]===k);return x?+x[1]:0;};const f=g(70);if(f&128&&!(f&64))X.push([g(71),g(72),g(73),g(74)]);else V.push([g(10),g(20),g(42),g(30)]);}
          if(fl&64){const p=n=>{const v=V[Math.abs(n)-1];return[v[0],v[1],v[3]];};for(const f of X){tri(p(f[0]),p(f[1]),p(f[2]));if(f[3])tri(p(f[0]),p(f[2]),p(f[3]));}}
          else if(fl&16){const m=q(71),n=q(72),p=(a,z)=>{const v=V[(a%m)*n+z%n];return[v[0],v[1],v[3]];};for(let a=0;a<m-(fl&1?0:1);a++)for(let z=0;z<n-(fl&32?0:1);z++){tri(p(a,z),p(a+1,z),p(a+1,z+1));tri(p(a,z),p(a+1,z+1),p(a,z+1));}}
          else poli(V,fl&1,q(30));break;}
        case"3DFACE":case"SOLID":case"TRACE":{const p=k=>[q(10+k),q(20+k),q(30+k)],a=p(0),z=p(1),y=p(2),w=e.d.some(x=>x[0]===13)?p(3):y;if(e.t==="3DFACE"){tri(a,z,y);if(w.some((v,k)=>v!==y[k]))tri(a,y,w);}else{tri(a,z,y);tri(z,w,y);}break;}
        case"ELLIPSE":{const mx=[q(11),q(21)],r=q(40),a0=q(41),a1=q(42,2*Math.PI),n=72;let p=null;for(let j=0;j<=n;j++){const a=a0+((a1<=a0?a1+2*Math.PI:a1)-a0)*j/n,c=Math.cos(a),w=Math.sin(a)*r,o=[q(10)+mx[0]*c-mx[1]*w,q(20)+mx[1]*c+mx[0]*w,q(30)];if(p)seg(p,o);p=o;}break;}
        case"SPLINE":{const C=[],kn=[],W=[];for(const[k,v]of e.d){if(k===40)kn.push(+v);else if(k===10)C.push([+v,0,0]);else if(k===20&&C.length)C[C.length-1][1]=+v;else if(k===30&&C.length)C[C.length-1][2]=+v;else if(k===41)W.push(+v);}const g=q(71,3);if(C.length<=g||kn.length<C.length+g+1)break;const N=Math.min(400,C.length*10);let p=null;const t0=kn[g],t1=kn[C.length];
          for(let j=0;j<=N;j++){const t=t0+(t1-t0)*Math.min(j/N,1-1e-9);let k=g;while(k<C.length-1&&kn[k+1]<=t)k++;const D=[];for(let r=0;r<=g;r++){const w=W[k-g+r]||1,o=C[k-g+r];D[r]=[o[0]*w,o[1]*w,o[2]*w,w];}for(let r=1;r<=g;r++)for(let m=g;m>=r;m--){const a=(t-kn[k-g+m])/((kn[m+1+k-r]-kn[k-g+m])||1);D[m]=D[m].map((v,z)=>v*a+D[m-1][z]*(1-a));}const o=D[g],w=[o[0]/o[3],o[1]/o[3],o[2]/o[3]];if(p)seg(p,w);p=w;}break;}
        case"INSERT":{const n=(e.d.find(x=>x[0]===2)||[])[1],B=blq[n];if(!B||prof>8)break;const a=q(50)*Math.PI/180,sx=q(41,1),sy=q(42,1),sz=q(43,1),co=Math.cos(a),si=Math.sin(a);
          for(let f=0;f<Math.max(1,q(71,1));f++)for(let g=0;g<Math.max(1,q(70,1));g++){const m=[co*sx,si*sx,0,0,-si*sy,co*sy,0,0,0,0,sz,0,q(10)+g*q(44)*co-f*q(45)*si,q(20)+g*q(44)*si+f*q(45)*co,q(30),1];dib(B.e,mmul(M,mmul(oz?[-1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]:null,mmul(m,[1,0,0,0,0,1,0,0,0,0,1,0,-B.b[0],-B.b[1],-B.b[2],1]))),prof+1,c,la);}break;}
        case"DIMENSION":{const n=(e.d.find(x=>x[0]===2)||[])[1];if(blq[n]&&prof<8)dib(blq[n].e,M,prof+1,c,la);break;}
        case"3DSOLID":case"BODY":case"REGION":case"TEXT":case"MTEXT":case"HATCH":otros++;break;}}};
  dib(sec.e,null,0);const out=[],nm=k=>k.split("\u0001")[0]||"0",cl=k=>[...ACI(+k.split("\u0001")[1]),1];
  for(const k in ca)out.push({nombre:"Capa "+nm(k),S:ca[k].fin(),color:cl(k)});for(const k in li)out.push({nombre:"Capa "+nm(k),lineas:li[k].fin(),color:cl(k)});
  if(!out.length)throw Error(otros?"El DXF solo contiene sólidos o textos que el navegador no puede mostrar. Expórtalo como STEP o STL.":"El DXF no contiene líneas ni caras.");
  if(uni&&uni!==1)for(const p of out)p.M=[uni,0,0,0,0,uni,0,0,0,0,uni,0,0,0,0,1];if(otros)out.avisos=["El plano contiene textos, sombreados o sólidos ACIS que no se muestran."];if(!/\bEOF\b/.test(s.slice(-4096)))out.avisos=[CORTO,...(out.avisos||[])];out.mm=uni?1:0;return out;}

/* ---------- Reparto por formato ---------- */
const PROPIOS=["stl","obj","ply","3mf","glb","gltf","off","amf","gcode","gco","g","xyz","pts","asc","dxf"],OCCT=["step","stp","iges","igs","brep","brp"],TRES=["fbx","dae","3ds","wrl","vrml","3dm","usdz"],IFC=["ifc"];
const MODELOS=[...PROPIOS,...OCCT,...IFC,...TRES];
/* Abre los ZIP y separa los modelos de las texturas y materiales */
async function reparte(F){const rec={},M=[];let n=0;
  const mete=async(f,z)=>{const e=ext(f.n);if(e==="zip"&&z<3){for(const x of indiceZip(f.b)){if(x.cif)throw Error("El ZIP tiene contraseña. Descomprímelo antes de abrirlo.");if(/\/$|__MACOSX|\/\._/.test(x.n)||x.tn>1.5e9)continue;const k=ext(x.n);if(MODELOS.includes(k)||k==="zip"||/^(mtl|bin|png|jpe?g|webp|bmp|gif|tga)$/.test(k))await mete({n:x.n,b:(await x.lee()).buffer},z+1);}return;}
    if(MODELOS.includes(e))M.push(f);rec[base(f.n)]=f.b;};
  for(const f of F)await mete(f,0);
  return{M,rec};}
async function lee(f,rec,deco){const e=ext(f.n);let r;
  if(e==="stl")r=leeSTL(f.b,f.n);else if(e==="obj")r=leeOBJ(f.b,f.n,rec);else if(e==="ply")r=leePLY(f.b,f.n);else if(e==="3mf")r=await lee3MF(f.b,f.n);else if(e==="glb"||e==="gltf")r=await leeGLTF(f.b,f.n,rec,deco);else if(e==="off")r=leeOFF(f.b,f.n);else if(e==="amf")r=await leeAMF(f.b,f.n);else if(/^(gcode|gco|g)$/.test(e))r=leeGCODE(f.b,f.n);else if(/^(xyz|pts|asc)$/.test(e))r=leeXYZ(f.b,f.n);else if(e==="dxf")r=leeDXF(f.b,f.n);
  else throw Error("Formato no admitido: ."+e);return r;}
