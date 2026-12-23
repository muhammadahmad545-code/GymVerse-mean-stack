float map(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float t=ell(q-vec3(0,13.4,-.1),vec3(1.75,2.2,1.0)); t=smin(t,ell(q-vec3(0,10.8,-.05),vec3(1.28,2.2,.85)),.6);
  t=smin(t,mus(q,vec3(1.75,15.,-.35),vec3(1.05,10.9,-.1),.66,.62),.18);           // lats
  t=smin(t,rcone(q,vec3(.25,16.5,-.15),vec3(1.95,15.5,-.1),.46,.42),.3);          // traps
  float pe=mus(q,vec3(.08,13.85,.72),vec3(2.15,14.55,.35),.78,.56); pe=smin(pe,mus(q,vec3(.1,14.55,.6),vec3(2.1,14.95,.35),.5,.46),.12); t=smin(t,pe,.05);
  t=smin(t,cap(q,vec3(.16,15.42,.62),vec3(1.95,15.6,.15),.085),.12);              // collar bone
  float ab=1e9; for(int i=0;i<3;i++){ float k=float(i); vec3 c=q-vec3(.41-.02*k,12.74-.74*k+.06*q.x,.70); ab=min(ab,box(c,vec3(.385,.36,.36),.27)+.06*dot(c.xy,c.xy)); } ab=min(ab,mus(q,vec3(.34,11.0,.70),vec3(.2,8.9,.62),.33,.30)); t=smin(t,ab,.05);
  for(int i=0;i<4;i++){ float k=float(i); t=smin(t,mus(q,vec3(.92-.02*k,12.75-.52*k,.70),vec3(1.62-.06*k,13.1-.5*k,.18),.20,.2),.05); } // serratus
  t=smin(t,mus(q,vec3(1.28,11.5,.25),vec3(.92,9.5,.42),.42,.5),.06);               // obliques
  t=smin(t,mus(q,vec3(1.25,9.9,.2),vec3(.15,8.3,.6),.24,.3),.06);
  float ne=cap(p,vec3(0,15.5,-.05),vec3(.12,17.1,.2),.52); ne=smin(ne,cap(q,vec3(.10,15.55,.55),vec3(.5,16.9,.05),.13),.07); t=smin(t,ne,.16);
  // arm
  float a=mus(q,vec3(1.95,15.6,.1),vec3(2.66,13.45,.36),.54,.50); a=min(a,1e9); a=smin(a,mus(q,vec3(2.1,15.75,-.1),vec3(3.05,13.4,-.02),.60,.68),.05); a=smin(a,mus(q,vec3(2.1,15.6,-.4),vec3(2.9,13.7,-.35),.42,.42),.05);
  float ar=rcone(q,vec3(2.4,15,-.05),vec3(3.2,12.1,-.05),.4,.3); ar=smin(ar,mus(q,vec3(2.45,14.35,.28),vec3(3.12,12.15,.34),.54,.54),.05); ar=smin(ar,mus(q,vec3(2.75,14.3,-.25),vec3(3.5,12.1,-.25),.56,.54),.05); ar=smin(ar,mus(q,vec3(2.95,13.4,.05),vec3(3.32,11.9,.1),.24,.34),.04);
  vec3 E=vec3(3.22,12.05,-.05),W=vec3(3.62,9.75,.55); float fo=rcone(q,E,W,.33,.22); fo=smin(fo,mus(q,vec3(3.38,12.75,.02),vec3(3.72,10.1,.55),.42,.40),.05); fo=smin(fo,mus(q,vec3(3.08,12.2,.12),vec3(3.45,10.,.6),.36,.38),.05); fo=smin(fo,mus(q,vec3(3.5,12.2,-.22),vec3(3.72,10.2,.3),.26,.28),.05);
  ar=smin(ar,fo,.08); a=smin(a,ar,.05);
  vec3 h=q-vec3(3.68,9.25,.68); float ha=box(h,vec3(.27,.36,.36),.16); for(int i=0;i<4;i++){ float z=-.24+.18*float(i); ha=smin(ha,cap(h,vec3(.2,-.18,z),vec3(-.12,-.44,z+.02),.115),.025); } ha=smin(ha,cap(h,vec3(-.18,.22,.28),vec3(-.2,-.3,.34),.115),.03); a=smin(a,ha,.08);
  t=smin(t,a,.06);
  // head, bowed and turned
  vec3 g=p-vec3(.18,17.75,.42); g.xz=rot(-.45)*g.xz; g.yz=rot(-.38)*g.yz; float hd=ell(g,vec3(.72,.95,.88)); hd=smin(hd,ell(g-vec3(0,-.55,.32),vec3(.52,.5,.5)),.2); hd=smin(hd,ell(vec3(abs(g.x)-.73,g.y+.12,g.z+.05),vec3(.09,.25,.16)),.04); hd=smin(hd,ell(g-vec3(0,-.2,.86),vec3(.13,.24,.2)),.08); hd=smin(hd,cap(vec3(abs(g.x),g.yz),vec3(.08,.12,.8),vec3(.42,.12,.66),.09),.08);
  t=smin(t,hd,.12);
  return t; }
float ink(vec3 p,vec3 n,vec3 V,vec3 R){ vec3 l1=normalize(R*-.55+vec3(0,.72,0)+V*.42),l2=normalize(R*.9+vec3(0,.25,0)-V*.12);
  float k=1.; for(int i=1;i<4;i++){ float e=.07*float(i); k-= (e-map(p+n*e))*2.6/float(i); }
  float cr=dot(p,normalize(R*.45+vec3(0,1,0))),al=dot(p,normalize(R-vec3(0,.45,0))); float rough=(noise(vec3(al*1.3,cr*8.,2.))-.5)*.22+(noise(vec3(al*1.8,cr*17.,7.))-.5)*.07; float face=smoothstep(16.75,17.1,p.y)*(1.-smoothstep(18.1,18.5,p.y)); float a=dot(n,l1)*mix(.25,1.,shad(p+n*.03,l1))*clamp(k,0.,1.); float b=dot(n,l2)*mix(.3,1.,shad(p+n*.03,l2))*clamp(k,0.,1.);
  float v=max(a-.50-face*.55+rough,b-.46+rough*.6); return .5+v*2.2-smoothstep(9.7,8.9,p.y); }
