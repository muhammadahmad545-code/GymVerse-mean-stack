float map(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float t=ell(q-vec3(0,13.4,-.1),vec3(1.75,2.2,1.0)); t=smin(t,ell(q-vec3(0,10.8,-.05),vec3(1.28,2.2,.85)),.6);
  t=smin(t,mus(q,vec3(2.0,15.,-.35),vec3(1.0,10.7,-.1),.86,.62),.18);           // lats
  t=smin(t,rcone(q,vec3(.25,16.5,-.15),vec3(1.95,15.5,-.1),.46,.42),.3);          // traps
  float pe=mus(q,vec3(.06,13.9,.68),vec3(2.25,14.7,.35),.76,.52); pe=smin(pe,mus(q,vec3(.1,14.55,.6),vec3(2.1,14.95,.35),.5,.46),.12); t=smin(t,pe,.05);
  t=smin(t,cap(q,vec3(.16,15.42,.62),vec3(1.95,15.6,.15),.085),.12);              // collar bone
  float ab=1e9; for(int i=0;i<3;i++){ float k=float(i); vec3 c=q-vec3(.41-.02*k,12.74-.74*k+.06*q.x,.70); ab=min(ab,box(c,vec3(.385,.36,.36),.27)+.06*dot(c.xy,c.xy)); } ab=min(ab,mus(q,vec3(.34,11.0,.70),vec3(.2,8.9,.62),.33,.30)); t=smin(t,ab,.05);
  for(int i=0;i<4;i++){ float k=float(i); t=smin(t,mus(q,vec3(.92-.02*k,12.75-.52*k,.70),vec3(1.62-.06*k,13.1-.5*k,.18),.20,.2),.05); } // serratus
  t=smin(t,mus(q,vec3(1.28,11.5,.25),vec3(.92,9.5,.42),.42,.5),.06);               // obliques
  t=smin(t,mus(q,vec3(1.25,9.9,.2),vec3(.15,8.3,.6),.24,.3),.06);
  float ne=cap(p,vec3(0,15.5,-.05),vec3(.12,17.1,.2),.52); ne=smin(ne,cap(q,vec3(.10,15.55,.55),vec3(.5,16.9,.05),.13),.07); t=smin(t,ne,.16);
  // arms raised in a double biceps pose
  vec3 E=vec3(4.5,15.2,.05),S=vec3(2.05,15.15,-.05),W=vec3(3.85,17.5,.30);
  float a=ell(q-vec3(2.35,15.35,.0),vec3(.98,.80,.86)); a=smin(a,mus(q,vec3(1.75,15.0,.35),vec3(3.35,15.1,.5),.42,.42),.04); a=smin(a,mus(q,vec3(1.7,15.75,.1),vec3(3.3,15.45,.2),.42,.55),.04);
  float ar=rcone(q,S,E,.5,.36); ar=smin(ar,mus(q,vec3(2.6,15.25,.12),vec3(4.4,15.5,.12),.70,.62),.04); ar=smin(ar,ell(q-vec3(3.52,15.82,.14),vec3(.72,.62,.56)),.14);
  ar=smin(ar,mus(q,vec3(2.3,14.75,-.1),vec3(4.5,14.9,-.05),.52,.56),.04); ar=smin(ar,mus(q,vec3(2.9,14.95,.42),vec3(4.5,15.0,.36),.17,.2),.03);
  float fo=rcone(q,E,W,.36,.25); fo=smin(fo,mus(q,vec3(4.7,15.0,.0),vec3(4.08,17.2,.2),.42,.42),.04); fo=smin(fo,mus(q,vec3(4.36,15.25,.25),vec3(3.82,17.3,.36),.33,.36),.04); fo=smin(fo,ell(q-vec3(4.64,15.02,0),vec3(.34,.30,.34)),.08);
  ar=smin(ar,fo,.04); a=smin(a,ar,.04);
  vec3 h=q-vec3(3.72,17.95,.40); h.xy=rot(-.35)*h.xy; float ha=ell(h,vec3(.42,.46,.40)); for(int i=0;i<4;i++){ float y=.30-.19*float(i); ha=smin(ha,cap(h,vec3(-.34,y,.12),vec3(.16,y+.03,.34),.125),.03); } ha=smin(ha,cap(h,vec3(.34,-.2,.25),vec3(.0,.14,.46),.13),.03); a=smin(a,ha,.07);
  t=smin(t,a,.06);
  // head, bowed and turned
  vec3 g=p-vec3(.18,17.75,.42); g.xz=rot(-.75)*g.xz; g.yz=rot(-.38)*g.yz; float hd=ell(g,vec3(.72,.95,.88)); hd=smin(hd,ell(g-vec3(0,-.55,.32),vec3(.52,.5,.5)),.2); hd=smin(hd,ell(vec3(abs(g.x)-.73,g.y+.12,g.z+.05),vec3(.09,.25,.16)),.04); hd=smin(hd,ell(g-vec3(0,-.2,.86),vec3(.13,.24,.2)),.08); hd=smin(hd,cap(vec3(abs(g.x),g.yz),vec3(.08,.12,.8),vec3(.42,.12,.66),.09),.08);
  t=smin(t,hd,.12);
  return t; }
float ink(vec3 p,vec3 n,vec3 V,vec3 R){ vec3 l1=normalize(R*-.55+vec3(0,.72,0)+V*.42),l2=normalize(R*.9+vec3(0,.25,0)-V*.12);
  float k=1.; for(int i=1;i<4;i++){ float e=.07*float(i); k-= (e-map(p+n*e))*2.6/float(i); }
  float cr=dot(p,normalize(R*.45+vec3(0,1,0))),al=dot(p,normalize(R-vec3(0,.45,0))); float rough=(noise(vec3(al*1.3,cr*8.,2.))-.5)*.22+(noise(vec3(al*1.8,cr*17.,7.))-.5)*.07; float face=smoothstep(16.75,17.1,p.y)*(1.-smoothstep(18.1,18.5,p.y)); float a=dot(n,l1)*mix(.25,1.,shad(p+n*.03,l1))*clamp(k,0.,1.); float b=dot(n,l2)*mix(.3,1.,shad(p+n*.03,l2))*clamp(k,0.,1.);
  float up=smoothstep(2.6,3.6,length(p.xz))*smoothstep(14.4,15.2,p.y); float c=dot(n,normalize(R*sign(p.x)*.35+vec3(0,.45,0)+V*.6))*clamp(k,0.,1.); float b2=dot(n,normalize(R*-.95+vec3(0,.2,0)-V*.05))*clamp(k,0.,1.); float v=max(max(a-.50-face*.55+rough,b-.46+rough*.6),b2-.56+rough*.5-(1.-up)); v=max(v,(c-.60+rough)*up-(1.-up)*.5); return .5+v*2.2-smoothstep(9.7,8.9,p.y); }
