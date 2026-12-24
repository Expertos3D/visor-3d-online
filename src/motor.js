/* Motor de dibujo WebGL2 propio: sin three.js ni ninguna otra librería. */
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],sum=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],por=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cruz=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mod=a=>Math.hypot(a[0],a[1],a[2]),uni=a=>{const l=mod(a)||1;return[a[0]/l,a[1]/l,a[2]/l];},mez=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const ID=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function Motor(cv){
  const gl=cv.getContext("webgl2",{antialias:true,stencil:true,alpha:true,premultipliedAlpha:true,powerPreference:"high-performance"});if(!gl)return null;
  const G=gl,CAB="#version 300 es\nprecision highp float;precision highp int;\n";
  const sh=(v,f,at)=>{const p=G.createProgram();for(const[t,s]of[[G.VERTEX_SHADER,v],[G.FRAGMENT_SHADER,f]]){const x=G.createShader(t);G.shaderSource(x,CAB+s);G.compileShader(x);G.attachShader(p,x);if(!G.getShaderParameter(x,G.COMPILE_STATUS)&&!G.isContextLost())throw Error("GLSL "+G.getShaderInfoLog(x));}
    (at||[]).forEach((n,i)=>G.bindAttribLocation(p,i,n));G.linkProgram(p);if(!G.getProgramParameter(p,G.LINK_STATUS)&&!G.isContextLost())throw Error("GLSL "+G.getProgramInfoLog(p));const u={},n=G.getProgramParameter(p,G.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=G.getActiveUniform(p,i),k=a.name.replace("[0]","");u[k]=G.getUniformLocation(p,a.name);}return{p,u};};
  const CLIP="uniform vec4 cp[4];uniform int nc;void corta(vec3 w){for(int i=0;i<nc;i++)if(dot(w,cp[i].xyz)>cp[i].w)discard;}\n";
  const LUZ=`vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 luz(vec3 n,vec3 v,vec3 b,float me,float ru){vec3 c=lin(b),s=mix(vec3(.04),c,me);c*=1.-me*.82;float h=n.y*.5+.5;vec3 r=mix(vec3(.30,.31,.35),vec3(.70,.73,.78),h)*c;
 vec3 L[3]=vec3[3](normalize(vec3(.42,.62,.72)),normalize(vec3(-.75,.12,.5)),normalize(vec3(.1,.5,-.85)));vec3 K[3]=vec3[3](vec3(1.02,1.,.96)*.78,vec3(.80,.88,1.)*.26,vec3(.85,.92,1.)*.34);float e=mix(90.,6.,ru);
 for(int i=0;i<3;i++){float d=max(dot(n,L[i]),0.);vec3 H=normalize(L[i]+v);float sp=pow(max(dot(n,H),0.),e)*(e+8.)*.04;r+=K[i]*d*(c+s*sp);}
 float f=pow(1.-max(dot(n,v),0.),4.);vec3 R=reflect(-v,n);float env=smoothstep(-.35,.9,R.y);r+=mix(s,vec3(1.),f*.35*(1.-ru*.6))*mix(vec3(.16,.17,.2),vec3(.86,.9,.96),env)*(me*.75+.13);return pow(min(r,vec3(1.)),vec3(1./2.2));}
vec3 calor(float t){t=clamp(t,0.,1.);return clamp(vec3(1.5-abs(4.*t-3.),1.5-abs(4.*t-2.),1.5-abs(4.*t-1.)),0.,1.)*.86+.06;}
`;
  /* --- mallas --- */
  const PM=sh(`in vec3 p;in vec4 n;in vec4 c;in vec2 t;in float s;uniform mat4 VP;uniform vec3 of;uniform float pt;out vec3 w;out vec3 nn;out vec4 vc;out vec2 uv;flat out int fl;flat out float es;out vec3 ba;
void main(){w=p+of;nn=n.xyz;vc=c;uv=t;es=s;fl=int(round(n.w*127.));int k=gl_VertexID%3;ba=vec3(k==0,k==1,k==2);gl_Position=VP*vec4(w,1.);gl_PointSize=pt;}`,
  `in vec3 w;in vec3 nn;in vec4 vc;in vec2 uv;flat in int fl;flat in float es;in vec3 ba;out vec4 o;${CLIP}${LUZ}
uniform vec4 col;uniform mat3 V;uniform vec3 ojo;uniform int modo,ar,plano,tx,cara,err,orto;uniform float me,ru,rec,lw,ang,e0,e1,z0,z1,tol;uniform vec3 dv,ca;uniform sampler2D T;
void main(){corta(w);vec3 g=normalize(cross(dFdx(w),dFdy(w)));vec3 v=orto==1?-dv:normalize(ojo-w);if(dot(g,v)<0.)g=-g;bool at=!gl_FrontFacing;vec3 n=(plano==1||dot(nn,nn)<.2)?g:normalize(nn);if(dot(n,g)<0.)n=-n;
 vec4 b=vec4(col.rgb*vc.rgb,col.a*vc.a);if(tx==1){vec4 q=texture(T,uv);b*=q;}if(rec>0.&&b.a<rec)discard;if(rec>0.)b.a=1.;
 vec3 r=b.rgb;float mm=me;
 if(modo==1){vec3 f=at?-g:g;float a=degrees(asin(clamp(-f.z,-1.,1.)));if(w.z>z0+tol&&a>ang+.25)r=mix(vec3(.98,.72,.15),vec3(.88,.13,.13),clamp((a-ang)/max(90.-ang,1.),0.,1.));else r=vec3(.72,.76,.82);mm=0.;}
 else if(modo==2){if(es<-.5)r=vec3(.75);else r=es<e0?mix(vec3(.72,.05,.10),vec3(.96,.45,.12),es/e0):calor(clamp(1.-clamp((es-e0)/(e1-e0),0.,1.)*.64-.28,0.,1.));mm=0.;}
 else if(modo==3){float d=es/e1;r=abs(es)<e0?vec3(.35,.75,.45):d>0.?mix(vec3(.98,.85,.3),vec3(.85,.1,.1),clamp(d,0.,1.)):mix(vec3(.35,.8,.95),vec3(.12,.2,.8),clamp(-d,0.,1.));mm=0.;}
 else if(modo==4){r=calor((w.z-z0)/max(z1-z0,1e-6)*.9+.05);mm=0.;}
 if(cara==1&&at)r=vec3(.86,.12,.45);
 vec3 q=plano==2?r:luz(normalize(V*n),normalize(V*v),r,mm,ru);
 if(ar>0||err==1){vec3 fw=max(fwidth(ba),vec3(1e-7)),dd=ba/fw;float m=1e5,x=1e5;for(int i=0;i<3;i++){if(ar==2||(fl>>i&1)==1)m=min(m,dd[i]);if((fl>>(i+3)&1)==1)x=min(x,dd[i]);}
  if(ar>0)q=mix(q,ca,(1.-smoothstep(lw-.6,lw+.6,m))*(ar==2?.62:.8));if(err==1)q=mix(q,vec3(.92,.05,.12),1.-smoothstep(lw*2.6,lw*2.6+1.,x));}
 if(modo==5){float f=1.-abs(dot(n,v));b.a=.10+.55*f*f;q=mix(r,vec3(.10,.2,.4),.25);if(ar>0||true){vec3 fw=max(fwidth(ba),vec3(1e-7)),dd=ba/fw;float m=1e5;for(int i=0;i<3;i++)if((fl>>i&1)==1)m=min(m,dd[i]);b.a=max(b.a,(1.-smoothstep(lw-.5,lw+.6,m))*.75);}}
 o=vec4(q*b.a,b.a);}`,["p","n","c","t","s"]);
  /* --- selección: escribe pieza y triángulo --- */
  const PK=sh(`in vec3 p;uniform mat4 VP;uniform vec3 of;out vec3 w;flat out uint tr;void main(){w=p+of;tr=uint(gl_VertexID/3);gl_Position=VP*vec4(w,1.);}`,`in vec3 w;flat in uint tr;uniform uint id;out uvec4 o;${CLIP}void main(){corta(w);o=uvec4(id,tr,1u,1u);}`,["p"]);
  /* --- segmentos: líneas de plano, contornos y filamento --- */
  const PS=sh(`in vec3 a;in vec3 b;in vec4 c;uniform mat4 VP;uniform vec3 ojo,dv,of;uniform vec2 res;uniform float an,mm;uniform int orto;out vec4 vc;out float s;out vec3 w;out vec3 L;out vec3 Vv;
void main(){int k=gl_VertexID;float t=float(k&1),z=float(k>>1)*2.-1.;vec3 A=a+of,B=b+of;w=mix(A,B,t);vc=c;s=z;if(mm>0.){vec3 d=normalize(B-A+vec3(1e-9)),v=orto==1?-dv:normalize(ojo-w);L=normalize(cross(d,v));Vv=v;w+=L*z*mm*.5+d*(t*2.-1.)*mm*.35;gl_Position=VP*vec4(w,1.);}
 else{vec4 q=VP*vec4(A,1.),r=VP*vec4(B,1.);vec2 e=(r.xy/r.w-q.xy/q.w)*res;e=length(e)<1e-6?vec2(1,0):normalize(e);gl_Position=mix(q,r,t);gl_Position.xy+=vec2(-e.y,e.x)*z*an/res*gl_Position.w;gl_Position.z-=1e-4*gl_Position.w;L=Vv=vec3(0);}}`,
  `in vec4 vc;in float s;in vec3 w;in vec3 L;in vec3 Vv;uniform float mm;uniform mat3 V;out vec4 o;${CLIP}${LUZ}void main(){corta(w);vec3 q=vc.rgb;if(mm>0.){vec3 n=normalize(L*s*.92+Vv*sqrt(max(0.,1.-s*s*.85)));q=luz(normalize(V*n),normalize(V*Vv),q,0.,.7);}o=vec4(q*vc.a,vc.a);}`,["a","b","c"]);
  /* --- plano: suelo, tapa del corte y sombra --- */
  const PQ=sh(`uniform mat4 VP;uniform vec3 O,X,Y;out vec3 w;out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;w=O+X*q.x+Y*q.y;gl_Position=VP*vec4(w,1.);}`,
  `in vec3 w;in vec2 q;out vec4 o;${CLIP}uniform int que;uniform vec4 col;uniform float paso,tam,esc;uniform vec2 cama;uniform sampler2D T;uniform vec3 X,Y,cs;
float raya(vec2 p,float k){vec2 g=p/k,f=fwidth(g),a=abs(fract(g-.5)-.5)/max(f,vec2(1e-6));return(1.-min(min(a.x,a.y),1.))*(1.-smoothstep(.25,.6,max(f.x,f.y)));}
void main(){if(que==0){vec2 p=w.xy;float a=max(raya(p,paso)*.22,raya(p,paso*10.)*.42);float d=length(q);if(cama.x>0.){vec2 e=abs(p)-cama*.5;if(max(e.x,e.y)>0.)discard;vec2 f=fwidth(p);float b=1.-smoothstep(1.,2.2,min(-e.x/f.x,-e.y/f.y));a=max(a,b*.9);o=vec4(col.rgb*(a*col.a),a*col.a);vec4 s=vec4(col.rgb*.05,.05);o+=s*(1.-o.a);}else{a*=1.-smoothstep(.35,1.,d);o=vec4(col.rgb*a*col.a,a*col.a);}}
 else if(que==1){corta(w);vec2 p=gl_FragCoord.xy;float h=abs(fract((p.x+p.y)/esc)-.5)*esc;float l=smoothstep(.2,1.4,h);o=vec4(mix(col.rgb*.52,col.rgb,l),1.);}
 else if(que==2){float a=texture(T,q*.5+.5).r*col.a;o=vec4(0.,0.,0.,a);}
 else{vec2 u=q*.5+.5;float a=0.,s=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);a+=texture(T,u+float(i)*cs.xy).r*k;s+=k;}o=vec4(a/s);}}`);
  const PO=sh(`in vec3 p;uniform mat4 VP;uniform vec3 of;out vec3 w;void main(){w=p+of;gl_Position=VP*vec4(w,1.);}`,`in vec3 w;${CLIP}uniform float z0,h;out vec4 o;void main(){corta(w);float z=w.z;o=vec4(clamp(1.-(z-z0)/h,0.,1.)*.95);}`,["p"]);
  /* --- texturas auxiliares --- */
  const tex=(w,h,ifo,f,t,fl)=>{const x=G.createTexture();G.bindTexture(G.TEXTURE_2D,x);G.texImage2D(G.TEXTURE_2D,0,ifo,w,h,0,f,t,null);for(const k of[G.TEXTURE_MIN_FILTER,G.TEXTURE_MAG_FILTER])G.texParameteri(G.TEXTURE_2D,k,fl);for(const k of[G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T])G.texParameteri(G.TEXTURE_2D,k,G.CLAMP_TO_EDGE);return x;};
  const fbo=(t,rb)=>{const f=G.createFramebuffer();G.bindFramebuffer(G.FRAMEBUFFER,f);G.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,t,0);if(rb){const r=G.createRenderbuffer();G.bindRenderbuffer(G.RENDERBUFFER,r);G.renderbufferStorage(G.RENDERBUFFER,G.DEPTH_COMPONENT24,rb,rb);G.framebufferRenderbuffer(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.RENDERBUFFER,r);}G.bindFramebuffer(G.FRAMEBUFFER,null);return f;};
  const NS=256,s1=tex(NS,NS,G.RGBA8,G.RGBA,G.UNSIGNED_BYTE,G.LINEAR),s2=tex(NS,NS,G.RGBA8,G.RGBA,G.UNSIGNED_BYTE,G.LINEAR),f1=fbo(s1),f2=fbo(s2),kt=tex(1,1,G.RGBA32UI,G.RGBA_INTEGER,G.UNSIGNED_INT,G.NEAREST),kf=fbo(kt,1);
  const vacio=G.createVertexArray();
  const buf=(d,u)=>{const b=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,b);G.bufferData(G.ARRAY_BUFFER,d,u||G.STATIC_DRAW);return b;};
  const M={gl,cv,P:[],cam:{c:[0,0,0],d:100,yaw:-.7,pit:.5,fov:32,orto:0},planos:[],op:{ar:1,modo:0,suelo:1,sombra:1,cama:null,cara:0,err:0,ang:45,e0:1,e1:5,rayada:1,tapas:1,colAr:[.07,.10,.16],colSu:[.25,.32,.42]},lados:{},extra:[],tapas:[],sucia:1};
  M.sube=p=>{M.borra(p);p.v=G.createVertexArray();G.bindVertexArray(p.v);p.b=[];const at=(i,d,n,t,no)=>{p.b.push(buf(d));G.enableVertexAttribArray(i);G.vertexAttribPointer(i,n,t,no,0,0);};
    if(p.P){at(0,p.P,3,G.FLOAT,false);if(p.N)at(1,p.N,4,G.BYTE,true);if(p.C)at(2,p.C,4,G.UNSIGNED_BYTE,true);if(p.UV)at(3,p.UV,2,G.FLOAT,false);p.n=p.P.length/3;}
    else if(p.puntos){at(0,p.puntos,3,G.FLOAT,false);if(p.C)at(2,p.C,4,G.UNSIGNED_BYTE,true);p.n=p.puntos.length/3;}
    else if(p.seg){p.b.push(buf(p.seg));for(const i of[0,1]){G.enableVertexAttribArray(i);G.vertexAttribPointer(i,3,G.FLOAT,false,24,i*12);G.vertexAttribDivisor(i,1);}if(p.C){p.b.push(buf(p.C));G.enableVertexAttribArray(2);G.vertexAttribPointer(2,4,G.UNSIGNED_BYTE,true,0,0);G.vertexAttribDivisor(2,1);}p.n=p.seg.length/6;}
    G.bindVertexArray(null);M.sucia=1;return p;};
  M.escalar=(p,E)=>{G.bindVertexArray(p.v);p.b.push(buf(E));G.enableVertexAttribArray(4);G.vertexAttribPointer(4,1,G.FLOAT,false,0,0);G.bindVertexArray(null);};
  M.borra=p=>{if(p.v){G.deleteVertexArray(p.v);p.b.forEach(b=>G.deleteBuffer(b));p.v=null;}};
  M.imagen=(p,bm)=>{const t=G.createTexture();G.bindTexture(G.TEXTURE_2D,t);G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);G.texImage2D(G.TEXTURE_2D,0,G.RGBA,G.RGBA,G.UNSIGNED_BYTE,bm);G.generateMipmap(G.TEXTURE_2D);G.texParameteri(G.TEXTURE_2D,G.TEXTURE_MIN_FILTER,G.LINEAR_MIPMAP_LINEAR);return t;};
  /* --- cámara --- */
  M.ejes=(c=M.cam)=>{const cp=Math.cos(c.pit),f=[-Math.cos(c.yaw)*cp,-Math.sin(c.yaw)*cp,-Math.sin(c.pit)],r=[-Math.sin(c.yaw),Math.cos(c.yaw),0],u=cruz(r,f);return{f,r,u,e:sub(c.c,por(f,c.d))};};
  M.mat=(as,rec)=>{const c=M.cam,{f,r,u,e}=M.ejes(),t=Math.tan(c.fov*Math.PI/360),R=M.radio||100,cen=M.centro||[0,0,0],dz=dot(sub(cen,e),f),fa=Math.max(dz+R*2.6,c.d*2),ne=c.orto?Math.min(dz-R*2.6,-R):Math.max(dz-R*2.6,fa*4e-4,1e-4);
    const V=[r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,e),-dot(u,e),dot(f,e),1];let h=c.orto?c.d*t:t,w=h*as,P;
    P=c.orto?[1/w,0,0,0,0,1/h,0,0,0,0,-2/(fa-ne),0,0,0,-(fa+ne)/(fa-ne),1]:[1/w,0,0,0,0,1/h,0,0,0,0,-(fa+ne)/(fa-ne),-1,0,0,-2*fa*ne/(fa-ne),0];
    if(rec)P=mmul([rec[2],0,0,0,0,rec[3],0,0,0,0,1,0,-rec[0]*rec[2],-rec[1]*rec[3],0,1],P);
    return{VP:mmul(P,V),V3:[V[0],V[1],V[2],V[4],V[5],V[6],V[8],V[9],V[10]],e,f,r,u,h,w};};
  M.tam=()=>[cv.clientWidth||1,cv.clientHeight||1];
  M.proy=(p,W,H,vp)=>{const m=vp||M.mat(W/H).VP,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*W/2+W/2,H/2-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*H/2,w>0];};
  M.rayo=(x,y)=>{const[W,H]=M.tam(),m=M.mat(W/H),a=(x/W*2-1)*m.w,b=(1-y/H*2)*m.h;return M.cam.orto?{o:sum(sum(m.e,por(m.r,a)),por(m.u,b)),d:m.f}:{o:m.e,d:uni(sum(m.f,sum(por(m.r,a),por(m.u,b))))};};
  /* --- recortes activos --- */
  const clip=(u,sin)=>{const L=M.planos.filter((_,i)=>i!==sin),a=new Float32Array(16);L.slice(0,4).forEach((p,i)=>a.set([p.n[0],p.n[1],p.n[2],p.w],i*4));G.uniform4fv(u.cp,a);G.uniform1i(u.nc,Math.min(4,L.length));};
  const vis=()=>M.P.filter(p=>p.vis!==false&&p.v),CERO=[0,0,0];
  M.dibuja=(W,H,o={})=>{const op=M.op,as=W/H,m=M.mat(as),dpr=o.dpr||W/(cv.clientWidth||W),L=vis(),fw=p=>p.of||CERO;
    if(op.sombra&&M.sombraSucia&&!o.rapido)sombra(L);
    G.bindFramebuffer(G.FRAMEBUFFER,null);G.viewport(0,0,W,H);G.clearColor(0,0,0,0);G.clearStencil(0);G.depthMask(true);G.colorMask(true,true,true,true);G.stencilMask(255);G.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT|G.STENCIL_BUFFER_BIT);G.enable(G.DEPTH_TEST);G.depthFunc(G.LEQUAL);G.disable(G.CULL_FACE);G.disable(G.STENCIL_TEST);G.enable(G.BLEND);G.blendFunc(G.ONE,G.ONE_MINUS_SRC_ALPHA);
    /* suelo y sombra */
    const z=(M.z0||0)-(M.radio||1)*2e-4,quad=(O,X,Y)=>{const u=PQ.u;G.uniform3fv(u.O,O);G.uniform3fv(u.X,X);G.uniform3fv(u.Y,Y);G.drawArrays(G.TRIANGLE_STRIP,0,4);};
    G.useProgram(PQ.p);G.bindVertexArray(vacio);G.uniformMatrix4fv(PQ.u.VP,false,m.VP);G.uniform1i(PQ.u.nc,0);G.depthMask(false);
    const arriba=m.e[2]>z||M.cam.orto&&m.f[2]<0;
    if(op.sombra&&M.zs&&arriba){G.uniform1i(PQ.u.que,2);G.uniform4f(PQ.u.col,0,0,0,.42);G.activeTexture(G.TEXTURE0);G.bindTexture(G.TEXTURE_2D,s1);G.uniform1i(PQ.u.T,0);quad([M.zs.c[0],M.zs.c[1],z],[M.zs.r,0,0],[0,M.zs.r,0]);}
    if(op.suelo||op.cama){const R=(M.radio||50)*4,k=Math.pow(10,Math.floor(Math.log10((M.radio||50)/2.5)));G.uniform1i(PQ.u.que,0);G.uniform4f(PQ.u.col,...op.colSu,arriba?1:.35);G.uniform1f(PQ.u.paso,op.cama?10:k);if(op.cama){G.uniform2f(PQ.u.cama,op.cama[0],op.cama[1]);quad([0,0,z],[op.cama[0]/2+1,0,0],[0,op.cama[1]/2+1,0]);}else{G.uniform2f(PQ.u.cama,0,0);quad([0,0,z],[R,0,0],[0,R,0]);}}
    G.depthMask(true);
    /* piezas */
    const malla=(p,opa)=>{const u=PM.u,c=p.col;G.bindVertexArray(p.v);if(!p.N)G.vertexAttrib4f(1,0,0,0,0);if(!p.C)G.vertexAttrib4f(2,1,1,1,1);if(!p.UV)G.vertexAttrib2f(3,0,0);G.vertexAttrib1f(4,0);
      G.uniform3fv(u.of,fw(p));const mo=p.modo??op.modo,cl=mo===0&&op.cmp&&p.cmp?op.cmp[p.cmp-1]:c;G.uniform4f(u.col,cl[0],cl[1],cl[2],c[3]);G.uniform1i(u.modo,mo);G.uniform1f(u.me,p.metal>.5?Math.min(1,p.metal):0);G.uniform1f(u.ru,p.rug??.5);G.uniform1f(u.rec,p.rec||0);
      G.uniform1i(u.tx,p.gt&&p.UV&&mo===0?1:0);if(p.gt){G.activeTexture(G.TEXTURE0);G.bindTexture(G.TEXTURE_2D,p.gt);G.uniform1i(u.T,0);}
      G.uniform1i(u.plano,p.N&&!op.facetas?0:1);G.uniform1i(u.ar,p.sinAr?0:op.ar===2?2:p.N?op.ar:0);
      if(p.puntos){G.uniform1i(u.ar,0);G.uniform1i(u.plano,2);G.drawArrays(G.POINTS,0,p.n);}else G.drawArrays(G.TRIANGLES,0,p.n);};
    const prep=()=>{const u=PM.u;G.useProgram(PM.p);G.uniformMatrix4fv(u.VP,false,m.VP);G.uniformMatrix3fv(u.V,false,m.V3);G.uniform3fv(u.ojo,m.e);G.uniform3fv(u.dv,m.f);G.uniform1i(u.orto,M.cam.orto?1:0);G.uniform1f(u.lw,Math.max(.55,dpr*.55));G.uniform1i(u.cara,op.cara);G.uniform1i(u.err,op.err);G.uniform1f(u.ang,op.ang);G.uniform1f(u.e0,op.e0);G.uniform1f(u.e1,op.e1);G.uniform1f(u.z0,M.z0||0);G.uniform1f(u.z1,M.z1||1);G.uniform1f(u.tol,(M.radio||1)*.004);G.uniform3fv(u.ca,op.colAr);G.uniform1f(u.pt,Math.max(1.5,dpr*(op.pt||2)));clip(u);};
    prep();const ml=L.filter(p=>p.P||p.puntos),tr=p=>(p.modo??op.modo)===5||p.col[3]<.995;
    for(const p of ml)if(!tr(p))malla(p);
    /* tapas del corte: el contorno de cada pieza se rellena con el búfer de plantilla (abanico de triángulos) */
    if(op.tapas&&M.tapas.length){G.enable(G.STENCIL_TEST);for(const t of M.tapas){const pl=M.planos[t.ip];if(!pl||t.p.vis===false||tr(t.p))continue;
        G.useProgram(PO.p);G.uniformMatrix4fv(PO.u.VP,false,m.VP);G.uniform1i(PO.u.nc,0);G.uniform3fv(PO.u.of,fw(t.p));G.colorMask(false,false,false,false);G.depthMask(false);G.disable(G.DEPTH_TEST);G.stencilFunc(G.ALWAYS,0,255);G.stencilOpSeparate(G.FRONT,G.KEEP,G.KEEP,G.INCR_WRAP);G.stencilOpSeparate(G.BACK,G.KEEP,G.KEEP,G.DECR_WRAP);G.bindVertexArray(t.v);G.drawArrays(G.TRIANGLES,0,t.n);
        G.colorMask(true,true,true,true);G.depthMask(true);G.enable(G.DEPTH_TEST);G.stencilFunc(G.NOTEQUAL,0,255);G.stencilOp(G.ZERO,G.ZERO,G.ZERO);G.useProgram(PQ.p);G.uniformMatrix4fv(PQ.u.VP,false,m.VP);clip(PQ.u,t.ip);G.uniform1i(PQ.u.que,1);G.uniform1f(PQ.u.esc,op.rayada?9*dpr:1e6);const k=op.cmp&&t.p.cmp?op.cmp[t.p.cmp-1]:t.p.gt?[.75,.6,.45]:t.tono;G.uniform4f(PQ.u.col,Math.min(1,k[0]*.7+.28),Math.min(1,k[1]*.7+.28),Math.min(1,k[2]*.7+.28),1);G.bindVertexArray(vacio);quad(sum(t.O,fw(t.p)),t.X,t.Y);}
      G.disable(G.STENCIL_TEST);}
    /* segmentos */
    const sg=[...L.filter(p=>p.seg),...M.extra.filter(p=>p.v&&p.seg)];if(sg.length){const u=PS.u;G.useProgram(PS.p);G.uniformMatrix4fv(u.VP,false,m.VP);G.uniformMatrix3fv(u.V,false,m.V3);G.uniform3fv(u.ojo,m.e);G.uniform3fv(u.dv,m.f);G.uniform1i(u.orto,M.cam.orto?1:0);G.uniform2f(u.res,W/2,H/2);
      for(const p of sg){p.libre?G.uniform1i(u.nc,0):clip(u);G.uniform3fv(u.of,fw(p));G.uniform1f(u.an,(p.an||1.1)*dpr/2);G.uniform1f(u.mm,p.mm||0);G.bindVertexArray(p.v);if(!p.C)G.vertexAttrib4f(2,...(p.col||[.1,.15,.25,1]));if(p.encima)G.disable(G.DEPTH_TEST);let a=0,n=p.n;if(p.rango){a=p.rango[0];n=p.rango[1]-a;}if(o.rapido&&p.mm&&n>9e5)n=Math.min(n,9e5);
        if(a&&n>0){G.bindBuffer(G.ARRAY_BUFFER,p.b[0]);G.vertexAttribPointer(0,3,G.FLOAT,false,24,a*24);G.vertexAttribPointer(1,3,G.FLOAT,false,24,a*24+12);if(p.C){G.bindBuffer(G.ARRAY_BUFFER,p.b[1]);G.vertexAttribPointer(2,4,G.UNSIGNED_BYTE,true,0,a*4);}}
        if(n>0)G.drawArraysInstanced(G.TRIANGLE_STRIP,0,4,n);if(a&&n>0){G.bindBuffer(G.ARRAY_BUFFER,p.b[0]);G.vertexAttribPointer(0,3,G.FLOAT,false,24,0);G.vertexAttribPointer(1,3,G.FLOAT,false,24,12);if(p.C){G.bindBuffer(G.ARRAY_BUFFER,p.b[1]);G.vertexAttribPointer(2,4,G.UNSIGNED_BYTE,true,0,0);}}if(p.encima)G.enable(G.DEPTH_TEST);}}
    /* transparentes, de lejos a cerca */
    const tt=ml.filter(tr);if(tt.length){prep();G.depthMask(false);const di=p=>p.inf?dot(sub(sum(por(sum(p.inf.mn,p.inf.mx),.5),fw(p)),m.e),m.f):0;tt.sort((a,b)=>di(b)-di(a));G.enable(G.CULL_FACE);for(const p of tt){G.cullFace(G.FRONT);malla(p);G.cullFace(G.BACK);malla(p);}G.disable(G.CULL_FACE);G.depthMask(true);}
    /* caras resaltadas */
    const re=M.extra.filter(p=>p.v&&p.P);if(re.length){prep();G.uniform1i(PM.u.cara,0);G.uniform1i(PM.u.err,0);G.enable(G.POLYGON_OFFSET_FILL);G.polygonOffset(-2,-4);for(const p of re){malla({...p,modo:0,sinAr:1});}G.disable(G.POLYGON_OFFSET_FILL);}
    G.bindVertexArray(null);};
  function sombra(L){M.sombraSucia=0;const ml=L.filter(p=>p.P&&p.col[3]>.3);if(!ml.length){M.zs=null;return;}const R=(M.rxy||M.radio||1)*1.35,c=M.cxy||[0,0],z0=M.z0||0,h=Math.max(1e-6,((M.z1||1)-z0)*.75+R*.12);M.zs={c,r:R};
    const VP=[1/R,0,0,0,0,1/R,0,0,0,0,1/(R*40),0,-c[0]/R,-c[1]/R,0,1];G.viewport(0,0,NS,NS);G.disable(G.DEPTH_TEST);G.enable(G.BLEND);G.blendEquation(G.MAX);G.bindFramebuffer(G.FRAMEBUFFER,f1);G.clearColor(0,0,0,0);G.clear(G.COLOR_BUFFER_BIT);G.useProgram(PO.p);G.uniformMatrix4fv(PO.u.VP,false,VP);G.uniform1f(PO.u.z0,z0);G.uniform1f(PO.u.h,h);clip(PO.u);for(const p of ml){G.uniform3fv(PO.u.of,p.of||CERO);G.bindVertexArray(p.v);G.drawArrays(G.TRIANGLES,0,p.n);}
    G.blendEquation(G.FUNC_ADD);G.disable(G.BLEND);G.useProgram(PQ.p);G.bindVertexArray(vacio);G.uniform1i(PQ.u.que,3);G.uniform1i(PQ.u.nc,0);G.uniform1i(PQ.u.T,0);G.uniformMatrix4fv(PQ.u.VP,false,ID);G.uniform3f(PQ.u.O,0,0,0);G.uniform3f(PQ.u.X,1,0,0);G.uniform3f(PQ.u.Y,0,1,0);G.activeTexture(G.TEXTURE0);
    for(let k=0;k<2;k++){const a=(k?1.6:1)/NS;G.bindFramebuffer(G.FRAMEBUFFER,f2);G.bindTexture(G.TEXTURE_2D,s1);G.uniform3f(PQ.u.cs,a,0,0);G.drawArrays(G.TRIANGLE_STRIP,0,4);G.bindFramebuffer(G.FRAMEBUFFER,f1);G.bindTexture(G.TEXTURE_2D,s2);G.uniform3f(PQ.u.cs,0,a,0);G.drawArrays(G.TRIANGLE_STRIP,0,4);}
    G.bindFramebuffer(G.FRAMEBUFFER,null);}
  /* --- qué triángulo hay bajo el puntero --- */
  const lec=new Uint32Array(4);
  M.toca=(x,y)=>{const[W,H]=M.tam(),m=M.mat(W/H,[x/W*2-1,1-y/H*2,W/2,H/2]),L=vis().filter(p=>p.P);G.bindFramebuffer(G.FRAMEBUFFER,kf);G.viewport(0,0,1,1);G.disable(G.BLEND);G.disable(G.STENCIL_TEST);G.enable(G.DEPTH_TEST);G.depthMask(true);G.clearBufferuiv(G.COLOR,0,[0,0,0,0]);G.clearBufferfv(G.DEPTH,0,[1]);G.useProgram(PK.p);G.uniformMatrix4fv(PK.u.VP,false,m.VP);clip(PK.u);
    L.forEach((p,i)=>{G.uniform1ui(PK.u.id,i+1);G.uniform3fv(PK.u.of,p.of||CERO);G.bindVertexArray(p.v);G.drawArrays(G.TRIANGLES,0,p.n);});G.readPixels(0,0,1,1,G.RGBA_INTEGER,G.UNSIGNED_INT,lec);G.bindFramebuffer(G.FRAMEBUFFER,null);G.bindVertexArray(null);
    if(!lec[0])return null;const p=L[lec[0]-1],t=lec[1],o=p.of||CERO,A=k=>[p.P[t*9+k*3]+o[0],p.P[t*9+k*3+1]+o[1],p.P[t*9+k*3+2]+o[2]],a=A(0),b=A(1),c=A(2),n=uni(cruz(sub(b,a),sub(c,a))),r=M.rayo(x,y),de=dot(r.d,n);const q=Math.abs(de)<1e-9?por(sum(sum(a,b),c),1/3):sum(r.o,por(r.d,dot(sub(a,r.o),n)/de));return{p,t,v:[a,b,c],n,q};};
  G.bindTexture(G.TEXTURE_2D,null);G.bindFramebuffer(G.FRAMEBUFFER,null);
  return M;
}
