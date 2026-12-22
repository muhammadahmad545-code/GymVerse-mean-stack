const float FAR=30.; const bool SHOWL=false; const int NL=4;
L li[4]=L[4](
 L(vec3(-.6,6.,4.6),vec3(2.6,0,0),vec3(0,.8,-1.1),vec3(17,15.2,13.4)),
 L(vec3(5.5,2.6,-3.2),vec3(-.6,0,-1.1),vec3(0,1.9,0),vec3(26,2.6,1.2)),
 L(vec3(-6.2,1.4,-2.2),vec3(-.6,0,.95),vec3(0,1.9,0),vec3(6.5,8.,10.5)),
 L(vec3(.8,-4.4,3.5),vec3(1.8,0,0),vec3(0,.6,.9),vec3(2.2,.9,.6)));
vec3 env(vec3 d){ return vec3(.005,.0055,.0065); }
const vec3 S=vec3(2.9,-.25,-.1),E=vec3(-1.05,-.62,0.),W=vec3(-.5,2.05,.3);
float ln(float d,float w){ return exp(-d*d/(w*w)); }
float vein(vec3 l,vec3 g){ // l: upper arm frame, g: forearm frame
  float w=.03*sin(l.x*5.+1.)+.05*(noise(vec3(l.x*2.2,3.,1.))-.5);
  float f=.40+.16*sin(l.x*1.5+.2)+w; float v=.032*ln(l.y-f,.042)*smoothstep(.35,.8,l.x)*smoothstep(3.6,2.7,l.x);
  float f2=f-.42*smoothstep(1.9,1.1,l.x)*(1.9-l.x); v=max(v,.022*ln(l.y-f2,.034)*smoothstep(.75,1.05,l.x)*smoothstep(1.95,1.75,l.x));
  float h=.10*sin(g.x*2.6+.6)+.05*sin(g.x*6.1)+.04; float u=.032*ln(g.y-h,.04)*smoothstep(.15,.5,g.x)*smoothstep(2.75,2.3,g.x);
  float h2=h+.26*smoothstep(.7,1.5,g.x)-.05*sin(g.x*5.); u=max(u,.024*ln(g.y-h2,.034)*smoothstep(.7,.95,g.x)*smoothstep(2.5,2.,g.x));
  float h3=h-.3*smoothstep(1.,1.6,g.x); u=max(u,.02*ln(g.y-h3,.03)*smoothstep(1.,1.2,g.x)*smoothstep(2.2,1.8,g.x));
  return max(v*smoothstep(-.05,.2,l.z)*step(-.1,l.y),u*smoothstep(-.05,.2,g.z)); }
float body(vec3 p){
  vec3 u=normalize(S-E),n=normalize(vec3(-u.y,u.x,0)); vec3 q=p-E; vec3 l=vec3(dot(q,u),dot(q,n),q.z);
  vec3 f=normalize(W-E),m=normalize(vec3(-f.y,f.x,0)); vec3 g=vec3(dot(q,f),dot(q,m),q.z-.12*dot(q,f));
  float d=rcone(p,E,S,.33,.5);
  float bi=ell(l-vec3(1.70,.45,.06),vec3(1.08,.66,.5)); bi=smin(bi,ell(l-vec3(1.95,.30,.3),vec3(1.1,.36,.28)),.1);
  float br=ell(l-vec3(1.15,-.02,.2),vec3(.95,.2,.3));
  float t1=ell(l-vec3(2.15,-.36,.2),vec3(1.2,.40,.36)),t2=ell(l-vec3(1.5,-.36,-.12),vec3(1.35,.36,.38)),t3=ell(l-vec3(2.5,-.5,-.1),vec3(1.05,.4,.4));
  float tr=smin(smin(t1,t2,.09),t3,.1);
  d=smin(d,bi,.09); d=smin(d,br,.07); d=smin(d,tr,.09);
  // shoulder: three heads, then chest and back running out of frame
  vec3 c=l-vec3(3.75,.28,0); float d1=ell(c-vec3(.1,.02,.34),vec3(1.05,.62,.46)),d2=ell(c-vec3(.0,.34,.0),vec3(1.12,.52,.5)),d3=ell(c-vec3(.15,-.16,.28),vec3(.98,.5,.5));
  float de=smin(smin(d1,d2,.08),d3,.1); d=smin(d,de,.08);
  d=smin(d,ell(l-vec3(5.6,-.35,.15),vec3(1.7,1.0,.85)),.1); d=smin(d,ell(l-vec3(5.6,.75,-.2),vec3(1.5,.55,.6)),.2);
  float fo=rcone(p,E,W,.33,.23);
  fo=smin(fo,ell(g-vec3(.95,.22,.04),vec3(1.12,.29,.34)),.09); fo=smin(fo,ell(g-vec3(.85,-.2,.05),vec3(1.05,.3,.36)),.09);
  fo=smin(fo,ell(g-vec3(1.1,.0,.24),vec3(1.05,.19,.2)),.07); fo=smin(fo,ell(g-vec3(.55,.36,-.05),vec3(.8,.2,.28)),.08);
  fo=smin(fo,length(p-E-vec3(-.08,-.06,-.04))-.33,.14);
  for(int i=0;i<2;i++) fo=smin(fo,cap(g,vec3(1.6,-.05+.11*float(i),.2),vec3(2.7,-.04+.09*float(i),.2),.035),.05);
  d=smin(d,fo,.1);
  float st=.0045*sin(l.y*46.+sin(l.x*1.3)*5.+noise(p*3.)*3.)*smoothstep(3.1,3.5,l.x)*smoothstep(4.7,4.2,l.x)*smoothstep(-.5,-.2,l.y);
  return d-vein(l,g)-st;
}
const vec3 G=vec3(-.42,2.55,.42); mat2 R1=mat2(.80,-.6,.6,.80);
vec3 toGrip(vec3 p){ p-=G; p.xz=R1*p.xz; p.xy=rot(-.1)*p.xy; return p; }
float hand(vec3 p){ vec3 g=toGrip(p); float d=box(g-vec3(0,-.02,-.2),vec3(.42,.32,.15),.14);
  for(int i=0;i<4;i++){ float x=-.33+.22*float(i); vec3 q=g-vec3(x,0,0); float r=.115-.008*abs(float(i)-1.); float a=atan(q.y,q.z);
    float f=tor(q,.245,r); f=max(f,-(q.z+.02-.0)*.6-.12); f-=.014*exp(-pow((a-1.35)/.22,2.))+.012*exp(-pow((a-.1)/.25,2.)); d=smin(d,f,.045); }
  d=smin(d,min(cap(g,vec3(-.38,-.26,-.18),vec3(-.2,-.3,.18),.13),cap(g,vec3(-.2,-.3,.18),vec3(.08,-.2,.33),.115)),.06);
  return smin(d,rcone(p,W-vec3(.03,.2,.03),G+vec3(0,-.25,-.1),.25,.27),.14); }
vec2 map(vec3 p){
  float d=length(p-vec3(1.8,.6,0))-6.; if(d>.6) return vec2(d*.98,1.);
  vec2 r=vec2(smin(body(p),hand(p),.12),1.);
  vec3 g=toGrip(p); float kn=.004*sin(g.x*150.+atan(g.y,g.z)*18.)*sin(g.x*150.-atan(g.y,g.z)*18.);
  r=U(r,vec2(cyl(g,.75,.13,.01)-kn,2.));
  vec3 h=vec3(abs(g.x)-1.02,g.yz); float hd=cyl(h,.36,.78,.09); hd=smax(hd,-(tor(h-vec3(.36,0,0),.52,.035)),.02); r=U(r,vec2(hd,3.));
  r=U(r,vec2(cyl(h-vec3(.33,0,0),.07,.3,.03),2.)); r=U(r,vec2(cyl(h+vec3(.38,0,0),.05,.27,.02),2.));
  return r; }
float bumpf(float id,vec3 p){ if(id<1.5) return noise(p*46.)*.6+noise(p*95.)*.4; if(id>2.5) return noise(p*38.); return 0.; }
M mat(float id,vec3 p){ if(id<1.5) return M(vec3(.36,.345,.335)*(.8+.4*fbm(p*2.)),.36+.16*fbm(p*5.),1.,.0022);
  if(id<2.5) return M(vec3(.72,.73,.75),.2,1.,0.); return M(vec3(.022,.023,.025),.42,0.,.0018); }
