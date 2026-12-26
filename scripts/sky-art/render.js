// Renders one model at a time to a see-through picture, by day or by night, with the storybook's ink outlines.
// Runs in the baker's page (bake.mjs), after pieces.js and sprites.js.
const cv = document.getElementById('c');
const gl = cv.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
const NOISE=`float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const VS=`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec4 n;layout(location=2)in vec4 c;
uniform mat4 VP,SM;uniform vec4 obj;uniform float T,spin;out vec3 wp,lp;out vec3 nn;out vec4 col;out vec4 sp;flat out int mat;out float vz;
void main(){mat=int(n.w*127.+.5);vec3 q=p;lp=p;nn=n.xyz;float s=sin(obj.w),k=cos(obj.w);
q=vec3(k*q.x+s*q.z,q.y,-s*q.x+k*q.z);nn=vec3(k*nn.x+s*nn.z,nn.y,-s*nn.x+k*nn.z);q+=obj.xyz;
if(mat==1)q.xz+=c.a*(vec2(sin(T*1.3+q.x*.6+q.z*.4),cos(T*1.1+q.z*.7))*.55+.2*sin(T*3.7+q.x*3.));
if(mat==4){float w=c.a;q+=w*vec3(.05*sin(T*4.+w*5.),.06*sin(T*5.-w*7.+q.x),.24*sin(T*5.5-w*6.5+q.x*.7));}
wp=q;col=c;sp=SM*vec4(q+nn*.05,1.);gl_Position=VP*vec4(q,1.);vz=gl_Position.w;}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 wp,lp;in vec3 nn;in vec4 col;in vec4 sp;flat in int mat;in float vz;layout(location=0)out vec4 o;layout(location=1)out vec4 g;
uniform sampler2DShadow sh;uniform vec3 sun,sunC,skyC,gndC,eye;uniform float T,dusk;uniform vec3 L[16];uniform int nL;uniform vec2 nf;${NOISE}
float shadow(){vec3 q=sp.xyz*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture(sh,vec3(q.xy+vec2(x,y)*1.3/2048.,q.z-.0012));return s/9.;}
vec2 oct(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 r=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);return r*.5+.5;}
void main(){vec3 N=normalize(nn),V=normalize(eye-wp);vec3 a=col.rgb;a*=a;float em=0.,gloss=0.;
if(mat==6){float n=n3(lp*9.);a*=.86+.2*n+.12*n3(lp*30.);a*=mix(.8,1.,smoothstep(.0,.9,wp.y+.35*n));if(n>.72&&N.y>.5)a=mix(a,vec3(.28,.36,.1),.35);}
if(mat==7){vec3 q=lp*vec3(26.,5.,26.);a*=.8+.34*n3(q)+.06*n3(q*3.);}
if(mat==8){float n=n3(vec3(wp.xz*7.,1.)),m=n3(vec3(wp.xz*28.,4.));a*=.88+.16*n+.12*m;}
if(mat==1)a*=.8+.36*n3(lp*vec3(11.,13.,11.));
if(mat==0)a*=.93+.12*n3(lp*14.);
if(mat==3){float e=col.a;vec2 u=wp.xz;float r=n3(vec3(u*2.2+vec2(T*.35,-T*.3)+wp.y*vec2(0.,1.),T*.35)),q=n3(vec3(wp*vec3(5.,3.2,5.)+vec3(0.,T*3.,0.)));bool f=N.y<.6;
 a=mix(vec3(.05,.30,.42),vec3(.13,.52,.60),r);a=mix(a,vec3(.75,.93,.95),f?smoothstep(.45,.62,q)*.85:smoothstep(.62,.68,r)*.55+smoothstep(.72,1.,e+.3*r-.12)*.75);if(!f)N=normalize(vec3((r-.5)*.5,1.,(n3(vec3(u*2.6,T*.5))-.5)*.5));gloss=.7;}
if(mat==10)gloss=.6;
float d=dot(N,sun),s=shadow();if(mat==1||mat==4)d=d*.7+.3;float l=smoothstep(-.05,.75,d);l=mix(l,(smoothstep(.02,.16,d)*.55+smoothstep(.38,.6,d)*.45),.5)*s;
vec3 amb=mix(gndC,skyC,N.y*.5+.5);vec3 c=a*(amb+sunC*l);
c+=a*pow(1.-max(dot(N,V),0.),3.)*skyC*.5*max(N.y+.4,0.);
c+=gloss*pow(max(dot(reflect(-sun,N),V),0.),mat==3?60.:22.)*sunC*s*.8;
for(int i=0;i<nL;i++){vec3 q=L[i]-wp;float r=dot(q,q);c+=a*vec3(7.5,3.4,1.1)*dusk*max(dot(N,normalize(q))*.7+.3,0.)/(1.+r*1.9)*smoothstep(20.,4.,r);}
if(mat==2){c=mix(mix(vec3(.10,.16,.22),vec3(.35,.45,.5),clamp(reflect(-V,N).y*.8+.4,0.,1.))+a*.22,vec3(1.9,1.05,.32),dusk);em=dusk;}
if(mat==5){float p=.75+.25*sin(T*2.+wp.y*3.);c=a*(1.1+p*1.3)+vec3(.22,.06,.4)*pow(1.-abs(dot(N,V)),2.)*2.;em=.6;}
if(mat==11){c=a*mix(vec3(.72,.82,.92),vec3(1.12,1.06,.98),smoothstep(-.6,.7,N.y))*mix(1.35*vec3(1.),vec3(.62,.42,.62),dusk);em=mix(.45,.15,dusk);}
if(mat==9){c=a*2.;em=1.;}
if(wp.y<-1.&&mat!=11)c=mix(c,skyC*(mix(1.4,1.,dusk)),smoothstep(-2.6,-11.,wp.y)*.5);
c=c/(1.+c*.32);c=pow(clamp(c,0.,1.),vec3(1./2.05));o=vec4(c,em);float z=clamp((vz-nf.x)/(nf.y-nf.x),0.,.9999);vec2 e=fract(z*vec2(1.,255.));g=vec4(oct(mat==1?normalize(mix(N,vec3(0,1,0),.6)):N),e.x-e.y/255.,e.y);}`;
const SVS=`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec4 n;uniform mat4 SM;uniform vec4 obj;void main(){float s=sin(obj.w),k=cos(obj.w);vec3 q=vec3(k*p.x+s*p.z,p.y,-s*p.x+k*p.z)+obj.xyz;gl_Position=SM*vec4(q,1.);if(int(n.w*127.+.5)==3)gl_Position.z=2.;}`;
const SFS=`#version 300 es
precision mediump float;void main(){}`;
const QV=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const INK=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D C,G;uniform vec2 px,nf;uniform float dusk,w,aoR;
float dz(vec2 u){vec4 g=texture(G,u);return g.a+g.b<=0.0001?nf.y*3.:mix(nf.x,nf.y,g.b+g.a/255.);}
vec3 nr(vec2 u){vec2 e=texture(G,u).rg*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
void main(){vec4 s=texture(C,uv);float d=dz(uv);bool sky=d>nf.y*2.;vec3 c=s.rgb;
vec2 e=px*w;float a=dz(uv+vec2(e.x,0.)),b=dz(uv-vec2(e.x,0.)),f=dz(uv+vec2(0.,e.y)),g=dz(uv-vec2(0.,e.y));
float lap=max(abs(a+b-2.*d),abs(f+g-2.*d));float sil=smoothstep(.10,.42,lap/1.25);
vec3 n=nr(uv);float cr=0.;if(!sky&&max(max(a,b),max(f,g))<nf.y*2.){cr=max(1.-dot(nr(uv+vec2(e.x,0.)),nr(uv-vec2(e.x,0.))),1.-dot(nr(uv+vec2(0.,e.y)),nr(uv-vec2(0.,e.y))));}
float ink=max(sil*.82,smoothstep(.25,1.1,cr)*.38);
float ao=0.;if(!sky){float R=aoR;for(int i=0;i<10;i++){float t=float(i)*2.4+fract(sin(dot(floor(uv/px),vec2(12.98,78.2)))*43758.5)*6.28,r=(float(i)+.6)/10.*R;float q=d-dz(uv+vec2(cos(t),sin(t))*px*r*6.);ao+=smoothstep(.06,.4,q)*smoothstep(2.6,.8,q);}ao/=10.;}
c*=1.-ao*.55*(1.-s.a);vec3 ic=mix(vec3(.17,.085,.05),vec3(.07,.05,.11),dusk);c=mix(c,mix(ic,c*.35,.35),ink*(1.-s.a*.6));
vec3 gl=vec3(0.);for(int i=0;i<12;i++){float t=float(i)*2.4,r=sqrt((float(i)+.5)/12.)*16.*w;vec4 q=texture(C,uv+vec2(cos(t),sin(t))*px*r);gl+=q.rgb*q.a;}c+=gl/12.*.6;
float lu=dot(c,vec3(.3,.59,.11));c=mix(vec3(lu),c,1.1);if(sky){float k=ink;o=vec4(ic,k);}else o=vec4(clamp(c,0.,1.),1.);}`;
const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error(gl.getProgramInfoLog(p));
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a.replace('[0]','')]=gl.getUniformLocation(p,a)}return{p,u}};
const main=prog(VS,FS),shp=prog(SVS,SFS),ink=prog(QV,INK),empty=gl.createVertexArray();
const upload=k=>{const n=k.n,b=new ArrayBuffer(n*20),f=new Float32Array(b),i8=new Int8Array(b),u8=new Uint8Array(b),v=k.v;for(let i=0;i<n;i++){const q=i*11,o=i*20;f[i*5]=v[q];f[i*5+1]=v[q+1];f[i*5+2]=v[q+2];for(let j=0;j<3;j++){i8[o+12+j]=v[q+3+j]*127;u8[o+16+j]=clamp(v[q+7+j])*255}i8[o+15]=v[q+6];u8[o+19]=clamp(v[q+10])*255}
  const a=gl.createVertexArray();gl.bindVertexArray(a);const B=gl.createBuffer(),I=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,B);gl.bufferData(gl.ARRAY_BUFFER,b,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,I);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(k.i),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(1,4,gl.BYTE,true,20,12);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,20,16);for(let i=0;i<3;i++)gl.enableVertexAttribArray(i);gl.bindVertexArray(null);return{a,n:k.i.length,lights:k.lights,smoke:k.smoke}};
const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[i*4+j]+=b[i*4+k]*a[k*4+j];return o},look=(e,t)=>{const z=norm(sub(e,t)),x=norm(cross([0,1,0],z)),y=cross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1]},
persp=(f,a,n,q)=>{const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,0,0,(q+n)/(n-q),-1,0,0,2*q*n/(n-q),0]},ortho=(s,n,q)=>[1/s,0,0,0,0,1/s,0,0,0,0,-2/(q-n),0,0,0,-(q+n)/(q-n),1];

const shT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shT);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
const shF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shT,0);gl.drawBuffers([gl.NONE]);
const tex=(w,h,f)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);for(const a of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,f);for(const a of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);return t};
const M3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const SS = 2; // drawn at twice the size, then shrunk, for smooth edges

/** Draw the uploaded model `o` with box [x0, x1] by [y0, y1] (view units about its foot) at `ppu` pixels a unit. */
function shoot(o, { x0, x1, y0, y1, ppu, el, dusk: D, sh, ink: iw }) {
  const Wd = Math.ceil((x1 - x0) * ppu * SS), Hd = Math.ceil((y1 - y0) * ppu * SS);
  cv.width = Wd; cv.height = Hd;
  const c=tex(Wd,Hd,gl.LINEAR),g=tex(Wd,Hd,gl.NEAREST),d2=gl.createRenderbuffer(),f=gl.createFramebuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,d2);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,Wd,Hd);
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,g,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d2);
  // so far away that it is as good as flat: sprites of the same thing match wherever they stand
  const fov=.04,h=y1-y0,dist=h/2/Math.tan(fov/2),zn=Math.max(1,dist-24),zf=dist+24,cx=(x0+x1)/2,cy=(y0+y1)/2;
  const up=[0,cos(el),-sin(el)],T=[cx,up[1]*cy,up[2]*cy],e=[T[0],T[1]+sin(el)*dist,T[2]+cos(el)*dist],V=look(e,T),VP=mul(persp(fov,Wd/Hd,zn,zf),V);
  const sun=norm(M3([-.62,.92,.5],[-.85,.55,.42],D)),SM=mul(ortho(sh,1,70),look(sun.map(v=>v*34),[0,0,0]));
  const one=(p)=>{gl.useProgram(p.p);gl.uniform4f(p.u.obj,0,0,0,0);gl.bindVertexArray(o.a);gl.drawElements(gl.TRIANGLES,o.n,gl.UNSIGNED_INT,0)};
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(shp.p);gl.uniformMatrix4fv(shp.u.SM,false,SM);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);one(shp);gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.viewport(0,0,Wd,Hd);gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(main.p);const U=main.u;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shT);gl.uniform1i(U.sh,0);gl.uniformMatrix4fv(U.VP,false,VP);gl.uniformMatrix4fv(U.SM,false,SM);gl.uniform1f(U.T,2.3);gl.uniform1f(U.dusk,D);gl.uniform3fv(U.sun,sun);gl.uniform3fv(U.eye,e);gl.uniform2f(U.nf,zn,zf);
  gl.uniform3fv(U.sunC,M3([1.55,1.32,.98],[.62,.40,.42],D));gl.uniform3fv(U.skyC,M3([.52,.62,.72],[.30,.31,.56],D));gl.uniform3fv(U.gndC,M3([.36,.30,.22],[.17,.13,.20],D));
  const Ls=(o.lights||[]).slice(0,16);gl.uniform1i(U.nL,D>.02?Ls.length:0);if(Ls.length)gl.uniform3fv(U.L,Ls.flat());one(main);
  gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(ink.p);const I=ink.u;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,c);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,g);gl.uniform1i(I.C,0);gl.uniform1i(I.G,1);gl.uniform2f(I.px,1/Wd,1/Hd);gl.uniform2f(I.nf,zn,zf);gl.uniform1f(I.dusk,D);gl.uniform1f(I.w,iw);gl.uniform1f(I.aoR,ppu*SS*.012);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3);
  const out=document.createElement('canvas');out.width=Wd/SS;out.height=Hd/SS;const x=out.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(cv,0,0,out.width,out.height);
  gl.deleteTexture(c);gl.deleteTexture(g);gl.deleteRenderbuffer(d2);gl.deleteFramebuffer(f);
  return out;
}
