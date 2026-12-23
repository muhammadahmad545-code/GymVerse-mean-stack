#version 300 es
precision highp float; uniform vec2 res; uniform vec4 cam; uniform float yaw; out vec4 o;
float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
float rcone(vec3 p,vec3 a,vec3 b,float r1,float r2){ vec3 q=p-a,d=b-a; float t=clamp(dot(q,d)/dot(d,d),0.,1.); return (length(q-d*t)-mix(r1,r2,t))*.96; }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
// a muscle: an ellipsoid stretched from a to b
float mus(vec3 p,vec3 a,vec3 b,float w,float t){ vec3 d=b-a; float L=length(d); vec3 y=d/L,x=normalize(cross(y,vec3(0,0,1))),z=cross(x,y); vec3 q=p-(a+b)*.5; return ell(vec3(dot(q,x),dot(q,y),dot(q,z)),vec3(w,L*.5,t)); }
float shad(vec3 p,vec3 l);
//SCENE
vec3 nrm(vec3 p){ vec2 k=vec2(1,-1); float e=.012; return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e)); }
float shad(vec3 p,vec3 l){ float t=.06,s=1.; for(int i=0;i<60;i++){ float h=map(p+l*t); s=min(s,9.*h/t); t+=clamp(h,.03,.4); if(s<.0||t>9.) break; } return clamp(s,0.,1.); }
void main(){ vec2 uv=(gl_FragCoord.xy-.5*res)/res.y; vec3 f=vec3(0,0,-1),r=vec3(1,0,0); f.xz=rot(yaw)*f.xz; r.xz=rot(yaw)*r.xz;
  vec3 O=vec3(0,cam.y,0)+r*(cam.x+uv.x*cam.z)+vec3(0,uv.y*cam.z,0)-f*20.; float t=0.; bool hit=false; for(int i=0;i<260;i++){ float h=map(O+f*t); if(h<.0015){ hit=true; break; } t+=h*.8; if(t>40.) break; }
  if(!hit){ o=vec4(0,0,0,1); return; } vec3 p=O+f*t,n=nrm(p),V=-f,u=vec3(0,1,0);
  o=vec4(ink(p,n,V,r),1.,0,1); }
