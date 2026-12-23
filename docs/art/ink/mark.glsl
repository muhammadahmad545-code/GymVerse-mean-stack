float map(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float t=ell(q-vec3(0,13.4,-.1),vec3(1.75,2.2,1.0)); t=smin(t,ell(q-vec3(0,10.8,-.05),vec3(1.28,2.2,.85)),.6);
  t=smin(t,mus(q,vec3(2.0,15.,-.35),vec3(1.0,10.7,-.1),.86,.62),.18);           // lats
  t=smin(t,rcone(q,vec3(.25,16.5,-.15),vec3(1.95,15.5,-.1),.46,.42),.3);          // traps
  float pe=mus(q,vec3(.06,13.95,.66),vec3(2.3,14.75,.35),.74,.50); pe=smin(pe,mus(q,vec3(.1,14.55,.6),vec3(2.1,14.95,.35),.5,.46),.12); t=smin(t,pe,.05);
  t=smin(t,cap(q,vec3(.16,15.42,.62),vec3(1.95,15.6,.15),.085),.12);              // collar bone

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
  vec3 h=q-vec3(3.72,17.95,.40); h.xy=rot(-.35)*h.xy; float ha=ell(h,vec3(.42,.46,.40)); for(int i=0;i<3;i++){ float y=.26-.25*float(i); ha=smin(ha,cap(h,vec3(-.38,y,.12),vec3(.10,y+.03,.36),.155),.01); } a=smin(a,ha,.07);
  t=smin(t,a,.06);
  // head, bowed and turned
  vec3 g=p-vec3(.10,17.45,.42); g.xz=rot(-.75)*g.xz; g.yz=rot(-.38)*g.yz; g/=.84; float hd=ell(g,vec3(.72,.95,.88)); hd=smin(hd,ell(g-vec3(0,-.55,.32),vec3(.52,.5,.5)),.2); hd=smin(hd,ell(vec3(abs(g.x)-.73,g.y+.12,g.z+.05),vec3(.09,.25,.16)),.04); hd=smin(hd,ell(g-vec3(0,-.2,.86),vec3(.13,.24,.2)),.08); hd=smin(hd,cap(vec3(abs(g.x),g.yz),vec3(.08,.12,.8),vec3(.42,.12,.66),.09),.08);
  hd*=.84; t=smin(t,hd,.12);
  return t; }
float ink(vec3 p,vec3 n,vec3 V,vec3 R){ float cv=0.; for(int i=1;i<4;i++){ float e=.07*float(i); cv+=max(0.,e-map(p+n*e))/e; } cv/=3.; float a=dot(n,normalize(R*-.3+vec3(0,.55,0)+V*.7)); float face=smoothstep(16.6,16.9,p.y)*(1.-smoothstep(2.,2.4,abs(p.x)));
 float v=min(a-.12,(.13-cv)*1.4+a*.08); v=mix(v,dot(n,V)-.05,face); return .5+v*2.4-smoothstep(0.,-.12,p.y-12.75-pow(min(abs(p.x),1.75),1.5)*.62)*3.; }
