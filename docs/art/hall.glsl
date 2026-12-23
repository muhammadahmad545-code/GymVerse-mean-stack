#define SKINNY
const float FAR=190.; const bool SHOWL=false; const int NL=5;
#define RUB 1.
#define STEEL 2.
#define BLACK 3.
#define RED 4.
#define FLOOR 5.
#define WALL 6.
#define ROPE 7.
#define IRON 8.
#define YEL 9.
#define BLUE 10.
#define GREEN 11.
#define CLOTH 12.
#define SHORT 13.
#define HAIR 14.
#define SHOE 15.
#define CEIL 16.
#define GLOWW 91.
#define GLOWR 92.
// dumbbell lying along x, centre at the origin
vec2 dumb(vec3 p,float ring){ float kn=0.; if(abs(p.x)<.6&&length(p.yz)<.2){ float a=atan(p.y,p.z)*10.; kn=.0035*sin(p.x*110.+a)*sin(p.x*110.-a); }
  float b=length(p.yz)-.15-.02*cos(p.x*2.4); b=max(b,abs(p.x)-.9)-kn; vec2 r=vec2(b*.9,STEEL);
  vec3 h=vec3(abs(p.x)-1.08,p.yz); float hd=cyl(h,.4,.8,.1); hd=smax(hd,-cyl(h-vec3(.42,0,0),.05,.62,.02),.03);
  r=U(r,vec2(hd,BLACK)); r=U(r,vec2(cyl(h-vec3(.36,0,0),.035,.36,.02),STEEL)); r=U(r,vec2(cyl(h+vec3(.41,0,0),.05,.3,.02),STEEL));
  r=U(r,vec2(tor(h-vec3(.375,0,0),.5,.022),ring)); 
  for(int i=0;i<1;i++){ float a=atan(h.y,h.z); a=mod(a+PI/6.,PI/3.)-PI/6.; vec2 q=length(h.yz)*vec2(cos(a),sin(a)); r=U(r,vec2(cyl(vec3(h.x-.395,q.x-.22,q.y),.012,.045,.008),BLACK)); }
  return r; }
vec2 kettle(vec3 p,float band){ vec3 q=p-vec3(0,.98,0); float b=length(q*vec3(1,1.03,1))-1.; b=smax(b,-p.y,.12);
  vec2 k=abs(p.xy-vec2(0,2.02))-vec2(.3,.18); float o=length(max(k,0.))+min(max(k.x,k.y),0.)-.4; float h=length(vec2(o,p.z))-.155; h=smax(h,1.55-p.y-.25,.1);
  vec2 r=vec2(smin(b,h,.22),IRON); vec3 s=vec3(abs(p.x)-.66,p.y-1.93,p.z); r=U(r,vec2(max(length(vec2(o,p.z))-.172,abs(p.y-1.98)-.11)-.004,band)); return r; }
// bumper plate, axis x, half thickness h
vec2 plate(vec3 p,float R,float h,float c){ float d=cyl(p,h,R,.05); float a=abs(p.x); vec3 q=vec3(a-h,p.yz); d=smax(d,-cyl(q,.05,R*.80,.03),.04); d=min(d,cyl(p,h*.99,R*.36,.03)); d=min(d,tor(vec3(a-h+.045,p.yz),R*.6,.02));
  vec2 r=vec2(d,c); r=U(r,vec2(cyl(p,h+.02,R*.2,.015),STEEL)); return r; }
float rope(float x,vec2 q,float R,float k){ float d=1e9; for(int i=0;i<3;i++){ float a=x*k+float(i)*2.0944; d=min(d,length(q-vec2(cos(a),sin(a))*R*.5)-R*.54); } return d*.75; }
float coil(vec3 p,float Rc,float R){ float a=atan(p.z,p.x),l=length(p.xz); float d=1e9; for(int j=0;j<2;j++) for(int i=0;i<3;i++){ vec2 q=vec2(l-Rc+float(i)*R*2.05-.06*sin(a*2.+float(i+j)),p.y-R-float(j)*R*1.8); if(j==1&&i==2) continue; d=min(d,rope(a,q,R,10.)); } return d; }
float hexl(vec2 p){ p=abs(p); return max(p.x*.866+p.y*.5,p.y); }
vec2 hexes(vec3 p){ // glowing hexagon tubes on the wall
  vec2 q=p.xy/HS; vec2 s=vec2(1.732,1.); vec2 a=mod(q,s*2.)-s,b=mod(q-s,s*2.)-s; vec2 g=dot(a,a)<dot(b,b)?a:b; float d=abs(hexl(g)-.93)*HS; return vec2(length(vec2(d,p.z))-.05*HS,GLOWW); }
#define HX 34.
#define HY 36.
#define HZ 78.
L li[5]=L[5](L(vec3(0,34.2,-26.),vec3(15.,0,0),vec3(0,0,-42.),CEILE),L(vec3(33.2,29.8,-26.),vec3(0,.35,0),vec3(0,0,-50.),vec3(60,4.6,2.)),L(vec3(-33.2,29.8,-26.),vec3(0,.35,0),vec3(0,0,-50.),vec3(60,4.6,2.)),L(vec3(-15,18,-9.),vec3(1.5,0,1.5),vec3(0,6.,0),KEYL),L(vec3(16,17,-7.),vec3(1.5,0,-1.5),vec3(0,6.,0),KEYR));

float seg2(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
float rbox2(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float coach(vec2 p){ p/=.92; float d=1e9; vec2 b=vec2(.27,.42); vec2 q=p+vec2(1.56,0); float o=abs(rbox2(q,b,.16)); d=min(d,max(o,-max(-q.x+.05,abs(q.y)-.17))); q=p+vec2(.78,0); d=min(d,abs(rbox2(q,b,.16)));
  q=p; d=min(d,min(min(seg2(q,vec2(-.3,-.42),vec2(0,.42)),seg2(q,vec2(.3,-.42),vec2(0,.42))),seg2(q,vec2(-.18,-.13),vec2(.18,-.13)))); q=p-vec2(.78,0); o=abs(rbox2(q,b,.16)); d=min(d,max(o,-max(-q.x+.05,abs(q.y)-.17)));
  q=p-vec2(1.56,0); d=min(d,min(min(seg2(q,vec2(-.27,-.42),vec2(-.27,.42)),seg2(q,vec2(.27,-.42),vec2(.27,.42))),seg2(q,vec2(-.27,0),vec2(.27,0)))); return (d-.085)*.92; }
vec2 man(vec3 p){
  float bb=length(p-vec3(0,9.3,0))-11.; if(bb>1.) return vec2(bb*.9,SKIN);
  vec3 q=vec3(abs(p.x),p.yz); vec2 r;
  // torso
  float t=ell(q-vec3(0,9.7,.05),vec3(1.62,1.25,1.12)); t=smin(t,ell(q-vec3(0,11.4,0),vec3(1.42,1.7,.98)),.7); t=smin(t,ell(q-vec3(0,13.6,-.05),vec3(1.92,2.0,1.22)),.7);
  vec3 l=q-vec3(1.42,13.5,.22); l.xy=rot(-.2)*l.xy; t=smin(t,ell(l,vec3(.78,1.95,.8)),.35);
  t=smin(t,rcone(q,vec3(.25,16.3,.12),vec3(1.95,15.35,.05),.5,.52),.45); t=smin(t,ell(q-vec3(1.0,14.6,.75),vec3(.85,.95,.5)),.35);
  t=smax(t,-(length(vec2(q.x,max(p.z-1.52+.5*smoothstep(14.,15.2,p.y),-9.)))-.24+.4*smoothstep(14.,15.,p.y)),.55);
  t=smin(t,ell(p-vec3(0,15.35,.62),vec3(.95,1.0,.52)),.45);
  float neck=cap(p,vec3(0,15.6,.0),vec3(0,17.1,-.12),.64); 
  // arms
  float de=ell(q-vec3(2.38,14.95,.02),vec3(.8,1.02,.84)); vec3 A=vec3(2.45,15.,.05),E=vec3(3.12,12.1,.18),W=vec3(3.42,9.75,-.45);
  float ar=rcone(q,A,E,.62,.42); ar=smin(ar,ell(q-vec3(2.86,13.55,.34),vec3(.46,1.15,.42)),.2); ar=smin(ar,ell(q-vec3(2.72,13.4,-.28),vec3(.44,1.0,.42)),.2);
  float fo=rcone(q,E,W,.41,.25); vec3 f=q-vec3(3.3,11.35,.02); f.xy=rot(.12)*f.xy; fo=smin(fo,ell(f,vec3(.5,1.05,.5)),.2); 
  float arm=smin(ar,fo,.3); arm=smin(arm,ell(q-E,vec3(.45,.62,.45)),.25); arm=smin(arm,de,.16);
  vec3 h=q-vec3(3.47,9.15,-.55); float ha=box(h,vec3(.2,.42,.38),.18); for(int i=0;i<4;i++){ float z=-.33+.21*float(i); ha=smin(ha,cap(h,vec3(.12,-.2,z),vec3(-.12,-.52,z),.11),.05); } ha=smin(ha,cap(h,vec3(-.1,.2,-.35),vec3(-.24,-.3,-.3),.11),.08); arm=smin(arm,ha,.16);
  float skin=min(smin(t,arm,.22),smin(neck,t,.35));
  // head, a little turned
  vec3 g=p-vec3(0,17.75,-.2); g.xz=rot(.38)*g.xz; float hd=ell(g,vec3(.76,.98,.94)); hd=smin(hd,ell(g-vec3(0,-.45,-.35),vec3(.58,.62,.62)),.3); vec3 e=vec3(abs(g.x)-.78,g.y+.1,g.z-.02); hd=smin(hd,ell(e,vec3(.1,.27,.17)),.06); skin=smin(skin,hd,.22);
  float hair=max(ell(g-vec3(0,.08,.03),vec3(.80,1.0,.985)),-(g.y+.18-.35*smoothstep(.1,-.6,g.z)-.0)); hair=max(hair,-(e.x+1.6)+.0)-.012*noise(g*26.);
  // legs
  vec3 k=vec3(1.18,5.1,-.02); float lg=rcone(q,vec3(.95,9.,.05),k,1.0,.6); lg=smin(lg,ell(q-vec3(1.12,7.2,.35),vec3(.75,1.7,.7)),.3); lg=smin(lg,rcone(q,k,vec3(1.28,1.,.1),.52,.31),.25); lg=smin(lg,ell(q-vec3(1.13,3.75,.36),vec3(.33,1.15,.5)),.16); lg=smin(lg,ell(q-vec3(1.45,3.85,.3),vec3(.3,1.05,.48)),.16);
  float gl=ell(q-vec3(.8,9.25,.62),vec3(.92,1.05,.85)); 
  skin=min(skin,lg); r=vec2(skin,SKIN);
  // clothes: the body, a little thicker, with folds
  float fold=.05*sin(p.y*2.6+p.x*1.7+3.*noise(p*vec3(.9,.5,.9)))+.09*(noise(p*vec3(1.1,.7,1.1)+3.)-.5);
  float shirt=smin(smin(t,min(ar,1e3),.25),de,.25); shirt=smin(shirt,ell(q-vec3(0,10.6,.1),vec3(1.62,1.7,1.12)),.4)-.13+fold*.6; float hem=9.5+.08*sin(p.x*3.); shirt=max(shirt,hem-p.y); shirt=max(shirt,-(length(p-vec3(0,17.0,-.25))-.98)); float al=dot(q-A,normalize(E-A)); shirt=max(shirt,min(al-1.55,3.05-0.*q.x)*step(2.1,q.x)-1e3*step(q.x,2.1)); r=U(r,vec2(shirt*.85,CLOTH));
  float sh=smin(smin(lg,gl,.4),ell(q-vec3(0,9.6,.05),vec3(1.7,1.2,1.15)),.4)-.2+fold; sh=smin(sh,rcone(q,vec3(1.,8.6,.1),vec3(1.2,6.2,.1),1.05,.98),.2); sh=max(sh,max(p.y-10.2,6.1-p.y)); r=U(r,vec2(sh*.85,SHORT));
  
  vec3 s=q-vec3(1.32,.42,-.42); s.xz=rot(.16)*s.xz; float so=smin(box(s,vec3(.48,.38,1.4),.3),cap(s,vec3(0,.2,.7),vec3(0,.75,.75),.42),.25); r=U(r,vec2(so,SHOE)); r=U(r,vec2(box(s+vec3(0,.34,0),vec3(.52,.1,1.46),.08),STEEL+0.)); if(r.y==STEEL) r.y=SHORT+20.;
  r=U(r,vec2(max(rcone(q,k,vec3(1.28,1.,.1),.52,.33)-.05,p.y-2.1),BLACK));
  // dumbbells in both hands
  vec3 u=q-vec3(3.42,8.86,-.55); r=U(r,dumb(u.zyx,RED)); return r; }
vec2 map(vec3 p){
  vec2 r=vec2(p.y,FLOOR); r=U(r,vec2(HX-abs(p.x),WALL)); r=U(r,vec2(p.z+HZ,WALL)); r=U(r,vec2(HY-p.y,CEIL));
#ifdef MAN
  r=U(r,man(p-MAN));
#endif
  // ceiling: a honeycomb of light tubes, and red strips where the walls meet it
  vec3 w=vec3(p.x,p.z+26.,p.y-HY+1.1); vec2 h=hexes(w); h.x=max(h.x,max(abs(w.x)-17.,abs(w.y)-46.)); r=U(r,h);
  vec3 s=vec3(HX-abs(p.x)-.35,p.y-HY+6.,0); r=U(r,vec2(length(s.xy)-.16,GLOWR));
  // left: dumbbell racks. right: squat racks with loaded bars
  if(p.x<0.){ float b=p.x+HX-7.5; if(b>1.) r=U(r,vec2(b-.5,BLACK)); else for(int j=0;j<3;j++){ vec3 q=p-vec3(-HX+3.6-1.15*float(j)+1.2,2.+2.7*float(j),0); q.xy=rot(.3)*q.xy; float i=clamp(round((q.z+30.)/1.95),-22.,18.); q.z-=i*1.95-30.; vec2 d=dumb(q,mod(i+float(j),4.)<.5?RED:STEEL); r=U(r,d); vec3 t=p-vec3(-HX+3.6-1.15*float(j)+1.2,2.+2.7*float(j),-34.); t.xy=rot(.3)*t.xy; t.y+=.95; t.x=abs(t.x)-.9; r=U(r,vec2(box(t,vec3(.3,.09,40.),.03),BLACK)); } }
  else { float b=HX-p.x-15.; if(b>1.) r=U(r,vec2(b-.5,BLACK)); else { float i=clamp(round((p.z+36.)/17.),-2.,2.); vec3 q=p-vec3(HX-8.,0,i*17.-36.); vec3 o=vec3(abs(q.x)-4.6,q.y-11.5,abs(q.z)-3.6); r=U(r,vec2(box(o,vec3(.36,11.5,.36),.05),BLACK)); r=U(r,vec2(box(vec3(o.x,q.y-22.7,q.z),vec3(.36,.36,3.9),.05),RED)); r=U(r,vec2(box(vec3(q.x,q.y-22.7,o.z),vec3(4.9,.36,.36),.05),RED));
      vec3 c=q-vec3(0,13.6,4.2); r=U(r,vec2(cyl(c,8.6,.16,.02),STEEL)); vec3 e=vec3(abs(c.x)-6.3,c.yz); r=U(r,plate(e,2.25,.3,RED)); r=U(r,plate(e-vec3(.62,0,0),2.25,.26,mod(i,2.)<.5?BLUE:YEL)); vec3 n=q-vec3(0,1.9,1.); r=U(r,vec2(box(n-vec3(0,2.4,0),vec3(1.25,.35,5.4),.25),BLACK)); r=U(r,vec2(box(vec3(n.x,n.y,abs(n.z)-4.),vec3(1.1,2.,.25),.05),STEEL)); } }
  return r; }
vec3 env(vec3 d){ return vec3(.002,.0023,.0028); }
float bumpf(float id,vec3 p){ if(id==IRON) return noise(p*42.)*.7+noise(p*90.)*.3; if(id==FLOOR) return noise(p*26.)*.6+noise(p*60.)*.4; if(id==WALL) return fbm(p*3.); if(id==SKIN) return noise(p*30.)*.5+noise(p*60.)*.35; if(id==CLOTH||id==SHORT) return noise(p*vec3(26.,8.,26.)); if(id==HAIR) return noise(p*30.); if(id==ROPE) return noise(p*vec3(60.,60.,60.)); if(id==BLACK||id==RED||id==YEL||id==BLUE||id==GREEN) return noise(p*55.); return 0.; }
M mat(float id,vec3 p){
  if(id==SKIN){ float t=fbm(p*2.2),f=fbm(p*9.); vec3 c=mix(vec3(.27,.112,.058),vec3(.36,.165,.09),t*1.1)*(.9+.2*f); vec3 g=p-MANP-vec3(0,17.75,-.2); g.xz=rot(.38)*g.xz; float ear=smoothstep(.70,.78,abs(g.x))*step(abs(g.y+.1),.32)*step(abs(g.z-.02),.24); float hr=smoothstep(-.42,.12,g.y+.25*g.z*-1.+.12*(noise(p*22.)-.5))*(1.-ear)*step(16.8,p.y-MANP.y); c=mix(c,vec3(.011,.009,.008),hr*.96); return M(c,mix(.36+.18*f,.75,hr),0.,mix(.0014,.012,hr)); }
  if(id==CLOTH){ vec3 q=p-MANP; float w=(q.z>.3)?smoothstep(.012,-.012,coach(q.xy-vec2(0,14.15))):0.; return M(mix(vec3(.016,.017,.019),vec3(.72),w),.78,0.,.002); }
  if(id==SHORT) return M(vec3(.03,.032,.036),.7,0.,.002);
  if(id==SHORT+20.) return M(vec3(.6),.6,0.,0.);
  if(id==HAIR) return M(vec3(.012,.009,.007),.55,0.,.01);
  if(id==SHOE) return M(vec3(.4,.02,.012),.5,0.,.002);
  if(id==CEIL) return M(vec3(.02),.9,0.,0.);
  if(id==STEEL) return M(vec3(.66,.67,.69),.17+.12*fbm(p*5.),1.,0.);
  if(id==BLACK) return M(vec3(.018,.019,.021),.4+.15*fbm(p*4.),0.,.003);
  if(id==RED) return M(vec3(.52,.018,.01),.42+.15*fbm(p*3.),0.,.003);
  if(id==YEL) return M(vec3(.72,.36,.012),.42+.15*fbm(p*3.),0.,.003);
  if(id==BLUE) return M(vec3(.02,.09,.36),.42+.15*fbm(p*3.),0.,.003);
  if(id==GREEN) return M(vec3(.015,.2,.06),.42+.15*fbm(p*3.),0.,.003);
  if(id==FLOOR){ vec3 c=vec3(.02,.021,.023); vec3 k=floor(p*13.); float h=h1(k+.5); vec3 o=fract(p*13.)-.5; float dot1=smoothstep(.42,.3,length(o.xz+.3*(vec2(h1(k+3.),h1(k+9.))-.5))); if(h>.93) c=mix(c,h>.975?vec3(.3,.025,.015):vec3(.16,.17,.18),dot1); float ch=smoothstep(.4,.8,fbm(p*.13+4.))*.012; return M(c+ch,.30+.22*fbm(p*.35),0.,.0035); }
  if(id==WALL) return M(vec3(.05,.053,.057)*(.55+.9*fbm(p*.8)),.8,0.,.03);
  if(id==ROPE){ return M(mix(vec3(.05,.045,.04),vec3(.30,.25,.19),smoothstep(.35,.65,noise(p*14.))),.85,0.,.006); }
  if(id==IRON) return M(vec3(.028,.029,.032),.42+.12*fbm(p*4.),0.,.006);
  if(id==GLOWW) return M(vec3(7.,6.8,6.4),1.,0.,0.); return M(vec3(9.,.7,.3),1.,0.,0.); }
