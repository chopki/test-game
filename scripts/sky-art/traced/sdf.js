// A small sculptor: soft shapes that melt into one another (signed distances), turned into smooth meshes.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const {sin,cos,abs,min,max,sqrt,hypot,PI,floor,ceil,exp,atan2}=Math,TAU=PI*2;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)};
let sd=7;const RND=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},RR=(a,b)=>a+(b-a)*RND(),pick=a=>a[floor(RND()*a.length)];
const hex=c=>typeof c!=='string'?c:[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
const shade=(c,f)=>hex(c).map(v=>clamp(v*f)),blend=(a,b,t)=>{a=hex(a);b=hex(b);return a.map((v,i)=>mix(v,b[i],t))};
const hsh=(x,y,z)=>{const s=sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-floor(s)};
const noise=(x,y,z)=>{const X=floor(x),Y=floor(y),Z=floor(z);let f=x-X,g=y-Y,h=z-Z;f=f*f*(3-2*f);g=g*g*(3-2*g);h=h*h*(3-2*h);let r=0;for(let i=0;i<8;i++)r+=hsh(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?f:1-f)*(i&2?g:1-g)*(i&4?h:1-h);return r};
// ---- shapes: { f(x,y,z) → distance, b: [x0,y0,z0,x1,y1,z1], c: colour or function, m: finish }
const rotor=(o)=>{const a=o.rx||0,b=o.ry||0,c=o.rz||0;if(!a&&!b&&!c)return null;const ca=cos(-a),sa=sin(-a),cb=cos(-b),sb=sin(-b),cc=cos(-c),sc=sin(-c);
  return (x,y,z)=>{let q=cc*x-sc*y,w=sc*x+cc*y;x=q;y=w;q=cb*x+sb*z;w=-sb*x+cb*z;x=q;z=w;q=ca*y-sa*z;w=sa*y+ca*z;return[x,q,w]}};
function E(x,y,z,rx,ry,rz,c,o={}){const R=rotor(o),m=max(rx,ry,rz);return{c,m:o.m||0,b:[x-m,y-m,z-m,x+m,y+m,z+m],f(X,Y,Z){let a=X-x,b=Y-y,d=Z-z;if(R)[a,b,d]=R(a,b,d);const k0=sqrt((a/rx)**2+(b/ry)**2+(d/rz)**2),k1=sqrt((a/rx/rx)**2+(b/ry/ry)**2+(d/rz/rz)**2);return k1<1e-6?-min(rx,ry,rz):k0*(k0-1)/k1}}}
const B=(x,y,z,r,c,o)=>E(x,y,z,r,r,r,c,o);
function box(x,y,z,hx,hy,hz,r,c,o={}){const R=rotor(o),m=hypot(hx,hy,hz);return{c,m:o.m||0,b:[x-m,y-m,z-m,x+m,y+m,z+m],f(X,Y,Z){let a=X-x,b=Y-y,d=Z-z;if(R)[a,b,d]=R(a,b,d);const t=o.taper?1+o.taper*(b/hy):1;a/=t;d/=t;const p=abs(a)-hx+r,q=abs(b)-hy+r,s=abs(d)-hz+r;return(hypot(max(p,0),max(q,0),max(s,0))+min(max(p,q,s),0)-r)*min(t,1)}}}
function tor(x,y,z,R0,r,c,o={}){const R=rotor(o),sx=o.sx||1,sz=o.sz||1,h=o.h||1,m=(R0+r)*max(sx,sz,1);return{c,m:o.m||0,b:[x-m,y-m,z-m,x+m,y+m,z+m],f(X,Y,Z){let a=X-x,b=Y-y,d=Z-z;if(R)[a,b,d]=R(a,b,d);return (hypot(hypot(a/sx,d/sz)-R0,b/h)-r)*min(sx,sz,1)*(h<1?h:1)}}}
const seg=(p,a,ra,b,rb)=>{const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],px=p[0]-a[0],py=p[1]-a[1],pz=p[2]-a[2],l=bx*bx+by*by+bz*bz||1e-9,t=clamp((px*bx+py*by+pz*bz)/l);return hypot(px-bx*t,py-by*t,pz-bz*t)-mix(ra,rb,t)};
/** A tube through points, as thick as `rs` along the way; `flat` squashes it along an axis [x,y,z,amount]. */
function tube(pts,rs,c,o={}){const n=o.n||max(3,(pts.length-1)*5),P=[],Q=[];if(!Array.isArray(rs))rs=[rs,rs];const at=(a,t)=>{const u=t*(a.length-1),i=min(a.length-2,floor(u)),f=u-i;return[a[i],a[i+1],f,i]};
  for(let i=0;i<=n;i++){const t=i/n;if(pts.length===2)P.push(pts[0].map((v,j)=>mix(v,pts[1][j],t)));else{const[,,f,k]=at(pts,t),p0=pts[max(0,k-1)],p1=pts[k],p2=pts[k+1],p3=pts[min(pts.length-1,k+2)];P.push(p1.map((v,j)=>.5*(2*v+(p2[j]-p0[j])*f+(2*p0[j]-5*v+4*p2[j]-p3[j])*f*f+(3*v-p0[j]-3*p2[j]+p3[j])*f*f*f)))}const[a,b,f]=at(rs,t);Q.push(mix(a,b,f))}
  const F=o.flat,b=[9e9,9e9,9e9,-9e9,-9e9,-9e9];P.forEach((p,i)=>{for(let j=0;j<3;j++){b[j]=min(b[j],p[j]-Q[i]);b[j+3]=max(b[j+3],p[j]+Q[i])}});
  return{c,m:o.m||0,b,P,Q,f(x,y,z){let d=9e9;const p=[x,y,z];for(let i=0;i<n;i++)d=min(d,seg(p,P[i],Q[i],P[i+1],Q[i+1]));return d}}}
/** Cloth hanging from a ring at y1 down to y0, in folds that deepen toward the hem. */
function skirt(x,z,y0,y1,r0,r1,c,o={}){const N=o.folds??8,A=o.amp??.12,sz=o.sz||1,sw=o.sway||[0,0],m=max(r0,r1)*(1+A)+hypot(...sw);return{c,m:o.m||0,b:[x-m,y0-.02,z-m,x+m,y1+.02,z+m],f(X,Y,Z){const t=clamp((y1-Y)/(y1-y0)),e=t*t;let a=X-x-sw[0]*e,d=(Z-z-sw[1]*e)/sz;const an=atan2(d,a),R=mix(r1,r0,o.curve?t**o.curve:t)*(1+A*t*(sin(an*N+(o.ph||0))*.6+sin(an*(N*.5|0)+1.3)*.4)),q=hypot(a,d)-R,h=max(Y-y1,y0+(o.hem||0)*sin(an*3+1)-Y);const r=.03;const u=q+r,v=h+r;return(min(max(u,v),0)+hypot(max(u,0),max(v,0))-r)*.8}}}
const cut=(p,k)=>({...p,cut:k??.02});
// ---- from shapes to a mesh
const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25};
class Sculpt{constructor(){this.v=[];this.i=[];this.n=0;this.lights=[];this.st=[[1,0,0,0,1,0,0,0,1,0,0,0,1]]}
  get M(){return this.st[this.st.length-1]}
  /** Everything `f` adds is moved, turned and sized. */
  at(x,y,z,o,f){const a=o.rx||0,b=o.ry||0,c=o.rz||0,s=o.s||1,m=this.M;const mul=(A,B)=>[0,1,2].flatMap(i=>[0,1,2].map(j=>A[i*3]*B[j]+A[i*3+1]*B[3+j]+A[i*3+2]*B[6+j]));
    const Rz=[cos(c),-sin(c),0,sin(c),cos(c),0,0,0,1],Ry=[cos(b),0,sin(b),0,1,0,-sin(b),0,cos(b)],Rx=[1,0,0,0,cos(a),-sin(a),0,sin(a),cos(a)],R=mul(mul(Rz,Ry),Rx),p=this.pt([x,y,z]);
    this.st.push([...mul(m,R),...p,m[12]*s]);f(this);this.st.pop()}
  pt(p){const m=this.M,s=m[12],[x,y,z]=p.map(v=>v*s);return[m[0]*x+m[1]*y+m[2]*z+m[9],m[3]*x+m[4]*y+m[5]*z+m[10],m[6]*x+m[7]*y+m[8]*z+m[11]]}
  lamp(x,y,z){this.lights.push(this.pt([x,y,z]))}
  /** Add a ready-made mesh: flat arrays of positions, normals (or null), colours 0-1 (or one '#rrggbb'), triangle indices. */
  mesh({positions:P,normals:N,colors:C,indices:I,finish=0}){const n=P.length/3,base=this.n,m=this.M;if(!N){N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const[a,b,c]=[I[i],I[i+1],I[i+2]].map(j=>[P[j*3],P[j*3+1],P[j*3+2]]),q=cross(sub(b,a),sub(c,a));for(let k=0;k<3;k++)for(let j=0;j<3;j++)N[I[i+k]*3+j]+=q[j]}}
    const one=typeof C==='string'?hex(C):null;for(let i=0;i<n;i++){const a=norm([N[i*3],N[i*3+1],N[i*3+2]]),c=one||[C[i*3],C[i*3+1],C[i*3+2]];this.v.push(...this.pt([P[i*3],P[i*3+1],P[i*3+2]]),m[0]*a[0]+m[1]*a[1]+m[2]*a[2],m[3]*a[0]+m[4]*a[1]+m[5]*a[2],m[6]*a[0]+m[7]*a[1]+m[8]*a[2],finish,...c,0);this.n++}for(const j of I)this.i.push(base+j);return this}
  /** Melt `shapes` together (over a distance `k`) and add the skin, at a fineness of `h`. `bump` moves the surface. */
  melt(shapes,{k=.04,h=.02,cw=.006,bump}={}){shapes=shapes.flat(3).filter(Boolean);const add=shapes.filter(s=>!s.cut),cuts=shapes.filter(s=>s.cut);const lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];
    for(const s of add)for(let j=0;j<3;j++){lo[j]=min(lo[j],s.b[j]);hi[j]=max(hi[j],s.b[j+3])}const pad=k*.3+h*2;const D=lo.map((v,j)=>{lo[j]=v-pad;return ceil((hi[j]+pad-lo[j])/h)+2}),[nx,ny,nz]=D,G=new Float32Array(nx*ny*nz).fill(1),BS=6,id=(a,b,c)=>a+nx*(b+ny*c);
    const val=(L,x,y,z)=>{let d=9e9;for(const s of L)d=d>8e9?s.f(x,y,z):smin(d,s.f(x,y,z),s.k??k);for(const s of cuts)d=-smin(-d,s.f(x,y,z),s.cut);return bump?d-bump(x,y,z):d};
    const cell=new Map();
    for(let c=0;c<nz;c+=BS)for(let b=0;b<ny;b+=BS)for(let a=0;a<nx;a+=BS){const X=lo[0]+(a+BS/2)*h,Y=lo[1]+(b+BS/2)*h,Z=lo[2]+(c+BS/2)*h,r=BS*h*.88+h;
      const L=[];let mn=9e9;const ds=add.map(s=>{const q=s.b,o=hypot(max(q[0]-X,X-q[3],0),max(q[1]-Y,Y-q[4],0),max(q[2]-Z,Z-q[5],0));const d=o>r+k+h*3?o:s.f(X,Y,Z);mn=min(mn,d);return d});
      if(mn>r*1.6+k*.5+(bump?.05:0))continue;add.forEach((s,i)=>{if(ds[i]<max(mn,0)+r*2.4+k*1.5)L.push(s)});
      cell.set((a/BS)+1e3*(b/BS)+1e6*(c/BS),L);
      for(let q=c;q<min(c+BS,nz);q++)for(let w=b;w<min(b+BS,ny);w++)for(let e=a;e<min(a+BS,nx);e++)G[id(e,w,q)]=val(L,lo[0]+e*h,lo[1]+w*h,lo[2]+q*h)}
    const V=new Int32Array(nx*ny*nz).fill(-1),base=this.n,m=this.M;
    for(let c=0;c<nz-1;c++)for(let b=0;b<ny-1;b++)for(let a=0;a<nx-1;a++){let mask=0;const g=[];for(let i=0;i<8;i++){const q=G[id(a+(i&1),b+(i>>1&1),c+(i>>2))];g.push(q);if(q<0)mask|=1<<i}if(mask===0||mask===255)continue;
      let x=0,y=0,z=0,n=0;for(const[i,j]of EDGES)if((g[i]<0)!==(g[j]<0)){const t=g[i]/(g[i]-g[j]);x+=mix(i&1,j&1,t);y+=mix(i>>1&1,j>>1&1,t);z+=mix(i>>2,j>>2,t);n++}
      x=lo[0]+(a+x/n)*h;y=lo[1]+(b+y/n)*h;z=lo[2]+(c+z/n)*h;const L=cell.get(floor(a/BS)+1e3*floor(b/BS)+1e6*floor(c/BS))||add,e=h*.7;let N;
      for(let it=0;it<2;it++){N=[val(L,x+e,y,z)-val(L,x-e,y,z),val(L,x,y+e,z)-val(L,x,y-e,z),val(L,x,y,z+e)-val(L,x,y,z-e)];const l=hypot(...N)||1;N=N.map(v=>v/l);if(!it){const d=clamp(val(L,x,y,z),-h*.5,h*.5);x-=N[0]*d;y-=N[1]*d;z-=N[2]*d}}
      let bd=9e9,mt=0;const W=L.map(s=>{const d=s.f(x,y,z);if(d<bd){bd=d;mt=s.m}return d});let C=[0,0,0],w=0;L.forEach((s,i)=>{const q=exp(-(W[i]-bd)/cw);if(q<.004)return;const col=typeof s.c==='function'?hex(s.c(x,y,z,N)):hex(s.c);for(let j=0;j<3;j++)C[j]+=col[j]*q;w+=q});
      const p=this.pt([x,y,z]);this.v.push(...p,m[0]*N[0]+m[1]*N[1]+m[2]*N[2],m[3]*N[0]+m[4]*N[1]+m[5]*N[2],m[6]*N[0]+m[7]*N[1]+m[8]*N[2],mt,C[0]/w,C[1]/w,C[2]/w,0);V[id(a,b,c)]=this.n++}
    for(let c=1;c<nz-1;c++)for(let b=1;b<ny-1;b++)for(let a=1;a<nx-1;a++){const s=G[id(a,b,c)]<0;const Q=(j,p,q,r,t)=>{if((G[j]<0)===s)return;const A=V[p],B2=V[q],C2=V[r],D2=V[t];if(min(A,B2,C2,D2)<0)return;s?this.i.push(A,B2,C2,A,C2,D2):this.i.push(A,C2,B2,A,D2,C2)};
      Q(id(a+1,b,c),id(a,b-1,c-1),id(a,b,c-1),id(a,b,c),id(a,b-1,c));Q(id(a,b+1,c),id(a-1,b,c-1),id(a-1,b,c),id(a,b,c),id(a,b,c-1));Q(id(a,b,c+1),id(a-1,b-1,c),id(a,b-1,c),id(a,b,c),id(a-1,b,c))}
    return this}
}
const EDGES=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
