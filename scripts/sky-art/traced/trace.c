// A small light tracer for our models: soft studio light, bounced light, skin and clay that let a little light in.
// trace mesh.bin out.raw W H x0 x1 y0 y1 el ry spp [dusk]
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
#include <omp.h>
typedef struct{float x,y,z;}V;
static inline V v(float x,float y,float z){V r={x,y,z};return r;}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);} static inline V had(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline V nor(V a){float l=sqrtf(dot(a,a));return l>0?mul(a,1/l):a;}
typedef struct{V p,n,c;int m;}Vert; static Vert*VT;static int*IX;static int NV,NT;
typedef struct{float lo[3];int l;float hi[3];int n;}Node;static Node*ND;static int nn;static int*TI;static float*CE;
typedef struct{V a,e1,e2;}Tri;static Tri*TR;
static float g(V a,int k){return k==0?a.x:k==1?a.y:a.z;}
static void build(int id,int s,int e){Node*N=&ND[id];float cl[3]={9e9,9e9,9e9},ch[3]={-9e9,-9e9,-9e9};for(int k=0;k<3;k++){N->lo[k]=9e9;N->hi[k]=-9e9;}
 for(int i=s;i<e;i++){int t=TI[i];for(int j=0;j<3;j++){V p=VT[IX[t*3+j]].p;for(int k=0;k<3;k++){float q=g(p,k);if(q<N->lo[k])N->lo[k]=q;if(q>N->hi[k])N->hi[k]=q;}}for(int k=0;k<3;k++){float q=CE[t*3+k];if(q<cl[k])cl[k]=q;if(q>ch[k])ch[k]=q;}}
 int n=e-s;if(n<=4){N->l=s;N->n=n;return;}
 float best=9e30;int bk=-1,bb=0;enum{B=16};for(int k=0;k<3;k++){float w=ch[k]-cl[k];if(w<1e-9)continue;struct{float lo[3],hi[3];int n;}b[B];for(int i=0;i<B;i++){b[i].n=0;for(int j=0;j<3;j++){b[i].lo[j]=9e9;b[i].hi[j]=-9e9;}}
  for(int i=s;i<e;i++){int t=TI[i],q=(int)((CE[t*3+k]-cl[k])/w*B);if(q>=B)q=B-1;b[q].n++;for(int j=0;j<3;j++){V p=VT[IX[t*3+j]].p;for(int m=0;m<3;m++){float z=g(p,m);if(z<b[q].lo[m])b[q].lo[m]=z;if(z>b[q].hi[m])b[q].hi[m]=z;}}}
  for(int c=1;c<B;c++){float A[2];int cnt[2];for(int h=0;h<2;h++){float lo[3]={9e9,9e9,9e9},hi[3]={-9e9,-9e9,-9e9};int m=0;for(int i=h?c:0;i<(h?B:c);i++){m+=b[i].n;for(int j=0;j<3;j++){if(b[i].lo[j]<lo[j])lo[j]=b[i].lo[j];if(b[i].hi[j]>hi[j])hi[j]=b[i].hi[j];}}float x=hi[0]-lo[0],y=hi[1]-lo[1],z=hi[2]-lo[2];A[h]=m?x*y+y*z+z*x:0;cnt[h]=m;}if(!cnt[0]||!cnt[1])continue;float co=A[0]*cnt[0]+A[1]*cnt[1];if(co<best){best=co;bk=k;bb=c;}}}
 int mid;if(bk<0)mid=(s+e)/2;else{float w=ch[bk]-cl[bk];int i=s,j=e-1;while(i<=j){int q=(int)((CE[TI[i]*3+bk]-cl[bk])/w*B);if(q>=B)q=B-1;if(q<bb)i++;else{int t=TI[i];TI[i]=TI[j];TI[j]=t;j--;}}mid=i;}
 if(mid<=s||mid>=e)mid=(s+e)/2;int c=nn;nn+=2;N->l=c;N->n=0;build(c,s,mid);build(c+1,mid,e);}
typedef struct{float t,u,v;int i;}Hit;
static int hit(V o,V d,float tm,Hit*h,int any){float ix=1/d.x,iy=1/d.y,iz=1/d.z;int st[64],sp=0;st[sp++]=0;int f=0;h->t=tm;while(sp){Node*N=&ND[st[--sp]];
  #define SL(a,b,c) float a##1=(N->lo[c]-b)*i##a,a##2=(N->hi[c]-b)*i##a;
  SL(x,o.x,0)SL(y,o.y,1)SL(z,o.z,2)float t0=fmaxf(fmaxf(fminf(x1,x2),fminf(y1,y2)),fmaxf(fminf(z1,z2),0)),t1=fminf(fminf(fmaxf(x1,x2),fmaxf(y1,y2)),fminf(fmaxf(z1,z2),h->t));if(t0>t1)continue;
  if(N->n){for(int i=N->l;i<N->l+N->n;i++){Tri*T=&TR[i];V p=cross(d,T->e2);float de=dot(T->e1,p);if(fabsf(de)<1e-14f)continue;float q=1/de;V s=sub(o,T->a);float u=dot(s,p)*q;if(u<0||u>1)continue;V r=cross(s,T->e1);float w=dot(d,r)*q;if(w<0||u+w>1)continue;float t=dot(T->e2,r)*q;if(t>1e-5f&&t<h->t){h->t=t;h->u=u;h->v=w;h->i=TI[i];f=1;if(any)return 1;}}}
  else{st[sp++]=N->l;st[sp++]=N->l+1;}}return f;}
typedef struct{uint64_t s;}R;static inline float rnd(R*r){r->s=r->s*6364136223846793005ULL+1442695040888963407ULL;uint32_t x=((r->s>>18)^r->s)>>27,t=r->s>>59;x=(x>>t)|(x<<((-t)&31));return (x>>8)*(1.f/16777216.f);}
static void basis(V n,V*a,V*b){*a=nor(fabsf(n.y)<.9f?cross(v(0,1,0),n):cross(v(1,0,0),n));*b=cross(n,*a);}
static V cosd(V n,R*r){float a=6.2831853f*rnd(r),u=rnd(r),s=sqrtf(u);V x,y;basis(n,&x,&y);return nor(add(add(mul(x,cosf(a)*s),mul(y,sinf(a)*s)),mul(n,sqrtf(1-u))));}
static V cone(V d,float ct,R*r){float a=6.2831853f*rnd(r),c=1-rnd(r)*(1-ct),s=sqrtf(fmaxf(0,1-c*c));V x,y;basis(d,&x,&y);return add(add(mul(x,cosf(a)*s),mul(y,sinf(a)*s)),mul(d,c));}
static float h3(int x,int y,int z){uint32_t h=x*374761393u+y*668265263u+z*2147483647u;h=(h^(h>>13))*1274126177u;return ((h^(h>>16))&0xffffff)/16777216.f;}
static float n3(float x,float y,float z){float X=floorf(x),Y=floorf(y),Z=floorf(z),a=x-X,b=y-Y,c=z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);float s=0;for(int i=0;i<8;i++)s+=h3(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?a:1-a)*(i&2?b:1-b)*(i&4?c:1-c);return s;}
static float CE_=1,SE=0,CR=1,SR=0; // the camera
static V toW(V a){V b=v(a.x,CE_*a.y+SE*a.z,-SE*a.y+CE_*a.z);return v(CR*b.x-SR*b.z,b.y,SR*b.x+CR*b.z);} // from the camera's axes to the model's
static V KEY,RIM,FILL,LK,LR,LF;static float DUSK=0;static const float KC=.955f,RC=.93f,FC=.88f;
static V sky(V d,int seen){float u=d.y*.5f+.5f;V c=u>.5f?v(.50f+.42f*(u-.5f)*2,.52f+.45f*(u-.5f)*2,.56f+.5f*(u-.5f)*2):v(.24f+.26f*u*2,.215f+.305f*u*2,.20f+.36f*u*2);c=mul(c,.92f);if(DUSK>0)c=had(c,v(1-.50f*DUSK,1-.53f*DUSK,1-.20f*DUSK));
 if(seen){if(dot(d,KEY)>KC)c=add(c,LK);if(dot(d,RIM)>RC)c=add(c,LR);if(dot(d,FILL)>FC)c=add(c,LF);}return c;}
typedef struct{V p,n,ng,c;int m;}S;
static void surf(Hit*h,V o,V d,S*s){int*t=&IX[h->i*3];Vert*a=&VT[t[0]],*b=&VT[t[1]],*c=&VT[t[2]];float w=1-h->u-h->v;s->p=add(o,mul(d,h->t));s->n=nor(add(add(mul(a->n,w),mul(b->n,h->u)),mul(c->n,h->v)));s->c=add(add(mul(a->c,w),mul(b->c,h->u)),mul(c->c,h->v));s->m=w>h->u&&w>h->v?a->m:h->u>h->v?b->m:c->m;V e=nor(cross(sub(b->p,a->p),sub(c->p,a->p)));if(dot(e,d)>0)e=mul(e,-1);s->ng=e;if(dot(s->n,e)<0)s->n=mul(s->n,-1);}
/* finishes: 0 clay/cloth, 10 metal, 12 wet eye, 13 bright, 14 skin, 15 leather, 16 wood, 17 hair, 18 fine cord */
static float hgt(V p,int m){float a=n3(p.x*34+7,p.y*34,p.z*34),b=n3(p.x*85,p.y*85+3,p.z*85),c=n3(p.x*230,p.y*230,p.z*230);
 if(m==14)return .0011f*a+.0003f*b;if(m==15)return .0040f*a+.0012f*b+.00016f*c;if(m==16)return .0022f*n3(p.x*120,p.y*9,p.z*120)+.0010f*n3(p.x*260,p.y*16,p.z*260);if(m==17)return .0014f*n3(p.x*70,p.y*14,p.z*70);if(m==10)return .0008f*b;if(m==12||m==13||m==18)return 0;
 float wx=n3(p.x*9,p.y*9,p.z*9+4)*1.6f,wy=n3(p.x*9+11,p.y*9,p.z*9)*1.6f;float s=n3(p.x*15+p.y*9+wx,p.y*7-p.x*4+wy,p.z*15)*.0095f+n3(p.x*46+p.y*30+wx*3,p.y*13-p.x*9,p.z*46)*.0022f; // broad strokes of a brush or thumb
 return s+.0012f*a+.0005f*b+.00010f*c;}
static V shadeN(S*s){float e=.0011f;V p=s->p;float h=hgt(p,s->m);V gr=v(hgt(add(p,v(e,0,0)),s->m)-h,hgt(add(p,v(0,e,0)),s->m)-h,hgt(add(p,v(0,0,e)),s->m)-h);gr=mul(gr,1/e);gr=sub(gr,mul(s->n,dot(gr,s->n)));V n=nor(sub(s->n,gr));return dot(n,s->ng)<.05f?s->n:n;}
static __thread float gR,gF;static __thread V gW,gS; // for the gloss: roughness, strength, the way back, and what it adds
static V lightOne(V p,V ng,V n,R*r,V dir,float ct,V L){V d=cone(dir,ct,r);float c=dot(n,d);if(c<=0||dot(ng,d)<=0)return v(0,0,0);Hit h;if(hit(add(p,mul(ng,2e-4f)),d,50,&h,1))return v(0,0,0);if(gF>0){V m=nor(add(d,gW));float a=gR*gR,nh=dot(n,m),q=nh*nh*(a*a-1)+1,D=a*a/(3.14159f*q*q),nv=fmaxf(dot(n,gW),.05f),k=a*.5f,G=1/((nv*(1-k)+k)*(c*(1-k)+k)*4);gS=add(gS,mul(L,fminf(D*G*gF,6)*c*6.2832f*(1-ct)));}return mul(L,c*2*(1-ct));}
static V direct(V p,V ng,V n,R*r){return add(add(lightOne(p,ng,n,r,KEY,KC,LK),lightOne(p,ng,n,r,RIM,RC,LR)),lightOne(p,ng,n,r,FILL,FC,LF));}
static V trace(V o,V d,R*r,float*al){V T=v(1,1,1),C=v(0,0,0);int seen=0;for(int b=0;b<5;b++){Hit h;if(!hit(o,d,50,&h,0)){if(b==0){*al=0;return C;}C=add(C,had(T,sky(d,seen)));break;}*al=1;S s;surf(&h,o,d,&s);V n=shadeN(&s);V wo=mul(d,-1);if(s.m==13){C=add(C,had(T,mul(s.c,.95f)));break;}
  float ro=s.m==10?.34f:s.m==12?.07f:s.m==14?.46f:s.m==15?.40f:s.m==16?.42f:s.m==17?.42f:.60f,f0=s.m==10?.75f:s.m==12?.05f:s.m==15?.045f:.036f;
  float nv=fmaxf(dot(n,wo),.02f),F=f0+(1-f0)*powf(1-nv,5)*(1-ro)*(s.m==10?1:.75f);
  gF=0;gS=v(0,0,0);if(ro>.2f){gR=ro;gF=F;gW=wo;(void)direct(s.p,s.ng,n,r);gF=0;C=add(C,had(T,s.m==10?had(gS,s.c):gS));}
  if(rnd(r)<fmaxf(F,.06f)){float pr=fmaxf(F,.06f);float a=ro*ro,u=rnd(r),ph=6.2831853f*rnd(r),ct=sqrtf((1-u)/(1+(a*a-1)*u)),st=sqrtf(1-ct*ct);V x,y;basis(n,&x,&y);V m=add(add(mul(x,cosf(ph)*st),mul(y,sinf(ph)*st)),mul(n,ct));V q=sub(mul(m,2*dot(wo,m)),wo);if(dot(q,s.ng)<=0)break;T=mul(T,F/pr);if(s.m==10)T=had(T,s.c);o=add(s.p,mul(s.ng,2e-4f));d=nor(q);seen=ro<=.2f;continue;}
  T=mul(T,(1-F)/(1-fmaxf(F,.06f)));if(s.m==10)T=mul(T,.35f);
  // light that goes in and comes out a little way off
  float rad=s.m==14?.020f:s.m==17?.007f:s.m==0?.0045f:s.m==12?.004f:.0022f;V al3=s.c;
  {V x,y;basis(s.ng,&x,&y);float ph=6.2831853f*rnd(r),q=-logf(1-rnd(r)*.985f)*rad*.5f;V tint=s.m==14?v(expf(-q/.034f),expf(-q/.011f),expf(-q/.0075f)):v(1,1,1);V oo=add(add(s.p,mul(s.ng,rad*2)),add(mul(x,cosf(ph)*q),mul(y,sinf(ph)*q)));Hit k;if(hit(oo,mul(s.ng,-1),rad*4,&k,0)){S z;surf(&k,oo,mul(s.ng,-1),&z);if((z.m==14)==(s.m==14)&&dot(z.ng,s.ng)>-.2f){V zn=shadeN(&z);s.p=z.p;s.ng=z.ng;n=zn;if(s.m==14){float nr=.80f,ng2=.52f,nb=.42f;tint=v(tint.x/nr,tint.y/ng2,tint.z/nb);tint=v(tint.x*1.16f,tint.y*1.03f,tint.z*.96f);}else al3=mul(add(al3,z.c),.5f);al3=had(al3,tint);}}}
  T=had(T,al3);C=add(C,had(T,direct(s.p,s.ng,n,r)));o=add(s.p,mul(s.ng,2e-4f));d=cosd(n,r);if(dot(d,s.ng)<=0)break;seen=0;
  if(b>1){float q=fminf(.95f,fmaxf(T.x,fmaxf(T.y,T.z)));if(rnd(r)>q)break;T=mul(T,1/q);}}
 float m=fmaxf(C.x,fmaxf(C.y,C.z));if(m>3)C=mul(C,3/m);return C;}
int main(int c,char**a){FILE*f=fopen(a[1],"rb");int hd[2];if(!f||fread(hd,4,2,f)!=2)return 1;NV=hd[0];NT=hd[1]/3;float*q=malloc(44L*NV);IX=malloc(4L*hd[1]);if(fread(q,44,NV,f)!=(size_t)NV||fread(IX,4,hd[1],f)!=(size_t)hd[1])return 1;fclose(f);VT=malloc(sizeof(Vert)*(long)NV);for(int i=0;i<NV;i++){float*p=q+i*11L;VT[i].p=v(p[0],p[1],p[2]);VT[i].n=nor(v(p[3],p[4],p[5]));VT[i].m=(int)(p[6]+.5f);VT[i].c=v(powf(p[7],2.2f),powf(p[8],2.2f),powf(p[9],2.2f));}
 int W=atoi(a[3]),H=atoi(a[4]);float x0=atof(a[5]),x1=atof(a[6]),y0=atof(a[7]),y1=atof(a[8]),el=atof(a[9]),ry=atof(a[10]);int spp=atoi(a[11]);CE_=cosf(el);SE=sinf(el);CR=cosf(ry);SR=sinf(ry);
 if(c>12)DUSK=atof(a[12]);LK=had(v(15.5f,14.2f,12.2f),v(1-.58f*DUSK,1-.68f*DUSK,1-.52f*DUSK));LR=mul(v(3.4f,3.5f,3.9f),1-.4f*DUSK);LF=had(v(.9f,.95f,1.05f),v(1+1.6f*DUSK,1+.5f*DUSK,1-.4f*DUSK));
 KEY=toW(nor(v(-.62f,.72f,.66f)));RIM=toW(nor(v(.85f,.45f,-.45f)));FILL=toW(nor(v(.75f,.15f,.75f)));
 TI=malloc(4L*NT);CE=malloc(12L*NT);for(int t=0;t<NT;t++){TI[t]=t;for(int k=0;k<3;k++)CE[t*3+k]=(g(VT[IX[t*3]].p,k)+g(VT[IX[t*3+1]].p,k)+g(VT[IX[t*3+2]].p,k))/3;}ND=malloc(sizeof(Node)*2L*NT+64);nn=1;build(0,0,NT);TR=malloc(sizeof(Tri)*(long)NT);for(int i=0;i<NT;i++){int*t=&IX[TI[i]*3];TR[i].a=VT[t[0]].p;TR[i].e1=sub(VT[t[1]].p,TR[i].a);TR[i].e2=sub(VT[t[2]].p,TR[i].a);}
 float*out=calloc(16L*W*H,1);
 #pragma omp parallel for schedule(dynamic,2)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){R r={(uint64_t)(y*(long)W+x)*2654435761u+12345};for(int i=0;i<9;i++)rnd(&r);V C=v(0,0,0);float A=0;for(int s=0;s<spp;s++){if(s==8&&A==0)break;float px=(x+(s%4+rnd(&r))/4)/W,py=(y+(s/4%4+rnd(&r))/4)/H;V o=toW(v(x0+(x1-x0)*px,y1-(y1-y0)*py,10)),d=toW(v(0,0,-1));float al;V q=trace(o,d,&r,&al);C=add(C,q);A+=al;}
  float*o=out+4L*(y*(long)W+x);if(A>0){o[0]=C.x/A;o[1]=C.y/A;o[2]=C.z/A;o[3]=A/spp;}}
 f=fopen(a[2],"wb");fwrite(out,16,(long)W*H,f);fclose(f);return 0;}
