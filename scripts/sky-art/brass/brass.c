// A little ray tracer for clockwork things, by signed distances: what scripts/sky-art/painted/steampunk.py uses for the machines nobody has painted yet.
// usage: r <scene> <w> <h> <spp> <out.rgba> yaw pitch zoom cy
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float x,y,z;}V;
static inline V v(float x,float y,float z){V r={x,y,z};return r;}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);} static inline V mv(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline float len(V a){return sqrtf(dot(a,a));} static inline V nor(V a){return mul(a,1/len(a));}
static inline V cross(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
#define mx fmaxf
#define mn fminf
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float l2(float a,float b){return sqrtf(a*a+b*b);}
static inline V ry(V p,float a){float c=cosf(a),s=sinf(a);return v(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
static inline V rx(V p,float a){float c=cosf(a),s=sinf(a);return v(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
static inline V rz(V p,float a){float c=cosf(a),s=sinf(a);return v(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
static float hash(float a,float b,float c){float s=sinf(a*127.1f+b*311.7f+c*74.7f)*43758.547f;return s-floorf(s);}
static float noise(V p){V i=v(floorf(p.x),floorf(p.y),floorf(p.z)),f=sub(p,i);f=v(f.x*f.x*(3-2*f.x),f.y*f.y*(3-2*f.y),f.z*f.z*(3-2*f.z));float r=0;for(int k=0;k<8;k++){int a=k&1,b=k>>1&1,c=k>>2;r+=hash(i.x+a,i.y+b,i.z+c)*(a?f.x:1-f.x)*(b?f.y:1-f.y)*(c?f.z:1-f.z);}return r;}
// --- shapes
static inline float box(V p,float a,float b,float c,float r){V q=v(fabsf(p.x)-a+r,fabsf(p.y)-b+r,fabsf(p.z)-c+r);return len(v(mx(q.x,0),mx(q.y,0),mx(q.z,0)))+mn(mx(q.x,mx(q.y,q.z)),0)-r;}
static inline float cylp(float rad,float h,float R,float H,float r){float a=rad-R+r,b=fabsf(h)-H+r;return mn(mx(a,b),0)+l2(mx(a,0),mx(b,0))-r;}
static inline float cy(V p,float R,float H,float r){return cylp(l2(p.x,p.z),p.y,R,H,r);} // upright
static inline float cz(V p,float R,float H,float r){return cylp(l2(p.x,p.y),p.z,R,H,r);} // facing you
static inline float cxx(V p,float R,float H,float r){return cylp(l2(p.y,p.z),p.x,R,H,r);}
static inline float sph(V p,float r){return len(p)-r;}
static inline float ell(V p,float a,float b,float c){V q=v(p.x/a,p.y/b,p.z/c);float k=len(q),k1=len(v(q.x/a,q.y/b,q.z/c));return k*(k-1)/mx(k1,1e-4f);}
static inline float torz(V p,float R,float r){return l2(l2(p.x,p.y)-R,p.z)-r;}
static inline float tory(V p,float R,float r){return l2(l2(p.x,p.z)-R,p.y)-r;}
static inline float cap(V p,V a,V b,float r){V pa=sub(p,a),ba=sub(b,a);float h=cl(dot(pa,ba)/dot(ba,ba),0,1);return len(sub(pa,mul(ba,h)))-r;}
static inline float smin(float a,float b,float k){float h=mx(k-fabsf(a-b),0)/k;return mn(a,b)-h*h*k*.25f;}
static inline float ext(float d,float z,float H,float r){float a=d+r,b=fabsf(z)-H+r;return mn(mx(a,b),0)+l2(mx(a,0),mx(b,0))-r;}
static V rep(V p,int n,float off){float a=atan2f(p.y,p.x),s=2*M_PI/n;a=a-off;a-=s*floorf(a/s+.5f);float r=l2(p.x,p.y);return v(r*cosf(a),r*sinf(a),p.z);}
static float gear(V p,float R,int n,float H,int spokes,float rot){
  float r=l2(p.x,p.y);if(r>R*1.6f)return mx(r-R*1.25f,fabsf(p.z)-H>0?fabsf(p.z)-H:0)*.9f+.01f;
  V q=rep(p,n,rot);float w=M_PI*R/n*.52f,h=w*1.5f;
  float tooth=mx(fabsf(q.x-R)-h,(fabsf(q.y)-w+(q.x-R)*.28f)*.96f),d=mn(r-R+h*.4f,tooth);
  if(spokes){V s=rep(p,spokes,rot);float ring=mx(r-R*.72f,R*.3f-r);float hole=mx(ring,R*.085f-fabsf(rep(p,spokes,rot).y));hole=mx(hole+R*.03f,-1e9f)-R*.03f;(void)s;d=mx(d,-hole);}
  float g=ext(d,p.z,H,R*.025f);
  g=mn(g,cz(p,R*.2f,H*1.5f,R*.03f)); g=mn(g,mx(torz(v(p.x,p.y,fabsf(p.z)-H),R*.8f,R*.03f),-1));
  return g;}
static float rivz(V p,float R,int n,float r){V q=rep(p,n,0);return sph(v(q.x-R,q.y,q.z),r);} // rivets round a face
static float rivy(V p,float R,int n,float r){V q=rep(v(p.x,p.z,p.y),n,.1f);return sph(v(q.x-R,q.y,q.z),r);}
static float rivx(V p,float R,int n,float r){V q=rep(v(p.y,p.z,p.x),n,.1f);return sph(v(q.x-R,q.y,q.z),r);}
// --- materials
enum{BRASS,COPPER,IRON,WOOD,FIRE,FACE,RED,DARK,TEAL,CREAM,STEEL,GREEN,ORB,SHARD};
static int GRIM;
static int S;static __thread float bestd;static __thread int bestm;
#define U(d,m) do{float _d=(d);if(_d<bestd){bestd=_d;bestm=m;}}while(0)
static void dial(V p,float R,float hand){U(cz(p,R,.1f*R+.02f,.02f),BRASS);U(torz(sub(p,v(0,0,.1f*R+.02f)),R*.94f,R*.09f),BRASS);V q=sub(p,v(0,0,.1f*R+.03f));U(cz(q,R*.86f,.012f,.005f),FACE);
  V t=rep(q,12,0);U(box(v(t.x-R*.68f,t.y,t.z-.015f),R*.09f,R*.022f,.012f,.004f),DARK);if(S!=13){V h=rz(q,hand);U(box(v(h.x,h.y-R*.27f,h.z-.03f),R*.045f,R*.33f,.012f,.008f),RED);}U(sph(sub(q,v(0,0,.02f)),R*.1f),BRASS);}
static void clock(V p,float R){dial(p,R,-.9f);V q=sub(p,v(0,0,.1f*R+.03f));V h=rz(q,2.1f);U(box(v(h.x,h.y-R*.2f,h.z-.045f),R*.05f,R*.24f,.012f,.008f),DARK);}
static void key(V p,float s){ // stem along x
  U(cxx(p,.09f*s,.35f*s,.02f),STEEL);V q=sub(p,v(.55f*s,0,0));for(int i=-1;i<2;i+=2)U(torz(v(q.x-.05f*s,(q.y-i*.23f*s),q.z),.2f*s,.075f*s),BRASS);U(sph(q,.13f*s),BRASS);}
static void owl(V p){
  V b=sub(p,v(0,.62f,0));U(ell(b,.62f,.68f,.55f),BRASS);U(mx(ell(b,.65f,.71f,.58f),fabsf(b.y+.05f)-.03f),COPPER);
  U(gear(v(b.x,b.y+.16f,b.z-.57f),.24f,10,.05f,0,.1f),COPPER);U(sph(v(b.x,b.y+.16f,b.z-.6f),.07f),IRON);
  V h=sub(p,v(0,1.38f,.05f));U(ell(h,.58f,.46f,.5f),BRASS);
  V a=v(fabsf(h.x),h.y,h.z);V e=ry(sub(a,v(.25f,.03f,.44f)),-.25f);U(cz(e,.25f,.09f,.03f),IRON);U(torz(sub(e,v(0,0,.09f)),.215f,.05f),COPPER);U(sph(sub(e,v(0,0,-.02f)),.17f),TEAL);U(sph(sub(e,v(-.02f,.0f,.11f)),.075f),DARK);
  V k=sub(h,v(0,-.12f,.56f));U(mx(ell(k,.1f,.17f,.14f),-1),COPPER);
  V t=rz(sub(a,v(.38f,.4f,0)),.55f);U(ell(t,.09f,.26f,.1f),COPPER);
  V w=rz(sub(v(fabsf(b.x),b.y,b.z),v(.62f,-.02f,-.05f)),-.22f);for(int i=0;i<3;i++)U(ell(sub(w,v(.02f+.03f*i,-.18f*i,-.02f)),.09f,.36f,.3f-.05f*i),i&1?BRASS:COPPER);
  V f=v(fabsf(p.x),p.y,p.z);for(int i=-1;i<2;i++)U(cap(f,v(.24f,.08f,.2f),v(.24f+i*.12f,.05f,.52f),.06f),IRON);
  key(ry(sub(p,v(-.05f,1.0f,-.5f)),M_PI/2*1.2f),.9f);}
static void tin(V p){ // a wind-up trooper
  V b=sub(p,v(0,1.02f,0));U(cy(b,.58f,.46f,.14f),BRASS);U(tory(sub(b,v(0,.38f,0)),.53f,.05f),COPPER);U(tory(sub(b,v(0,-.38f,0)),.53f,.05f),COPPER);U(rivy(sub(b,v(0,.24f,0)),.58f,14,.035f),IRON);U(rivy(sub(b,v(0,-.26f,0)),.58f,14,.035f),IRON);
  dial(sub(b,v(0,-.0f,.56f)),.23f,-.8f);
  U(cy(sub(p,v(0,1.55f,0)),.2f,.12f,.03f),IRON);
  V h=sub(p,v(0,1.9f,0));float d=ell(h,.5f,.44f,.47f);U(mx(d,-h.y-.2f),BRASS);U(tory(sub(h,v(0,-.2f,0)),.45f,.055f),COPPER);
  U(mx(ell(h,.515f,.45f,.49f),mx(fabsf(h.y+.02f)-.13f,-h.z)),DARK);V e=v(fabsf(h.x),h.y,h.z);U(sph(sub(e,v(.17f,-.02f,.43f)),.085f),FIRE);
  U(cy(sub(h,v(0,.5f,0)),.05f,.12f,.02f),IRON);U(sph(sub(h,v(0,.66f,0)),.1f),RED);
  V a=v(fabsf(p.x),p.y,p.z);U(sph(sub(a,v(.66f,1.3f,0)),.19f),COPPER);U(cap(a,v(.72f,1.25f,0),v(.86f,.85f,.12f),.09f),IRON);for(int i=0;i<3;i++)U(tory(sub(a,v(.75f+i*.045f,1.13f-i*.12f,.03f*i)),.09f,.035f),BRASS);U(sph(sub(a,v(.89f,.72f,.16f)),.17f),BRASS);
  U(cap(a,v(.27f,.55f,0),v(.27f,.25f,0),.11f),IRON);U(ell(sub(a,v(.28f,.12f,.08f)),.22f,.15f,.32f),COPPER);
  key(ry(sub(p,v(-.3f,1.3f,-.6f)),M_PI/2+.75f),1.6f);}
static void lord(V p){ // the clockwork king who's never late
  V b=sub(p,v(0,1.55f,0));float body=ell(b,1.15f,1.12f,.95f);U(body,BRASS);U(mx(ell(b,1.19f,1.16f,.99f),fabsf(b.y-.62f)-.05f),COPPER);U(mx(ell(b,1.19f,1.16f,.99f),fabsf(b.y+.7f)-.06f),COPPER);
  U(mx(ell(b,1.17f,1.14f,.97f),mx(fabsf(b.x)-.055f,-(fabsf(b.y+.05f)-.66f))),COPPER);
  V c=rx(sub(b,v(0,-.03f,.86f)),0);clock(c,.6f);U(rivz(sub(c,v(0,0,.02f)),.7f,12,.04f),IRON);
  U(cy(sub(p,v(0,2.7f,0)),.42f,.1f,.04f),IRON);
  V h=sub(p,v(0,3.15f,.02f));U(ell(h,.66f,.55f,.58f),BRASS);V e=v(fabsf(h.x),h.y,h.z);
  U(cz(sub(e,v(.24f,.08f,.5f)),.16f,.07f,.02f),IRON);U(sph(sub(e,v(.24f,.08f,.5f)),.125f),FIRE);U(torz(sub(h,v(.24f,.08f,.58f)),.18f,.04f),COPPER);
  U(ell(sub(h,v(0,-.06f,.6f)),.12f,.1f,.14f),COPPER);
  for(int i=0;i<4;i++)U(sph(sub(e,v(.1f+.13f*i,-.21f+.028f*i*i*.6f,.6f-.045f*i*i*.5f)),.115f-.018f*i),STEEL);
  U(mx(ell(sub(h,v(0,-.32f,.33f)),.3f,.12f,.27f),-1),COPPER);
  U(cxx(h,.17f,.7f,.03f),IRON);U(cxx(h,.1f,.76f,.03f),COPPER);
  V t=rz(sub(h,v(.05f,.47f,-.02f)),-.1f);U(cy(t,.62f,.045f,.03f),DARK);U(cy(sub(t,v(0,.42f,0)),.4f-.03f*(t.y-.4f),.42f,.05f),DARK);U(cy(sub(t,v(0,.14f,0)),.425f,.09f,.02f),RED);U(gear(sub(t,v(.16f,.2f,.4f)),.15f,9,.03f,0,0),BRASS);U(cy(sub(t,v(-.16f,.9f,-.1f)),.09f,.2f,.03f),COPPER);U(tory(sub(t,v(-.16f,1.08f,-.1f)),.09f,.035f),BRASS);
  V a=v(fabsf(p.x),p.y,p.z);U(sph(sub(a,v(1.12f,2.12f,0)),.33f),COPPER);U(gear(ry(sub(a,v(1.3f,2.12f,.12f)),-.9f),.27f,10,.05f,0,0),BRASS);
  U(cap(a,v(1.25f,2.05f,0),v(1.6f,1.4f,.2f),.13f),IRON);for(int i=0;i<4;i++)U(tory(rz(sub(a,v(1.31f+i*.08f,1.93f-i*.145f,.04f*i)),.45f),.13f,.05f),BRASS);
  U(ell(sub(a,v(1.65f,1.17f,.27f)),.28f,.3f,.27f),BRASS);for(int i=-1;i<2;i++)U(cap(a,v(1.62f+i*.13f,1.05f,.4f),v(1.6f+i*.13f,.86f,.42f),.075f),COPPER);U(tory(rz(sub(a,v(1.6f,1.38f,.21f)),.45f),.2f,.06f),COPPER);
  U(cap(a,v(.45f,.75f,0),v(.48f,.3f,0),.19f),IRON);U(tory(sub(a,v(.47f,.5f,0)),.2f,.06f),BRASS);U(ell(sub(a,v(.5f,.18f,.14f)),.38f,.24f,.5f),COPPER);
  key(ry(sub(p,v(-.35f,1.95f,-1.0f)),M_PI/2+.75f),2.2f);}
static void boiler(V p){ // lying down, on legs, with a dial, a firebox and funnels
  V b=sub(p,v(0,1.05f,0));U(cxx(b,.72f,1.25f,.22f),COPPER);for(int i=-1;i<2;i++){U(cxx(sub(b,v(i*.78f,0,0)),.76f,.09f,.03f),BRASS);U(rivx(sub(b,v(i*.78f,0,0)),.76f,18,.035f),IRON);}
  dial(sub(b,v(-.39f,.12f,.7f)),.27f,-.7f);dial(sub(b,v(.38f,.2f,.68f)),.17f,.8f);
  U(box(sub(p,v(1.02f,.42f,.42f)),.42f,.4f,.42f,.05f),IRON);U(box(sub(p,v(1.02f,.42f,.84f)),.26f,.24f,.03f,.05f),FIRE);for(int i=-1;i<2;i++)U(box(sub(p,v(1.02f+i*.14f,.42f,.87f)),.028f,.26f,.03f,.01f),IRON);
  V l=v(fabsf(p.x+.1f),p.y,fabsf(p.z));U(cap(l,v(.9f,.5f,.42f),v(1.0f,.05f,.5f),.09f),IRON);U(cy(sub(l,v(1.0f,.05f,.5f)),.17f,.05f,.02f),BRASS);
  for(int i=0;i<2;i++){V f=sub(p,v(-.7f+i*.55f,2.35f+i*.35f,-.15f));float H=.75f+i*.35f;U(cy(f,.17f,H,.03f),COPPER);U(tory(sub(f,v(0,H-.02f,0)),.18f,.06f),BRASS);U(cy(sub(f,v(0,H-.25f,0)),.21f,.05f,.02f),BRASS);U(cy(sub(f,v(0,-H+.12f,0)),.26f,.08f,.03f),BRASS);}
  U(mx(sph(sub(b,v(.7f,.66f,0)),.36f),-(b.y-.6f)),BRASS);U(cy(sub(b,v(.7f,1.05f,0)),.06f,.12f,.02f),IRON);U(tory(sub(b,v(.7f,1.18f,0)),.17f,.045f),RED);
  U(cap(b,v(-1.2f,.0f,.2f),v(-1.65f,.0f,.2f),.12f),BRASS);U(cap(b,v(-1.65f,.0f,.2f),v(-1.65f,-.98f,.2f),.12f),BRASS);U(cxx(sub(b,v(-1.48f,0,.2f)),.18f,.05f,.02f),COPPER);U(cy(sub(b,v(-1.65f,-.5f,.2f)),.18f,.05f,.02f),COPPER);}
static void stove(V p){ // the engine room's: upright and round, with a firebox
  V b=sub(p,v(0,1.75f,0));U(cy(b,1.0f,1.3f,.12f),COPPER);U(mx(ell(sub(p,v(0,3.0f,0)),1.0f,.62f,1.0f),2.98f-p.y),COPPER);
  float ys[4]={.6f,1.45f,2.3f,3.0f};for(int i=0;i<4;i++){U(cy(sub(p,v(0,ys[i],0)),1.05f,.075f,.03f),BRASS);U(rivy(sub(p,v(0,ys[i],0)),1.05f,22,.036f),IRON);}
  U(cy(sub(p,v(0,.2f,0)),1.18f,.22f,.06f),IRON);
  V f=sub(p,v(0,1.02f,.93f));U(cz(f,.46f,.12f,.04f),IRON);U(torz(sub(f,v(0,0,.12f)),.43f,.06f),BRASS);U(cz(sub(f,v(0,0,.09f)),.36f,.04f,.02f),FIRE);for(int i=-1;i<2;i++)U(box(sub(f,v(i*.17f,0,.15f)),.032f,.38f,.03f,.01f),IRON);
  dial(sub(p,v(0,1.95f,1.0f)),.36f,-.75f);
  U(cy(sub(p,v(0,4.0f,0)),.26f,.75f,.03f),COPPER);U(cy(sub(p,v(0,3.62f,0)),.34f,.08f,.03f),BRASS);U(cy(sub(p,v(0,4.4f,0)),.32f,.06f,.03f),BRASS);
  for(int s=-1;s<2;s+=2){U(cap(p,v(s*.9f,2.65f,.2f),v(s*1.75f,2.65f,.2f),.14f),BRASS);U(cap(p,v(s*1.75f,2.65f,.2f),v(s*1.75f,.1f,.2f),.14f),BRASS);U(cxx(sub(p,v(s*1.25f,2.65f,.2f)),.2f,.06f,.02f),COPPER);U(cy(sub(p,v(s*1.75f,1.9f,.2f)),.2f,.06f,.02f),COPPER);U(torz(sub(p,v(s*1.75f,1.25f,.46f)),.24f,.05f),RED);V w=rep(sub(p,v(s*1.75f,1.25f,.46f)),4,.4f);U(box(sub(w,v(.12f,0,0)),.12f,.03f,.03f,.01f),RED);U(cz(sub(p,v(s*1.75f,1.25f,.36f)),.07f,.14f,.02f),IRON);U(cy(sub(p,v(s*1.75f,.1f,.2f)),.22f,.07f,.02f),IRON);}}
static void prop(V p){for(int i=0;i<3;i++){V q=rz(p,i*2.0944f+.35f);V b=ry(sub(q,v(0,.62f,0)),.6f);U(mx(ell(b,.27f,.56f,.05f),-1),i%3==0?BRASS:BRASS);}U(cz(p,.17f,.17f,.05f),COPPER);U(sph(sub(p,v(0,0,.17f)),.14f),BRASS);}
static void engine(V p){ // a ship's engine pod with a propeller, facing left
  V b=p;U(cxx(b,.42f,.75f,.18f),COPPER);for(int i=-1;i<2;i++){U(cxx(sub(b,v(i*.45f,0,0)),.45f,.055f,.02f),BRASS);U(rivx(sub(b,v(i*.45f,0,0)),.45f,14,.026f),IRON);}
  dial(sub(b,v(-.22f,.05f,.4f)),.17f,-.6f);U(cxx(sub(b,v(-.85f,0,0)),.2f,.14f,.03f),IRON);V q=ry(sub(b,v(-1.05f,0,0)),-M_PI/2);q=mul(q,1/1.25f);float od=bestd;int om=bestm;bestd=1e9f;prop(q);float pd=bestd*1.25f;int pm=bestm;bestd=od;bestm=om;U(pd,pm);
  U(cy(sub(b,v(.3f,.72f,-.05f)),.11f,.45f,.02f),IRON);U(tory(sub(b,v(.3f,1.16f,-.05f)),.115f,.04f),BRASS);U(cap(b,v(.0f,-.35f,0),v(.25f,-.75f,-.1f),.07f),IRON);}
static void tram(V p){ // a little steam tram
  V b=sub(p,v(0,.78f,0));U(box(b,1.05f,.42f,.5f,.09f),RED);U(box(sub(b,v(0,.02f,0)),1.07f,.05f,.52f,.02f),BRASS);U(box(sub(b,v(0,-.42f,0)),1.12f,.07f,.55f,.03f),BRASS);
  U(box(sub(p,v(-.25f,2.0f,0)),.86f,.07f,.58f,.05f),COPPER);for(int i=0;i<4;i++)U(cy(sub(v(p.x,p.y,fabsf(p.z)),v(-1.0f+i*.5f,1.58f,.44f)),.045f,.42f,.02f),BRASS);
  U(cy(sub(p,v(.8f,1.4f,0)),.28f,.36f,.08f),COPPER);U(tory(sub(p,v(.8f,1.5f,0)),.29f,.04f),BRASS);U(cy(sub(p,v(.8f,2.0f,0)),.1f,.4f,.02f),IRON);U(cy(sub(p,v(.8f,2.38f,0)),.17f,.07f,.03f),BRASS);
  V w=v(fabsf(p.x),p.y,fabsf(p.z));V q=sub(w,v(.62f,.27f,.5f));U(torz(q,.23f,.055f),IRON);V s=rep(q,6,.2f);U(box(sub(s,v(.11f,0,0)),.12f,.025f,.025f,.01f),BRASS);U(cz(q,.07f,.07f,.02f),BRASS);
  for(int i=0;i<3;i++)U(box(sub(b,v(-.65f+i*.5f,.14f,.5f)),.17f,.16f,.02f,.03f),FACE);U(sph(sub(p,v(1.12f,.95f,.0f)),.13f),FIRE);}
static void scrap(V p){ // a lanky trooper of iron and old bronze
  V a=v(fabsf(p.x),p.y,p.z);V b=sub(p,v(0,1.95f,0));float t=1+.22f*b.y;V c=v(b.x/t,b.y,b.z/t);U(box(c,.36f,.5f,.25f,.12f)*.85f,IRON);U(box(sub(c,v(0,.02f,.2f)),.26f,.34f,.1f,.06f)*.85f,BRASS);
  U(cz(sub(b,v(0,.02f,.32f)),.16f,.05f,.02f),IRON);U(cz(sub(b,v(0,.02f,.36f)),.11f,.03f,.01f),FIRE);U(torz(sub(b,v(0,.02f,.37f)),.14f,.03f),BRASS);for(int i=-1;i<2;i+=2)for(int j=-1;j<2;j+=2)U(sph(sub(b,v(i*.22f,j*.3f,.31f)),.035f),STEEL);
  U(cy(sub(p,v(0,2.55f,0)),.1f,.14f,.02f),IRON);
  V h=sub(p,v(0,2.86f,.03f));U(mx(ell(h,.27f,.32f,.29f),-h.y-.2f),BRASS);U(box(sub(h,v(0,-.16f,.06f)),.19f,.12f,.2f,.06f),IRON);U(box(sub(h,v(0,.02f,.24f)),.21f,.05f,.07f,.02f),DARK);U(sph(sub(v(fabsf(h.x),h.y,h.z),v(.1f,.02f,.29f)),.045f),FIRE);U(box(sub(h,v(0,.25f,0)),.03f,.12f,.24f,.02f),IRON);
  U(cy(sub(p,v(.2f,2.6f,-.32f)),.07f,.38f,.02f),COPPER);U(tory(sub(p,v(.2f,2.97f,-.32f)),.075f,.025f),BRASS);U(cy(sub(p,v(-.02f,2.1f,-.34f)),.2f,.34f,.08f),COPPER);
  U(sph(sub(a,v(.5f,2.3f,0)),.19f),BRASS);U(mx(ell(sub(a,v(.54f,2.36f,0)),.27f,.22f,.27f),-(a.y-2.32f)),IRON);
  U(cap(a,v(.55f,2.2f,0),v(.68f,1.68f,.05f),.07f),IRON);U(sph(sub(a,v(.69f,1.65f,.06f)),.12f),BRASS);U(cap(a,v(.7f,1.6f,.07f),v(.7f,1.12f,.32f),.085f),COPPER);U(cap(a,v(.7f,1.42f,.16f),v(.7f,1.2f,.28f),.12f),IRON);
  for(int i=-1;i<2;i++)U(cap(a,v(.7f+i*.07f,1.08f,.35f),v(.7f+i*.1f,.84f,.45f),.035f),STEEL);
  U(cxx(sub(p,v(0,1.4f,0)),.13f,.3f,.05f),BRASS);U(box(sub(p,v(0,1.36f,0)),.17f,.16f,.17f,.05f),IRON);
  U(cap(a,v(.24f,1.36f,0),v(.31f,.78f,.1f),.095f),IRON);U(sph(sub(a,v(.31f,.76f,.11f)),.13f),BRASS);U(cap(a,v(.31f,.72f,.1f),v(.33f,.2f,-.04f),.075f),IRON);U(cap(a,v(.32f,.62f,.09f),v(.33f,.36f,.02f),.12f),COPPER);U(box(sub(a,v(.34f,.08f,.08f)),.14f,.08f,.25f,.04f),IRON);
  key(ry(sub(p,v(-.12f,1.8f,-.55f)),M_PI/2+.6f),1.0f);}
static void spider(V p){
  V b=sub(p,v(0,.95f,0));U(ell(b,.5f,.36f,.6f),IRON);U(mx(ell(b,.53f,.39f,.63f),fabsf(b.z)-.07f),BRASS);U(cy(sub(b,v(0,.3f,-.05f)),.26f,.1f,.03f),BRASS);U(gear(rx(sub(b,v(0,.42f,-.05f)),M_PI/2),.24f,10,.04f,4,0),COPPER);
  V h=sub(p,v(0,.9f,.68f));U(ell(h,.27f,.22f,.24f),BRASS);V e=v(fabsf(h.x),h.y,h.z);U(sph(sub(e,v(.1f,.06f,.19f)),.07f),FIRE);U(sph(sub(e,v(.2f,.1f,.1f)),.045f),FIRE);U(cap(e,v(.1f,-.14f,.18f),v(.05f,-.34f,.3f),.035f),STEEL);
  for(int i=0;i<5;i++){float a=i*1.25f;V q=sub(b,v(.18f*cosf(a),.4f,-.32f+.13f*sinf(a)));q=rz(rx(q,-.35f*sinf(a)+.25f),.45f*cosf(a));float H=.3f+.09f*(i%3);U(mx(fabsf(q.x)*.87f+fabsf(q.z)*.5f-.075f*(1-mx(0,(q.y-H*.55f)/(H*.5f))),fabsf(q.y-H*.45f)-H*.55f)*.6f,SHARD);}
  V l=v(fabsf(p.x),p.y,p.z);for(int i=0;i<4;i++){float z=.42f-.28f*i,f=.62f-.42f*i;V k=v(.92f+.06f*(i==1||i==2),1.35f,f*.9f),t=v(1.32f+.1f*(i==1||i==2),.04f,f*1.5f);U(cap(l,v(.4f,.95f,z),k,.055f),BRASS);U(sph(sub(l,k),.085f),IRON);U(cap(l,k,t,.04f),STEEL);U(cap(l,k,v(k.x*.6f+t.x*.4f,k.y*.6f+t.y*.4f,k.z*.6f+t.z*.4f),.065f),IRON);}}
static void drone(V p){
  V b=sub(p,v(0,1.25f,0));U(sph(b,.55f),IRON);U(mx(sph(b,.58f),fabsf(b.y)-.06f),BRASS);U(mx(sph(b,.575f),fabsf(b.x)-.05f),COPPER);U(rivy(b,.58f,16,.03f),STEEL);
  V e=sub(b,v(0,0,.45f));U(cz(e,.3f,.14f,.04f),BRASS);U(cz(sub(e,v(0,0,.1f)),.22f,.06f,.02f),DARK);U(sph(sub(e,v(0,0,.02f)),.18f),FIRE);U(torz(sub(e,v(0,0,.14f)),.26f,.04f),COPPER);
  U(cap(b,v(.3f,-.42f,.2f),v(.36f,-.46f,.68f),.075f),COPPER);U(cap(b,v(-.3f,-.42f,.2f),v(-.36f,-.46f,.68f),.075f),COPPER);
  U(cy(sub(b,v(0,.68f,0)),.06f,.2f,.01f),STEEL);V q=rx(sub(b,v(0,.86f,0)),M_PI/2);q=mul(q,1/.72f);float od=bestd;int om=bestm;bestd=1e9f;prop(q);float pd=bestd*.72f;bestd=od;bestm=om;U(pd,BRASS);
  V a=v(fabsf(b.x),b.y,b.z);U(cap(a,v(.5f,.1f,0),v(.78f,.16f,-.05f),.06f),IRON);U(tory(sub(a,v(.98f,.18f,-.06f)),.22f,.045f),BRASS);U(cy(sub(a,v(.98f,.18f,-.06f)),.07f,.06f,.02f),COPPER);for(int i=0;i<3;i++){V r=rep(v(a.x-.98f,a.z+.06f,a.y-.18f),3,.3f);U(box(sub(r,v(.1f,0,0)),.11f,.04f,.012f,.01f),STEEL);}
  U(cap(b,v(0,-.5f,-.1f),v(0,-.85f,-.05f),.05f),IRON);U(sph(sub(b,v(0,-.92f,-.05f)),.1f),BRASS);}
static void core(V p){ // a caged light, spinning
  V c=sub(p,v(0,1.45f,0));U(sph(c,.4f),ORB);U(torz(c,1.05f,.07f),BRASS);U(tory(rz(c,.5f),.92f,.055f),COPPER);U(torz(ry(rx(c,.4f),1.15f),.8f,.05f),BRASS);U(tory(rx(rz(c,-.6f),.5f),.66f,.045f),STEEL);
  for(int i=0;i<4;i++){V q=rz(c,i*M_PI/2+.78f);U(cz(sub(q,v(1.05f,0,0)),.12f,.11f,.03f),IRON);}
  U(cy(sub(p,v(0,.12f,0)),.75f,.12f,.04f),IRON);U(cy(sub(p,v(0,.27f,0)),.5f,.08f,.03f),BRASS);U(rivy(sub(p,v(0,.24f,0)),.64f,14,.04f),STEEL);V a=v(fabsf(p.x),p.y,p.z);U(cap(a,v(.42f,.25f,0),v(1.05f,.95f,0),.09f),IRON);U(cap(a,v(1.05f,.95f,0),v(1.08f,1.45f,0),.09f),IRON);U(sph(sub(a,v(1.08f,1.45f,0)),.14f),BRASS);}
static void map(V p){bestd=1e9f;bestm=0;switch(S){
 case 0:U(gear(p,1,18,.13f,5,0),BRASS);U(torz(sub(p,v(0,0,.13f)),.82f,.035f),COPPER);U(rivz(sub(p,v(0,0,.13f)),.82f,20,.04f),IRON);U(cz(p,.12f,.26f,.03f),IRON);break;
 case 1:U(gear(p,1,12,.15f,4,0),COPPER);U(cz(p,.12f,.28f,.03f),IRON);U(torz(sub(p,v(0,0,.14f)),.3f,.05f),BRASS);break;
 case 2:owl(p);break;case 3:tin(p);break;case 4:lord(p);break;case 5:boiler(p);break;case 6:stove(p);break;case 7:prop(p);break;case 8:engine(p);break;case 13:case 9:dial(p,1,-.75f);break;case 10:tram(p);break;
 case 11:U(gear(p,1,14,.14f,0,0),IRON);U(torz(sub(p,v(0,0,.14f)),.6f,.05f),BRASS);U(rivz(sub(p,v(0,0,.14f)),.45f,8,.06f),BRASS);break;
 case 12:key(p,1.6f);break;case 20:scrap(p);break;case 21:spider(p);break;case 22:drone(p);break;case 23:core(p);break;}}
static float D(V p){map(p);return bestd;}
static V N(V p){float e=.0012f;return nor(v(D(v(p.x+e,p.y,p.z))-D(v(p.x-e,p.y,p.z)),D(v(p.x,p.y+e,p.z))-D(v(p.x,p.y-e,p.z)),D(v(p.x,p.y,p.z+e))-D(v(p.x,p.y,p.z-e))));}
static float march(V o,V d,float tm){float t=0;for(int i=0;i<140&&t<tm;i++){float h=D(add(o,mul(d,t)));if(h<.0012f)return t;t+=h*.86f;}return t<tm&&D(add(o,mul(d,t)))<.01f?t:-1;}
static V VR,VU,VF; // camera
static V env(V d){float x=dot(d,VR),y=d.y,z=-dot(d,VF);float s=.5f+.5f*y;V c=add(mul(v(.22f,.13f,.075f),1-s),mul(v(1.0f,.97f,.92f),s));
 float a=expf(-(powf((x+.62f)/.34f,2)+powf((y-.5f)/.42f,2)))*(z>-.4f);float b=expf(-(powf((x-.86f)/.12f,2)+powf((y-.15f)/.6f,2)));float k=expf(-powf((y+.05f)/.12f,2));
 c=add(c,mul(v(1.0f,.95f,.86f),2.6f*a));c=add(c,mul(v(.75f,.88f,1.0f),.8f*b));c=mul(c,1-.45f*k);return c;}
typedef struct{unsigned s;}R;static float rnd(R*r){r->s^=r->s<<13;r->s^=r->s>>17;r->s^=r->s<<5;return (r->s&0xffffff)/16777216.f;}
static V ball(R*r){V p;do p=v(rnd(r)*2-1,rnd(r)*2-1,rnd(r)*2-1);while(dot(p,p)>1);return p;}
static V LD;
static V shade(V o,V d,int dep,R*r,float*hit){float t=march(o,d,14);if(t<0){if(hit)*hit=0;return dep?env(d):v(0,0,0);}if(hit)*hit=1;
 V p=add(o,mul(d,t));map(p);int m=bestm;V n=N(p);float occ=cl(D(add(p,mul(n,.1f)))/.1f,0,1)*.6f+cl(D(add(p,mul(n,.03f)))/.03f,0,1)*.4f;
 static const V C[]={{.86f,.47f,.11f},{.74f,.25f,.095f},{.10f,.085f,.085f},{.4f,.24f,.12f},{1,.5f,.1f},{.80f,.68f,.44f},{.46f,.05f,.035f},{.05f,.04f,.05f},{.2f,.85f,.8f},{.9f,.85f,.7f},{.72f,.72f,.74f},{.2f,.5f,.2f},{1,1,1},{.85f,.32f,.08f}};
 static const V G[]={{.40f,.235f,.095f},{.36f,.155f,.075f},{.15f,.132f,.12f}};
 V c=GRIM&&m<3?G[m]:GRIM&&m==STEEL?v(.34f,.33f,.33f):C[m];float metal=(m==BRASS||m==COPPER||m==STEEL)?1:m==IRON?.55f:0,rough=m==IRON?.42f:m==STEEL?.22f:metal?.24f:.5f;
 if(m==FIRE)return mul(v(4.6f,1.5f,.22f),.75f+.5f*noise(mul(p,7)));if(m==ORB)return mul(v(.55f,1.7f,2.6f),.7f+1.1f*noise(mul(p,6))*noise(mul(p,11)));if(m==SHARD)c=mul(v(1.5f,.55f,.12f),.7f+.6f*noise(mul(p,5)));if(m==TEAL)return mul(v(.35f,1.5f,1.35f),.9f);
 V q=mul(p,5);float a=noise(q)*.6f+noise(mul(q,3.1f))*.4f;if(m==SHARD)return add(mul(c,.55f+.45f*mx(0,dot(n,LD))),mul(v(1,.7f,.4f),.35f*powf(mx(0,1+dot(n,d)),2)));if(metal){ // worn and hammered a little
  V bn=v(noise(add(mul(p,9),v(3,1,7)))-.5f,noise(add(mul(p,9),v(9,5,2)))-.5f,noise(add(mul(p,9),v(1,8,4)))-.5f);n=nor(add(n,mul(bn,.17f)));rough+=(GRIM?.24f:.16f)*a;c=mul(c,.5f+.72f*a);}else c=mul(c,.85f+.3f*a);
 {float g=1-occ;c=mv(c,v(1-.72f*g,1-.82f*g,1-.86f*g));}
 V o2=add(p,mul(n,.006f)),out=v(0,0,0);if(dot(n,d)>0)n=mul(n,-1);
 V l=nor(add(LD,mul(ball(r),.13f)));float nl=dot(n,l);float sh=nl>0&&march(o2,l,8)<0?1:0;
 float dif=metal?.42f:1;out=add(out,mul(mv(c,v(1.0f,.93f,.82f)),2.0f*mx(nl,0)*sh*dif));
 V w=nor(add(n,mul(ball(r),.98f)));float tt=march(o2,w,3);V amb=tt<0?env(w):mul(v(.42f,.3f,.2f),.55f);out=add(out,mul(mv(c,amb),.62f*dif));
 float f=metal?.0f:.04f+.35f*powf(1+mn(0,dot(n,d)),5);if(dep<3&&(metal>0||rnd(r)<.999f)){V rf=nor(add(sub(d,mul(n,2*dot(d,n))),mul(ball(r),rough)));if(dot(rf,n)>0){V s=shade(o2,rf,dep+1,r,0);out=add(out,metal>0?mul(mv(c,s),.72f*metal):mul(s,f));}}
 return out;}
int main(int c,char**a){S=atoi(a[1]);GRIM=S>=20;int W=atoi(a[2]),H=atoi(a[3]),n=atoi(a[4]);float yaw=atof(a[6]),pit=atof(a[7]),half=atof(a[8]),cyy=atof(a[9]);
 VF=v(-sinf(yaw)*cosf(pit),-sinf(pit),-cosf(yaw)*cosf(pit));VR=nor(cross(VF,v(0,1,0)));VU=cross(VR,VF);LD=nor(add(add(mul(VR,-.55f),v(0,1.0f,0)),mul(VF,-.75f)));
 unsigned char*o=malloc(W*H*4);
 #pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<H;y++){for(int x=0;x<W;x++){R r={(unsigned)(x*7919+y*104729+17)|1};for(int i=0;i<5;i++)rnd(&r);V s=v(0,0,0);float A=0;for(int i=0;i<n;i++){float u=(x+rnd(&r)-W*.5f)/(W*.5f)*half,w=-(y+rnd(&r)-H*.5f)/(W*.5f)*half;V p=add(add(add(v(0,cyy,0),mul(VR,u)),mul(VU,w)),mul(VF,-6));float h;V k=shade(p,VF,0,&r,&h);if(h>0){A++;float M=mx(k.x,mx(k.y,k.z));if(M>5)k=mul(k,5/M);s=add(s,k);}
   if(i==5&&A==0&&1){break;}}
  unsigned char*q=o+(y*W+x)*4;if(A>0){s=mul(s,.47f/A);float g[3]={s.x,s.y,s.z};for(int k=0;k<3;k++){float t=g[k];t=(t*(2.51f*t+.03f))/(t*(2.43f*t+.59f)+.14f);q[k]=255*powf(cl(t,0,1),1/2.2f);}q[3]=255*A/n;}else q[0]=q[1]=q[2]=q[3]=0;}}
 FILE*f=fopen(a[5],"wb");fwrite(o,1,W*H*4,f);fclose(f);return 0;}
