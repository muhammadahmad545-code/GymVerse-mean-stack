#version 300 es
precision highp float; precision highp int;
uniform vec2 res; uniform int frame; uniform vec3 camPos, camAt; uniform float fov, aperture, focusD;
layout(location=0) out vec4 outc; layout(location=1) out vec4 outa; layout(location=2) out vec4 outn;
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
#define SKIN 1.
vec2 U(vec2 a,vec2 b){ return a.x<b.x?a:b; }
// a light: centre, half axes u and v, colour
struct L{ vec3 c,u,v,e; };
//SCENE
vec3 nrm(vec3 p,float e){ vec3 n=vec3(0); for(int i=min(frame,0);i<4;i++){ vec3 k=.5773*(2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.); n+=k*map(p+k*e*1.732).x; } return normalize(n); }
float march(vec3 o,vec3 d,float tm,out float id){ float t=.002; id=-1.; for(int i=0;i<170;i++){ vec2 h=map(o+d*t); if(h.x<.0006+.00035*t){ id=h.y; return t; } t+=h.x*.85; if(t>tm) break; } return -1.; }
bool shade(vec3 o,vec3 d,float tm){ float t=.01; for(int i=0;i<90;i++){ float h=map(o+d*t).x; if(h<.0008) return true; t+=max(h*.95,.004); if(t>tm) return false; } return false; }
vec3 cosd(vec3 n){ float a=rnd()*2.*PI,z=rnd()*2.-1.; float r=sqrt(max(0.,1.-z*z)); return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999); }
float hitL(int i,vec3 o,vec3 d){ vec3 n=cross(li[i].u,li[i].v); float dn=dot(d,n); if(abs(dn)<1e-5) return -1.; float t=dot(li[i].c-o,n)/dn; if(t<.001) return -1.; vec3 q=o+d*t-li[i].c; if(abs(dot(q,li[i].u))>dot(li[i].u,li[i].u)||abs(dot(q,li[i].v))>dot(li[i].v,li[i].v)) return -1.; return t; }
vec3 fA,fN;
float ggx(float nh,float a){ float a2=a*a,k=nh*nh*(a2-1.)+1.; return a2/(PI*k*k); }
float smithV(float nl,float nv,float a){ float a2=a*a; return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5); }
vec3 trace(vec3 o,vec3 d){
  vec3 T=vec3(1),C=vec3(0); bool spec=true; float pb=0.; fA=vec3(1); fN=vec3(0);
  for(int b=0;b<4;b++){
    float id; float t=march(o,d,FAR,id);
    if(b>0){ float tl=1e9; int k=-1; for(int i=0;i<NL;i++){ float q=hitL(i,o,d); if(q>0.&&q<tl){ tl=q; k=i; } }
      if(k>=0&&(t<0.||tl<t)){ vec3 cr=cross(li[k].u,li[k].v); float ar=4.*length(cr); float pl=tl*tl/(abs(dot(normalize(cr),d))*ar*float(NL)+1e-6); C+=min(T*li[k].e*pb/(pb+pl),vec3(8.)); break; } }
    if(t<0.){ C+=T*env(d); break; }
    vec3 p=o+d*t; M m=mat(id,p); 
#ifdef SKINNY
 bool skin=id==SKIN;
#else
 const bool skin=false;
#endif
 vec3 g=nrm(p,.0012+.0004*t),n=g;
    if(id>90.){ if(spec) C+=T*(b==0?min(m.a,vec3(1.7)):min(m.a,vec3(4.))); break; }
    if(m.bump>0.){ float e=.004; float f0=bumpf(id,p); n=normalize(n-m.bump*(vec3(bumpf(id,p+vec3(e,0,0)),bumpf(id,p+vec3(0,e,0)),bumpf(id,p+vec3(0,0,e)))-f0)/e); }
    vec3 V=-d; if(dot(n,V)<.02) n=normalize(n+(.02-dot(n,V))*V*1.02);
    if(b==0){ fA=m.metal>.5?vec3(1):m.a; fN=n; }
    float nv=max(dot(n,V),.02),al=max(m.rough*m.rough,.012); vec3 F0=m.metal>.5?m.a:vec3(skin?.028:.04); float F1=F0.x+(1.-F0.x)*pow(1.-nv,5.);
    float ps=m.metal>.5?1.:clamp(F1*4.,.3,.75);
    // light, sampled directly; full surface, weighted against the bounce below
    { int i=int(rnd()*float(NL)); vec3 q=li[i].c+li[i].u*(rnd()*2.-1.)+li[i].v*(rnd()*2.-1.); vec3 w=q-p; float D=length(w); w/=D; vec3 cr=cross(li[i].u,li[i].v); float ar=4.*length(cr); float pl=D*D/(abs(dot(normalize(cr),w))*ar*float(NL)+1e-6);
      float nl=dot(n,w); vec3 df=vec3(max(nl,0.));
      if(skin){ // light spreads under skin: red furthest, blue hardly
        vec3 n1=g,n2=g; for(int s=min(frame,0);s<2;s++){ vec3 x=nrm(p,s==0?.07:.03); if(s==0) n1=x; else n2=x; } df=vec3(max(dot(n1,w)+.22,0.)/1.22,max(dot(n2,w)+.07,0.)/1.07,max(mix(nl,dot(n2,w),.5),0.)); }
      if(max(df.x,df.z)>0.&&dot(g,w)>(skin?-.2:0.)&&!shade(p+g*(skin?.02:.004),w,D-.02)){
        nl=max(nl,0.); vec3 h=normalize(w+V); float nh=max(dot(n,h),0.),vh=max(dot(V,h),0.); vec3 F=F0+(1.-F0)*pow(1.-vh,5.); float Dg=ggx(nh,al);
        vec3 f=F*Dg*smithV(max(nl,1e-4),nv,al)*nl+(m.metal>.5?vec3(0):m.a/PI*(1.-F.x)*df); float pw=ps*Dg*nh/(4.*vh+1e-4)+(1.-ps)*max(nl,.05)/PI;
        C+=min(T*f*li[i].e/pl*pl/(pl+pw),vec3(8.)); } }
    vec3 w; if(rnd()<ps){ float u=rnd(); float ct=sqrt((1.-u)/(1.+(al*al-1.)*u)),st=sqrt(max(0.,1.-ct*ct)),ph=2.*PI*rnd(); vec3 up=abs(n.y)<.99?vec3(0,1,0):vec3(1,0,0),tx=normalize(cross(up,n)),ty=cross(n,tx); vec3 h=normalize(tx*st*cos(ph)+ty*st*sin(ph)+n*ct); w=reflect(d,h); spec=true; } else { w=cosd(n); spec=false; }
    float nl=dot(n,w); if(nl<=.001||dot(g,w)<=0.) break; vec3 h=normalize(w+V); float nh=max(dot(n,h),0.),vh=max(dot(V,h),0.); vec3 F=F0+(1.-F0)*pow(1.-vh,5.); float Dg=ggx(nh,al);
    pb=ps*Dg*nh/(4.*vh+1e-4)+(1.-ps)*nl/PI; T*=(F*Dg*smithV(nl,nv,al)+(m.metal>.5?vec3(0):m.a/PI*(1.-F.x)))*nl/max(pb,1e-5);
    d=w; o=p+g*.004; if(b>1){ float q=clamp(max(T.x,max(T.y,T.z)),.05,1.); if(rnd()>q) break; T/=q; }
  }
  return min(C,vec3(12.));
}
void main(){
  sd=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(frame)*26699u+1u; rnd();
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5*res)/res.y; vec3 f=normalize(camAt-camPos),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 d=normalize(f*fov+r*uv.x+u*uv.y); vec3 fp=camPos+d*focusD/dot(d,f); float a=rnd()*2.*PI,q=sqrt(rnd())*aperture; vec3 o=camPos+(r*cos(a)+u*sin(a))*q;
  vec3 c=trace(o,normalize(fp-o)); if(any(isnan(c))||any(isinf(c))) c=vec3(0); float l=dot(c,vec3(.3,.6,.1)); outc=vec4(c,1.); outa=vec4(fA,l*l); outn=vec4(fN,0.);
}
