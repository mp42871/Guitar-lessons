#include <math.h>
#include <stdlib.h>
#include <stdint.h>
void raster(int nt,const float*uv,int W,int H,int*tri,float*bar){
 for(int t=0;t<nt;t++){const float*p=uv+6*t;float x0=p[0]*W,y0=p[1]*H,x1=p[2]*W,y1=p[3]*H,x2=p[4]*W,y2=p[5]*H;
  float d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(d)<1e-9)continue;
  int a=floorf(fminf(x0,fminf(x1,x2))-1),b=ceilf(fmaxf(x0,fmaxf(x1,x2))+1),c=floorf(fminf(y0,fminf(y1,y2))-1),e=ceilf(fmaxf(y0,fmaxf(y1,y2))+1);
  if(a<0)a=0;if(c<0)c=0;if(b>W)b=W;if(e>H)e=H;
  for(int y=c;y<e;y++)for(int x=a;x<b;x++){float px=x+.5f,py=y+.5f;float w1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d,w2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d,w0=1-w1-w2;
   if(w0>=-1e-4f&&w1>=-1e-4f&&w2>=-1e-4f){long i=(long)y*W+x;tri[i]=t;bar[3*i]=w0;bar[3*i+1]=w1;bar[3*i+2]=w2;}}}}
static inline uint32_t hs(int x,int y,int z,uint32_t s){uint32_t h=s*374761393u+(uint32_t)x*668265263u+(uint32_t)y*2147483647u+(uint32_t)z*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;return h^(h>>13);}
static inline float gr(uint32_t h,float x,float y,float z){h&=15;float u=h<8?x:y,v=h<4?y:(h==12||h==14?x:z);return((h&1)?-u:u)+((h&2)?-v:v);}
static float pn(float x,float y,float z,uint32_t s){int X=floorf(x),Y=floorf(y),Z=floorf(z);x-=X;y-=Y;z-=Z;float u=x*x*x*(x*(x*6-15)+10),v=y*y*y*(y*(y*6-15)+10),w=z*z*z*(z*(z*6-15)+10);
#define G(i,j,k) gr(hs(X+i,Y+j,Z+k,s),x-i,y-j,z-k)
#define L(a,b,t) ((a)+(t)*((b)-(a)))
 return L(L(L(G(0,0,0),G(1,0,0),u),L(G(0,1,0),G(1,1,0),u),v),L(L(G(0,0,1),G(1,0,1),u),L(G(0,1,1),G(1,1,1),u),v),w);}
void fbm(long n,const float*p,float f,int o,int s,float*r){
#pragma omp parallel for schedule(static)
 for(long i=0;i<n;i++){float a=1,q=f,v=0;for(int k=0;k<o;k++){v+=a*pn(p[3*i]*q,p[3*i+1]*q,p[3*i+2]*q,s+k);a*=.5f;q*=2.03f;}r[i]=v;}}
void worley(long n,const float*p,int s,float*F1,float*F2,float*id){
#pragma omp parallel for schedule(static)
 for(long i=0;i<n;i++){float x=p[3*i],y=p[3*i+1],z=p[3*i+2];int X=floorf(x),Y=floorf(y),Z=floorf(z);float a=9,b=9;uint32_t m=0;
  for(int c=-1;c<2;c++)for(int d=-1;d<2;d++)for(int e=-1;e<2;e++){uint32_t h=hs(X+c,Y+d,Z+e,s);float dx=X+c+(h&1023)/1023.f-x,dy=Y+d+((h>>10)&1023)/1023.f-y,dz=Z+e+((h>>20)&1023)/1023.f-z,q=dx*dx+dy*dy+dz*dz;
   if(q<a){b=a;a=q;m=h;}else if(q<b)b=q;}
  F1[i]=sqrtf(a);F2[i]=sqrtf(b);id[i]=(hs(m,1,2,3)&65535)/65535.f;}}
