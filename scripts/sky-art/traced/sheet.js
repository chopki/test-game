// Thin things (cloth, leather, feathers): a surface p(u, v) given thickness, with a rolled edge.
/** `f(u,v)` → point, u and v from 0 to 1. `loop`: u goes all the way round. `t`: half thickness. `roll`: how much fatter the edge is. */
function sheet(k,f,{nu=80,nv=60,t=.006,edge,roll=.35,c='#fff',m=0,loop=false,both}={}){edge??=t*1.3;const ends=(n,L,closed)=>{const a=[];if(closed){for(let i=0;i<n;i++)a.push([i/n,9]);return a}const e=min(.2,edge/L);for(const q of[0,.08,.25,.5,.75])a.push([q*e,q*edge]);const s=n;for(let i=0;i<=s;i++){const u=mix(e,1-e,i/s);a.push([u,min(u,1-u)*L])}for(const q of[.75,.5,.25,.08,0])a.push([1-q*e,q*edge]);return a};
  const len=(g)=>{let l=0,p=g(0);for(let i=1;i<=12;i++){const q=g(i/12);l+=hypot(...sub(p,q));p=q}return l},Lu=len(u=>f(u,.6)),Lv=len(v=>f(.3,v)),U=ends(nu,Lu,loop),V=ends(nv,Lv,false),A=U.length,B2=V.length,P=[],C=[],I=[],e=1e-3;
  for(const s of[1,-1])for(const[v,dv]of V)for(const[u,du]of U){const p=f(u,v),a=sub(f(loop?u+e:min(1,u+e),v),f(loop?u-e:max(0,u-e),v)),b=sub(f(u,min(1,v+e)),f(u,max(0,v-e))),n=norm(cross(a,b)),d=min(du,dv),w=min(1,d/edge),T=t*sqrt(max(0,1-(1-w)**2))*(1+roll*exp(-(((d-edge)/(edge*1.6))**2)));P.push(p[0]+n[0]*T*s,p[1]+n[1]*T*s,p[2]+n[2]*T*s);const q=hex(typeof c==='function'?c(u,v,s):c);C.push(...q)}
  const id=(s,j,i)=>(s*B2+j)*A+(i%A),W=loop?A:A-1;for(let s=0;s<2;s++)for(let j=0;j<B2-1;j++)for(let i=0;i<W;i++){const q=[id(s,j,i),id(s,j,i+1),id(s,j+1,i+1),id(s,j+1,i)];s?I.push(q[0],q[2],q[1],q[0],q[3],q[2]):I.push(q[0],q[1],q[2],q[0],q[2],q[3])}
  // the two faces meet at the edge, so they can share its direction: average the normals there
  const N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const[a,b,d]=[I[i],I[i+1],I[i+2]].map(j=>[P[j*3],P[j*3+1],P[j*3+2]]),q=cross(sub(b,a),sub(d,a));for(let z=0;z<3;z++)for(let j=0;j<3;j++)N[I[i+z]*3+j]+=q[j]}
  const H=A*B2;V.forEach(([,dv],j)=>U.forEach(([,du],i)=>{if(min(du,dv)>1e-9)return;const a=j*A+i;for(let z=0;z<3;z++){const q=N[a*3+z]+N[(a+H)*3+z];N[a*3+z]=N[(a+H)*3+z]=q}}));
  k.mesh({positions:P,normals:N,colors:C,indices:I,finish:m});return k}
const mirror=(f)=>[-1,1].map(f);
