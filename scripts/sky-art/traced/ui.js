// Sky Isles' interface, sculpted: leather with gold piping, clay buttons and clay icons, drawn by trace.c like the heroes.
// Everything faces the viewer (+z). FRAMES are nine-slices, 200 dots to a unit; ICONS fill about -1..1.
const GOLD='#d4812c',LEATHER='#6c4230',DARK='#412618',CREAM='#f6dcb0',PAPER='#fbe8c6',RED='#b43a28',GREENC='#37763f',BLUE='#43579a',WOODC='#a0622f',PALE='#e2b378',STEELC='#b9c0c8',HONEY='#e6963a',THREAD='#ecc98a';
const rrd=(x,y,w,h,r)=>{const a=abs(x)-w+r,b=abs(y)-h+r;return hypot(max(a,0),max(b,0))+min(max(a,b),0)-r};
/** A plate w by h (half sizes) with round corners: `hz` half as thick, its edges rounded by `e`; `dome` swells the middle. */
const plate=(w,h,r,hz,e,c,m=0,{z=0,dome=0}={})=>({c,m,b:[-w,-h,z-hz-dome,w,h,z+hz+dome],f(x,y,Z){const d=rrd(x,y,w,h,r),q=d+e,t=hz+dome*(1-exp(min(0,d)*5)),s=abs(Z-z)-t+e;return hypot(max(q,0),max(s,0))+min(max(q,s),0)-e}});
/** The same, with a window cut in it (or, with w and h null, everything outside the window). */
const frame=(w,h,r,iw,ih,ir,iy,hz,e,c,m)=>({c,m,b:[-w,-h,-hz,w,h,hz],f(x,y,z){const d=max(rrd(x,y,w,h,r),-rrd(x,y-iy,iw,ih,ir)),q=d+e,s=abs(z)-hz+e;return hypot(max(q,0),max(s,0))+min(max(q,s),0)-e}});
/** A cord lying along a round-cornered line. */
const pipe=(w,h,r,rad,z,c=GOLD,m=0,y0=0)=>({c,m,b:[-w-rad,y0-h-rad,z-rad,w+rad,y0+h+rad,z+rad],f(x,y,Z){return hypot(rrd(x,y-y0,w,h,r),Z-z)-rad}});
/** Stitches along it: a whole number between the corners, so the middle can be repeated. */
const stitches=(k,w,h,r,z,{gap=.12,y0=0,c=THREAD,rad=.0105,sides='tblr',clip}={})=>{const L=[],put=(x,y,a)=>{if(!clip||clip(x,y))L.push([x,y,a])};const line=(half,f)=>{const n=max(1,Math.round(half*2/gap));for(let i=0;i<n;i++)f(-half+(i+.5)*half*2/n)};
  line(w-r,q=>{if(sides.includes('t'))put(q,h,0);if(sides.includes('b'))put(q,-h,0)});line(h-r,q=>{if(sides.includes('l'))put(-w,q,PI/2);if(sides.includes('r'))put(w,q,PI/2)});
  const n=max(1,Math.round(r*PI/2/gap));for(const[sx,sy]of[[1,1],[-1,1],[1,-1],[-1,-1]]){if(!sides.includes(sy>0?'t':'b')&&!sides.includes(sx>0?'r':'l'))continue;for(let i=0;i<n;i++){const a=(i+.5)/n*PI/2;put(sx*(w-r+cos(a)*r),sy*(h-r+sin(a)*r),atan2(sy*cos(a),-sx*sin(a)))}}
  for(const[x,y,a]of L){const q=gap*.29;k.melt([tube([[x-cos(a)*q,y0+y-sin(a)*q,z-.012],[x,y0+y,z+.004],[x+cos(a)*q,y0+y+sin(a)*q,z-.012]],[rad*.8,rad,rad*.8],c,{m:18,n:4})],{h:.0065})}};
const sdPoly=(P,x,y)=>{let d=9e9,s=1;for(let i=0,j=P.length-1;i<P.length;j=i++){const ex=P[j][0]-P[i][0],ey=P[j][1]-P[i][1],wx=x-P[i][0],wy=y-P[i][1],t=clamp((wx*ex+wy*ey)/(ex*ex+ey*ey||1e-9)),bx=wx-ex*t,by=wy-ey*t;d=min(d,bx*bx+by*by);const a=y>=P[i][1],b=y<P[j][1],c=ex*wy>ey*wx;if((a&&b&&c)||(!a&&!b&&!c))s=-s}return s*sqrt(d)};
/** A flat outline made thick and soft. */
const cookie=(P,z,hz,e,c,m=0,o={})=>{const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);return{c,m,b:[min(...xs),min(...ys),z-hz,max(...xs),max(...ys),z+hz],...o,f(x,y,Z){const q=sdPoly(P,x,y)+e,s=abs(Z-z)-hz+e;return hypot(max(q,0),max(s,0))+min(max(q,s),0)-e}}};
const ringOf=(n,f)=>Array.from({length:n},(_,i)=>f(i/n*TAU,i)),disc=(r,n=40)=>ringOf(n,a=>[cos(a)*r,sin(a)*r]);
const starOf=(r,q,n=5)=>ringOf(n*2,(a,i)=>[sin(a)*(i%2?q:r),cos(a)*(i%2?q:r)]);
/** A round wheel facing us. */
const wheel=(x,y,z,r,hz,e,c,m=0)=>({c,m,b:[x-r,y-r,z-hz,x+r,y+r,z+hz],f(X,Y,Z){const q=hypot(X-x,Y-y)-r+e,s=abs(Z-z)-hz+e;return hypot(max(q,0),max(s,0))+min(max(q,s),0)-e}});
const hoop=(x,y,z,R0,r,c,m=0)=>tor(x,y,z,R0,r,c,{m,rx:PI/2});

// ---------------------------------------------------------------- frames: [half width, half height] of the picture, and how to make it
const F=.011;
const slab=(w,h,r,c,{m=0,rim=null,hz=.075,e=.07,dome=.03,rimR=.017,sew=null}={})=>(k)=>{k.melt([plate(w,h,r,hz,e,c,m,{dome})],{h:F});if(rim)k.melt([pipe(w-.052,h-.052,r-.052,rimR,hz+dome*.25-.004,rim,0)],{h:.008});if(sew)stitches(k,w-.062,h-.062,r-.062,hz+.006,{c:sew})};
/** Hollow: a dark bed with a soft lip round it. */
const well=(w,h,r,c,lip,m=15)=>(k)=>{k.melt([plate(w-.02,h-.02,r-.02,.02,.015,c,m,{z:-.09})],{h:F});k.melt([pipe(w-.036,h-.036,r-.036,.036,-.03,lip,m)],{h:F*.9})};
const coinDish=(R0,bed,lip,rim)=>(k)=>{k.melt([wheel(0,0,-.10,R0-.03,.02,.015,bed,15)],{h:F});k.melt([hoop(0,0,-.02,R0-.055,.05,lip,15)],{h:F*.9});if(rim)k.melt([hoop(0,0,.03,R0-.055,.018,rim,0)],{h:.008})};
const medal=(R0,c,rim)=>(k)=>{k.melt([E(0,0,-.06,R0-.05,R0-.05,.20,c)],{h:F});k.melt([hoop(0,0,-.01,R0-.052,.048,rim,0)],{h:F*.9})};
const edgeBand=(up)=>(k)=>{const iy=-1.12,iw=.77,ih=.97,ir=.34,O=(x,y)=>rrd(x,y*up-iy,iw,ih,ir);
  k.melt([{c:LEATHER,m:15,b:[-.85,-.52,-.06,.85,.52,.06],f(x,y,z){const q=-O(x,y)+.05,s=abs(z)-.055+.05;return hypot(max(q,0),max(s,0))+min(max(q,s),0)-.05}}],{h:F});
  k.melt([{c:GOLD,m:0,b:[-.8,-.52,0,.8,.52,.09],f(x,y,z){return hypot(O(x,y)-.050,z-.050)-.020}}],{h:.008});
  stitches(k,iw+.115,ih+.115,ir+.115,.060,{y0:iy*up,sides:up>0?'t':'b',clip:(x,y)=>abs(x)<.80&&y*up+iy>-.46})};
const FRAMES={
  // the top band, with corners that come down round the view; the bottom one is the same upside down
  band:[.75,.42,edgeBand(1)],
  rail:[.75,.42,edgeBand(-1)],
  btn:[.50,.345,slab(.485,.33,.325,'#fbd8b2')],
  wax:[.50,.345,slab(.485,.33,.325,RED,{rim:GOLD})],
  cloth:[.50,.345,slab(.485,.33,.325,GREENC,{rim:GOLD})],
  honey:[.50,.345,slab(.485,.33,.325,HONEY)],
  card:[.42,.36,slab(.405,.345,.20,'#f0bd8c',{hz:.05,e:.045,dome:.012})],
  'card-on':[.42,.36,slab(.405,.345,.20,HONEY,{hz:.05,e:.045,dome:.012,rim:PAPER,rimR:.012})],
  note:[.42,.36,slab(.405,.345,.24,'#ffe6cb',{hz:.06,e:.055,dome:.012})],
  alarm:[.42,.36,slab(.405,.345,.24,'#eea384',{hz:.06,e:.055,dome:.012})],
  well:[.38,.27,well(.37,.26,.255,DARK,'#8d573d')],
  bind:[.62,.62,(k)=>{k.melt([frame(.605,.605,.28,.455,.455,.13,0,.065,.055,LEATHER,15)],{h:F});k.melt([pipe(.462,.462,.137,.017,.052)],{h:.008});stitches(k,.538,.538,.215,.068)}],
  dish:[.30,.30,coinDish(.29,DARK,'#93593d'),300],
  'dish-on':[.30,.30,coinDish(.29,'#d99a35','#93593d',GOLD),300],
  round:[.30,.30,(k)=>{k.melt([E(0,0,-.05,.235,.235,.15,'#fbdcb8')],{h:F});k.melt([hoop(0,0,-.02,.238,.046,LEATHER,15)],{h:F*.9})},300],
  go:[.36,.36,medal(.35,RED,GOLD),300],
  'go-night':[.36,.36,medal(.35,BLUE,'#d8a658'),300],
};

// ---------------------------------------------------------------- icons
const tilt=(k,rx,ry,rz,f)=>k.at(0,0,0,{rx,ry,rz},f),H=.021;
const mark=(k,c,shape)=>{k.melt([E(0,0,0,.86,.86,.40,c)],{h:H,bump:(x,y)=>.018*noise(x*2.2,y*2.2,3)});k.melt([hoop(0,0,.06,.80,.10,shade(c,.90))],{h:H});k.melt(shape,{h:.016,k:.05})};
const peg=(k,c,rim)=>{k.melt([E(0,.18,0,.80,.80,.26,c),tube([[0,-.35,0],[0,-1.02,0]],[.40,.05],c,{flat:0})],{h:H,k:.22});k.melt([hoop(0,.18,.10,.73,.075,rim)],{h:H})};
const arrowUp=[[0,.86],[.72,.12],[.30,.12],[.30,-.80],[-.30,-.80],[-.30,.12],[-.72,.12]];
const heartOf=(s=1)=>ringOf(60,a=>[s*.052*16*sin(a)**3,s*.054*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))+.08*s]);
const shieldOf=(w,h)=>{const P=[[-w,h*.82],[-w*.5,h*.9],[0,h],[w*.5,h*.9],[w,h*.82]];for(let i=1;i<14;i++){const t=i/14;P.push([w*(1-t**2.6),h*.82-t*(h*1.82)])}P.push([0,-h]);for(let i=13;i>0;i--){const t=i/14;P.push([-w*(1-t**2.6),h*.82-t*(h*1.82)])}return P};
const ICONS={
  coin:(k)=>tilt(k,-.05,-.32,0,()=>{k.melt([wheel(0,0,0,.84,.17,.12,HONEY,0)],{h:H});k.melt([hoop(0,0,.15,.70,.075,'#e09a2e')],{h:H});k.melt([cookie(starOf(.42,.22),.17,.09,.05,'#fff0b8')],{h:.016})}),
  timber:(k)=>k.at(0,0,0,{s:.80,rx:.12,ry:.42},()=>{for(const[y,z,x]of[[-.36,.28,0],[-.30,-.36,.05],[.30,-.02,-.02]]){k.melt([tube([[x-.80,y,z],[x+.72,y,z]],.33,WOODC,{m:16})],{h:.026});k.at(x+1.0,y,z,{ry:PI/2},()=>{k.melt([wheel(0,0,0,.30,.09,.05,PALE,16)],{h:H});k.melt([hoop(0,0,.09,.16,.025,'#b9803f')],{h:.014})});k.at(x-1.08,y,z,{ry:PI/2},()=>k.melt([wheel(0,0,0,.30,.09,.05,PALE,16)],{h:H}))}}),
  crystal:(k)=>{const gem=(x,y,s,rz,c)=>k.at(x,y,0,{rz,ry:.35},()=>{const f={c,m:12,b:[-.4*s,-.8*s,-.4*s,.4*s,.8*s,.4*s],f(X,Y,Z){let d=-9;for(let i=0;i<6;i++){const a=i/6*TAU+.2;d=max(d,X*cos(a)+Z*sin(a)-.33*s,(X*cos(a)+Z*sin(a))*.78+abs(Y)*.62-.50*s)}return d-.03}};k.melt([f],{h:.02})});gem(.02,.08,1.12,-.06,'#58c6ea');gem(-.46,-.32,.66,.42,'#8adcf4');gem(.48,-.38,.60,-.46,'#3fa8d8')},
  star:(k)=>tilt(k,0,-.12,.06,()=>k.melt([cookie(starOf(.92,.50),0,.24,.19,HONEY)],{h:H})),
  heart:(k)=>tilt(k,0,-.14,0,()=>k.melt([cookie(heartOf(1),0,.30,.27,'#dd5342')],{h:H})),
  blade:(k)=>tilt(k,0,-.15,-.72,()=>{k.melt([cookie([[-.17,-.25],[.17,-.25],[.17,.72],[0,.98],[-.17,.72]],0,.085,.07,STEELC,0)],{h:H});k.melt([tube([[-.46,-.32,0],[0,-.27,.03],[.46,-.32,0]],[.10,.12,.10],GOLD)],{h:H});k.melt([tube([[0,-.36,0],[0,-.78,0]],.10,LEATHER,{m:15})],{h:H});k.melt([B(0,-.90,0,.15,GOLD)],{h:H})}),
  cloak:(k)=>{sheet(k,(u,v)=>{const a=(u*2-1)*(1.5+.5*v),r=.24+.60*v**.9+.05*v*sin(a*7);return[sin(a)*r,.52-1.38*v,-.32+cos(a)*r*.55-.1]},{nu:90,nv:60,t:.045,edge:.06,roll:.5,c:GREENC});k.melt([tor(0,.56,-.05,.26,.13,shade(GREENC,1.12),{sz:.8})],{h:H});k.melt([B(0,.42,.30,.12,GOLD)],{h:H})},
  gem:(k)=>{k.melt([B(0,-.16,0,.62,'#a56be0',{m:12})],{h:H});k.melt([tor(0,.42,0,.20,.08,GOLD,{h:1.1})],{h:H});k.melt([hoop(0,.68,0,.19,.055,GOLD)],{h:.016})},
  paw:(k)=>k.melt([E(0,-.30,0,.50,.42,.24,'#9a5a3a'),[[-.66,.10,.19],[-.25,.50,.21],[.25,.50,.21],[.66,.10,.19]].map(([x,y,r])=>E(x,y,.02,r,r*1.25,.17,'#9a5a3a'))],{h:H,k:.02}),
  book:(k)=>tilt(k,.35,-.35,.1,()=>{k.melt([box(0,0,-.02,.66,.80,.17,.05,PAPER)],{h:H});for(const z of[-.22,.18])k.melt([box(-.02,0,z,.74,.88,.055,.05,RED,{m:15})],{h:H});k.melt([box(-.72,0,-.02,.09,.88,.24,.08,shade(RED,.9),{m:15})],{h:H});k.melt([cookie(starOf(.32,.16),.25,.04,.03,GOLD)],{h:.015})}),
  up:(k)=>tilt(k,0,-.14,0,()=>k.melt([cookie(arrowUp,0,.22,.17,'#5f9c3e')],{h:H})),
  moon:(k)=>tilt(k,0,-.12,.25,()=>{const P=[];for(let i=0;i<=30;i++){const a=.75+i/30*(TAU-1.5);P.push([cos(a)*.86,sin(a)*.86])}for(let i=30;i>=0;i--){const a=.95+i/30*(TAU-1.9);P.push([.36+cos(a)*.62*.98,sin(a)*.66])}k.melt([cookie(P,0,.22,.18,'#f3c566')],{h:H})}),
  meal:(k)=>tilt(k,.35,0,0,()=>{k.melt([E(0,-.18,0,.84,.62,.80,WOODC,{m:16}),{...box(0,.62,0,1,.72,1,.02,'#fff'),cut:.03}],{h:.026});k.melt([tor(0,-.08,0,.78,.085,shade(WOODC,1.2),{m:16})],{h:H});k.melt([E(0,-.14,0,.72,.16,.70,'#d98a3a')],{h:H});for(const[x,z,c]of[[-.3,.1,'#e8c04c'],[.2,.3,'#5f9c3e'],[.28,-.2,'#e8c04c'],[-.05,-.25,'#c6452f']])k.melt([B(x,.04,z,.14,c)],{h:H});k.melt([tube([[-.12,.34,0],[-.02,.56,0],[-.16,.78,0]],[.05,.07,.03],'#fff8ea'),tube([[.22,.32,0],[.32,.50,0],[.20,.68,0]],[.05,.06,.03],'#fff8ea')],{h:H})}),
  ...Object.fromEntries([['flask','#7fc56a'],['mend','#e8607c'],['sneeze','#9a62d8'],['bang','#ee8a2c'],['zest','#ecc23a']].map(([n,c])=>[n,(k)=>{k.melt([B(0,-.24,0,.62,c,{m:12}),tube([[0,.2,0],[0,.56,0]],.20,blend(c,'#ffffff',.35),{m:12})],{h:H,k:.12});k.melt([tor(0,.52,0,.21,.07,GOLD)],{h:H});k.melt([tube([[0,.60,0],[0,.80,0]],[.17,.19],PALE)],{h:H});k.melt([B(-.22,-.05,.52,.09,blend(c,'#ffffff',.72),{m:12}),B(.16,-.36,.55,.06,blend(c,'#ffffff',.72),{m:12})],{h:.016})}])),
  die:(k)=>tilt(k,.5,-.62,0,()=>{k.melt([box(0,0,0,.60,.60,.60,.17,'#d14a36')],{h:.026});const d=(x,y,z)=>k.melt([B(x,y,z,.115,PAPER)],{h:.02});d(-.27,-.27,.57);d(0,0,.57);d(.27,.27,.57);d(-.25,.57,-.25);d(.25,.57,.25);d(.57,0,0)}),
  egg:(k)=>k.melt([{c:(x,y,z)=>noise(x*4,y*4,z*4)>.60?'#6fb3cc':'#b9e2ec',m:0,b:[-.7,-.85,-.7,.7,.9,.7],f(x,y,z){const t=1-.24*clamp((y+.2)/1.1,-.4,1);return(hypot(x/t,(y+.02)*.78,z/t)-.64)*.8}}],{h:H}),
  sun:(k)=>{k.melt([B(0,0,0,.50,HONEY)],{h:H});for(const[x,y]of ringOf(8,a=>[cos(a),sin(a)]))k.melt([tube([[x*.68,y*.68,0],[x*.86,y*.86,0]],[.13,.07],'#f2a53a')],{h:H})},
  swap:(k)=>{for(const s of[1,-1])k.at(0,s*.36,0,{rz:s>0?0:PI},()=>k.melt([cookie([[-.80,-.13],[.16,-.13],[.16,-.36],[.86,.0],[.16,.36],[.16,.13],[-.80,.13]],0,.13,.10,s>0?'#5f9c3e':'#d99a35')],{h:H}))},
  build:(k)=>tilt(k,0,-.2,-.62,()=>{k.melt([tube([[0,-.92,0],[0,.45,0]],[.125,.11],WOODC,{m:16})],{h:H});k.melt([box(0,.52,0,.54,.23,.23,.11,STEELC,{m:0}),wheelX(-.56,.52,0,.27,.10)],{h:H,k:.08});k.melt([tor(0,.24,0,.13,.05,GOLD)],{h:.016})}),
  shops:(k)=>{k.melt([E(0,-.26,0,.72,.60,.56,'#a9643f',{m:15}),E(0,.22,0,.34,.40,.30,'#a9643f',{m:15})],{h:H,k:.30,bump:(x,y,z)=>.028*sin(atan2(z,x)*9)*sst(-.1,.4,y)});k.melt([tor(0,.36,0,.27,.07,GOLD)],{h:H});sheet(k,(u,v)=>{const a=u*TAU,r=.24+.22*v+.03*sin(a*7)*v;return[cos(a)*r,.40+.36*v,sin(a)*r]},{loop:true,nu:90,nv:24,t:.035,c:'#b8714a',m:15});k.at(.0,-.28,.56,{rx:-.1},()=>{k.melt([wheel(0,0,0,.29,.06,.05,HONEY)],{h:.016});k.melt([hoop(0,0,.05,.23,.028,'#d9922e')],{h:.013})})},
  heroes:(k)=>tilt(k,0,-.18,0,()=>{k.melt([cookie(shieldOf(.76,.90),0,.17,.12,GOLD)],{h:H});k.melt([cookie(shieldOf(.62,.75),.10,.13,.10,GREENC)],{h:H});k.melt([cookie(heartOf(.42),.25,.09,.07,CREAM)],{h:.016})}),
  arms:(k)=>tilt(k,0,-.18,0,()=>{k.melt([cookie(shieldOf(.76,.90),0,.17,.12,GOLD)],{h:H});k.melt([cookie(shieldOf(.62,.75),.10,.13,.10,'#8f2f24')],{h:H});k.melt([tube([[0,.40,.27],[0,-.04,.27]],[.12,.085],CREAM),B(0,-.33,.27,.115,CREAM)],{h:.016,k:.01})}),
  orders:(k)=>tilt(k,0,-.16,.10,()=>{sheet(k,(u,v)=>[(u*2-1)*.56,.66-1.32*v,.07*sin(v*PI*2)],{nu:50,nv:70,t:.035,c:PAPER});for(const y of[.70,-.70]){k.melt([tube([[-.62,y,.03],[.62,y,.03]],.145,shade(CREAM,.95))],{h:H});for(const s of[-1,1])k.melt([B(s*.76,y,.03,.13,WOODC,{m:16})],{h:H})}for(const[y,w]of[[.34,.34],[.12,.38],[-.10,.28]])k.melt([tube([[-.38,y,.10],[-.38+w*2,y,.10]],.034,'#a07a55')],{h:.016});k.melt([wheel(.24,-.36,.10,.20,.07,.05,RED)],{h:.016})}),
  chart:(k)=>tilt(k,-.06,-.22,0,()=>{k.melt([wheel(0,-.04,0,.80,.16,.10,'#c88a3a')],{h:H});k.melt([hoop(0,-.04,.14,.70,.085,GOLD)],{h:H});k.melt([wheel(0,-.04,.10,.62,.07,.04,PAPER)],{h:H});k.at(0,-.04,.22,{rz:-.6},()=>{k.melt([cookie([[0,.50],[.15,0],[-.15,0]],0,.05,.035,RED)],{h:.014});k.melt([cookie([[0,-.50],[.15,0],[-.15,0]],0,.05,.035,'#5d6f8f')],{h:.014});k.melt([B(0,0,.05,.085,GOLD)],{h:.014})});k.melt([hoop(0,.86,0,.13,.05,GOLD)],{h:.016})}),
  sail:(k)=>tilt(k,.10,-.42,0,()=>{const st=(x,y,z)=>floor((atan2(z,y-.34)+PI)/TAU*12)%2?'#d9523c':'#fbeed2';k.melt([E(0,.34,0,.92,.52,.52,st)],{h:.024});k.melt([hoopX(.0,.34,0,.525,.03)],{h:.016});k.melt([E(0,-.66,0,.48,.24,.24,WOODC,{m:16}),{...box(0,-.38,0,.7,.2,.4,.02,'#fff'),cut:.03}],{h:H});k.melt([tor(0,-.59,0,.44,.045,GOLD,{sz:.5})],{h:.016});for(const x of[-.38,.38])for(const z of[-.16,.16])k.melt([tube([[x,-.58,z],[x*1.15,-.05,z*1.3]],.022,THREAD)],{h:.013});for(const s of[1,-1])k.melt([cookie([[-.72,0],[-1.08,.30],[-1.12,.0]].map(([x,y])=>[x,.34+s*(y+.06)]),0,.05,.04,GOLD)],{h:.016})}),
  targets:(k)=>tilt(k,-.05,-.28,0,()=>{for(const[r,z,c]of[[.86,0,RED],[.62,.07,PAPER],[.40,.14,RED],[.17,.21,HONEY]])k.melt([wheel(0,0,z,r,.12,.08,c)],{h:H})}),
  magic:(k)=>{k.at(.06,.06,0,{rz:-.75},()=>{k.melt([tube([[0,-1.02,0],[0,.10,0]],[.10,.075],WOODC,{m:16})],{h:H});k.melt([tor(0,.10,0,.09,.045,GOLD)],{h:.014})});k.at(.34,.34,.05,{rz:-.2},()=>k.melt([cookie(starOf(.54,.27),0,.17,.12,HONEY)],{h:H}));for(const[x,y,r]of[[-.42,.50,.10],[-.08,.86,.07],[.70,-.36,.08]])k.melt([B(x,y,.1,r,'#9ad6ee')],{h:.016})},
  lead:(k)=>{k.melt([tube([[-.42,-.94,0],[-.42,.90,0]],[.085,.075],WOODC,{m:16})],{h:H});k.melt([B(-.42,.92,0,.12,GOLD)],{h:H});sheet(k,(u,v)=>[-.36+1.16*u,.74-.78*v+(u>.72?0:0)+.05*sin(u*5),.13*sin(u*6+.6)*u],{nu:70,nv:40,t:.045,c:RED});k.at(.16,.36,.12,{ry:-.1},()=>k.melt([cookie(starOf(.22,.11),0,.05,.03,HONEY)],{h:.014}))},
  home:(k)=>tilt(k,.16,-.50,0,()=>{k.melt([box(0,-.40,0,.60,.46,.50,.07,CREAM)],{h:H});for(const s of[-1,1])k.at(s*.40,.22,0,{rz:-s*.82},()=>k.melt([box(0,0,0,.62,.10,.70,.08,RED)],{h:H}));k.melt([tube([[0,.60,-.70],[0,.60,.70]],.09,shade(RED,.85))],{h:H});k.melt([cookie([[-.20,-.82],[.20,-.82],[.20,-.34],[.12,-.20],[0,-.15],[-.12,-.20],[-.20,-.34]],.51,.05,.03,WOODC,16)],{h:.016});k.melt([B(.11,-.52,.58,.04,GOLD)],{h:.012});k.melt([box(.34,.50,-.16,.12,.26,.12,.04,'#a99a8c')],{h:H})}),
  chest:(k)=>tilt(k,.26,-.42,0,()=>{k.melt([box(0,-.34,0,.74,.36,.48,.08,WOODC,{m:16})],{h:H});k.melt([{...tube([[-.70,.02,0],[.70,.02,0]],.50,shade(WOODC,1.12),{m:16})},{...box(0,-.58,0,1.4,.60,.9,.02,'#fff'),cut:.02},{...box(1.16,.2,0,.42,1,1,.02,'#fff'),cut:.03},{...box(-1.16,.2,0,.42,1,1,.02,'#fff'),cut:.03}],{h:H});for(const x of[-.50,.50])k.melt([box(x,-.34,.02,.09,.38,.50,.05,GOLD),{...hoopX(x,.02,0,.50,.055)}],{h:H});k.melt([box(0,-.05,.52,.15,.18,.06,.05,GOLD)],{h:.016});k.melt([B(0,-.06,.59,.05,DARK)],{h:.014})}),
  crown:(k)=>tilt(k,.22,-.2,0,()=>{sheet(k,(u,v)=>{const a=u*TAU,q=1-v,p=.5+.5*cos(a*5),r=.66+.12*q;return[sin(a)*r,-.42+q*(.46+.62*p**1.5),cos(a)*r*.86]},{loop:true,nu:200,nv:40,t:.055,edge:.07,c:GOLD});k.melt([tor(0,-.42,0,.67,.10,shade(GOLD,.92),{sz:.86})],{h:H});for(let i=0;i<5;i++){const a=i/5*TAU;k.melt([B(sin(a)*.79,.70,cos(a)*.68,.12,RED)],{h:.018})}for(const a of[-.63,0,.63])k.melt([B(sin(a)*.76,-.41,cos(a)*.66,.085,'#4f9fb8',{m:12})],{h:.016})}),
  boot:(k)=>tilt(k,0,.12,0,()=>{k.melt([tube([[-.34,.62,0],[-.32,-.05,0],[-.28,-.42,0]],[.30,.25,.28],LEATHER,{m:15}),E(.18,-.52,0,.56,.25,.29,LEATHER,{m:15})],{h:H,k:.16});k.melt([tor(-.34,.60,0,.27,.105,shade(LEATHER,1.3),{m:15})],{h:H});k.melt([box(.06,-.76,0,.68,.075,.29,.07,DARK,{m:15})],{h:H});for(const[y,w]of[[.42,.3],[.16,.36],[-.10,.28]])k.melt([tube([[.38,y,0],[.38+w,y,0]],[.05,.03],PAPER)],{h:.016})}),
  gear:(k)=>tilt(k,0,-.12,0,()=>{const P=[];for(let i=0;i<8;i++)for(const[d,r]of[[-.23,.62],[-.16,.88],[.16,.88],[.23,.62]]){const a=i/8*TAU+d;P.push([cos(a)*r,sin(a)*r])}k.melt([cookie(P,0,.17,.10,'#8d5a3f',15),{...wheel(0,0,0,.27,.4,.02,'#fff'),cut:.05}],{h:H});k.melt([hoop(0,0,.14,.40,.045,GOLD)],{h:.016})}),
  pause:(k)=>{for(const x of[-.34,.34])k.melt([box(x,0,0,.20,.68,.18,.15,'#8d5a3f',{m:15})],{h:H})},
  play:(k)=>k.melt([cookie([[-.46,.72],[-.46,-.72],[.78,0]],0,.19,.15,'#5f9c3e')],{h:H}),
  back:(k)=>k.melt([tube([[.28,.62,0],[-.34,0,0],[.28,-.62,0]],.17,'#8d5a3f',{m:15,n:2})],{h:H}),
  next:(k)=>k.melt([tube([[-.28,.62,0],[.34,0,0],[-.28,-.62,0]],.17,'#8d5a3f',{m:15,n:2})],{h:H}),
  // signs over the map: a peg to hang a picture on, and the seal that marks a foe
  pin:(k)=>peg(k,PAPER,GOLD),
  'pin-lord':(k)=>peg(k,'#f3c9a0',RED),
  mark:(k)=>peg(k,RED,GOLD),
  good:(k)=>mark(k,'#5f9c3e',[tube([[-.38,.0,.42],[-.10,-.28,.46],[.40,.32,.42]],.115,PAPER,{n:2})]),
  tell:(k)=>mark(k,'#4f9fb8',[cookie(starOf(.52,.27),.42,.10,.07,PAPER)]),
  warn:(k)=>mark(k,'#eba236',[tube([[0,.42,.44],[0,-.02,.48]],[.125,.095],PAPER),B(0,-.34,.46,.12,PAPER)]),
  danger:(k)=>mark(k,'#cf4532',[tube([[0,.42,.44],[0,-.02,.48]],[.125,.095],PAPER),B(0,-.34,.46,.12,PAPER)]),
};
function wheelX(x,y,z,r,hx){return{c:STEELC,m:0,b:[x-hx,y-r,z-r,x+hx,y+r,z+r],f(X,Y,Z){const q=hypot(Y-y,Z-z)-r+.07,s=abs(X-x)-hx+.07;return hypot(max(q,0),max(s,0))+min(max(q,s),0)-.07}}}
function hoopX(x,y,z,R0,r){return{c:GOLD,m:0,b:[x-r,y-R0-r,z-R0-r,x+r,y+R0+r,z+R0+r],f(X,Y,Z){return hypot(hypot(Y-y,Z-z)-R0,X-x)-r}}}
function ui(k,{name}){const f=FRAMES[name];(f?f[2]:ICONS[name])(k)}
