// @ts-nocheck — modulo portato dalla versione a file unico: i tipi verranno aggiunti un po' alla volta
// Funzioni di utilità condivise
export const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const pick=a=>a[Math.floor(Math.random()*a.length)];
export const fmt=n=>{n=Math.floor(n);return n>=10000?(n/1000).toFixed(1)+'k':String(n)};
export const fmtT=s=>{s=Math.ceil(s);if(s<60)return s+'s';const m=Math.floor(s/60);return m<60?m+'m '+(s%60)+'s':Math.floor(m/60)+'h '+(m%60)+'m'};
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const D4=[[1,0],[-1,0],[0,1],[0,-1]];
export const D8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
export const shadeCache={};
export function shade(hex,f){const k=hex+f;if(shadeCache[k])return shadeCache[k];let r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
 if(f<0){r*=1+f;g*=1+f;b*=1+f}else{r+=(255-r)*f;g+=(255-g)*f;b+=(255-b)*f}
 return shadeCache[k]=`rgb(${r|0},${g|0},${b|0})`}

export const hexRgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
export function mix(a,b,t){const A=hexRgb(a),B=hexRgb(b);return `rgb(${A[0]+(B[0]-A[0])*t|0},${A[1]+(B[1]-A[1])*t|0},${A[2]+(B[2]-A[2])*t|0})`}
export const hash=(x,y,k=0)=>{const s=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return s-Math.floor(s)};
export function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
 const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy}

