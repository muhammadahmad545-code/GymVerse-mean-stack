#version 300 es
precision highp float; precision highp int;
uniform vec2 res; uniform int frame; uniform vec3 camPos, camAt; uniform float fov, aperture, focusD;
out vec4 outc;
#define PI 3.14159265
uint sd; float rnd(){ sd=sd*747796405u+2891336453u; uint w=((sd>>((sd>>28)+4u))^sd)*277803737u; w=(w>>22)^w; return float(w)/4294967296.; }
float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.5+noise(p*2.1+7.)*.25+noise(p*4.3+3.)*.125+noise(p*8.7)*.0625; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
float rcone(vec3 p,vec3 a,vec3 b,float r1,float r2){ vec3 q=p-a,d=b-a; float t=clamp(dot(q,d)/dot(d,d),0.,1.); return (length(q-d*t)-mix(r1,r2,t))*.96; }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
/* cylinder along x: half length h, radius R, edge rounding r */
float cyl(vec3 p,float h,float R,float r){ vec2 d=abs(vec2(length(p.yz),p.x))-vec2(R,h)+r; return min(max(d.x,d.y),0.)+length(max(d,0.))-r; }
float tor(vec3 p,float R,float r){ return length(vec2(length(p.yz)-R,p.x))-r; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
struct M{ vec3 a; float rough; float metal; float bump; };
vec2 U(vec2 a,vec2 b){ return a.x<b.x?a:b; }
// a light: centre, half axes u and v, colour
struct L{ vec3 c,u,v,e; };
//SCENE
vec3 nrm(vec3 p,float e){ vec2 k=vec2(1,-1); return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x); }
float march(vec3 o,vec3 d,float tm,out float id){ float t=.002; id=-1.; for(int i=0;i<170;i++){ vec2 h=map(o+d*t); if(h.x<.0006+.00035*t){ id=h.y; return t; } t+=h.x*.85; if(t>tm) break; } return -1.; }
bool shade(vec3 o,vec3 d,float tm){ float t=.01; for(int i=0;i<90;i++){ float h=map(o+d*t).x; if(h<.0008) return true; t+=max(h*.95,.004); if(t>tm) return false; } return false; }
vec3 cosd(vec3 n){ float a=rnd()*2.*PI,z=rnd()*2.-1.; float r=sqrt(max(0.,1.-z*z)); return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999); }
float hitL(int i,vec3 o,vec3 d){ vec3 n=cross(li[i].u,li[i].v); float dn=dot(d,n); if(abs(dn)<1e-5) return -1.; float t=dot(li[i].c-o,n)/dn; if(t<.001) return -1.; vec3 q=o+d*t-li[i].c; if(abs(dot(q,li[i].u))>dot(li[i].u,li[i].u)||abs(dot(q,li[i].v))>dot(li[i].v,li[i].v)) return -1.; return t; }
vec3 trace(vec3 o,vec3 d){
  vec3 T=vec3(1),C=vec3(0); bool spec=true;
  for(int b=0;b<5;b++){
    float id; float t=march(o,d,FAR,id); 
    float tl=1e9; int k=-1; if(spec&&(b>0||SHOWL)) for(int i=0;i<NL;i++){ float q=hitL(i,o,d); if(q>0.&&q<tl){ tl=q; k=i; } }
    if(k>=0&&(t<0.||tl<t)){ C+=T*li[k].e; break; }
    if(t<0.){ C+=T*env(d); break; }
    vec3 p=o+d*t; M m=mat(id,p); vec3 n=nrm(p,.0012+.0004*t);
    if(m.bump>0.){ float e=.004; float f0=bumpf(id,p); n=normalize(n-m.bump*(vec3(bumpf(id,p+vec3(e,0,0)),bumpf(id,p+vec3(0,e,0)),bumpf(id,p+vec3(0,0,e)))-f0)/e); }
    if(id>90.){ if(spec) C+=T*(b==0?m.a:min(m.a,vec3(4.))); break; }
    if(dot(n,d)>0.) n=normalize(n-1.05*dot(n,d)*d);
    float fr=.04+.96*pow(1.-max(dot(n,-d),0.),5.)*(1.-m.rough*.7); float ps=m.metal>.5?1.:clamp(fr,.3,.9);
    if(rnd()<ps){ // reflect off a GGX facet
      float u=rnd(),a=m.rough*m.rough; float ct=sqrt((1.-u)/(1.+(a*a-1.)*u)),st=sqrt(max(0.,1.-ct*ct)),ph=2.*PI*rnd();
      vec3 up=abs(n.y)<.99?vec3(0,1,0):vec3(1,0,0),tx=normalize(cross(up,n)),ty=cross(n,tx); vec3 h=normalize(tx*st*cos(ph)+ty*st*sin(ph)+n*ct);
      vec3 r=reflect(d,h); if(dot(r,n)<=0.) break; T*=m.metal>.5?mix(m.a,vec3(1),pow(1.-max(dot(h,-d),0.),5.)):vec3(fr/ps); d=r; spec=true;
    } else {
      T*=m.a*(1.-fr)/(1.-ps);
      int i=int(rnd()*float(NL)); vec3 q=li[i].c+li[i].u*(rnd()*2.-1.)+li[i].v*(rnd()*2.-1.); vec3 w=q-p; float D=length(w); w/=D; vec3 ln=cross(li[i].u,li[i].v); float ar=4.*length(ln); ln=normalize(ln);
      float g=max(dot(n,w),0.)*abs(dot(ln,w)); if(g>0.&&!shade(p+n*.004,w,D-.02)) C+=T*li[i].e*g*ar*float(NL)/(D*D*PI);
      d=cosd(n); spec=false;
    }
    o=p+n*.004; if(b>1){ float q=clamp(max(T.x,max(T.y,T.z)),.05,1.); if(rnd()>q) break; T/=q; }
  }
  return min(C,vec3(7.));
}
void main(){
  sd=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(frame)*26699u+1u; rnd();
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5*res)/res.y; vec3 f=normalize(camAt-camPos),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 d=normalize(f*fov+r*uv.x+u*uv.y); vec3 fp=camPos+d*focusD/dot(d,f); float a=rnd()*2.*PI,q=sqrt(rnd())*aperture; vec3 o=camPos+(r*cos(a)+u*sin(a))*q;
  outc=vec4(trace(o,normalize(fp-o)),1.);
}
