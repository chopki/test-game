// Gwen, finely sculpted. Units: 1.5 tall, feet on 0, facing +z; 'screen' coordinates are what you see once she's turned by TH.
const TH=.56,SC=(sx,y,dz=0)=>[cos(TH)*sx-sin(TH)*dz,y,sin(TH)*sx+cos(TH)*dz];
const GREEN='#3b6340',OLIVE='#776a3e',LEA='#7c4b37',LEAD='#5f3a2c',LINEN='#c0ab88',SKIN='#ffcba6',HAIR='#dd6039',TROU='#5a483b',WOOD='#7a4c35',CORD='#b89a72',STEEL='#b9b4ab';
const nick=(u,list,w=.016,d=.04)=>list.reduce((s,[q,b])=>{const e=abs(((u-q+1.5)%1)-.5);return s+d*(b||1)*max(0,1-e/w)},0);
const vadd=(a,b,s=1)=>a.map((v,i)=>v+b[i]*s),lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const curve=(P,t)=>{const n=P.length-1,u=clamp(t)*n,i=min(n-1,floor(u)),f=u-i,p0=P[max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[min(n,i+2)];return p1.map((v,j)=>.5*(2*v+(p2[j]-p0[j])*f+(2*p0[j]-5*v+4*p2[j]-p3[j])*f*f+(3*v-p0[j]-3*p2[j]+p3[j])*f*f*f))};
const at1=(a,t)=>{const u=clamp(t)*(a.length-1),i=min(a.length-2,floor(u));return mix(a[i],a[i+1],u-i)};
/** How she stands: her right hand (elbow, wrist, and how curled), the bow's grip and which way it's turned, legs, lean, how the cape trails, and how far the mantle's lifted by raised arms. */
const STANCE={
  idle:{e:[-.208,.705,-.026],w:[-.222,.552,.034],grip:[.2995,.735,.2465],ry:-TH,le:[.199,.752,.10]},
  walk1:{e:[-.205,.712,.0],w:[-.205,.590,.135],grip:[.300,.735,.185],ry:-TH-.15,le:[.205,.750,.055],leg:.46,lean:.06,sw:.075,aim:1},
  walk2:{e:[-.215,.715,-.065],w:[-.225,.580,-.115],grip:[.290,.740,.285],ry:-TH,le:[.190,.752,.125],leg:-.46,lean:.06,sw:.075,aim:1},
  hit1:{e:[-.285,.905,.0],w:[-.180,.955,.105],grip:[.065,.945,.375],ry:-PI/2,rz:-.16,le:[.135,.880,.165],lean:-.03,lift:.55,curl:.8,aim:1,draw:1,sw:.02},
  hit2:{e:[-.275,.870,-.075],w:[-.345,.955,-.010],grip:[.065,.940,.395],ry:-PI/2,rz:-.10,le:[.135,.875,.170],lean:.07,lift:.55,curl:.2,aim:1,sw:.05},
  cheer:{e:[-.255,.930,.0],w:[-.270,1.075,.045],grip:[.330,1.080,.120],ry:-TH,le:[.245,.930,.045],lift:.7,curl:0,aim:1,sw:.03},
};
function gwen(k,{pose='idle',fine=false,s=1}={}){const P={leg:0,lean:0,sw:0,lift:0,curl:0,rz:0,...STANCE[pose]};k.at(0,0,0,{s},()=>gwenIn(k,P,fine))}
function gwenIn(k,P,fine){
  const GOLD='#e2b04a',METAL=fine?GOLD:STEEL;
  const upper=(f)=>k.at(0,.42,0,{rx:P.lean},()=>k.at(0,-.42,0,{},f));
  // ---------------------------------------------------------------- legs and boots
  const leg=(x,z,ry,a)=>k.at(x,.42,z*(P.leg?.3:1),{ry:P.leg?ry*.4:ry,rx:a},()=>k.at(0,-.42,0,{},()=>{
    k.melt([tube([[-x*.35,.44,-.0],[0,.33,.006],[0,.2,0]],[.068,.057,.05],TROU),[.275,.30,.325].map((y,i)=>tor(0,y,.004,.049,.0075,TROU,{rx:.22*(i%2?1:-1)}))],{k:.02,h:.0065});
    // the boot: shaft with soft creases, foot, a stitched welt, sole and heel
    const c=LEA;k.melt([tube([[0,.26,-.002],[0,.17,-.004],[0,.09,-.006],[0,.05,-.002]],[.056,.05,.0475,.05],c,{m:15}),E(0,.044,.052,.0455,.041,.068,c,{m:15}),E(0,.040,.094,.0435,.033,.040,c,{m:15}),E(0,.05,-.022,.045,.048,.042,c,{m:15}),[[.105,.35],[.13,-.25],[.155,.2],[.083,-.4]].map(([y,r],i)=>tor(0,y,.002,.0465,.0062,c,{m:15,rx:r,rz:i%2?.16:-.12})),cut(box(0,-.03,0,.2,.045,.2,.001,c,{m:15}),.004)],{k:.018,h:.0055});
    k.melt([E(0,.012,.045,.0465,.012,.084,shade(LEAD,.72),{m:15}),E(0,.012,-.026,.0445,.012,.040,shade(LEAD,.72),{m:15}),cut(box(0,-.04,0,.2,.04,.2,.001,LEAD,{m:15}),.002)],{k:.012,h:.0045});
    sheet(k,(u,v)=>{const a=u*TAU,hem=.196+nick(u,[[.06,1],[.42,.9],[.74,1]],.05,.034)+.004*sin(a*3),q=v,y=q<.16?mix(.262,.280,q/.16):mix(.280,hem,(q-.16)/.84),r=q<.16?mix(.051,.062,q/.16):.063+.012*sin((q-.16)/.84*PI*.62)+.003*sin(a*5+1)*q;return[sin(a)*r,y,cos(a)*r]},{loop:true,nu:170,nv:46,t:.0062,c:shade(LEA,1.08),m:15})}));
  leg(-.074,.035,-.30,P.leg);leg(.078,-.012,.26,-P.leg);
  upper(()=>{
  // ---------------------------------------------------------------- body under it all
  const torso=[E(0,.80,.0,.128,.13,.092,OLIVE),E(0,.70,.002,.112,.09,.088,OLIVE),E(0,.60,0,.128,.09,.098,OLIVE),mirror(s=>E(s*.105,.868,-.002,.058,.05,.052,OLIVE)),mirror(s=>E(s*.05,.80,.052,.055,.055,.045,OLIVE))];
  const TD=(p)=>{let d=9;for(const s of torso.flat())d=d>8?s.f(...p):smin(d,s.f(...p),.07);return d};
  /** The place on her tunic at an angle (0 is the front, + to her left) and a height, `off` out from it. */
  const on=(a,y,off=0)=>{let r=.42;const dx=sin(a),dz=cos(a);for(let i=0;i<26;i++)r-=(TD([dx*r,y,dz*r])-off)*.9;return[dx*r,y,dz*r]};
  k.melt([torso,cut(E(0,.925,.105,.022,.06,.05,OLIVE),.012)],{k:.07,h:.0065});
  k.melt([tube([[0,.86,-.005],[0,1.03,.0]],[.056,.05],SKIN,{m:14})],{h:.007});
  k.melt([tube([[-.024,.945,.083],[-.012,.90,.098],[0,.868,.103],[.012,.90,.098],[.024,.945,.083]],.0055,shade(OLIVE,1.12))],{h:.004});
  // tunic skirt: a ring of cloth with nicks cut in its hem, over a longer brown one
  const skirtOf=(yT,yB,r0,r1,nicks,wob,ph)=>(u,v)=>{const a=u*TAU,h=yB+nick(u,nicks)+.007*sin(a*3+ph),V=v,y=mix(yT,h,V),f=1+wob*V*(sin(a*7+ph)*.55+sin(a*4+ph*2)*.45)+.012*V*sin(a*13+ph),r=mix(r0,r1,V**.85)*f;return[sin(a)*r*1.0,y,cos(a)*r*.84]};
  sheet(k,skirtOf(.675,.415,.112,.187,[[.055,.95],[.93,.8],[.27,.8],[.62,1]],.045,.4),{loop:true,nu:260,nv:70,t:.0075,c:OLIVE});
  sheet(k,skirtOf(.62,.372,.112,.176,[[.10,.7],[.0,.75],[.86,.7],[.5,1]],.05,2.1),{loop:true,nu:240,nv:60,t:.0065,c:shade(LEA,.92),m:15});
  // ---------------------------------------------------------------- leather: strap, belt, pouch
  /** A strap lying on the body: `path(t)` gives [angle, height]; it's `w` wide, with a groove near each edge as if stitched. */
  const band=(path,w,{off=.008,t=.0055,c=LEA,n=90,loop=false,rad=.115}={})=>sheet(k,(u,v)=>{const p=path(u),q=path(min(1,u+.01)),r=path(max(0,u-.01));let dx=(q[0]-r[0])*rad,dy=q[1]-r[1];const l=hypot(dx,dy)||1;dx/=l;dy/=l;const o=(v-.5)*w,g=.0022*(exp(-(((abs(v-.5)-.33)/.05)**2)));return on(p[0]-dy*o/rad,p[1]+dx*o,(typeof off==='function'?off(u):off)-g)},{nu:n,nv:26,t,edge:.006,roll:.12,c,m:15,loop});
  const strap=t=>[mix(-.62,.86,t),mix(.925,.715,t)];band(strap,.036,{off:.010});
  band(t=>[t*TAU,.655+.004*sin(t*TAU)],.036,{off:.010,loop:true,n:200});
  const ring=(a,y,w,h,tilt,off,th,c,mm=10)=>{const P=[];for(let i=0;i<=24;i++){const q=i/24*TAU,x=sin(q),z=cos(q),sx=Math.sign(x)*abs(x)**.45*w,sy=Math.sign(z)*abs(z)**.45*h,X=cos(tilt)*sx-sin(tilt)*sy,Y=sin(tilt)*sx+cos(tilt)*sy;P.push(on(a+X/.115,y+Y,off))}k.melt([tube(P,th,c,{m:mm,n:60})],{h:.0032})};
  {const t=.47,[a,y]=strap(t),ti=-.95;ring(a,y,.021,.0265,ti,.0205,.0044,METAL);k.melt([tube([on(a-.10,y+.012,.021),on(a+.02,y-.0,.026),on(a+.15,y-.018,.0235)],.0033,METAL,{m:10})],{h:.0028});band(u=>{const[q,r]=strap(t+.085+u*.028);return[q,r]},.041,{off:.0155,n:24,t:.004});for(const q of[.66,.72,.78,.84]){const[a2,y2]=strap(q);k.melt([B(...on(a2,y2,.0145),.0034,shade(LEAD,.5),{m:15})],{h:.0022})}}
  // the belt's end, looped over itself and hanging
  ring(-.10,.655,.017,.021,.1,.019,.0042,METAL);
  band(u=>[mix(.02,.18,u)+.03*sin(u*5),mix(.672,.548,u)],.030,{off:u=>.024-.006*u+.012*sin(u*PI),n:60});band(u=>[mix(.0,.34,u),mix(.645,.668,u)],.032,{off:u=>.020+.008*sin(u*PI),n:40});
  // pouch on her right hip
  k.at(...on(-1.02,.585,.030),{ry:-1.02,rx:-.05},()=>{k.melt([box(0,-.012,0,.042,.045,.018,.016,LEA,{m:15}),E(0,-.03,.01,.036,.026,.016,LEA,{m:15})],{k:.02,h:.0045});sheet(k,(u,v)=>{const x=(u-.5)*.094,q=v;const yy=.040-q*.050+(abs(u-.5)*2)**2.4*.014*q,zz=.004+.0245*sin(min(1,q*1.9)*PI/2)-.002*q;return[x*(1-.04*q),q<.12?.036+.06*q:yy+.004,q<.12?mix(-.012,.012,q/.12):zz]},{nu:40,nv:30,t:.0042,edge:.005,c:shade(LEA,1.06),m:15});k.melt([E(0,-.004,.0325,.0072,.0072,.004,METAL,{m:10})],{h:.0024});k.melt([tube([[-.041,-.045,.016],[0,-.054,.021],[.041,-.045,.016]],.0024,shade(LEAD,.9),{m:15})],{h:.0024})});
  // ---------------------------------------------------------------- arms
  const arm=(p,e,w,h)=>{const v=norm(sub(w,e));k.melt([tube([p,lerp(p,e,.5),e,lerp(e,w,.42)],[.044,.049,.048,.043],LINEN),[.30,.52,.74].map((t,i)=>{const q=lerp(p,e,t);return tor(...q,.041,.0085,LINEN,{rx:.5*(i%2?1:-1),rz:(p[0]<0?-.25:.35)})}),[.12,.26].map((t,i)=>{const q=lerp(e,w,t);return E(...q,.05,.02,.05,LINEN,{rx:.4,rz:i?.8:-.6})})],{k:.022,h:.0062});
    // bracer, bound at both ends
    const a=lerp(e,w,.36),b=lerp(e,w,.99),R=(q,r)=>tube([lerp(a,b,q),lerp(a,b,q+.055)],r,shade(LEA,1.06),{m:15});k.melt([tube([a,lerp(a,b,.5),b],[.0485,.0425,.0385],LEA,{m:15})],{h:.0052});for(const[q,r]of[[.0,.0535],[.86,.0430]]){const s=lerp(a,b,q),z=lerp(a,b,q+.11);sheet(k,(u,t)=>{const an=u*TAU;let x=norm(cross(v,[.3,.2,1])),y=cross(v,x);const c=lerp(s,z,t),rr=r+.0015*sin(t*PI);return c.map((c0,i)=>c0+(x[i]*cos(an)+y[i]*sin(an))*rr)},{loop:true,nu:70,nv:12,t:.0042,edge:.005,c:shade(LEA,1.08),m:15})}
    h(w,v)};
  // her right hand: made hanging down, then turned to follow the arm
  arm([-.132,.855,-.012],P.e,P.w,(w,v)=>{const a=P.aim?Math.asin(-v[2]):0,c=P.aim?atan2(v[0],-v[1]):0,q=P.curl,H=[-.001,-.045,.012];k.at(...w,{rx:a,rz:c},()=>k.melt([tube([[0,.02,-.006],[0,0,0],H],[.026,.025,.026],SKIN,{m:14}),E(H[0],H[1]-.006,H[2]+.002,.0175,.033,.029,SKIN,{m:14}),
    [0,1,2,3].map(i=>{const z=H[2]+.021-i*.0145,L=[.050,.056,.052,.042][i];return tube([[H[0]+.001,H[1]-.028,z],[H[0]+.004+.012*q,H[1]-.028-L*.5,z+.004-i*.001],[H[0]+.015+.022*q,H[1]-.028-L*(1-.62*q),z+.004-i*.002]],[.0098,.0092,.0074],SKIN,{m:14})}),
    tube([[H[0]+.006,H[1]+.012,H[2]+.022],[H[0]+.016,H[1]-.010,H[2]+.036],[H[0]+.021,H[1]-.032,H[2]+.036]],[.0125,.0108,.0084],SKIN,{m:14})],{k:.007,h:.0036}))});
  // her left holds the bow
  const bow=[[.216,.100],[.197,.135],[.212,.185],[.262,.285],[.345,.43],[.381,.575],[.386,.735],[.402,.86],[.444,1.0],[.443,1.09],[.396,1.19],[.360,1.285],[.372,1.345],[.392,1.372]],BZ=.05,G0=[.384,.735,.05],bp=(t)=>{const[x,y]=curve(bow,t);return[x-G0[0],y-G0[1],BZ-G0[2]]},LO=(x,y,z)=>[x-G0[0],y-G0[1],z-G0[2]];
  const hold=(f)=>k.at(...P.grip,{ry:P.ry,rz:P.rz},f),out=(p)=>{let[x,y,z]=p;const a=cos(P.ry)*x+sin(P.ry)*z,b=-sin(P.ry)*x+cos(P.ry)*z;return[P.grip[0]+cos(P.rz)*a-sin(P.rz)*y,P.grip[1]+sin(P.rz)*a+cos(P.rz)*y,P.grip[2]+b]},back=(p)=>{let[x,y,z]=vadd(p,P.grip,-1);const a=cos(P.rz)*x+sin(P.rz)*y,b=-sin(P.rz)*x+cos(P.rz)*y;return[cos(P.ry)*a-sin(P.ry)*z,b,sin(P.ry)*a+cos(P.ry)*z]};
  const wl=out(LO(.318,.735,.035));arm([.132,.855,-.006],P.le,wl,()=>hold(()=>{const G=(x,y,z)=>LO(x,y,BZ+z),wv=LO(.318,.735,.035);k.melt([tube([vadd(wv,[-.012,0,0]),wv,G(.352,.738,-.004)],[.025,.0245,.024],SKIN,{m:14}),E(...G(.360,.738,.004),.026,.036,.025,SKIN,{m:14}),
    [0,1,2,3].map(i=>{const y=.7665-i*.0178,o=i*.0007;return tube([G(.362,y,.021),G(.385,y-.001,.0335),G(.411,y-.002,.024),G(.4185-o,y-.002,.002),G(.406,y-.002,-.012)],[.0098,.0100,.0098,.0094,.0085],SKIN,{m:14})}),
    tube([G(.350,.756,.018),G(.366,.782,.030),G(.389,.789,.028)],[.0120,.0108,.0088],SKIN,{m:14})],{k:.0055,h:.0034})}));
  // the bow itself
  hold(()=>{const N=60,Q=[],r=[];for(let i=0;i<=N;i++){const t=i/N;Q.push(bp(t));r.push(t<.06||t>.955?.0135:mix(.0125,.0205,sin(clamp((t-.05)/.9)*PI)**.8))}k.melt([tube(Q,r,(x,y,z)=>blend(WOOD,'#6d3d25',.55*noise(x*60,y*9,z*60)),{m:16,n:90})],{h:.0045});
   const y2t=(y)=>{let a=0,b=1;for(let i=0;i<30;i++){const m=(a+b)/2;curve(bow,m)[1]<y?a=m:b=m}return a},seg=(a,b)=>{const A=y2t(a),C=y2t(b);return Array.from({length:9},(_,i)=>bp(mix(A,C,i/8)))};
   k.melt([tube(seg(.640,.835),.0235,LEAD,{m:15})],{h:.0045});for(const[a,b,rr]of[[.600,.642,.0268],[.828,.858,.0262]])k.melt([tube(seg(a,b),rr,shade(LEAD,1.1),{m:15}),],{h:.0045});
   for(const[y,n]of[[1.285,3],[.186,3]])for(let i=0;i<n;i++){const p=bp(y2t(y+(i-1)*.0125)),q=bp(y2t(y+(i-1)*.0125+.004)),d=norm(sub(q,p)),x=norm(cross(d,[.2,.1,1])),z=cross(d,x),L=[];for(let j=0;j<=20;j++){const a=j/20*TAU;L.push(p.map((c,m)=>c+(x[m]*cos(a)+z[m]*sin(a))*.0165))}k.melt([tube(L,.0052,fine?GOLD:CORD,{m:fine?10:18,n:40})],{h:.0032})}
   const A=vadd(bp(y2t(1.29)),[-.016,0,.004]),Z=vadd(bp(y2t(.19)),[-.012,0,.004]);
   if(!P.draw)k.melt([tube([A,Z],.0036,'#a58a68',{m:18,n:4})],{h:.0032});
   else{const v=norm(sub(P.w,P.e)),nk=back(vadd(P.w,v,.088));k.melt([tube([A,nk],.0036,'#a58a68',{m:18,n:4}),tube([nk,Z],.0036,'#a58a68',{m:18,n:4})],{h:.0032});const tip=vadd([.012,.012,.026],norm(sub([.012,.012,.026],nk)),.10);k.melt([tube([nk,tip],.0066,'#6b4230',{m:16})],{h:.0036});k.melt([tube([tip,vadd(tip,norm(sub(tip,nk)),.045)],[.013,.002],STEEL,{m:10})],{h:.0032});const D=norm(sub(tip,nk));for(const g of[[0,1,0],[0,-1,0]])sheet(k,(p,q)=>nk.map((c,j)=>c+D[j]*(.012+.08*q)+g[j]*(.004+p*.03*sin(clamp(q*1.1+.1)*PI*.86)**.7)-D[j]*p*.02),{nu:10,nv:26,t:.0026,edge:.003,roll:0,c:'#d9c7a2'})}})
  // ---------------------------------------------------------------- quiver and arrows, behind her right shoulder
  {const a=SC(-.270,.990,-.115),b=SC(-.150,.660,-.150),d=norm(sub(a,b)),x=norm(cross(d,[0,0,1])),z=cross(x,d),q=(c,r,an)=>c.map((v,i)=>v+(x[i]*cos(an)+z[i]*sin(an))*r);
   k.melt([tube([b,a],[.045,.056],LEA,{m:15}),cut(tube([lerp(b,a,.72),vadd(a,d,.09)],[.036,.041],shade(LEAD,.45),{m:15}),.010)],{h:.0055});for(const[t,r]of[[.965,.059],[.83,.0575]])k.melt([tube(Array.from({length:33},(_,i)=>q(lerp(b,a,t),r-.004,i/32*TAU)),t>.9?.0085:.006,shade(LEA,1.08),{m:15,n:64})],{h:.0045});
   [[-.018,.012,.215,0],[.012,.022,.245,.5],[.026,-.012,.255,-.4],[-.004,-.022,.20,.9]].forEach(([u,w,L,ro],i)=>{const s=a.map((v,j)=>v+x[j]*u+z[j]*w-d[j]*.05),e=s.map((v,j)=>v+d[j]*L+x[j]*(u*.9)+z[j]*w*.6),D=norm(sub(e,s)),fx=norm(SC(cos(ro),.25,sin(ro)*.6)),g=norm(sub(fx,D.map(v=>v*(D[0]*fx[0]+D[1]*fx[1]+D[2]*fx[2]))));
    k.melt([tube([s,e],.0072,'#6b4230',{m:16})],{h:.0036});for(const sg of[-1,1])sheet(k,(p,q)=>{const len=.098,t=q,wd=.036*sin(clamp(t*1.15+.12)*PI*.86)**.7*(1-.18*max(0,1-abs(((t*4.2+.3)%1)-.5)/.09)),o=p*wd,base=e.map((v,j)=>v-D[j]*(.006+len*(1-t)));return base.map((v,j)=>v+g[j]*sg*(.004+o)-D[j]*o*.75+cross(D,g)[j]*.0016*sin(p*3))},{nu:14,nv:60,t:.0026,edge:.003,roll:0,c:(p,q)=>blend(i%2?'#a99a7c':'#d9c7a2',shade(i%2?'#a99a7c':'#d9c7a2',.80),.5+.5*sin((q-p*.35)*70))})})}
  // ---------------------------------------------------------------- the long cape, then the mantle over it
  const cape=(u,v)=>{const s=u*2-1,A=mix(1.62,1.80,v),a=s*A+.12*v,fold=(1-sqrt(sin(s*6.4+.5+.35*v)**2+.10)*2)*.78+sin(s*3.1-1)*.40,r=mix(.165,.318,v**1.25)+.046*v**.75*fold,y=mix(.905,.205,v)-.055*v*abs(s)**3+.020*v*sin(s*6.5+1);return[-sin(-a)*r*(1+.10*v),y+P.sw*.25*v,-cos(a)*r*.86-.012-.035*v-P.sw*v**1.4]};
  const gc=(x)=>(u,v,s)=>s<0?shade(GREEN,.80*x):shade(GREEN,x*(1-.05*v));
  sheet(k,cape,{nu:170,nv:150,t:.0075,edge:.012,roll:.55,c:gc(1)});
  if(fine)k.melt([tube(Array.from({length:70},(_,i)=>cape(mix(.005,.995,i/69),.995)),.0145,GOLD,{m:18,n:220})],{h:.0055});
  const mantle=(u,v)=>{const s=u*2-1,a=s*(2.97-.22*v**1.3),sh=abs(sin(a)),fr=cos(a)*-1,q=v*mix(1,.30,sst(1.75,2.75,abs(a)))*(1-P.lift*sst(.55,.95,sh)),rx=mix(.088,.252,sin(q*PI/2)**1.02),rz=mix(.082,.182,sin(q*PI/2)),dr=.018*q*(sin(a*5+.7)*.6+sin(a*9)*.4),y=.988-.012*q-.205*q**2.1*(1+.10*sh)-.012*q*sin(a*3+.4)+.014*sh*q*(1-q)*4;return[sin(a)*(rx+dr),y,-cos(a)*(rz+dr)*(fr>0?1.02:1)-.004]};
  sheet(k,mantle,{nu:230,nv:90,t:.0085,edge:.013,roll:.75,c:gc(1.04)});
  if(fine)k.melt([tube(Array.from({length:60},(_,i)=>mantle(mix(.01,.99,i/59),.955)),.0098,GOLD,{m:18,n:180})],{h:.0055});
  // soft folds bunched round the neck, meeting at a toggle
  const cow=(y,r,z,th,ph,op)=>tube(Array.from({length:19},(_,i)=>{const a=mix(-PI+op,PI-op,i/18),e=abs(a)/PI;return[-sin(a)*r*(1+.03*sin(a*3+ph)),y+.018*cos(a)-.022*e**3+.006*sin(a*4+ph),-cos(a)*r*.93+z+.012*e**4]}),Array.from({length:9},(_,i)=>th*(i===0||i===8?.62:1)),shade(GREEN,1.03),{n:60});
  k.melt([cow(1.003,.103,.006,.027,0,.10),cow(.978,.128,.0,.022,1.7,.20),cow(.957,.158,-.004,.017,3,.36)],{k:.014,h:.0058});
  k.melt([tube([[-.052,.948,.125],[-.02,.955,.146],[.02,.955,.146],[.052,.948,.125]],[.0085,.0105,.0105,.0085],fine?GOLD:'#a8744c',{m:fine?10:16})],{h:.004});for(const s of[-1,1])k.melt([tube([[s*.040,.955,.118],[s*.047,.970,.134],[s*.040,.953,.146],[s*.037,.940,.130]],.0042,CORD,{m:18})],{h:.003});
  // ---------------------------------------------------------------- head
  k.at(0,1.232,.012,{s:.214,rx:.02-P.lean*.6,rz:-.02,ry:P.draw||P.grip[2]>.37?.06:-.24},()=>head(k,fine));
  });
}
function head(k,fine){
  const rosy='#ef8a6c',fr=[];sd=5;for(let i=0;i<26;i++){const s=i%2?1:-1;fr.push([s*(.30+.30*RND()),-.12-.20*RND(),.016+.012*RND()])}
  const skin=(x,y,z)=>{if(z<.2)return SKIN;const b=.75*exp(-((abs(x)-.50)**2+(y+.27)**2)*11)+.55*exp(-(x*x+(y+.17)**2)*42)*(z>.9?1:0);let c=blend(SKIN,rosy,clamp(b*.75));let f=0;for(const[a,q,r]of fr)f=max(f,exp(-((x-a)**2+(y-q)**2)/(r*r)));return blend(c,'#c9774c',f*.55)};
  const O={m:14};
  // face: broad brow, soft cheeks, small chin; the mouth is pressed in
  const FACE=[E(0,.10,-.05,.94,.93,.93,skin,O),E(0,-.34,.12,.64,.60,.68,skin,O),mirror(s=>E(s*.39,-.29,.42,.37,.34,.38,skin,O)),E(0,-.45,.48,.33,.34,.36,skin,O),E(0,-.80,.45,.17,.13,.15,skin,O),tube([[0,.04,.84],[0,-.09,.895],[0,-.18,.955]],[.03,.046,.066],skin,O),mirror(s=>B(s*.05,-.20,.905,.036,skin,O)),
    mirror(s=>cut(E(s*.375,.0,.985,.225,.185,.155,skin,O),.10)),cut(tube([[-.24,-.43,.80],[-.12,-.495,.86],[.0,-.512,.88],[.12,-.495,.86],[.25,-.42,.80]],[.008,.018,.022,.018,.008],'#b5604a',O),.03)];
  k.melt(FACE,{k:.13,h:.017,cw:.012});
  const FD=(x,y,z)=>{let d=9;for(const s of FACE.flat(3)){if(s.cut)continue;d=d>8?s.f(x,y,z):smin(d,s.f(x,y,z),.13)}for(const s of FACE.flat(3))if(s.cut)d=-smin(-d,s.f(x,y,z),s.cut);return d};
  const F=(x,y,o=0)=>{let z=1.35;for(let i=0;i<30;i++)z-=(FD(x,y,z)-o)*.85;return[x,y,z]};
  k.melt([tube([F(-.24,-.428,.001),F(-.12,-.494,.002),F(0,-.511,.002),F(.12,-.494,.002),F(.25,-.418,.001)],[.006,.013,.014,.013,.006],'#a8553f',O)],{h:.008});
  // eyes: whites, big warm irises, a pupil, two lights; lids and lashes over them. She's looking to her left.
  const ex=.365,ey=-.005,look=.035;
  k.melt(mirror(s=>E(s*ex,ey,.695,.215,.205,.165,'#fffaf2',{m:12})),{k:.001,h:.012});
  const eye=(s,dx,dy,o)=>{const X=dx/.215,Y=dy/.205;return[s*ex+dx,ey+dy,.695+(.165+o)*sqrt(max(0,1-X*X-Y*Y))]};
  const disc=(cx,cy,rx,ry,o,c,m)=>mirror(s=>{sheetDisc(k,(r,a)=>eye(s,cx+cos(a)*rx*r,cy+sin(a)*ry*r,o),c,m)});
  disc(look,.0,.134,.154,.0035,(r,a)=>r>.86?'#2a150d':blend('#8a5230','#4a2816',clamp(.35+.75*sin(a)*r)),12);disc(look,.0,.072,.088,.007,()=>'#120906',12);disc(look-.040,.055,.030,.034,.012,()=>'#ffffff',13);disc(look+.045,-.055,.014,.016,.012,()=>'#e8d5c4',13);
  mirror(s=>{const L=(q,h,o)=>{const x=s*ex+mix(-.205,.205,q)*1,Y=h*sin(q*PI)**.75;const d=eye(s,mix(-.205,.205,q)*.99,min(.2,Y)*.96,o);return[x,ey+Y,max(d[2],.70)]};
    const P=[0,.12,.28,.45,.62,.78,.9,1],up=P.map(q=>L(q,.158,.018)),lo=P.map(q=>L(q,-.135,.012));
    k.melt([tube(up.map(p=>[p[0],p[1]+.028,p[2]+.004]),[.016,.026,.03,.026,.016],skin,O)],{h:.013});k.melt([tube(lo.map(p=>[p[0],p[1]-.02,p[2]-.004]),[.014,.026,.028,.026,.014],skin,O)],{h:.013});
    const out=s>0?up:[...up].reverse(),end=out[out.length-1];k.melt([tube([...out.slice(1),[end[0]+s*.045,end[1]+.045,end[2]-.055]],[.014,.025,.031,.034,.031,.008],'#2b150e',O),tube([out[5],[out[6][0]+s*.035,out[6][1]+.06,out[6][2]-.02]],[.018,.005],'#2b150e',O)],{k:.012,h:.009});
    // brows, a little raised
    k.melt([tube([F(s*.16,.325,.012),F(s*.29,.362,.024),F(s*.44,.352,.022),F(s*.60,.270,.010)],[.034,.052,.046,.016],shade(HAIR,.84),{m:17})],{k:.02,h:.012})});
  // ---------------------------------------------------------------- hair: broad locks with grooves, swept from a parting
  /** One lock: a flattened ribbon of strands, `w` wide at its fullest, lying round the head. */
  const lock=(P,w,{th=.085,c=1,tip=.12,root=.55,n=3}={})=>{const L=[];for(let j=0;j<n;j++){const o=n===1?0:j/(n-1)*2-1,R=[],Q=[];for(let i=0;i<=14;i++){const t=i/14,p=curve(P,t),q=curve(P,min(1,t+.03)),b=curve(P,max(0,t-.03)),T=norm(sub(q,b)),out=norm([p[0],p[1]*.6,p[2]*.9]),S=norm(cross(T,out)),g=t<.3?mix(root,1,t/.3):t>.55?mix(1,tip,((t-.55)/.45)**1.2):1;R.push(p.map((v,m)=>v+S[m]*o*w*g*.62-out[m]*abs(o)*th*.45*g));Q.push(max(.012,mix(th,w*.42,.35)*g*(1-.12*abs(o))))}L.push(tube(R,Q,shade(HAIR,c*(1-.05*abs(o))),{m:17,n:28}))}return L};
  const under=E(0,.22,-.10,.985,.93,.95,shade(HAIR,.62),{m:17});k.melt([under,cut(E(0,-.28,.95,.80,.92,.62,HAIR),.05)],{h:.03});
  const Pt=[.20,.93,.50]; // the parting
  const fringe=[
    lock([[.16,.98,.42],[-.05,.86,.78],[-.34,.68,.92],[-.62,.44,.82],[-.80,.10,.62]],.21,{c:1.04}),
    lock([[.17,.97,.46],[.06,.82,.86],[-.12,.68,.98],[-.30,.54,.99],[-.43,.42,.93]],.155,{c:.97}),
    lock([[.20,.96,.48],[.18,.80,.89],[.10,.68,1.01],[.0,.55,1.05],[-.06,.47,1.05]],.115,{c:1.06}),
    lock([[.20,.97,.46],[.34,.82,.80],[.50,.66,.86],[.68,.46,.76],[.80,.22,.62]],.185,{c:1.03}),
    lock([[.21,.96,.47],[.27,.80,.88],[.32,.67,.97],[.38,.55,.98],[.46,.47,.93]],.115,{c:.95}),
    lock([[.22,.97,.42],[.55,.80,.62],[.80,.52,.62],[.97,.34,.60],[1.16,.33,.62]],.135,{c:1.05})];
  for(const f of fringe)k.melt(f,{k:.035,h:.017});
  // long pieces either side of her face, their ends flicking out
  const sides=[
    lock([[-.40,.78,.60],[-.74,.40,.66],[-.88,-.05,.60],[-.84,-.50,.62],[-.76,-.92,.72],[-.62,-1.22,.80]],.19,{c:1.0}),
    lock([[-.58,.60,.50],[-.90,.15,.50],[-.98,-.35,.48],[-.99,-.78,.56],[-.86,-1.14,.70]],.15,{c:.92}),
    lock([[-.55,.45,.76],[-.735,.05,.74],[-.76,-.32,.70],[-.70,-.62,.70],[-.76,-.82,.76]],.085,{c:1.08,n:2}),
    lock([[.42,.78,.60],[.76,.40,.66],[.89,-.05,.60],[.85,-.50,.62],[.78,-.90,.72],[.86,-1.16,.80]],.18,{c:1.02}),
    lock([[.60,.55,.60],[.93,.20,.56],[1.02,-.10,.54],[1.06,-.30,.58],[1.24,-.38,.64]],.11,{c:.94,n:2}),
    lock([[.56,.42,.76],[.745,.0,.73],[.76,-.38,.70],[.68,-.70,.72],[.74,-.86,.78]],.08,{c:1.08,n:2})];
  for(const f of sides)k.melt(f,{k:.03,h:.017});
  // ---------------------------------------------------------------- hood
  const HOOD=(p)=>{let d=9;for(const s of HO)d=d>8?s.f(...p):smin(d,s.f(...p),.35);return d};
  const HO=[E(0,.24,-.14,1.24,1.22,1.24,GREEN),E(0,-.42,-.10,1.10,.95,1.02,GREEN),tube([[0,.75,-.9],[-.05,.52,-1.38],[-.12,.20,-1.62]],[.55,.30,.13],GREEN),E(0,.95,.12,.75,.52,.70,GREEN)];
  const T=.105,edge=(y)=>.50+.17*max(0,y)+.03*y-(y<-.5?.10*(y+.5)**2:0);
  const wr=(x,y,z)=>.022*sin(y*3.1+z*5+x*2)*sst(.2,-1.2,z)+.018*sin(z*7+y*2.2)*sst(-.2,-.9,y);
  const shell={c:(x,y,z)=>{const d=HOOD([x,y,z]);return shade(GREEN,d<-T*.6?.72:1.02)},m:0,b:[-1.6,-1.32,-1.95,1.6,1.75,1.2],f:(x,y,z)=>{const d=HOOD([x,y,z])+wr(x,y,z);return max(abs(d+T/2)-T/2,z-edge(y),-y-1.22)*.92}};
  // its hem, rolled and stitched
  const rim=Array.from({length:49},(_,i)=>{const a=mix(-2.62,2.62,i/48);let r=.7;for(let j=0;j<40;j++){const x=sin(a)*r,y=.0+cos(a)*r,d=HOOD([x,y,edge(y)])+T*.5;r-=d*.8}const y=cos(a)*r;return[sin(a)*r,y,edge(y)-.015]});
  k.melt([shell,tube(rim,[.050,.074,.080,.080,.080,.080,.074,.050],shade(GREEN,1.07),{n:110})],{k:.05,h:.027});
  k.melt([tube(Array.from({length:25},(_,i)=>{const a=mix(-1.9,1.9,i/24);let r=1;for(let j=0;j<40;j++){const y=cos(a)*r;r-=(HOOD([sin(a)*r,y,edge(y)-.17])-.002)*.8}const y=cos(a)*r;return[sin(a)*r,y,edge(y)-.17]}),.010,shade(GREEN,.88),{n:80})],{h:.012});
  if(fine)k.melt([tube(rim.map(([x,y,z])=>[x*.985,y*.985,z+.066]),.026,'#e2b04a',{m:18,n:110})],{h:.017});
  // ---------------------------------------------------------------- the feather
  {const b=[-1.13,.30,.52],e=[-2.12,1.36,.80],ax=sub(e,b),D=norm(ax),W=norm(cross(D,norm([-.62,.05,.80]))),Nn=cross(W,D),L=hypot(...ax),mid=(t)=>b.map((v,i)=>v+ax[i]*t+W[i]*.15*sin(t*PI)*1+Nn[i]*(.05+.06*sin(t*PI)));
   for(const s of[-1,1])sheet(k,(u,v)=>{const t=mix(.20,1.0,v),c=mid(t);let w=.235*sin(clamp((t-.16)/.86)**.72*PI)**.62*(s>0?1:.86);const g=(q,d)=>max(0,1-abs(t-q)/.022)*d;w*=1-(s>0?g(.43,.55)+g(.70,.5):g(.36,.5)+g(.58,.55)+g(.82,.4));const o=u*w;return c.map((q,i)=>q+W[i]*s*o+D[i]*o*.85+Nn[i]*(-.22*o*o/.2+.012*sin((t-o*.9)*95)*u))},{nu:34,nv:190,t:.012,edge:.014,roll:0,c:(u,v)=>{const t=mix(.2,1,v)-u*.10;return blend(blend('#e8d8b4','#6b4129',sst(.56,.64,t+.02*sin(u*20))),'#4e2d1c',sst(.72,1.0,t)*.6)}});
   k.melt([tube(Array.from({length:14},(_,i)=>vadd(mid(mix(-.10,.97,i/13)),Nn,.012)),[.024,.022,.017,.008],'#f3e8cc',{m:18})],{h:.009})}
}
/** A small round of colour laid on an eye. */
function sheetDisc(k,f,c,m){const P=[],C=[],I=[],n=10,s=40;for(let j=0;j<=n;j++)for(let i=0;i<s;i++){const r=j/n,a=i/s*TAU;P.push(...f(r,a));C.push(...hex(c(r,a)))}for(let j=0;j<n;j++)for(let i=0;i<s;i++){const a=j*s+i,b=j*s+(i+1)%s;I.push(a,a+s,b+s,a,b+s,b)}k.mesh({positions:P,colors:C,indices:I,finish:m})}
