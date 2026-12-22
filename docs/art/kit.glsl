const float FAR=60.; const bool SHOWL=false; const int NL=4;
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
vec2 room(vec3 p){ vec2 r=vec2(p.y,FLOOR); r=U(r,vec2(p.z-WZ,WALL)); return r; }
#ifdef S_HERO
L li[4]=L[4](L(vec3(-3.5,8,3.),vec3(1.8,0,0),vec3(0,.8,-1.),vec3(13,13.4,14)),L(vec3(7.5,3.,-2.5),vec3(-.6,0,-1.1),vec3(0,2.4,0),vec3(26,3.2,1.6)),L(vec3(-8.,3.,-3.),vec3(-.7,0,1.),vec3(0,2.,0),vec3(7.,8.5,11.)),L(vec3(0,5.5,-6.3),vec3(5.,0,0),vec3(0,.12,.12),vec3(16,14.5,13)));
vec2 map(vec3 p){ vec2 r=room(p);
  vec3 q=p-vec3(-.1,.8,1.2); q.xz=rot(.52)*q.xz; q.yz=rot(.4)*q.yz; r=U(r,dumb(q,RED));
  q=p-vec3(2.75,.8,-.55); q.xz=rot(-.95)*q.xz; r=U(r,dumb(q,RED));
  q=p-vec3(-1.75,0,-1.7); q.xz=rot(.35)*q.xz; r=U(r,kettle(q*.8,YEL)/vec2(.8,1));
  q=p-vec3(1.15,0,-2.75); q.xz=rot(-.3)*q.xz; r=U(r,kettle(q*.66,RED)/vec2(.66,1));
  q=p-vec3(4.9,2.18,-4.2); q.xz=rot(1.18)*q.xz; q.xy=rot(-.2)*q.xy; r=U(r,plate(q,2.25,.32,RED)); 
  q=p-vec3(-4.4,2.18,-4.9); q.xz=rot(-1.3)*q.xz; q.xy=rot(.16)*q.xy; r=U(r,plate(q,2.25,.3,BLUE));
  float c=length(p-vec3(-3.9,.3,.2))-2.; if(c<.5) r=U(r,vec2(coil(p-vec3(-3.9,0,.2),1.45,.17),ROPE)); else r=U(r,vec2(c,ROPE));
  vec3 w=p-vec3(1.2,4.6,WZ+.12); vec2 h=hexes(w); h.x=max(h.x,max(abs(w.x)-6.1,abs(w.y)-3.2)); r=U(r,h); return r; }
#endif
#ifdef S_BAR
L li[4]=L[4](L(vec3(-2,9,4.),vec3(2.2,0,0),vec3(0,.8,-1.2),vec3(13,13.2,13.6)),L(vec3(9.,3.5,-4.),vec3(-.8,0,-1.3),vec3(0,3.,0),vec3(26,3.,1.5)),L(vec3(-9.,4.,-2.),vec3(-.7,0,1.2),vec3(0,2.6,0),vec3(7,8.5,11.)),L(vec3(0,8,-7),vec3(5,0,0),vec3(0,.3,.3),vec3(9,8.5,8)));
vec2 map(vec3 p){ vec2 r=room(p); vec3 q=p-vec3(0,2.25,0); q.xz=rot(.62)*q.xz; 
  float kn=(q.x>-9.&&q.x<-1.9)?.003*sin(q.x*70.+atan(q.y,q.z)*10.)*sin(q.x*70.-atan(q.y,q.z)*10.):0.;
  r=U(r,vec2(max(length(q.yz)-.15,q.x)-kn,STEEL)); r=U(r,vec2(cyl(q-vec3(1.7,0,0),1.9,.25,.04),STEEL)); r=U(r,vec2(cyl(q+vec3(.25,0,0),.13,.42,.05),STEEL));
  r=U(r,plate(q-vec3(.28,0,0),2.25,.36,RED)); r=U(r,plate(q-vec3(1.02,0,0),2.25,.36,RED)); r=U(r,plate(q-vec3(1.52,0,0),1.15,.13,YEL)); 
  r=U(r,vec2(cyl(q-vec3(1.95,0,0),.26,.5,.06),BLACK)); r=U(r,vec2(cap(q-vec3(1.95,0,0),vec3(0,.45,.1),vec3(0,.95,.32),.09),STEEL));
  vec3 g=p-vec3(0,7.2,-5.); g.x=abs(g.x-1.)-3.2; r=U(r,vec2(cap(g,vec3(-2.3,0,0),vec3(2.3,0,0),.09),GLOWW)); return r; }
#endif
#ifdef S_BELLS
L li[4]=L[4](L(vec3(-2.5,8,3.),vec3(1.6,0,0),vec3(0,.7,-1.),vec3(15,15.2,15.8)),L(vec3(6.,3.,-3.),vec3(-.6,0,-1.1),vec3(0,2.4,0),vec3(28,3.4,1.6)),L(vec3(-6.5,3.,-2.),vec3(-.7,0,1.),vec3(0,2.,0),vec3(8.,9.5,12.)),L(vec3(0,6,-5),vec3(4,0,0),vec3(0,.2,.2),vec3(8,7.5,7)));
vec2 map(vec3 p){ vec2 r=room(p); vec3 q=p; q.xz=rot(.32)*q.xz; r=U(r,kettle(q*.86,RED)/vec2(.86,1)); q=p-vec3(2.55,0,-1.6); q.xz=rot(-.25)*q.xz; r=U(r,kettle(q*.94,YEL)/vec2(.94,1)); q=p-vec3(-2.3,0,-1.9); q.xz=rot(.7)*q.xz; r=U(r,kettle(q,BLUE));
  // battle ropes snaking to the camera
  for(int i=0;i<2;i++){ float s=float(i)*2.-1.; float x=p.z; float f=s*(1.9+.12*x)+.62*sin(x*1.15+float(i)*1.7); float df=s*.12+.713*cos(x*1.15+float(i)*1.7); float k=1./sqrt(1.+df*df); vec2 e=vec2((p.x-f)*k,p.y-.21); float b=length(e)-.3; r=U(r,vec2(b>.3?b*.8:max(rope(x/k,e,.21,7.)*.9,-(p.z+4.)),ROPE)); }
  vec3 g=p-vec3(0,5.4,-5.2); r=U(r,vec2(cap(g,vec3(-3.6,0,0),vec3(3.6,0,0),.07),GLOWW)); return r; }
#endif
#ifdef S_RACK
L li[4]=L[4](L(vec3(-2,8,6.),vec3(3.,0,0),vec3(0,.7,-1.),vec3(12,12.2,12.8)),L(vec3(11.,3.,0.),vec3(0,0,-2.),vec3(0,2.4,0),vec3(22,2.8,1.4)),L(vec3(-9,3.,3.),vec3(-.7,0,1.),vec3(0,2.,0),vec3(7.,8.5,11.)),L(vec3(0,7.5,-2),vec3(7,0,0),vec3(0,.2,.2),vec3(7,6.6,6)));
vec2 map(vec3 p){ vec2 r=room(p); 
  for(int j=0;j<3;j++){ float y=1.1+2.15*float(j),z=-1.05*float(j); vec3 q=p-vec3(0,y,z); q.yz=rot(-.3)*q.yz; float i=clamp(round(q.x/1.78),-7.,7.); q.x-=i*1.78; float s=1.05-.05*float(j)-.012*i; vec2 d=dumb(q.zxy/s,mod(i+float(j),3.)<.5?RED:STEEL); d.x*=s*.9; r=U(r,d);
    vec3 t=p-vec3(0,y,z); t.yz=rot(-.3)*t.yz; t.y+=.92; t.z=abs(t.z)-.95; r=U(r,vec2(box(t,vec3(13.4,.07,.26),.03),BLACK)); }
  vec3 u=p; u.x=abs(u.x)-13.6; r=U(r,vec2(box(u-vec3(0,3.2,-1.2),vec3(.16,3.4,.3),.03),RED)); 
  vec3 g=p-vec3(0,8.6,-6.); r=U(r,vec2(cap(g,vec3(-9.,0,0),vec3(9.,0,0),.09),GLOWW)); return r; }
#endif
vec3 env(vec3 d){ return vec3(.003,.0034,.004)*(1.+d.y); }
float bumpf(float id,vec3 p){ if(id==IRON) return noise(p*42.)*.7+noise(p*90.)*.3; if(id==FLOOR) return noise(p*26.)*.6+noise(p*60.)*.4; if(id==WALL) return fbm(p*3.); if(id==ROPE) return noise(p*vec3(60.,60.,60.)); if(id==BLACK||id==RED||id==YEL||id==BLUE||id==GREEN) return noise(p*55.); return 0.; }
M mat(float id,vec3 p){
  if(id==STEEL) return M(vec3(.66,.67,.69),.17+.12*fbm(p*5.),1.,0.);
  if(id==BLACK) return M(vec3(.018,.019,.021),.4+.15*fbm(p*4.),0.,.003);
  if(id==RED) return M(vec3(.52,.018,.01),.42+.15*fbm(p*3.),0.,.003);
  if(id==YEL) return M(vec3(.72,.36,.012),.42+.15*fbm(p*3.),0.,.003);
  if(id==BLUE) return M(vec3(.02,.09,.36),.42+.15*fbm(p*3.),0.,.003);
  if(id==GREEN) return M(vec3(.015,.2,.06),.42+.15*fbm(p*3.),0.,.003);
  if(id==FLOOR){ vec3 c=vec3(.02,.021,.023); vec3 k=floor(p*13.); float h=h1(k+.5); vec3 o=fract(p*13.)-.5; float dot1=smoothstep(.42,.3,length(o.xz+.3*(vec2(h1(k+3.),h1(k+9.))-.5))); if(h>.93) c=mix(c,h>.975?vec3(.3,.025,.015):vec3(.16,.17,.18),dot1); float ch=smoothstep(.5,.75,fbm(p*.9+4.))*.05; return M(c+ch,.36+.35*fbm(p*2.),0.,.0035); }
  if(id==WALL) return M(vec3(.05,.053,.057)*(.55+.9*fbm(p*.8)),.8,0.,.03);
  if(id==ROPE){ return M(mix(vec3(.05,.045,.04),vec3(.30,.25,.19),smoothstep(.35,.65,noise(p*14.))),.85,0.,.006); }
  if(id==IRON) return M(vec3(.028,.029,.032),.42+.12*fbm(p*4.),0.,.006);
  if(id==GLOWW) return M(vec3(7.,6.8,6.4),1.,0.,0.); return M(vec3(9.,.7,.3),1.,0.,0.); }
