// @ts-nocheck — modulo portato dalla versione a file unico: i tipi verranno aggiunti un po' alla volta
// Arte del gioco: disegni su canvas 2D che diventano texture per PixiJS (edifici, natura, persone, terreno)
import { N,TW,TH,T,BD,JOBS } from '../game/data';
import * as PNG from './png';
import { clamp,shade,hash,vn,mix } from '../game/util';
import { S,occ,pal,tile,inMap,bAt,tLvl } from '../game/engine';
let ctx=null,time=0,lights=[];
const setTime=t=>{time=t};
const S2=(x,y)=>[(x-y)*TW/2,(x+y)*TH/2];
const P=(x,y,z=0)=>{const s=S2(x,y);s[1]-=z;return s};
const OL='rgba(45,28,12,.55)';
function mk(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
let srand=1;const sr=()=>{srand=(srand*16807)%2147483647;return srand/2147483647};

// ---------- primitive ----------
function poly(pts,fill,stroke,lw=1){ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function clipPoly(pts){ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.clip()}
function bb(pts){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])}return [x0,y0,x1,y1]}
function rows(pts,slope,step,col,lw,jstep,stag=true){ctx.save();clipPoly(pts);const [x0,y0,x1,y1]=bb(pts);ctx.strokeStyle=col;ctx.lineWidth=lw;const span=Math.abs(slope)*(x1-x0);let r=0;
 for(let k=y0-span-step;k<y1+step;k+=step,r++){ctx.beginPath();ctx.moveTo(x0,k);ctx.lineTo(x1,k+slope*(x1-x0));ctx.stroke();
  if(jstep){ctx.beginPath();for(let x=x0+((r%2&&stag)?jstep/2:0);x<x1;x+=jstep){const y=k+slope*(x-x0);ctx.moveTo(x,y);ctx.lineTo(x,y+step)}ctx.stroke()}}
 ctx.restore()}
function texF(pts,slope,kind){
 if(kind==='stone'){rows(pts,slope,4.2,'rgba(70,52,30,.38)',.6,7.5);ctx.save();clipPoly(pts);const [x0,y0,x1,y1]=bb(pts);for(let i=0;i<(x1-x0)*(y1-y0)/40;i++){ctx.fillStyle=sr()<.5?'rgba(255,250,230,.13)':'rgba(60,40,20,.10)';const x=x0+sr()*(x1-x0),y=y0+sr()*(y1-y0);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+6,y+slope*6);ctx.lineTo(x+6,y+slope*6+3.6);ctx.lineTo(x,y+3.6);ctx.fill()}ctx.restore()}
 else if(kind==='brick')rows(pts,slope,2.8,'rgba(255,230,200,.35)',.5,5);
 else if(kind==='wood'){ctx.save();clipPoly(pts);const [x0,y0,x1,y1]=bb(pts);ctx.lineWidth=.7;for(let x=x0;x<x1;x+=3.2){ctx.strokeStyle=sr()<.5?'rgba(50,25,8,.35)':'rgba(255,220,170,.12)';ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y1);ctx.stroke()}ctx.restore()}
 else if(kind==='plaster'){ctx.save();clipPoly(pts);const [x0,y0,x1,y1]=bb(pts);for(let i=0;i<(x1-x0)*(y1-y0)/25;i++){ctx.fillStyle='rgba(120,90,50,.12)';ctx.fillRect(x0+sr()*(x1-x0),y0+sr()*(y1-y0),1,1)}const g=ctx.createLinearGradient(0,y1-6,0,y1);g.addColorStop(0,'rgba(80,60,30,0)');g.addColorStop(1,'rgba(80,60,30,.22)');ctx.fillStyle=g;ctx.fillRect(x0,y0,x1-x0,y1-y0);ctx.restore()}
 else if(kind==='log'){rows(pts,slope,3,'rgba(40,20,5,.5)',.9,0)}
}
function roofTex(pts,slope,kind){
 if(kind==='tile'){rows(pts,slope,3,'rgba(95,28,12,.5)',.8,3.4);rows(pts.map(p=>[p[0],p[1]+1]),slope,3,'rgba(255,190,150,.18)',.6,0)}
 else if(kind==='slate'){rows(pts,slope,2.6,'rgba(15,25,55,.5)',.7,3)}
 else if(kind==='shingle'){rows(pts,slope,3.2,'rgba(40,20,5,.5)',.8,5)}
 else if(kind==='thatch'){ctx.save();clipPoly(pts);const [x0,y0,x1,y1]=bb(pts);ctx.lineWidth=.8;for(let i=0;i<(x1-x0)*(y1-y0)/7;i++){const x=x0+sr()*(x1-x0),y=y0+sr()*(y1-y0);ctx.strokeStyle=sr()<.5?'rgba(110,70,15,.55)':'rgba(255,235,160,.45)';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(sr()-.5)*1.5,y+3+sr()*2);ctx.stroke()}ctx.restore();rows(pts,slope,5,'rgba(110,70,15,.35)',.7,0)}
}
function edge(a,b,col=OL,lw=.7){ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke()}
function box(x,y,w,d,h,col,z=0,top,tex){
 const A2=P(x,y,z+h),B=P(x+w,y,z),C=P(x+w,y+d,z),Dd=P(x,y+d,z),B2=P(x+w,y,z+h),C2=P(x+w,y+d,z+h),D2=P(x,y+d,z+h);
 const L=[Dd,C,C2,D2],R=[C,B,B2,C2];poly(L,shade(col,0));poly(R,shade(col,-.27));
 if(tex){texF(L,.5,tex);texF(R,-.5,tex)}
 if(top!==false)poly([A2,B2,C2,D2],top||shade(col,.14));
 edge(D2,C2);edge(C2,B2);edge(C2,C);edge(Dd,D2,'rgba(45,28,12,.3)');edge(B,B2,'rgba(45,28,12,.3)')}
function gable(x,y,w,d,z,rh,col,tex,endCol){const m=y+d/2,R1=P(x,m,z+rh),R2=P(x+w,m,z+rh),A=P(x,y,z),B=P(x+w,y,z),C=P(x+w,y+d,z),Dd=P(x,y+d,z);
 poly([A,B,R2,R1],shade(col,-.18));const F=[Dd,C,R2,R1];poly(F,shade(col,.04));if(tex)roofTex(F,.5,tex);
 const E=[B,C,R2];poly(E,shade(endCol||col,-.3));if(endCol)texF(E,-.5,'wood');
 edge(R1,R2,'rgba(40,15,5,.7)',1.2);edge(Dd,C,'rgba(40,15,5,.6)',1);edge(C,R2);edge(B,R2)}
function gableY(x,y,w,d,z,rh,col,tex,endCol){const m=x+w/2,R1=P(m,y,z+rh),R2=P(m,y+d,z+rh),A=P(x,y,z),B=P(x+w,y,z),C=P(x+w,y+d,z),Dd=P(x,y+d,z);
 const Bk=[A,Dd,R2,R1];poly(Bk,shade(col,.06));if(tex)roofTex(Bk,-.5,tex);const F=[B,C,R2,R1];poly(F,shade(col,-.22));if(tex)roofTex(F,-.5,tex);
 const E=[Dd,C,R2];poly(E,shade(endCol||col,-.05));if(endCol)texF(E,.5,'wood');
 edge(R1,R2,'rgba(40,15,5,.7)',1.2);edge(B,C,'rgba(40,15,5,.6)',1);edge(Dd,R2);edge(C,R2)}
function pyr(x,y,w,d,z,rh,col,tex){const ap=P(x+w/2,y+d/2,z+rh),B=P(x+w,y,z),C=P(x+w,y+d,z),Dd=P(x,y+d,z);const L=[Dd,C,ap],R=[C,B,ap];poly(L,shade(col,.02));poly(R,shade(col,-.28));if(tex){roofTex(L,.5,tex);roofTex(R,-.5,tex)}edge(C,ap);edge(Dd,C,'rgba(40,15,5,.6)',1);edge(C,B,'rgba(40,15,5,.6)',1)}
function face(x,y,w,d,side,t0,t1,h0,h1,col,z=0){let a,b;if(side==='L'){a=[x,y+d];b=[x+w,y+d]}else{a=[x+w,y+d];b=[x+w,y]}
 const lp=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];const p0=lp(t0),p1=lp(t1);poly([P(p0[0],p0[1],z+h0),P(p1[0],p1[1],z+h0),P(p1[0],p1[1],z+h1),P(p0[0],p0[1],z+h1)],col)}
function fline(x,y,w,d,side,t0,h0,t1,h1,z,col,lw){let a,b;if(side==='L'){a=[x,y+d];b=[x+w,y+d]}else{a=[x+w,y+d];b=[x+w,y]}const lp=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];const p0=lp(t0),p1=lp(t1);edge(P(p0[0],p0[1],z+h0),P(p1[0],p1[1],z+h1),col,lw)}
function timber(x,y,w,d,z,h,side,n=2){const c='#4a2c14';for(let i=0;i<=n;i++)fline(x,y,w,d,side,i/n,0,i/n,h,z,c,1.6);fline(x,y,w,d,side,0,h,1,h,z,c,1.6);fline(x,y,w,d,side,0,h*.5,1,h*.5,z,c,1.3);fline(x,y,w,d,side,0,0,1/n,h*.5,z,c,1);fline(x,y,w,d,side,1,0,1-1/n,h*.5,z,c,1)}
let LIT=false;
function win(x,y,w,d,side,t,h,z=0,ww=.08,wh=6){face(x,y,w,d,side,t-ww-.02,t+ww+.02,h-1,h+wh+1,'#5a3a1e',z);face(x,y,w,d,side,t-ww,t+ww,h,h+wh,LIT?'#ffd877':'#2f3446',z);if(!LIT)face(x,y,w,d,side,t-ww,t,h+wh*.5,h+wh,'rgba(160,190,220,.35)',z);
 face(x,y,w,d,side,t-ww-.06,t-ww-.015,h,h+wh,'#6a8a3a',z);face(x,y,w,d,side,t+ww+.015,t+ww+.06,h,h+wh,'#6a8a3a',z);
 if(LIT){const s=side==='L'?P(x+w*t,y+d,z+h+wh/2):P(x+w,y+d-d*t,z+h+wh/2);lights.push(s)}}
function door(x,y,w,d,t=.5,hh=9,z=0,side='L',ww=.1){face(x,y,w,d,side,t-ww-.03,t+ww+.03,0,hh+1.5,'#5a3a1e',z);face(x,y,w,d,side,t-ww,t+ww,0,hh,'#6e4424',z);fline(x,y,w,d,side,t,0,t,hh,z,'rgba(30,15,5,.6)',.7)}
function shadowF(x,y,w,d,h){const B=P(x+w,y),C=P(x+w,y+d),Dd=P(x,y+d),A=P(x,y),k=Math.min(h,60);poly([A,B,[B[0]+k*.85,B[1]+k*.2],[C[0]+k*.85,C[1]+k*.2],C,Dd],'rgba(30,45,15,.26)')}
const ER=45.25,ERy=22.6;
function cyl(cx,cy,r,z,h,col,tex){const c=P(cx,cy,z),rx=r*ER,ry=r*ERy,top=c[1]-h;
 const g=ctx.createLinearGradient(c[0]-rx,0,c[0]+rx,0);g.addColorStop(0,shade(col,-.05));g.addColorStop(.35,shade(col,.12));g.addColorStop(.75,shade(col,-.2));g.addColorStop(1,shade(col,-.38));
 ctx.beginPath();ctx.moveTo(c[0]-rx,top);ctx.lineTo(c[0]-rx,c[1]);ctx.ellipse(c[0],c[1],rx,ry,0,Math.PI,0,true);ctx.lineTo(c[0]+rx,top);ctx.closePath();ctx.fillStyle=g;ctx.fill();
 if(tex){ctx.save();ctx.clip();ctx.strokeStyle='rgba(60,45,25,.4)';ctx.lineWidth=.6;let r2=0;for(let k=0;k<h+ry;k+=4.2,r2++){ctx.beginPath();ctx.ellipse(c[0],c[1]-k,rx,ry,0,0,Math.PI);ctx.stroke();ctx.beginPath();for(let a=(r2%2?.15:0)+.08;a<Math.PI;a+=.32){const x=c[0]+Math.cos(a)*rx,y=c[1]-k+Math.sin(a)*ry;ctx.moveTo(x,y);ctx.lineTo(x,y-4.2)}ctx.stroke()}ctx.restore()}
 ctx.strokeStyle=OL;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(c[0]-rx,top);ctx.lineTo(c[0]-rx,c[1]);ctx.ellipse(c[0],c[1],rx,ry,0,Math.PI,0,true);ctx.lineTo(c[0]+rx,top);ctx.stroke();
 ctx.fillStyle=shade(col,.15);ctx.beginPath();ctx.ellipse(c[0],top,rx,ry,0,0,7);ctx.fill();ctx.stroke();return [c[0],top,rx,ry]}
function crenCyl(cx,cy,r,z,col){const c=P(cx,cy,z),rx=r*ER,ry=r*ERy;ctx.fillStyle=shade(col,-.25);ctx.beginPath();ctx.ellipse(c[0],c[1],rx*.8,ry*.8,0,0,7);ctx.fill();
 for(const a0 of [Math.PI,0])for(let a=a0+.2;a<a0+Math.PI;a+=.42){const x=c[0]+Math.cos(a)*rx,y=c[1]+Math.sin(a)*ry;ctx.fillStyle=shade(col,Math.cos(a)>.3?-.25:.05);ctx.fillRect(x-2,y-4,4,4.5);ctx.strokeStyle=OL;ctx.lineWidth=.5;ctx.strokeRect(x-2,y-4,4,4.5)}}
function cone(cx,cy,r,z,h,col,tex='slate'){const c=P(cx,cy,z),rx=r*ER*1.12,ry=r*ERy*1.12,ap=[c[0],c[1]-h];
 const g=ctx.createLinearGradient(c[0]-rx,0,c[0]+rx,0);g.addColorStop(0,shade(col,-.02));g.addColorStop(.35,shade(col,.18));g.addColorStop(1,shade(col,-.42));
 ctx.beginPath();ctx.moveTo(c[0]-rx,c[1]);ctx.lineTo(ap[0],ap[1]);ctx.lineTo(c[0]+rx,c[1]);ctx.ellipse(c[0],c[1],rx,ry,0,0,Math.PI);ctx.closePath();ctx.fillStyle=g;ctx.fill();
 ctx.save();ctx.clip();ctx.strokeStyle=tex==='slate'?'rgba(10,20,50,.35)':'rgba(90,25,10,.4)';ctx.lineWidth=.6;for(let a=.1;a<Math.PI;a+=.28){ctx.beginPath();ctx.moveTo(ap[0],ap[1]);ctx.lineTo(c[0]+Math.cos(a)*rx,c[1]+Math.sin(a)*ry);ctx.stroke()}
 for(let k=.15;k<1;k+=.14){ctx.beginPath();ctx.ellipse(c[0],ap[1]+(c[1]-ap[1])*k,rx*k,ry*k,0,0,Math.PI);ctx.stroke()}ctx.restore();
 ctx.strokeStyle=OL;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(c[0]-rx,c[1]);ctx.lineTo(ap[0],ap[1]);ctx.lineTo(c[0]+rx,c[1]);ctx.ellipse(c[0],c[1],rx,ry,0,0,Math.PI);ctx.stroke();
 ctx.fillStyle='#e8b730';ctx.beginPath();ctx.arc(ap[0],ap[1]-1,1.6,0,7);ctx.fill();return ap}
function dome(cx,cy,r,z,h,col){const c=P(cx,cy,z),rx=r*ER,ry=r*ERy;const g=ctx.createRadialGradient(c[0]-rx*.35,c[1]-h*.7,2,c[0],c[1]-h*.3,rx*1.3);g.addColorStop(0,shade(col,.45));g.addColorStop(.5,col);g.addColorStop(1,shade(col,-.45));
 ctx.beginPath();ctx.ellipse(c[0],c[1],rx,h,0,Math.PI,2*Math.PI);ctx.ellipse(c[0],c[1],rx,ry,0,0,Math.PI);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=OL;ctx.lineWidth=.8;ctx.stroke();
 ctx.strokeStyle='rgba(30,30,60,.35)';ctx.lineWidth=.7;
 for(let i=1;i<5;i++){const a=Math.PI+i*Math.PI/5;ctx.beginPath();ctx.moveTo(c[0],c[1]-h);ctx.quadraticCurveTo(c[0]+Math.cos(a)*rx*1.15,c[1]-h*.55,c[0]+Math.cos(a)*rx,c[1]+Math.abs(Math.sin(a))*0);ctx.stroke()}
 ctx.fillStyle='#e8b730';ctx.fillRect(c[0]-1,c[1]-h-7,2,7);ctx.beginPath();ctx.arc(c[0],c[1]-h-8,2,0,7);ctx.fill()}
function crenel(x,y,w,d,z,col,s=.13){const n=Math.max(2,Math.round(d/s));for(let i=0;i<n;i+=2)box(x+w-.1,y+i*d/n,.1,d/n,3.5,col,z);const m=Math.max(2,Math.round(w/s));for(let i=0;i<m;i+=2)box(x+i*w/m,y+d-.1,w/m,.1,3.5,col,z)}
function barrel(x,y,z=0,col='#8a5a2b'){cyl(x,y,.07,z,6,col);const c=P(x,y,z);ctx.strokeStyle='#3a2a1a';ctx.lineWidth=.8;for(const k of [1.5,4.5]){ctx.beginPath();ctx.ellipse(c[0],c[1]-k,.07*ER,.07*ERy,0,0,Math.PI);ctx.stroke()}}
function crate(x,y,s=.14,z=0){box(x,y,s,s,s*40,'#b07c45',z,null,'wood')}
function sack(x,y){const c=P(x,y);ctx.fillStyle='#d8c39a';ctx.strokeStyle=OL;ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(c[0],c[1]-3,3.5,4,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#b8a070';ctx.fillRect(c[0]-1.5,c[1]-8.5,3,2)}
function flag(x,y,z,col,ph=0,em='#e8b730'){const b=P(x,y,z);ctx.strokeStyle='#3a2412';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(b[0],b[1]);ctx.lineTo(b[0],b[1]-20);ctx.stroke();
 const wv=Math.sin(time*4+ph)*2,wv2=Math.sin(time*4+ph+1.4)*2;ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(b[0],b[1]-20);ctx.quadraticCurveTo(b[0]+7,b[1]-21+wv,b[0]+14,b[1]-19+wv2);ctx.lineTo(b[0]+14,b[1]-12+wv2);ctx.quadraticCurveTo(b[0]+7,b[1]-14+wv,b[0],b[1]-13);ctx.fill();
 ctx.fillStyle=em;ctx.beginPath();ctx.arc(b[0]+7,b[1]-16.5+wv*.6,1.8,0,7);ctx.fill();ctx.fillStyle='#e8b730';ctx.beginPath();ctx.arc(b[0],b[1]-21,1.3,0,7);ctx.fill()}
function banner(x,y,w,d,side,t,h,z=0){face(x,y,w,d,side,t-.05,t+.05,h-9,h,'#2f5fb0',z);face(x,y,w,d,side,t-.02,t+.02,h-6,h-3,'#e8b730',z)}
function smoke(x,y,z,id){for(let k=0;k<4;k++){const p=(time*.3+k/4+id*.13)%1;const s=P(x,y,z+p*28);ctx.fillStyle=`rgba(235,235,230,${(1-p)*.45})`;ctx.beginPath();ctx.arc(s[0]+Math.sin(p*5+id)*5+p*6,s[1],2.5+p*5,0,7);ctx.fill()}}

const C={pl:'#efe2c2',st:'#cdbf9d',st2:'#b7aa8c',gr:'#b9b2a4',wd:'#8b5a33',wl:'#a8743f',te:'#c45b38',th:'#d4a94e',sl:'#4f6f9c',bl:'#2f5fb0',go:'#e8b730'};

// ---------- EDIFICI (sprite statici) ----------
const DRAW={
 palazzo(b){const lv=b.lv;
  if(lv===1){shadowF(.3,.4,1.4,1,30);box(.35,.45,1.3,.95,6,C.st2,0,null,'stone');box(.35,.45,1.3,.95,11,C.wd,6,null,'log');gable(.28,.38,1.44,1.09,17,22,C.th,'thatch',C.wd);door(.35,.45,1.3,.95,.5,10);win(.35,.45,1.3,.95,'R',.5,8,0,.1,5);
   barrel(.25,1.7);barrel(.42,1.8);crate(1.65,1.6);sack(1.5,1.82);
   for(const [px,py] of [[.25,.25],[1.8,.3]]){const s=P(px,py);ctx.fillStyle='#6b4423';ctx.fillRect(s[0]-1.5,s[1]-22,3,22);ctx.fillStyle='#a3322a';ctx.beginPath();ctx.arc(s[0],s[1]-22,3.5,0,7);ctx.fill()}return}
  if(lv===2){shadowF(.2,.25,1.6,1.4,40);
   box(.25,.3,.38,.38,30,C.st,0,null,'stone');pyr(.2,.25,.48,.48,30,18,C.te,'tile');
   box(.25,.55,1.5,1.15,11,C.st,0,null,'stone');box(.25,.55,1.5,1.15,12,C.pl,11,null,'plaster');timber(.25,.55,1.5,1.15,11,12,'L',4);timber(.25,.55,1.5,1.15,11,12,'R',3);
   gable(.18,.48,1.64,1.29,23,22,C.te,'tile',C.pl);door(.25,.55,1.5,1.15,.5,10,0,'L',.08);
   for(const t of [.18,.82])win(.25,.55,1.5,1.15,'L',t,3,0,.06,5);for(const t of [.2,.4,.6,.8])win(.25,.55,1.5,1.15,'L',t,15,0,.05,5);for(const t of [.25,.75])win(.25,.55,1.5,1.15,'R',t,15,0,.06,5);
   banner(.25,.55,1.5,1.15,'L',.35,10);banner(.25,.55,1.5,1.15,'L',.65,10);barrel(1.85,1.75);crate(1.75,1.55);return}
  if(lv===3){shadowF(.15,.15,1.7,1.7,55);
   const tw=cyl(.48,.48,.3,0,58,C.st,1);crenCyl(.48,.48,.3,58,C.st);cone(.48,.48,.3,58,30,C.sl);
   box(.25,.5,1.55,1.2,26,C.st,0,null,'stone');box(.25,.5,1.55,1.2,3,C.st2,26,null);gable(.18,.43,1.69,1.34,29,22,C.te,'tile',C.st);
   box(.75,1.6,.5,.25,14,C.st2,0,null,'stone');gable(.72,1.57,.56,.31,14,9,C.te,'tile',C.st);door(.75,1.6,.5,.25,.5,10,0,'L',.2);
   for(const t of [.15,.85])win(.25,.5,1.55,1.2,'L',t,4,0,.05,7);for(const t of [.12,.3,.7,.88])win(.25,.5,1.55,1.2,'L',t,16,0,.04,6);for(const t of [.2,.5,.8])win(.25,.5,1.55,1.2,'R',t,16,0,.05,6);
   banner(.25,.5,1.55,1.2,'L',.22,14);banner(.25,.5,1.55,1.2,'L',.78,14);barrel(1.9,1.6);barrel(1.9,1.78);return}
  const big=lv===5,st=big?'#ddd2b6':C.st,rc=big?C.go:C.sl,L=1.84,x0=.08,y0=.08,th=.24,wh=big?22:18,tr=big?.24:.21;
  shadowF(x0,y0,L,L,big?80:60);
  const tower=(x,y)=>{cyl(x,y,tr,0,wh+16,st,1);crenCyl(x,y,tr,wh+16,st);cone(x,y,tr,wh+16,big?26:22,big?C.sl:C.sl)};
  tower(x0+.12,y0+.12);
  box(x0,y0+.1,th,L-.2,wh,st,0,null,'stone');crenel(x0,y0+.1,th,L-.2,wh,st);box(x0+.1,y0,L-.2,th,wh,st,0,null,'stone');crenel(x0+.1,y0,L-.2,th,wh,st);
  poly([P(x0+th,y0+th,1),P(x0+L-th,y0+th,1),P(x0+L-th,y0+L-th,1),P(x0+th,y0+L-th,1)],'#a8996f');
  if(big){box(.55,.55,.9,.9,34,st,0,null,'stone');box(.55,.55,.9,.9,4,C.st2,34);dome(1,1,.36,38,30,'#3f6aa8');
   for(const t of [.25,.75]){win(.55,.55,.9,.9,'L',t,18,0,.06,9);win(.55,.55,.9,.9,'R',t,18,0,.06,9)}banner(.55,.55,.9,.9,'L',.5,30);}
  else{box(.6,.6,.8,.8,42,st,0,null,'stone');crenel(.6,.6,.8,.8,42,st);for(const t of [.3,.7]){win(.6,.6,.8,.8,'L',t,24,0,.06,8);win(.6,.6,.8,.8,'R',t,24,0,.06,8)}banner(.6,.6,.8,.8,'L',.5,40);
   cyl(.75,.75,.13,42,12,st,1);cone(.75,.75,.13,54,16,C.sl)}
  tower(x0+.12,y0+L-.12);tower(x0+L-.12,y0+.12);
  box(x0+.1,y0+L-th,L-.2,th,wh,st,0,null,'stone');crenel(x0+.1,y0+L-th,L-.2,th,wh,st);box(x0+L-th,y0+.1,th,L-.2,wh,st,0,null,'stone');crenel(x0+L-th,y0+.1,th,L-.2,wh,st);
  face(x0+.1,y0+L-th,L-.2,th,'L',.4,.6,0,13,'#3a2412');face(x0+.1,y0+L-th,L-.2,th,'L',.42,.58,0,11,'#6e4424');fline(x0+.1,y0+L-th,L-.2,th,'L',.5,0,.5,11,0,'#2a1608',.8);
  banner(x0+.1,y0+L-th,L-.2,th,'L',.25,wh-2);banner(x0+.1,y0+L-th,L-.2,th,'L',.75,wh-2);banner(x0+L-th,y0+.1,th,L-.2,'R',.5,wh-2);
  tower(x0+L-.12,y0+L-.12)},
 casa(b){const v=b.v,x=.2,y=.22,w=.6,d=.56;
  if(b.lv===1){shadowF(x,y,w,d,22);box(x,y,w,d,5,C.st2,0,null,'stone');box(x,y,w,d,8,C.wl,5,null,'log');
   (v?gableY:gable)(x-.06,y-.06,w+.12,d+.12,13,14,C.th,'thatch',C.wl);door(x,y,w,d,.3,8);win(x,y,w,d,'L',.72,5,0,.08,4);win(x,y,w,d,'R',.5,5,0,.09,4);barrel(.88,.88)}
  else if(b.lv===2){shadowF(x,y,w,d,30);box(x,y,w,d,5,C.st,0,null,'stone');box(x,y,w,d,12,C.pl,5,null,'plaster');timber(x,y,w,d,5,12,'L',2);timber(x,y,w,d,5,12,'R',2);
   (v?gableY:gable)(x-.06,y-.06,w+.12,d+.12,17,15,C.te,'tile',C.pl);box(x+.42,y+.12,.1,.1,10,C.st2,24,null,'brick');door(x,y,w,d,.28,8);win(x,y,w,d,'L',.75,9,0,.08,5);win(x,y,w,d,'R',.5,9,0,.1,5);
   const f=P(x+w*.75,y+d,8);ctx.fillStyle='#c0392b';for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(f[0]-3+i*2,f[1]-1+i*.9,1.1,0,7);ctx.fill()}}
  else{shadowF(x,y,w,d,40);box(x,y,w,d,12,C.st,0,null,'stone');box(x,y,w,d,12,C.pl,12,null,'plaster');timber(x,y,w,d,12,12,'L',3);timber(x,y,w,d,12,12,'R',2);
   (v?gableY:gable)(x-.06,y-.06,w+.12,d+.12,24,16,C.te,'tile',C.pl);box(x+.42,y+.1,.1,.1,12,C.st2,30,null,'brick');door(x,y,w,d,.25,9);win(x,y,w,d,'L',.7,3,0,.07,5);
   win(x,y,w,d,'L',.3,16,0,.07,5);win(x,y,w,d,'L',.75,16,0,.07,5);win(x,y,w,d,'R',.3,16,0,.08,5);win(x,y,w,d,'R',.7,4,0,.08,5)}},
 magazzino(b){const x=.12,y=.15,w=.76,d=.66;shadowF(x,y,w,d,30);box(x,y,w,d,4,C.st2,0,null,'stone');box(x,y,w,d,13,C.wd,4,null,'wood');gableY(x-.05,y-.05,w+.1,d+.1,17,16,'#7a4a2a','shingle',C.wd);
  face(x,y,w,d,'L',.28,.72,0,13,'#4a2c14');face(x,y,w,d,'L',.31,.49,0,12,'#7a4e2a');face(x,y,w,d,'L',.51,.69,0,12,'#7a4e2a');fline(x,y,w,d,'L',.31,0,.49,12,0,'#4a2c14',1);fline(x,y,w,d,'L',.51,0,.69,12,0,'#4a2c14',1);
  crate(.05,.82);crate(.2,.84,.12);crate(.08,.82,.11,5.6);barrel(.85,.9);barrel(.9,.75);sack(.6,.95);if(b.lv>1){crate(.85,.12);barrel(.95,.4)}},
 mercato(b){poly([P(.05,.05),P(.95,.05),P(.95,.95),P(.05,.95)],'#a89a82');
  const st=(x,y,c1,c2,g)=>{for(const [px,py] of [[x,y+.3],[x+.36,y+.3],[x+.36,y]]){const s=P(px,py);edge(s,[s[0],s[1]-13],'#5a3a1e',1.4)}box(x,y,.36,.3,6,C.wl,0,null,'wood');
   const s=[P(x-.04,y-.04,16),P(x+.4,y-.04,16),P(x+.4,y+.34,11),P(x-.04,y+.34,11)];poly(s,c1,OL,.7);for(let i=0;i<6;i+=2){const t0=i/6,t1=(i+1)/6,l=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];poly([l(s[3],s[2],t0),l(s[3],s[2],t1),l(s[0],s[1],t1),l(s[0],s[1],t0)],c2)}
   const f=P(x+.18,y+.15,6);for(let k=0;k<5;k++){ctx.fillStyle=g[k%g.length];ctx.beginPath();ctx.arc(f[0]-6+k*3,f[1]+(k%2),1.8,0,7);ctx.fill()}};
  st(.08,.1,'#f4ecd8','#b03028',['#d03a2a','#e8a020','#7ab040']);st(.55,.55,'#f4ecd8','#2f5fb0',['#e8d070','#c08a40','#a0522d']);
  cyl(.3,.72,.1,0,6,C.st,1);const w=P(.3,.72,6);edge([w[0]-4,w[1]],[w[0]-4,w[1]-13],'#5a3a1e',1.2);edge([w[0]+4,w[1]],[w[0]+4,w[1]-13],'#5a3a1e',1.2);poly([[w[0]-7,w[1]-12],[w[0],w[1]-17],[w[0]+7,w[1]-12]],C.te);crate(.8,.2);sack(.82,.42)},
 taverna(b){const x=.14,y=.16,w=.72,d=.66;shadowF(x,y,w,d,42);box(x,y,w,d,11,C.st,0,null,'stone');box(x,y,w,d,12,C.pl,11,null,'plaster');timber(x,y,w,d,11,12,'L',3);timber(x,y,w,d,11,12,'R',3);
  gable(x-.06,y-.06,w+.12,d+.12,23,16,'#8a3a22','tile',C.pl);box(x+.55,y+.12,.1,.1,10,C.st2,32,null,'brick');door(x,y,w,d,.32,9);win(x,y,w,d,'L',.72,3,0,.08,5);
  win(x,y,w,d,'L',.25,15,0,.07,5);win(x,y,w,d,'L',.7,15,0,.07,5);win(x,y,w,d,'R',.35,15,0,.08,5);win(x,y,w,d,'R',.7,4,0,.08,5);barrel(.9,.85);barrel(.93,.68);barrel(.85,.7,6);
  box(.1,.86,.22,.08,4,C.wl,0,null,'wood')},
 chiesa(b){const x=.28,y=.1,w=.46,d=.62;shadowF(.2,.1,.6,.85,60);box(x,y,w,d,22,C.st,0,null,'stone');gableY(x-.04,y-.04,w+.08,d+.08,22,15,C.sl,'slate',C.st);
  for(const t of [.3,.7])win(x,y,w,d,'R',t,8,0,.05,9);
  box(x+.08,y+.6,.3,.28,40,C.st,0,null,'stone');pyr(x+.05,y+.57,.36,.34,40,26,C.sl,'slate');face(x+.08,y+.6,.3,.28,'L',.3,.7,0,13,'#4a2c14');face(x+.08,y+.6,.3,.28,'L',.33,.67,0,11.5,'#6e4424');
  const r=P(x+.23,y+.88,22);ctx.fillStyle=LIT?'#ffd877':'#3a4a7a';ctx.beginPath();ctx.arc(r[0],r[1],3.2,0,7);ctx.fill();ctx.strokeStyle='#e8d8b0';ctx.lineWidth=.8;ctx.stroke();if(LIT)lights.push(r);
  face(x+.08,y+.6,.3,.28,'L',.42,.58,30,36,'#2a2a30');face(x+.08,y+.6,.3,.28,'R',.4,.6,30,36,'#2a2a30');
  const c=P(x+.23,y+.74,66);ctx.strokeStyle=C.go;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(c[0],c[1]);ctx.lineTo(c[0],c[1]-9);ctx.moveTo(c[0]-3.5,c[1]-6);ctx.lineTo(c[0]+3.5,c[1]-6);ctx.stroke()},
 campo(b){const x=.06,y=.06,w=1.88;const pts=[P(x,y,1),P(x+w,y,1),P(x+w,y+w,1),P(x,y+w,1)];poly([P(x,y+w),P(x+w,y+w),P(x+w,y+w,1),P(x,y+w,1)],'#6e4c28');poly(pts,'#8e6a3c');rows(pts,.5,4,'rgba(60,35,15,.45)',1,0);
  for(let i=0;i<9;i++){const yy=y+.12+i*(w-.24)/8;for(let j=0;j<14;j++){const xx=x+.08+j*(w-.16)/13+(i%2)*.03;const s=P(xx,yy,1);const hh=6+hash(i,j)*3;ctx.strokeStyle=hash(j,i)<.5?'#d9b445':'#e8c95a';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(s[0],s[1]);ctx.lineTo(s[0]+.8,s[1]-hh);ctx.stroke();ctx.fillStyle='#f0d775';ctx.beginPath();ctx.ellipse(s[0]+1,s[1]-hh-1,1.2,2,0,0,7);ctx.fill()}}
  ctx.strokeStyle='#6b4423';ctx.lineWidth=1.2;for(const [a,b2] of [[[x,y+w],[x+w,y+w]],[[x+w,y+w],[x+w,y]]]){for(let t=0;t<=1.001;t+=.125){const p=P(a[0]+(b2[0]-a[0])*t,a[1]+(b2[1]-a[1])*t);ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[0],p[1]-6);ctx.stroke()}const p1=P(a[0],a[1],4),p2=P(b2[0],b2[1],4);edge(p1,p2,'#8a5a33',1.2)}
  const sc=P(.55,1.45,1);ctx.strokeStyle='#5a3a1a';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(sc[0],sc[1]);ctx.lineTo(sc[0],sc[1]-20);ctx.moveTo(sc[0]-7,sc[1]-14);ctx.lineTo(sc[0]+7,sc[1]-14);ctx.stroke();ctx.fillStyle='#a3322a';ctx.fillRect(sc[0]-3,sc[1]-16,6,6);ctx.fillStyle='#e8cf6a';ctx.beginPath();ctx.ellipse(sc[0],sc[1]-21,5,1.8,0,0,7);ctx.fill();ctx.beginPath();ctx.arc(sc[0],sc[1]-22.5,2.5,Math.PI,0);ctx.fill();
  cyl(1.65,1.7,.09,1,5,'#d9b445');cyl(1.75,1.55,.09,1,5,'#d9b445')},
 pescatore(b){const x=.25,y=.25,w=.5,d=.48;shadowF(x,y,w,d,24);for(const [px,py] of [[x,y+d],[x+w,y+d],[x+w,y]]){const s=P(px,py);edge(s,[s[0],s[1]-4],'#3a2412',2)}
  box(x,y,w,d,10,'#9a7048',3,null,'wood');gable(x-.06,y-.06,w+.12,d+.12,13,11,'#5c7f8f','shingle','#9a7048');door(x,y,w,d,.5,7,3);
  const n=P(.12,.85);ctx.strokeStyle='#5a3a1a';ctx.lineWidth=1.4;edge([n[0]-9,n[1]],[n[0]-9,n[1]-14],'#5a3a1a',1.4);edge([n[0]+7,n[1]+4],[n[0]+7,n[1]-10],'#5a3a1a',1.4);ctx.strokeStyle='rgba(230,215,170,.85)';ctx.lineWidth=.6;
  for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(n[0]-9+i*3.2,n[1]-13+i*.6);ctx.lineTo(n[0]-9+i*3.2,n[1]-3+i*.6);ctx.stroke()}for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(n[0]-9,n[1]-12+i*3);ctx.lineTo(n[0]+7,n[1]-9+i*3);ctx.stroke()}
  barrel(.85,.8);const f=P(.85,.8,6);ctx.fillStyle='#9ab8c8';for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(f[0]-2+i*2,f[1],2.2,1,.4,0,7);ctx.fill()}},
 segheria(b){const x=.12,y=.12,w=.76;shadowF(x,y,w,w,26);box(x,y,w,w,3,C.wl,0,null,'wood');for(const [px,py] of [[x+.03,y+w-.03],[x+w-.03,y+w-.03],[x+w-.03,y+.03]]){const s=P(px,py,3);edge(s,[s[0],s[1]-14],'#4a2c14',2.2)}
  gable(x-.06,y-.06,w+.12,w+.12,17,11,'#7a4a2a','shingle');
  const logs=(lx,ly,n)=>{for(let i=0;i<n;i++){const s=P(lx+(i%3)*.1,ly,3+Math.floor(i/3)*4.5);ctx.fillStyle='#7a4a24';ctx.strokeStyle=OL;ctx.lineWidth=.6;ctx.beginPath();ctx.ellipse(s[0],s[1],8,2.8,.45,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#e0b37a';ctx.beginPath();ctx.ellipse(s[0]+7,s[1]+3.2,2.3,2.6,0,0,7);ctx.fill();ctx.stroke()}};
  logs(.2,.62,5);for(let i=0;i<4;i++)box(.6,.75,.3,.12,1.5,'#d8a868',i*1.6,null);box(.6,.75,.3,.12,0,'#d8a868',6.4)},
 miniera(b){const x=.06,y=.06,w=.88;shadowF(x,y,w,w,26);
  const m=[[x,y+w],[x+w,y+w],[x+w,y]];const ap=P(x+w*.5,y+w*.45,30);const L=[P(x,y+w),P(x+w,y+w),ap],R=[P(x+w,y+w),P(x+w,y),ap];poly([P(x,y),P(x+w,y),ap],'#7d746a');poly(L,'#958a7a');poly(R,'#6e665c');
  srand=77;for(const F of [L,R]){ctx.save();clipPoly(F);const [x0,y0,x1,y1]=bb(F);for(let i=0;i<26;i++){const px=x0+sr()*(x1-x0),py=y0+sr()*(y1-y0);ctx.fillStyle=sr()<.5?'rgba(255,255,240,.14)':'rgba(30,25,20,.16)';ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+5+sr()*5,py+2);ctx.lineTo(px+2,py+5);ctx.fill()}ctx.fillStyle='rgba(90,140,60,.5)';for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(x0+sr()*(x1-x0),y0+sr()*(y1-y0)*.4+(y1-y0)*.5,3,0,7);ctx.fill()}ctx.restore()}
  face(x+.12,y+.12,w-.24,w-.24,'L',.32,.68,0,12,'#16120e');for(const t of [.3,.7])fline(x+.12,y+.12,w-.24,w-.24,'L',t,0,t,13,0,'#6b4423',2.2);fline(x+.12,y+.12,w-.24,w-.24,'L',.27,13,.73,13,0,'#6b4423',2.4);
  const r1=P(x+.45,y+w),r2=P(x+.45,y+w+.12);edge(r1,r2,'#5a5a5a',1);box(.68,.78,.2,.13,5,'#5a4a3a',1,null,'wood');const g=P(.78,.84,7);ctx.fillStyle='#ffd040';for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(g[0]-3+i*2,g[1]-(i%2),1.5,0,7);ctx.fill()}},
 torre(b){const x=.5,y=.5;
  if(b.lv===1){shadowF(.25,.25,.5,.5,46);for(const [px,py] of [[.28,.72],[.72,.72],[.72,.28]]){const s=P(px,py);edge(s,[s[0],s[1]-30],'#5a3a1e',2.6)}edge(P(.28,.72,6),P(.72,.72,26),'#6b4423',1.4);edge(P(.72,.72,6),P(.72,.28,26),'#6b4423',1.4);
   box(.24,.24,.52,.52,7,C.wl,30,null,'wood');pyr(.2,.2,.6,.6,44,14,'#7a4a2a','shingle');return}
  const h=b.lv===2?50:62;shadowF(.25,.25,.5,.5,h);cyl(x,y,.28,0,h,C.st,1);face(.3,.3,.4,.4,'L',.38,.62,0,10,'#5a3a1e');face(.3,.3,.4,.4,'L',.41,.59,0,9,'#6e4424');
  const sl=P(x,y+.28,h-16);ctx.fillStyle='#1e1812';ctx.fillRect(sl[0]-1.2,sl[1],2.4,7);crenCyl(x,y,.28,h,C.st);if(b.lv===3)cone(x,y,.3,h+3,28,C.sl)},
 mura(b){const st=b.lv>=2,m=b.mask||0,c=st?(b.lv===3?'#c9bea4':C.st2):'#8a6238';const h=st?16+b.lv*2:14,t=.34,lo=.5-t/2;
  const seg=(x,y,w,d)=>{if(st){box(x,y,w,d,h,c,0,null,'stone');crenel(x,y,w,d,h,c,.11)}else{const n=Math.max(2,Math.round((w>d?w:d)/.085));for(let i=0;i<n;i++){const k=(i+.5)/n;const px=w>d?x+k*w:x+w/2,py=w>d?y+d/2:y+k*d;const s=P(px,py);ctx.fillStyle=i%2?'#8a5a32':'#9a683a';ctx.strokeStyle=OL;ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(s[0]-2.4,s[1]);ctx.lineTo(s[0]-2.4,s[1]-h);ctx.lineTo(s[0],s[1]-h-4);ctx.lineTo(s[0]+2.4,s[1]-h);ctx.lineTo(s[0]+2.4,s[1]);ctx.closePath();ctx.fill();ctx.stroke()}}};
  if(m&1)seg(lo,0,t,.5);if(m&2)seg(0,lo,.5,t);
  const n=(m&1)+(m>>1&1)+(m>>2&1)+(m>>3&1),straight=(m===5||m===10);
  if(st&&!straight){cyl(.5,.5,.24,0,h+8,c,1);crenCyl(.5,.5,.24,h+8,c);if(b.lv===3)cone(.5,.5,.24,h+8,16,C.sl)}
  else if(!straight||n<2){if(st){box(lo,lo,t,t,h,c,0,null,'stone');crenel(lo,lo,t,t,h,c,.11)}else seg(lo,lo,t,t)}
  else{if(m===5)seg(lo,lo,t,t);else seg(lo,lo,t,t)}
  if(m&4)seg(.5,lo,.5,t);if(m&8)seg(lo,.5,t,.5);
  if(st&&straight&&b.lv>=2&&b.id%5===0)banner(lo,lo,t,t,m===5?'R':'L',.5,h-1)},
 caserma(b){const x=.1,y=.14,w=.8,d=.72;shadowF(x,y,w,d,30);box(x,y,w,d,20,C.st,0,null,'stone');crenel(x,y,w,d,20,C.st);face(x,y,w,d,'L',.36,.64,0,12,'#3a2412');face(x,y,w,d,'L',.39,.61,0,11,'#6e4424');
  banner(x,y,w,d,'L',.15,18);banner(x,y,w,d,'L',.85,18);win(x,y,w,d,'R',.3,10,0,.06,5);win(x,y,w,d,'R',.7,10,0,.06,5);
  const r=P(.92,.92);for(let i=0;i<3;i++){edge([r[0]-6+i*4,r[1]],[r[0]-4+i*4,r[1]-17],'#5a4a3a',1.1);ctx.fillStyle='#c8c8c8';ctx.beginPath();ctx.moveTo(r[0]-5.5+i*4,r[1]-17);ctx.lineTo(r[0]-4+i*4,r[1]-21);ctx.lineTo(r[0]-2.5+i*4,r[1]-17);ctx.fill()}
  const dm=P(.1,.95);edge(dm,[dm[0],dm[1]-14],'#6b4423',1.6);ctx.fillStyle='#d8c39a';ctx.beginPath();ctx.ellipse(dm[0],dm[1]-10,3.5,4,0,0,7);ctx.fill();ctx.beginPath();ctx.arc(dm[0],dm[1]-16,2.5,0,7);ctx.fill();
  ctx.fillStyle=C.bl;ctx.strokeStyle=C.go;ctx.lineWidth=1;ctx.beginPath();ctx.arc(P(.55,.98)[0],P(.55,.98)[1]-5,4,0,7);ctx.fill();ctx.stroke()},
 porto(b){const x=.04,y=.04,w=.92;shadowF(x,y,w,w,8);for(const [px,py] of [[x,y+w],[x+w,y+w],[x+w,y]]){const s=P(px,py);edge([s[0],s[1]+5],[s[0],s[1]-4],'#3a2412',2.4)}box(x,y,w,w,4,'#8f6a42',0,'#b08650','wood');
  rows([P(x,y,4),P(x+w,y,4),P(x+w,y+w,4),P(x,y+w,4)],-.5,4.5,'rgba(60,35,15,.45)',.8,0);
  const p=P(.3,.3,4);edge(p,[p[0],p[1]-36],'#5a3a1a',3);edge([p[0],p[1]-34],[p[0]+22,p[1]-28],'#5a3a1a',2.2);edge([p[0]+20,p[1]-28],[p[0]+20,p[1]-15],'#c8b890',.8);crate(.55,.55,.16,4);crate(.6,.25,.13,4);barrel(.25,.75,4);barrel(.38,.8,4);
  const rc=P(.78,.6,4);ctx.strokeStyle='#c8a868';ctx.lineWidth=1.3;for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(rc[0],rc[1]-i*1.2,4-i,1.8-i*.4,0,0,7);ctx.stroke()}},
 cannone(b){const st=b.lv>=2;shadowF(.12,.12,.76,.76,14);
  // piazzola: terrapieno di sacchi/pietre a ferro di cavallo
  cyl(.5,.5,.4,0,st?9:6,st?C.st2:'#9a8460',1);const top=P(.5,.5,st?9:6);ctx.fillStyle=st?'#a99c80':'#b39c70';ctx.beginPath();ctx.ellipse(top[0],top[1],.33*ER,.33*ERy,0,0,7);ctx.fill();
  if(st)crenCyl(.5,.5,.4,9,C.st2);else{srand=b.id*7+3;for(let i=0;i<9;i++){const a=Math.PI*(.15+i*.2);const q=P(.5+Math.cos(a)*.36,.5+Math.sin(a)*.36,6);ctx.fillStyle=i%2?'#cdb98c':'#bba67a';ctx.strokeStyle=OL;ctx.lineWidth=.6;ctx.beginPath();ctx.ellipse(q[0],q[1]-1.5,5,3,0,0,7);ctx.fill();ctx.stroke()}}
  const z=st?9:6;
  barrel(.3,.26,z,'#6e4424');
  // affusto di legno con due ruote
  box(.38,.42,.26,.2,5,'#7a4a26',z,null,'wood');
  for(const [wx,wy] of [[.4,.66],[.62,.66]]){const c=P(wx,wy,z+4);ctx.fillStyle='#5a3418';ctx.strokeStyle='#2a1a0c';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(c[0],c[1],4.2,5,0,0,7);ctx.fill();ctx.stroke();ctx.strokeStyle='#8a6a3a';ctx.lineWidth=.6;for(let k=0;k<4;k++){const a=k*Math.PI/4;ctx.beginPath();ctx.moveTo(c[0]-Math.cos(a)*3.6,c[1]-Math.sin(a)*4.3);ctx.lineTo(c[0]+Math.cos(a)*3.6,c[1]+Math.sin(a)*4.3);ctx.stroke()}}
  // canna di bronzo/ferro puntata verso il mare (sud-ovest)
  const m0=P(.56,.46,z+9),m1=P(.3,.86,z+12);const col=b.lv>=3?'#8a6a32':'#34363c';
  ctx.lineCap='round';ctx.strokeStyle='#15161a';ctx.lineWidth=8.5;ctx.beginPath();ctx.moveTo(m0[0],m0[1]);ctx.lineTo(m1[0],m1[1]);ctx.stroke();
  ctx.strokeStyle=col;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(m0[0],m0[1]);ctx.lineTo(m1[0],m1[1]);ctx.stroke();
  ctx.strokeStyle=b.lv>=3?'rgba(255,230,160,.55)':'rgba(200,205,215,.45)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(m0[0],m0[1]-2);ctx.lineTo(m1[0],m1[1]-2);ctx.stroke();ctx.lineCap='butt';
  ctx.fillStyle='#0c0c0e';ctx.beginPath();ctx.ellipse(m1[0]-.5,m1[1]+.3,2.6,2.2,0,0,7);ctx.fill();
  for(const k of [.35,.7]){const q=[m0[0]+(m1[0]-m0[0])*k,m0[1]+(m1[1]-m0[1])*k];ctx.strokeStyle='#15161a';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(q[0]-3,q[1]-2.4);ctx.lineTo(q[0]+3,q[1]+2.4);ctx.stroke()}
  // palle di cannone e barile di polvere
  const pb=P(.74,.36,z);ctx.fillStyle='#1c1c20';for(const [dx,dy] of [[-2.6,0],[2.6,0],[0,-2.2]]){ctx.beginPath();ctx.arc(pb[0]+dx,pb[1]+dy-2,2.3,0,7);ctx.fill()}ctx.fillStyle='rgba(255,255,255,.25)';ctx.beginPath();ctx.arc(pb[0]-.8,pb[1]-4.6,.8,0,7);ctx.fill();
  },
 trincea(b){const i=.04,x=i,y=i,w=1-2*i;
  // il fossato scavato
  poly([P(x,y),P(x+w,y),P(x+w,y+w),P(x,y+w)],'#6e5232',OL,.6);
  const j=.16;poly([P(j,j,-1),P(1-j,j,-1),P(1-j,1-j,-1),P(j,1-j,-1)],'#3f2c18');
  poly([P(j,j,-1),P(1-j,j,-1),P(1-j,1-j,-1),P(j,1-j,-1)].map((q,k)=>[q[0],q[1]+(k===2?0:2)]),'#4c3620');
  ctx.fillStyle='rgba(120,160,200,.22)';const c=P(.5,.5,-1);ctx.beginPath();ctx.ellipse(c[0],c[1]+1,8,3,0,0,7);ctx.fill();
  // terra di riporto sul bordo
  srand=b.id*13+5;for(let k=0;k<7;k++){const q=P(.1+sr()*.8,.06+sr()*.06);ctx.fillStyle=k%2?'#8a6a40':'#7a5c36';ctx.beginPath();ctx.ellipse(q[0],q[1]-1,3+sr()*2,1.6,0,0,7);ctx.fill()}
  // pali appuntiti piantati obliqui
  const n=b.lv>=2?6:4;for(let k=0;k<n;k++){const t=(k+.5)/n;for(const side of [0,1]){const bx=side?.9:.1+t*.8,by=side?.1+t*.8:.9;const a=P(bx,by,0),tip=P(bx+(side?.08:0),by+(side?0:.08),12);
   ctx.strokeStyle='#3a2412';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(tip[0],tip[1]);ctx.stroke();ctx.strokeStyle='#a8743f';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(tip[0],tip[1]);ctx.stroke();
   ctx.fillStyle='#e0c89a';ctx.beginPath();ctx.arc(tip[0],tip[1],.9,0,7);ctx.fill()}}},
 cancello(b){const m=b.mask||0;
  // orientamento: segue la palizzata (mura a est/ovest -> porta lungo x, altrimenti lungo y)
  const ax=(m&2||m&4)?1:(m&1||m&8)?0:1;
  const B=(u,v,wu,wv,h,col,z,top,tex)=>ax?box(u,v,wu,wv,h,col,z,top,tex):box(v,u,wv,wu,h,col,z,top,tex);
  const Q=(u,v,z=0)=>ax?P(u,v,z):P(v,u,z);
  const st=b.lv>=2,t=.34,lo=.5-t/2;const H=st?30:22,ph=st?H+8:H+4;
  const wood='#7a4f2a',stone=b.lv===3?'#c9bea4':C.st2;
  // ombra a terra e soglia di terra battuta
  poly([Q(.12,lo-.05),Q(.88,lo-.05),Q(.88,lo+t+.05),Q(.12,lo+t+.05)],'rgba(110,84,52,.55)');
  // pilastro/torretta sinistro
  const post=(u)=>{if(st){B(u,lo-.06,.22,t+.12,ph,stone,0,null,'stone');const c=Q(u,lo-.06,ph);crenel(ax?u:lo-.06,ax?lo-.06:u,ax?.22:t+.12,ax?t+.12:.22,ph,stone,.09)}
   else{B(u,lo-.02,.16,t+.04,ph,wood,0,null,'wood');const tp=Q(u+.08,lo+t/2,ph);ctx.fillStyle='#5a3a1c';ctx.beginPath();ctx.moveTo(tp[0]-5,tp[1]);ctx.lineTo(tp[0],tp[1]-7);ctx.lineTo(tp[0]+5,tp[1]);ctx.closePath();ctx.fill()}};
  post(0);
  // il passaggio (buio) e le ante aperte verso l'interno
  const g0=st?.22:.16,g1=st?.78:.84;
  poly([Q(g0,lo+t/2),Q(g1,lo+t/2),Q(g1,lo+t/2,H-4),Q(g0,lo+t/2,H-4)],'#2b2016');
  for(const [u,dir] of [[g0,1],[g1,-1]]){const a=Q(u,lo+t/2),b2=Q(u+dir*.06,lo+t/2+.26),hh=H-5;
   ctx.fillStyle=dir>0?'#8a5a30':'#76492a';ctx.strokeStyle=OL;ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b2[0],b2[1]);ctx.lineTo(b2[0],b2[1]-hh);ctx.lineTo(a[0],a[1]-hh);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.strokeStyle='#3a3a40';ctx.lineWidth=1.3;for(const k of [.25,.75]){ctx.beginPath();ctx.moveTo(a[0],a[1]-hh*k);ctx.lineTo(b2[0],b2[1]-hh*k);ctx.stroke()}
   ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=.5;for(const k of [.33,.66]){const x0=a[0]+(b2[0]-a[0])*k,y0=a[1]+(b2[1]-a[1])*k;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x0,y0-hh);ctx.stroke()}}
  // architrave sopra la porta
  if(st){B(g0,lo-.06,g1-g0,t+.12,8,stone,H-4,null,'stone');crenel(ax?g0:lo-.06,ax?lo-.06:g0,ax?g1-g0:t+.12,ax?t+.12:g1-g0,H+4,stone,.09)}
  else{B(g0-.02,lo,g1-g0+.04,t,5,'#6a4424',H-3,null,'wood');ctx.fillStyle='#e8c860';const c=Q(.5,lo,H+1);ctx.beginPath();ctx.arc(c[0],c[1]-2,2.2,0,7);ctx.fill()}
  post(st?.78:.84);
  // liv. 3: cannone sopra la porta, puntato verso l'esterno
  if(b.lv>=3){const z=H+4;const m0=Q(.5,lo+.08,z+5),m1=Q(.5,lo+t+.3,z+3);
   B(.42,lo+.02,.16,.2,4,'#6a4424',z,null,'wood');
   ctx.lineCap='round';ctx.strokeStyle='#15161a';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(m0[0],m0[1]);ctx.lineTo(m1[0],m1[1]);ctx.stroke();
   ctx.strokeStyle='#8a6a32';ctx.lineWidth=4.6;ctx.beginPath();ctx.moveTo(m0[0],m0[1]);ctx.lineTo(m1[0],m1[1]);ctx.stroke();ctx.lineCap='butt';
   ctx.fillStyle='#0c0c0e';ctx.beginPath();ctx.arc(m1[0],m1[1],1.8,0,7);ctx.fill()}},
 piattaforma(){},terrapieno(){},
};
const SPR_TOP={palazzo:175,torre:115,chiesa:115,caserma:70,mura:60,cannone:70,trincea:40,cancello:80};
const SC=2,sprC=new Map();
// edificio da PNG: l'immagine è già alla risoluzione x2; (ax,ay) è il centro della base nell'immagine
function pngSprite(t,pe){const d=BD[t],w=d.w||1,h=d.h||1;const c=P(w/2,h/2);const top=Math.max(SPR_TOP[t]||95,Math.ceil(pe.ay-c[1])+4);
 return sprite(`png|${pe.f}|${PNG.ver}`,w,h,top,()=>{ctx.drawImage(pe.img,c[0]-pe.ax,c[1]-pe.ay,pe.w,pe.h)})}
function sprite(key,w,h,top,fn){let s=sprC.get(key);if(s){sprC.delete(key);sprC.set(key,s);return s}const pl0=14,pr=70,pb=18,ww=(w+h)*TW/2+pl0+pr,hh=top+(w+h)*TH/2+pb;
 const c=mk(ww*SC,hh*SC),g=c.getContext('2d');g.scale(SC,SC);g.translate(h*TW/2+pl0,top);g.lineJoin='round';g.lineCap='round';
 const oc=ctx,ol=lights;ctx=g;lights=[];srand=7+key.length*31;try{fn()}catch(e){console.error(e)}s={c,ox:h*TW/2+pl0,oy:top,w:ww,h:hh,l:lights};ctx=oc;lights=ol;sprC.set(key,s);if(sprC.size>700){const k=sprC.keys().next().value;const e=sprC.get(k);sprC.delete(k);if(onEvict)onEvict(e)}return s}
function wallMask(b){let m=0;const n=(dx,dy)=>{const o=bAt(b.x+dx,b.y+dy);return o&&(o.t==='mura'||o.t==='cancello')&&!o.dmg&&o!==b};if(n(0,-1))m|=1;if(n(-1,0))m|=2;if(n(1,0))m|=4;if(n(0,1))m|=8;return m}
/** C'è un'immagine PNG per questo edificio? (allora niente decorazioni animate disegnate a codice sopra) */
const bHasPng=(t,lv,id)=>!!PNG.bPng(t,lv,id);
function bSprite(t,lv,v,mask,id){const pe=PNG.bPng(t,lv,id);if(pe)return pngSprite(t,pe);const d=BD[t],lit=LIT&&t!=='mura'&&t!=='campo';const key=`${t}|${lv}|${lit?1:0}|${v}|${mask}|${t==='mura'&&lv>=2&&id%5===0?1:0}`;
 return sprite(key,d.w||1,d.h||1,SPR_TOP[t]||95,()=>{const o=LIT;LIT=lit;DRAW[t]({id,t,x:0,y:0,lv,v,mask});LIT=o})}

// ---------- natura ----------
function treeSprite(v){return sprite('tree'+v,1,1,95,()=>{const s=P(.5,.5);const [x,y]=s;
 ctx.fillStyle='rgba(30,45,15,.3)';ctx.beginPath();ctx.ellipse(x+9,y+1,15,5.5,0,0,7);ctx.fill();
 if(v%4===0){const tr=ctx.createLinearGradient(x-3,0,x+3,0);tr.addColorStop(0,'#7a4e2a');tr.addColorStop(1,'#4a2c14');ctx.fillStyle=tr;ctx.fillRect(x-2.5,y-10,5,10);
  const L=[[0,15,15],[1,13,13],[2,11,12],[3,8,10]];for(const [i,wd,hh] of L){const by=y-8-i*9;const g=ctx.createLinearGradient(x-wd,0,x+wd,0);g.addColorStop(0,'#4f8f56');g.addColorStop(.45,'#3c7a45');g.addColorStop(1,'#1f4a2c');
   ctx.fillStyle=g;ctx.strokeStyle='#183a22';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x-wd,by);ctx.quadraticCurveTo(x-wd*.3,by-hh*.5,x,by-hh-6);ctx.quadraticCurveTo(x+wd*.3,by-hh*.5,x+wd,by);ctx.quadraticCurveTo(x,by+3,x-wd,by);ctx.fill();ctx.stroke()}return}
 const tr=ctx.createLinearGradient(x-3,0,x+3,0);tr.addColorStop(0,'#8a5a32');tr.addColorStop(1,'#4a2c14');ctx.fillStyle=tr;ctx.beginPath();ctx.moveTo(x-3.5,y);ctx.lineTo(x-2,y-16);ctx.lineTo(x+2,y-16);ctx.lineTo(x+3.5,y);ctx.fill();
 const pal=[['#a6d65e','#5fa03a','#3b7428'],['#b9d46a','#76a33c','#46702a'],['#9ccf72','#4f9a48','#2f6a32'],['#c7c95e','#8aa23a','#5a6e26']][v%4];
 const cl=v%2?[[0,-30,12],[-10,-22,9],[10,-22,9],[-6,-37,8],[7,-36,8],[0,-19,10]]:[[0,-28,11],[-9,-20,8.5],[9,-21,9],[2,-38,8],[-6,-34,7],[0,-18,9]];
 ctx.fillStyle='#24481b';for(const [dx,dy,r] of cl){ctx.beginPath();ctx.arc(x+dx,y+dy,r+1.3,0,7);ctx.fill()}
 for(const [dx,dy,r] of cl){const g=ctx.createRadialGradient(x+dx-r*.4,y+dy-r*.45,1,x+dx,y+dy,r);g.addColorStop(0,pal[0]);g.addColorStop(.55,pal[1]);g.addColorStop(1,pal[2]);ctx.fillStyle=g;ctx.beginPath();ctx.arc(x+dx,y+dy,r,0,7);ctx.fill()}
 ctx.fillStyle='rgba(255,255,220,.25)';for(let i=0;i<10;i++){const a=i*2.4,r=4+(i%4)*3;ctx.beginPath();ctx.arc(x+Math.cos(a)*r-3,y-30+Math.sin(a)*r*.7,1.2,0,7);ctx.fill()}})}
function rockSprite(g,v){return sprite('rock'+g+v,1,1,40,()=>{const [x,y]=P(.5,.55);ctx.fillStyle='rgba(30,45,15,.28)';ctx.beginPath();ctx.ellipse(x+5,y+1,15,5,0,0,7);ctx.fill();
 const pts=v?[[-13,0],[-11,-9],[-4,-15],[5,-14],[12,-6],[13,0],[3,4],[-7,3]]:[[-12,0],[-9,-11],[0,-17],[8,-12],[13,-3],[9,3],[-3,4]];const base=g?'#8f8270':'#9a978c';
 poly(pts.map(p=>[x+p[0],y+p[1]]),base,'#3a362e',.9);poly([[x+pts[1][0],y+pts[1][1]],[x+pts[2][0],y+pts[2][1]],[x+pts[3][0],y+pts[3][1]],[x+1,y-6],[x-6,y-4]],shade(base,.22));
 poly([[x+pts[3][0],y+pts[3][1]],[x+pts[4][0],y+pts[4][1]],[x+pts[5][0],y+pts[5][1]],[x+3,y+2],[x+1,y-6]],shade(base,-.22));
 ctx.fillStyle='rgba(110,150,60,.55)';ctx.beginPath();ctx.arc(x-6,y-1,3,0,7);ctx.arc(x+5,y+1,2.4,0,7);ctx.fill();
 if(g){for(const [a,b2] of [[-5,-8],[4,-7],[-1,-3],[7,-10],[1,-12]]){ctx.fillStyle='#ffd23a';ctx.beginPath();ctx.arc(x+a,y+b2,2,0,7);ctx.fill();ctx.fillStyle='#fff6c0';ctx.beginPath();ctx.arc(x+a-.6,y+b2-.6,.7,0,7);ctx.fill()}}})}
function bushSprite(){return sprite('bush',1,1,30,()=>{const [x,y]=P(.5,.55);ctx.fillStyle='rgba(30,45,15,.28)';ctx.beginPath();ctx.ellipse(x+4,y+1,12,4,0,0,7);ctx.fill();
 const cl=[[-5,-5,6],[5,-5,6],[0,-10,6.5],[0,-4,6]];ctx.fillStyle='#24481b';for(const [a,b2,r] of cl){ctx.beginPath();ctx.arc(x+a,y+b2,r+1.2,0,7);ctx.fill()}for(const [a,b2,r] of cl){const g=ctx.createRadialGradient(x+a-2,y+b2-2,1,x+a,y+b2,r);g.addColorStop(0,'#8cc65a');g.addColorStop(1,'#3d7a30');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x+a,y+b2,r,0,7);ctx.fill()}
 for(const [a,b2] of [[-5,-7],[3,-10],[6,-4],[-1,-4],[0,-13],[-7,-3],[4,-7]]){ctx.fillStyle='#c8202e';ctx.beginPath();ctx.arc(x+a,y+b2,1.7,0,7);ctx.fill();ctx.fillStyle='#ff9aa0';ctx.beginPath();ctx.arc(x+a-.5,y+b2-.5,.5,0,7);ctx.fill()}})}

// ---------- personaggi (proporzioni realistiche) ----------
const PALT=['#7a3b2e','#8a6a3a','#5d6b3a','#3e5470','#6b4a2b','#a08a64','#7a2f3a','#4a5a4a','#9c7a4a','#5a4a6a'];
const LOOK={
 libero:{var:1},boscaiolo:{b:'#5d6b3a',h:'#4a3a2a',hat:'hood',hc:'#6b4a2b'},cavapietre:{b:'#8a7d6a',h:'#4a4038',hat:'coif',hc:'#e8e0cc',apron:'#6b5a48'},
 raccoglitore:{b:'#7a2f3a',hat:'straw',hc:'#d8b860'},cercatore:{b:'#9c7a4a',hat:'felt',hc:'#5a3a1e'},contadino:{b:'#a08a64',h:'#5a4a3a',hat:'straw',hc:'#d8b860'},
 pescatore:{b:'#3e5470',h:'#3a3a3a',hat:'felt',hc:'#2a3a4a'},segantino:{b:'#6b4a2b',hat:'coif',hc:'#e8e0cc',apron:'#8a6a4a'},minatore:{b:'#4a4a48',h:'#2a2a2a',hat:'hood',hc:'#3a3a38',lamp:1},
 mercante:{b:'#5a2a5a',h:'#2a2a3a',hat:'bycocket',hc:'#7a1f2a',long:1},oste:{b:'#8a5a2b',hat:'coif',hc:'#f4efe4',apron:'#efe6d2'},prete:{b:'#2a2a2e',robe:1,hat:'tonsure',rope:1},
 pirata:{b:'#e8e0cc',stripe:'#7a1f1f',h:'#3a2a1a',hat:'bandana',hc:'#b8302a',beard:1,sash:'#b8302a'},milizia:{b:'#2f5fb0',surcoat:1,h:'#4a4038',hat:'kettle',hc:'#a8aeb6',beard:0},
 arciere:{b:'#3f6a3a',hat:'hood',hc:'#2f5a2a'},
 nord:{b:'#5d6f80',h:'#4a3a2a',hat:'nordic',hc:'#9aa3ab',beard:1,sash:'#8a2a22'},steppa:{b:'#8a5a2a',h:'#3a2a1a',hat:'fur',hc:'#6a4424',sash:'#3f6a3a'},
 oriente:{b:'#7a3f8f',h:'#3a2a3a',hat:'conical',hc:'#c9b26a',surcoatC:'#e8d8a0'},deserto:{b:'#efe4c8',h:'#6a4a2a',hat:'turban',hc:'#f4efe4',sash:'#b8302a',beard:1},capomastro:{b:'#a07a3a',hat:'felt',hc:'#6b4423',apron:'#8a6a4a'},
};
const HAIR=['#2a1a10','#4a2c14','#6b4423','#8a5a2a','#b8862e','#3a2a1e','#9a3a1a','#d8c8a8'],SKIN=['#f1c8a2','#e4b38a','#d4a074','#eec0a0','#c48a5e','#a8704a'];
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
const PO='rgba(28,16,6,.85)';
function limb(x0,y0,x1,y1,w,col){ctx.lineCap='round';ctx.strokeStyle=PO;ctx.lineWidth=w+1.2;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke()}
function person(sx,sy,L,o={}){
 const sd=o.seed||0,ph=o.ph||0,mv=o.moving?1:0,work=!!o.tool&&o.work;
 const st=Math.sin(ph)*mv,bob=mv?Math.abs(Math.cos(ph))*.7:0;
 const fem=!!o.female&&!L.robe&&!['milizia','pirata','arciere','capomastro','soldato'].includes(o.role);
 let tun=L.var?PALT[sd%PALT.length]:shade(L.b,(hash(sd,3)-.5)*.22);if(fem&&L.var)tun=PALT[(sd*3+1)%PALT.length];
 const hose=L.h||shade(PALT[(sd+4)%PALT.length],-.25),skin=o.skin||SKIN[0],hair=o.hair||HAIR[0];
 ctx.save();ctx.translate(sx,sy);
 ctx.fillStyle='rgba(20,30,10,.32)';ctx.beginPath();ctx.ellipse(.5,0,5.2,1.9,0,0,7);ctx.fill();
 if(o.flip)ctx.scale(-1,1);ctx.translate(0,-bob);ctx.lineJoin='round';
 // braccio dietro
 const sw=st*3;limb(-2.2,-17.5,-2.8-sw*.8,-11,2,shade(tun,-.3));ctx.fillStyle=shade(skin,-.15);ctx.beginPath();ctx.arc(-2.8-sw*.8,-10.6,1,0,7);ctx.fill();
 // gambe
 if(fem||L.robe||L.long){const hem=L.robe||fem?-0.6:-4;
  if(hem<-1){limb(-1.1,-6,-1.1+sw,-.9,2,hose);limb(1.1,-6,1.1-sw,-.9,2,hose)}
  ctx.fillStyle='#2e1e10';ctx.beginPath();ctx.ellipse(-1+sw*.8,-.4,1.8,.9,0,0,7);ctx.ellipse(1.2-sw*.8,-.4,1.8,.9,0,0,7);ctx.fill()}
 else{limb(-1.2,-10,-1.2+sw,-1.2,2.3,hose);limb(1.2,-10,1.2-sw,-1.2,2.3,shade(hose,.08));ctx.fillStyle='#2e1e10';ctx.strokeStyle=PO;ctx.lineWidth=.6;
  for(const [x] of [[-1.2+sw],[1.2-sw]]){ctx.beginPath();ctx.ellipse(x+.7,-.7,1.9,1.1,0,0,7);ctx.fill();ctx.stroke()}}
 // corpo
 const g=ctx.createLinearGradient(-4,0,4,0);g.addColorStop(0,shade(tun,.12));g.addColorStop(.6,tun);g.addColorStop(1,shade(tun,-.3));ctx.fillStyle=g;ctx.strokeStyle=PO;ctx.lineWidth=.7;ctx.beginPath();
 const hemY=(fem||L.robe)?-.8:L.long?-4:-8.4,hw=(fem||L.robe)?4.6:L.long?4.2:3.9,swy=(fem||L.robe)?st*.8:0;
 ctx.moveTo(-3.1,-19.6);ctx.quadraticCurveTo(0,-20.6,3.1,-19.6);ctx.quadraticCurveTo(3.6,-16,2.7,-13);ctx.quadraticCurveTo(hw*.8,-9,hw+swy,hemY);ctx.quadraticCurveTo(0,hemY+.9,-hw+swy,hemY);ctx.quadraticCurveTo(-hw*.8,-9,-2.7,-13);ctx.quadraticCurveTo(-3.6,-16,-3.1,-19.6);ctx.closePath();ctx.fill();ctx.stroke();
 if(L.stripe){ctx.save();ctx.clip();ctx.strokeStyle=L.stripe;ctx.lineWidth=1;for(let y=-19;y<-8;y+=2.2){ctx.beginPath();ctx.moveTo(-5,y);ctx.lineTo(5,y);ctx.stroke()}ctx.restore()}
 if(L.surcoatC){ctx.fillStyle=L.surcoatC;ctx.fillRect(-1,-19,2,10)}
 if(L.surcoat){ctx.fillStyle='#f0e8d4';ctx.beginPath();ctx.moveTo(-2.6,-18.5);ctx.lineTo(2.6,-18.5);ctx.lineTo(3.2,-9);ctx.lineTo(-3.2,-9);ctx.closePath();ctx.fill();ctx.fillStyle=C.bl;ctx.fillRect(-.7,-17.5,1.4,7);ctx.fillRect(-2.2,-15.2,4.4,1.4)}
 if(L.apron){ctx.fillStyle=L.apron;ctx.beginPath();ctx.moveTo(-2.4,-14.5);ctx.lineTo(2.4,-14.5);ctx.lineTo(2.9,hemY+1.5);ctx.lineTo(-2.9,hemY+1.5);ctx.closePath();ctx.fill()}
 if(fem&&!L.apron&&sd%2){ctx.fillStyle='#efe6d2';ctx.beginPath();ctx.moveTo(-2.2,-13);ctx.lineTo(2.2,-13);ctx.lineTo(3,-3);ctx.lineTo(-3,-3);ctx.closePath();ctx.fill()}
 ctx.fillStyle=L.rope?'#c8b07a':L.sash||'#3e2614';ctx.fillRect(-3,-13.4,6,1.2);if(!L.rope&&!L.sash){ctx.fillStyle='#c9a64a';ctx.fillRect(.3,-13.4,1.1,1.2)}
 if(L.rope){limb(1.5,-12.8,1.8,-8,.6,'#c8b07a')}
 ctx.fillStyle='rgba(30,15,5,.35)';ctx.beginPath();ctx.moveTo(-1.2,-19.9);ctx.lineTo(0,-18);ctx.lineTo(1.2,-19.9);ctx.fill();
 // testa
 ctx.fillStyle=skin;ctx.fillRect(-.9,-21.4,1.8,2);
 if(fem&&L.hat!=='straw'&&sd%3!==0){ctx.fillStyle=hair;ctx.beginPath();ctx.moveTo(-2.6,-24);ctx.quadraticCurveTo(-4.2,-19,-2.6,-16.5);ctx.lineTo(-.6,-17.5);ctx.lineTo(-1,-23);ctx.fill()}
 ctx.fillStyle=skin;ctx.strokeStyle=PO;ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(.2,-23.5,2.6,3,0,0,7);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.arc(2.7,-23.2,.75,-.9,1.6);ctx.fill();
 ctx.fillStyle='#24160c';ctx.fillRect(1.3,-24.3,.8,.9);ctx.fillStyle='rgba(60,30,15,.6)';ctx.fillRect(1.1,-25.2,1.3,.35);
 ctx.fillStyle='rgba(200,90,70,.35)';ctx.beginPath();ctx.arc(1.2,-22.3,.8,0,7);ctx.fill();
 const male=!fem;const beard=L.beard||(male&&L.beard!==0&&!L.var&&hash(sd,5)<.4)||(male&&L.var&&hash(sd,5)<.35);
 if(L.hat!=='tonsure'||true){ctx.fillStyle=hair;ctx.beginPath();if(L.hat==='tonsure'){ctx.ellipse(-.6,-23.6,2.4,1.6,0,Math.PI*.55,Math.PI*1.5);ctx.fill()}else{ctx.moveTo(2.4,-25);ctx.quadraticCurveTo(1,-27.3,-1.6,-26.2);ctx.quadraticCurveTo(-3.2,-24.6,-2.6,-21.6);ctx.lineTo(-1.2,-21.8);ctx.quadraticCurveTo(-1.4,-24.4,.2,-24.8);ctx.quadraticCurveTo(1.6,-25,2.4,-25);ctx.fill()}}
 if(beard){ctx.fillStyle=L.beard&&L.hat==='bandana'?'#1e140c':hair;ctx.beginPath();ctx.moveTo(-.6,-22.6);ctx.quadraticCurveTo(-.2,-19.6,1.8,-20.2);ctx.quadraticCurveTo(2.9,-20.8,2.6,-22.2);ctx.quadraticCurveTo(1.4,-21.6,-.6,-22.6);ctx.fill()}
 if(L.hat==='bandana'){ctx.fillStyle='#111';ctx.fillRect(1,-24.6,1.6,1.4)}
 hat(L,fem,sd);
 // braccio davanti + attrezzo
 let ang=work?(-2.3+(Math.sin(ph*1.35)+1)*1.05):(.15+st*.35);if(o.tool==='spear'||o.tool==='bow')ang=work?-.2:.35;
 const ax=2.2,ay=-17.6,hx=ax+Math.sin(ang)*6.4,hy=ay+Math.cos(ang)*6.4;
 if(o.carry&&o.carry.n>0)carryItem(o.carry.t,tun);
 limb(ax,ay,hx,hy,2.1,shade(tun,-.08));
 if(o.tool)toolDraw(o.tool,hx,hy,ang);
 ctx.fillStyle=skin;ctx.strokeStyle=PO;ctx.lineWidth=.5;ctx.beginPath();ctx.arc(hx,hy,1.05,0,7);ctx.fill();ctx.stroke();
 if(L.surcoat&&o.tool==='spear'){ctx.save();ctx.translate(-2.6,-13);ctx.fillStyle=C.bl;ctx.strokeStyle='#c9a64a';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-2.6,-4.5);ctx.lineTo(2.6,-4.5);ctx.quadraticCurveTo(2.6,1.5,0,4.5);ctx.quadraticCurveTo(-2.6,1.5,-2.6,-4.5);ctx.fill();ctx.stroke();ctx.fillStyle='#e8b730';ctx.fillRect(-.5,-3.5,1,5);ctx.restore()}
 ctx.restore()}
function hat(L,fem,sd){const t=(fem&&!['straw','hood'].includes(L.hat))?'veil':L.hat;if(!t||t==='tonsure')return;const c=t==='veil'?(sd%2?'#f2ead8':'#c9b48a'):L.hc;ctx.fillStyle=c;ctx.strokeStyle=PO;ctx.lineWidth=.6;
 if(t==='hood'){ctx.beginPath();ctx.moveTo(2.4,-25.4);ctx.quadraticCurveTo(.4,-28.2,-2.4,-26.2);ctx.quadraticCurveTo(-4,-22,-3.4,-19.2);ctx.lineTo(3.6,-19.2);ctx.quadraticCurveTo(2.8,-20.6,1.2,-20.4);ctx.quadraticCurveTo(-.8,-21.4,-.8,-23.2);ctx.quadraticCurveTo(0,-25.2,2.4,-25.4);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-2.2,-26);ctx.quadraticCurveTo(-5.5,-26,-6.2,-22.5);ctx.lineTo(-5.2,-22.5);ctx.quadraticCurveTo(-4.6,-24.6,-2,-24.6);ctx.fill()}
 if(t==='coif'||t==='veil'){ctx.beginPath();ctx.moveTo(2.2,-25.2);ctx.quadraticCurveTo(.2,-27.6,-2.4,-26);ctx.quadraticCurveTo(-3.6,-23.4,-2.8,-21);ctx.lineTo(-1.2,-21);ctx.quadraticCurveTo(-1.2,-23.8,.6,-24.6);ctx.closePath();ctx.fill();ctx.stroke();
  if(t==='veil'){ctx.beginPath();ctx.moveTo(-2.8,-23);ctx.quadraticCurveTo(-4.4,-19,-3.2,-17.4);ctx.lineTo(-1,-18.6);ctx.lineTo(-1.6,-21.5);ctx.fill()}}
 if(t==='straw'){ctx.beginPath();ctx.ellipse(.2,-25.6,5.6,1.6,0,0,7);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-2.4,-25.8);ctx.quadraticCurveTo(-2,-28.8,.4,-28.9);ctx.quadraticCurveTo(2.8,-28.8,2.8,-25.8);ctx.fill();ctx.stroke();ctx.fillStyle='#8a3a22';ctx.fillRect(-2.3,-26.6,5,.9)}
 if(t==='felt'){ctx.beginPath();ctx.ellipse(.3,-25.4,3.8,1.1,-.08,0,7);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-2.3,-25.6);ctx.quadraticCurveTo(-1.6,-28.6,.6,-28.4);ctx.quadraticCurveTo(2.6,-28,2.5,-25.6);ctx.fill();ctx.stroke();if(L.lamp){ctx.fillStyle='#ffe27a';ctx.beginPath();ctx.arc(2.4,-27,.9,0,7);ctx.fill()}}
 if(t==='bycocket'){ctx.beginPath();ctx.moveTo(-3.5,-25);ctx.lineTo(4.8,-26.6);ctx.lineTo(1.8,-25);ctx.quadraticCurveTo(1.5,-29,-1,-28.6);ctx.quadraticCurveTo(-2.8,-28,-3.5,-25);ctx.fill();ctx.stroke();ctx.strokeStyle='#e8d8a0';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(-1.6,-27.8);ctx.quadraticCurveTo(-4.6,-31,-5.4,-28);ctx.stroke()}
 if(t==='bandana'){ctx.beginPath();ctx.moveTo(2.3,-25.3);ctx.quadraticCurveTo(.2,-27.5,-2.5,-25.8);ctx.quadraticCurveTo(-3.2,-24,-2.6,-23);ctx.lineTo(2.6,-24.4);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-2.4,-24.6);ctx.lineTo(-5,-22.6);ctx.lineTo(-4,-22);ctx.closePath();ctx.fill()}
 if(t==='nordic'){ctx.beginPath();ctx.moveTo(-2.7,-25);ctx.quadraticCurveTo(-2.6,-29,.2,-29.2);ctx.quadraticCurveTo(3,-29,3,-25);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=shade(c,-.3);ctx.fillRect(1.6,-25.4,1,3.6);ctx.fillRect(-2.7,-25.6,5.7,1)}
 if(t==='fur'){ctx.beginPath();ctx.moveTo(-2.6,-25);ctx.quadraticCurveTo(-1.6,-30,.6,-29.6);ctx.quadraticCurveTo(2.8,-29,2.7,-25);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=shade(c,-.25);ctx.beginPath();ctx.ellipse(.2,-25,3.6,1.5,0,0,7);ctx.fill();ctx.strokeStyle='rgba(255,230,180,.35)';ctx.lineWidth=.5;for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(i,-25.6);ctx.lineTo(i+.4,-24.2);ctx.stroke()}}
 if(t==='conical'){ctx.beginPath();ctx.moveTo(-2.8,-24.8);ctx.lineTo(.4,-31);ctx.lineTo(3.1,-24.8);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.moveTo(-1.6,-25);ctx.lineTo(.2,-29.6);ctx.lineTo(-.2,-25);ctx.fill();ctx.fillStyle=shade(c,-.3);ctx.fillRect(-2.8,-25.4,5.9,1)}
 if(t==='turban'){for(let i=0;i<3;i++){ctx.fillStyle=i%2?shade(c,-.12):c;ctx.beginPath();ctx.ellipse(.2,-25.6-i*1.4,3.4-i*.5,1.5,i%2?.15:-.15,0,7);ctx.fill();ctx.stroke()}ctx.fillStyle='#b8302a';ctx.beginPath();ctx.arc(.2,-29.6,.9,0,7);ctx.fill()}
 if(t==='kettle'){ctx.beginPath();ctx.ellipse(.2,-25.2,4.8,1.3,0,0,7);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-2.5,-25.3);ctx.quadraticCurveTo(-2.4,-28.8,.2,-28.8);ctx.quadraticCurveTo(2.8,-28.8,2.9,-25.3);ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.45)';ctx.beginPath();ctx.ellipse(-.6,-27.4,1,.6,0,0,7);ctx.fill()}}
function toolDraw(t,hx,hy,ang){ctx.save();ctx.translate(hx,hy);ctx.rotate(-ang+Math.PI);ctx.lineCap='round';
 if(t==='axe'||t==='pick'||t==='hammer'){ctx.strokeStyle='#6b4423';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(0,2);ctx.lineTo(0,-8);ctx.stroke();ctx.fillStyle='#c4c9cf';ctx.strokeStyle='#3a3a3a';ctx.lineWidth=.5;
  if(t==='axe'){ctx.beginPath();ctx.moveTo(0,-8);ctx.quadraticCurveTo(4,-9,3.6,-5);ctx.lineTo(0,-6);ctx.closePath();ctx.fill();ctx.stroke()}else if(t==='pick'){ctx.beginPath();ctx.moveTo(-4.5,-6);ctx.quadraticCurveTo(0,-9.6,4.5,-6);ctx.lineTo(0,-8);ctx.closePath();ctx.fill();ctx.stroke()}else{ctx.fillStyle='#7a7a7a';ctx.fillRect(-2,-9.5,4,2.4)}}
 if(t==='sword'){ctx.strokeStyle='#dfe4ea';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.8,-9);ctx.stroke();ctx.strokeStyle='#8a6a2a';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-2,.3);ctx.lineTo(2,-.3);ctx.stroke()}
 ctx.restore();
 if(t==='spear'){limb(hx,hy+6,hx+1,hy-17,.8,'#6b4423');ctx.fillStyle='#d8dde2';ctx.beginPath();ctx.moveTo(hx-.4,hy-17);ctx.lineTo(hx+1.4,hy-21.5);ctx.lineTo(hx+2.2,hy-16.6);ctx.fill()}
 if(t==='bow'){ctx.strokeStyle='#6b4423';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(hx-1.5,hy,6,-1.25,1.25);ctx.stroke();ctx.strokeStyle='#eee';ctx.lineWidth=.4;ctx.beginPath();ctx.moveTo(hx+.5,hy-5.7);ctx.lineTo(hx+.5,hy+5.7);ctx.stroke()}}
function carryItem(t,tun){ctx.save();ctx.strokeStyle=PO;ctx.lineWidth=.6;
 if(t==='legna'){for(let i=0;i<3;i++){ctx.fillStyle=i%2?'#7a4a24':'#8a5a2b';rr(-6,-21.5+i*1.9,11,2,1);ctx.fill();ctx.stroke();ctx.fillStyle='#e0b37a';ctx.beginPath();ctx.arc(5,-20.5+i*1.9,.9,0,7);ctx.fill()}}
 else if(t==='assi'){ctx.fillStyle='#d8a868';for(let i=0;i<3;i++){ctx.fillRect(-7,-21.5+i*1.3,13,1.2);ctx.strokeRect(-7,-21.5+i*1.3,13,1.2)}}
 else if(t==='pietra'){ctx.fillStyle='#a8a59a';ctx.beginPath();ctx.moveTo(-1,-12);ctx.lineTo(-.2,-16);ctx.lineTo(3.6,-16.4);ctx.lineTo(4.6,-12.4);ctx.closePath();ctx.fill();ctx.stroke()}
 else if(t==='cibo'){ctx.fillStyle='#a8743f';rr(-6,-17,4.4,5,1.2);ctx.fill();ctx.stroke();ctx.fillStyle='#c0302a';ctx.beginPath();ctx.arc(-4.8,-17.2,1,0,7);ctx.arc(-3,-17.4,1,0,7);ctx.fill()}
 else{ctx.fillStyle='#cdb88e';ctx.beginPath();ctx.ellipse(-4.6,-15,2.6,3,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#ffd23a';ctx.beginPath();ctx.arc(-4.6,-18.4,1,0,7);ctx.fill()}
 ctx.restore()}
function ship(sx,sy,sc,sail,emb){ctx.save();ctx.translate(sx,sy);ctx.scale(sc,sc);ctx.fillStyle='rgba(10,40,70,.3)';ctx.beginPath();ctx.ellipse(0,5,26,7,0,0,7);ctx.fill();
 ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,4,25+Math.sin(time*3)*2,6,0,0,Math.PI);ctx.stroke();
 const hg=ctx.createLinearGradient(0,-6,0,5);hg.addColorStop(0,'#8a5a32');hg.addColorStop(1,'#4a2c14');ctx.fillStyle=hg;ctx.strokeStyle='#2b1a0c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-24,-7);ctx.quadraticCurveTo(-20,4,-12,4);ctx.lineTo(13,4);ctx.quadraticCurveTo(22,2,26,-9);ctx.lineTo(20,-6);ctx.lineTo(-20,-5);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#e8b730';ctx.fillRect(-18,-4,34,1.2);ctx.strokeStyle='#3a2412';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(0,-44);ctx.moveTo(-14,-36);ctx.lineTo(14,-36);ctx.stroke();
 const wv=Math.sin(time*2)*2;ctx.fillStyle=sail;ctx.strokeStyle='rgba(0,0,0,.4)';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(-13,-36);ctx.quadraticCurveTo(-1+wv,-24,-13,-11);ctx.lineTo(13,-11);ctx.quadraticCurveTo(15+wv,-24,13,-36);ctx.closePath();ctx.fill();ctx.stroke();
 if(emb){ctx.fillStyle=emb;ctx.beginPath();ctx.arc(1,-23,5,0,7);ctx.fill();ctx.fillStyle='#e8b730';ctx.beginPath();ctx.arc(1,-23,1.8,0,7);ctx.fill()}
 ctx.fillStyle='#c0302a';ctx.beginPath();ctx.moveTo(0,-44);ctx.lineTo(9,-41+wv*.5);ctx.lineTo(0,-38);ctx.fill();ctx.restore()}

// ---------- TERRENO DIPINTO ----------
const WB={x0:-N*TW/2-64,y0:-64,w:N*TW+128,h:N*TH+128},MR=.5;
let terr=null,noisePat=null;
function blurC(src,f){const s=mk(src.width/f,src.height/f),g=s.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,0,0,s.width,s.height);const o=mk(src.width,src.height),go=o.getContext('2d');go.imageSmoothingQuality='high';go.drawImage(s,0,0,o.width,o.height);return o}
function tintC(src,col){const o=mk(src.width,src.height),g=o.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,o.width,o.height);return o}
function plaza(x,y){const p=pal();if(!p)return false;const r=p.lv>=3?2:1;return x>=p.x-r&&x<p.x+2+r&&y>=p.y-r&&y<p.y+2+r}
function pathLvl(x,y){if(!inMap(x,y))return 0;if(plaza(x,y))return 2;return tLvl(S.trf[y*N+x]||0)}
function grassCol(x,y){const n1=vn(x*.17,y*.17),n2=vn(x*.45+20,y*.45+7);let c=mix('#5c9636','#8dbd4a',n1);if(n2>.66)c=mix('#8dbd4a','#b4c25a',(n2-.66)*2.2);return c}
function renderTerrain(){
 const mw=WB.w*MR,mh=WB.h*MR,toM=(x,y)=>{const s=S2(x,y);return [(s[0]-WB.x0)*MR,(s[1]-WB.y0)*MR]};
 const dia=(g,x,y,e=0)=>{const a=toM(x,y),b=toM(x+1,y),c=toM(x+1,y+1),d=toM(x,y+1);g.beginPath();g.moveTo(a[0],a[1]-e);g.lineTo(b[0]+e,b[1]);g.lineTo(c[0],c[1]+e);g.lineTo(d[0]-e,d[1]);g.closePath();g.fill()};
 const m=mk(mw,mh),mg=m.getContext('2d');mg.fillStyle='#fff';
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const t=S.tiles[y*N+x];if(t!==T.W&&t!==T.PLANK)dia(mg,x,y,.7)}
 const rb=blurC(blurC(m,6),4);{const g=rb.getContext('2d'),id=g.getImageData(0,0,rb.width,rb.height),d=id.data;for(let i=3;i<d.length;i+=4){d[i]=clamp((d[i]-96)*3.2,0,255);d[i-1]=d[i-2]=d[i-3]=255}g.putImageData(id,0,0)}
 const sh=tintC(blurC(m,14),'#8fe0d8');
 const cl=mk(mw,mh),cg=cl.getContext('2d');cg.fillStyle='#e2cc90';cg.fillRect(0,0,mw,mh);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const t=S.tiles[y*N+x];if(t===T.W||t===T.PLANK)continue;let c;
  if(occ[y*N+x])c='#9c8a62';else if(t===T.SAND)c='#e2cc90';else{c=grassCol(x,y);const pl=pathLvl(x,y);if(pl===1)c=mix('#b39b6c','#a48a5c',hash(x,y))}
  cg.fillStyle=c;dia(cg,x,y,1.2)}
 const lb=blurC(cl,3),lg=lb.getContext('2d');lg.globalCompositeOperation='destination-in';lg.drawImage(rb,0,0);
 if(!terr)terr=mk(WB.w,WB.h);const g=terr.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,WB.w,WB.h);
 g.globalAlpha=.55;g.drawImage(sh,0,0,WB.w,WB.h);g.globalAlpha=1;
 g.drawImage(tintC(rb,'#7a6338'),0,9,WB.w,WB.h);g.drawImage(tintC(rb,'#a68d5a'),0,5,WB.w,WB.h);g.drawImage(tintC(rb,'#c9b27a'),0,2.5,WB.w,WB.h);
 g.drawImage(lb,0,0,WB.w,WB.h);
 if(!noisePat){const n=mk(256,256),ng=n.getContext('2d'),id=ng.createImageData(256,256),d=id.data;for(let i=0;i<d.length;i+=4){const v=Math.random()<.5?0:255;d[i]=d[i+1]=d[i+2]=v;d[i+3]=Math.random()*22}ng.putImageData(id,0,0);noisePat=g.createPattern(n,'repeat')}
 g.globalCompositeOperation='source-atop';g.fillStyle=noisePat;g.fillRect(0,0,WB.w,WB.h);g.globalCompositeOperation='source-over';
 // dettagli nitidi
 const oc=ctx;ctx=g;g.translate(-WB.x0,-WB.y0);g.lineCap='round';
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const t=S.tiles[y*N+x];if(t===T.W||t===T.PLANK||occ[y*N+x])continue;const pl=pathLvl(x,y);
  if(pl===2){ctx.save();clipPoly([P(x,y),P(x+1,y),P(x+1,y+1),P(x,y+1)]);for(let u=.04;u<1;u+=.13)for(let v=.04;v<1;v+=.13){const j=hash(x*9+u*50,y*9+v*50);const s=P(x+u+(j-.5)*.05,y+v+(hash(v*40+x,u*40+y)-.5)*.05);const sh2=150+j*45|0;ctx.fillStyle=`rgb(${sh2},${sh2-8},${sh2-22})`;ctx.strokeStyle='rgba(70,60,45,.55)';ctx.lineWidth=.6;ctx.beginPath();ctx.ellipse(s[0],s[1],3.4,1.9,0,0,7);ctx.fill();ctx.stroke()}ctx.restore();continue}
  if(pl===1){for(let k=0;k<3;k++){const s=P(x+hash(x,y,k),y+hash(y,x,k));ctx.fillStyle='rgba(120,100,70,.6)';ctx.beginPath();ctx.ellipse(s[0],s[1],1.4,.8,0,0,7);ctx.fill()}continue}
  if(t===T.GRASS){const nt=3+hash(x,y,1)*4|0;for(let k=0;k<nt;k++){const s=P(x+.1+hash(x,y,k+2)*.8,y+.1+hash(y,x,k+3)*.8);const dk=hash(x,k,y)<.55;ctx.strokeStyle=dk?'rgba(55,95,30,.65)':'rgba(190,225,110,.6)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(s[0]-2,s[1]);ctx.lineTo(s[0]-3,s[1]-4);ctx.moveTo(s[0],s[1]);ctx.lineTo(s[0],s[1]-5);ctx.moveTo(s[0]+2,s[1]);ctx.lineTo(s[0]+3,s[1]-4);ctx.stroke()}
   if(hash(x,y,9)<.16){const fc=['#fff6e0','#ffd84a','#ff8fb0','#b48cff'][hash(x,y,10)*4|0];const s=P(x+.3+hash(x,y,11)*.4,y+.3+hash(y,x,12)*.4);for(let k=0;k<5;k++){ctx.fillStyle=fc;ctx.beginPath();ctx.arc(s[0]+Math.cos(k*1.3)*4*hash(k,x),s[1]+Math.sin(k*1.3)*2*hash(k,y),1.3,0,7);ctx.fill()}}
   if(hash(x,y,13)<.06){const s=P(x+.5,y+.5);ctx.fillStyle='#a8a296';ctx.beginPath();ctx.ellipse(s[0],s[1],3,1.8,0,0,7);ctx.fill()}}
  else if(t===T.SAND&&hash(x,y,14)<.25){const s=P(x+hash(x,y,15)*.8+.1,y+hash(y,x,16)*.8+.1);ctx.fillStyle=hash(x,y,17)<.5?'#f4ead0':'#b8a274';ctx.beginPath();ctx.ellipse(s[0],s[1],1.6,1,0,0,7);ctx.fill()}}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){if(S.tiles[y*N+x]!==T.PLANK)continue;const A=P(x,y),B=P(x+1,y),Cc=P(x+1,y+1),Dd=P(x,y+1);
  poly([[A[0],A[1]+8],[B[0],B[1]+8],[Cc[0],Cc[1]+8],[Dd[0],Dd[1]+8]],'rgba(10,40,60,.3)');
  for(const [px,py] of [[x+.1,y+.9],[x+.9,y+.9],[x+.9,y+.1],[x+.5,y+.95]]){const s=P(px,py);ctx.fillStyle='#3a2412';ctx.fillRect(s[0]-1.6,s[1]-2,3.2,12)}
  if(tile(x,y+1)!==T.PLANK)poly([Dd,Cc,[Cc[0],Cc[1]+4],[Dd[0],Dd[1]+4]],'#5a3a1e');if(tile(x+1,y)!==T.PLANK)poly([Cc,B,[B[0],B[1]+4],[Cc[0],Cc[1]+4]],'#4a2e14');
  for(let i=0;i<5;i++){const a=P(x+i/5,y),b2=P(x+(i+1)/5,y),c2=P(x+(i+1)/5,y+1),d2=P(x+i/5,y+1);poly([a,b2,c2,d2],hash(x*5+i,y)<.5?'#ae7a44':'#9c6a3a','rgba(50,25,8,.6)',.6)}}
 ctx=oc;return terr}
export { bHasPng, C, DRAW, ER, HAIR, LIT, LOOK, OL, P, PALT, PO, S2, SC, SPR_TOP, WB, bSprite, banner, barrel, bb, blurC, box, bushSprite, carryItem, clipPoly, cone, crate, crenCyl, crenel, ctx, cyl, dome, door, edge, face, flag, fline, gable, gableY, grassCol, hat, lights, limb, mk, pathLvl, person, plaza, poly, pyr, renderTerrain, rockSprite, roofTex, rows, rr, sack, setTime, shadowF, ship, smoke, sprite, srand, terr, texF, timber, time, tintC, toolDraw, treeSprite, wallMask, win };

// ---------- texture animate e piccoli elementi (generate una volta e messe in cache) ----------
let onEvict=null;
const setEvict=f=>{onEvict=f};
const setLit=v=>{LIT=v};
const frameC=new Map();
function frame(key,w,h,ox,oy,fn){let s=frameC.get(key);if(s){frameC.delete(key);frameC.set(key,s);return s}const c=mk(w*SC,h*SC),g=c.getContext('2d');g.scale(SC,SC);g.translate(ox,oy);g.lineJoin='round';g.lineCap='round';
 const oc=ctx,ol=lights,ot=time;ctx=g;lights=[];try{fn()}catch(e){console.error(e)}s={c,ox,oy,w,h,l:lights};ctx=oc;lights=ol;time=ot;frameC.set(key,s);
 if(frameC.size>2600){const k=frameC.keys().next().value;const e=frameC.get(k);frameC.delete(k);if(onEvict)onEvict(e)}return s}
function personTex(key,L,o){return frame('p|'+key,44,62,22,54,()=>person(0,0,L,{...o,flip:false}))}
function flagTex(col,em,k){return frame(`flag|${col}|${em}|${k}`,26,30,3,26,()=>{time=k/8*Math.PI/2;flag(0,0,0,col,0,em)})}
function shipTex(sail,emb,k){return frame(`ship|${sail}|${emb}|${k}`,72,66,36,52,()=>{time=k/6*Math.PI;ship(0,0,1,sail,emb)})}
function fireTex(k){return frame('fire|'+k,20,26,10,22,()=>{const t=k/6*Math.PI*2/10*6;for(let i=0;i<3;i++){ctx.fillStyle=['#ff9a2a','#ffcf4a','#ff6a1a'][i];ctx.beginPath();const hh=9+Math.sin(t*10/6*6+i*2)*3;ctx.moveTo(-4+i*2,0);ctx.quadraticCurveTo(-3+i*2,-hh,-1+i*2+Math.sin(t*8+i),-hh-3);ctx.quadraticCurveTo(i*2,-hh*.4,2+i*2,0);ctx.fill()}})}
function firePit(){return frame('firepit',18,8,9,4,()=>{ctx.fillStyle='#5a4a3a';ctx.beginPath();ctx.ellipse(0,0,7,3,0,0,7);ctx.fill()})}
function sawTex(){return frame('saw',18,18,9,9,()=>{ctx.fillStyle='#d0d0d0';ctx.strokeStyle='#666';ctx.lineWidth=.6;ctx.beginPath();for(let i=0;i<16;i++){const a=i/16*Math.PI*2;ctx.lineTo(Math.cos(a)*(i%2?5.5:7),Math.sin(a)*(i%2?5.5:7))}ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#777';ctx.beginPath();ctx.arc(0,0,1.5,0,7);ctx.fill()})}
function signTex(){return frame('sign',14,12,5,1,()=>{ctx.fillStyle='#c08a2a';ctx.fillRect(-4,0,8,7);ctx.strokeStyle=OL;ctx.strokeRect(-4,0,8,7);ctx.fillStyle='#f4efe4';ctx.fillRect(-1.5,2,3,3.5)})}
function lanternTex(){return frame('lantern',8,18,2,16,()=>{edge([0,0],[0,-14],'#4a2c14',1.2);ctx.fillStyle='#ffd070';ctx.beginPath();ctx.arc(2,-13,2,0,7);ctx.fill()})}
function softTex(key,size,inner,outer){return frame(key,size,size,size/2,size/2,()=>{const g=ctx.createRadialGradient(0,0,0,0,0,size/2);g.addColorStop(0,inner);g.addColorStop(1,outer);ctx.fillStyle=g;ctx.fillRect(-size/2,-size/2,size,size)})}
const glowTex=()=>softTex('glow',48,'rgba(255,255,255,1)','rgba(255,255,255,0)');
const puffTex=()=>softTex('puff',24,'rgba(255,255,255,.9)','rgba(255,255,255,0)');
function markTex(){return frame('mark',18,18,9,9,()=>{ctx.fillStyle='#e04030';ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,7,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText('!',0,4)})}
function rubbleTex(w,id){return sprite(`rubble|${w}|${id%7}`,w,w,40,()=>{const s=P(w/2,w/2);for(let i=0;i<9;i++){const a=hash(id,i)*6.28,r=hash(i,id)*12*w;ctx.fillStyle=i%2?'#6a5a48':'#8a7a64';ctx.beginPath();ctx.ellipse(s[0]+Math.cos(a)*r,s[1]+Math.sin(a)*r*.5-2,5,3,0,0,7);ctx.fill()}
 edge([s[0]-8,s[1]],[s[0]+2,s[1]-10],'#2a1a0c',2);edge([s[0]+6,s[1]+2],[s[0]+3,s[1]-8],'#2a1a0c',2)})}
function scaffoldTex(w,h){return sprite(`scaffold|${w}|${h}`,w,h,40,()=>{const hh=28;for(const [px,py] of [[.08,h-.08],[w-.08,h-.08],[w-.08,.08]])edge(P(px,py),P(px,py,hh),'#8a6238',1.8);
 for(const z of [hh*.45,hh*.9]){const a=P(.08,h-.08,z),c=P(w-.08,h-.08,z),e=P(w-.08,.08,z);edge(a,c,'#a87a48',2.2);edge(c,e,'#8a6238',2.2)}})}
function plankStubTex(){return sprite('plankstub',1,1,20,()=>{const s=P(.5,.5);for(let i=0;i<3;i++)edge([s[0]-14+i*14,s[1]+5],[s[0]-14+i*14,s[1]-8],'#5a3a1e',2.4)})}
function plankBoardTex(i){return sprite('plankboard|'+i,1,1,4,()=>{const a=P(i/5,0),b2=P((i+1)/5,0),c=P((i+1)/5,1),dd=P(i/5,1);poly([a,b2,c,dd],'#ae7a44','rgba(50,25,8,.6)',.6)})}
function gullTex(k){return frame('gull|'+k,16,8,8,5,()=>{const f=[-3,0,3][k];ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-6,f);ctx.quadraticCurveTo(-2,-4,0,0);ctx.quadraticCurveTo(2,-4,6,f);ctx.stroke()})}
function cloudTex(){return frame('cloud',380,180,190,90,()=>{for(const [x,y,rx,ry] of [[0,0,170,70],[90,20,110,50]]){const g=ctx.createRadialGradient(x,y,0,x,y,rx);g.addColorStop(0,'rgba(20,40,40,.08)');g.addColorStop(.7,'rgba(20,40,40,.07)');g.addColorStop(1,'rgba(20,40,40,0)');ctx.fillStyle=g;ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);ctx.beginPath();ctx.arc(0,0,rx,0,7);ctx.fill();ctx.restore()}})}
function sparkTex(){return frame('spark',14,6,7,4,()=>{ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-5,0);ctx.quadraticCurveTo(0,-2,5,0);ctx.stroke()})}
function waterCanvas(){const s=256,c=mk(s,s),g=c.getContext('2d');g.fillStyle='#2a7bb0';g.fillRect(0,0,s,s);
 const blob=(x,y,r,col)=>{for(const ox of [-s,0,s])for(const oy of [-s,0,s]){const gr=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x+ox-r,y+oy-r,r*2,r*2)}};
 srand=42;for(let i=0;i<26;i++)blob(sr()*s,sr()*s,30+sr()*60,sr()<.5?'rgba(70,160,205,.28)':'rgba(15,70,120,.25)');
 g.strokeStyle='rgba(190,230,250,.18)';g.lineWidth=1.2;for(let i=0;i<40;i++){const x=sr()*s,y=sr()*s,l=8+sr()*14;for(const ox of [-s,0,s])for(const oy of [-s,0,s]){g.beginPath();g.moveTo(x+ox-l,y+oy);g.quadraticCurveTo(x+ox,y+oy-2,x+ox+l,y+oy);g.stroke()}}
 return c}
export { frame,personTex,flagTex,shipTex,fireTex,firePit,sawTex,signTex,lanternTex,glowTex,puffTex,markTex,rubbleTex,scaffoldTex,plankStubTex,plankBoardTex,gullTex,cloudTex,sparkTex,waterCanvas,setEvict,setLit,sr,SKIN };

// ---------- soldati della Terraferma: fanti, arcieri, picchieri, cavalieri, catapulte ----------
const TAU2=Math.PI*2;
function horse(ph,col,blanket){const g=Math.sin(ph)*3,g2=Math.sin(ph+Math.PI)*3;ctx.strokeStyle=PO;ctx.lineWidth=.8;
 ctx.fillStyle='rgba(20,30,10,.3)';ctx.beginPath();ctx.ellipse(1,0,13,2.6,0,0,7);ctx.fill();
 const leg=(x,dx)=>{limb(x,-9,x+dx,-.6,2.1,shade(col,-.2))};leg(-7,g);leg(-4,g2);leg(6,g2);leg(9,g);
 ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(1,-12,11,5.2,0,0,7);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(8,-14);ctx.quadraticCurveTo(12,-22,14,-24);ctx.lineTo(18,-21.5);ctx.quadraticCurveTo(17,-19,15,-18.5);ctx.quadraticCurveTo(13,-15,11,-10);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle=shade(col,-.45);ctx.beginPath();ctx.moveTo(9,-16);ctx.quadraticCurveTo(12,-24,14,-25);ctx.lineTo(13,-22);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(-10,-13);ctx.quadraticCurveTo(-15,-12+g*.3,-14,-5);ctx.lineWidth=2;ctx.strokeStyle=shade(col,-.45);ctx.stroke();
 ctx.fillStyle=blanket;ctx.beginPath();ctx.moveTo(-4,-17);ctx.lineTo(5,-17);ctx.lineTo(6,-9);ctx.lineTo(-5,-9);ctx.closePath();ctx.fill();ctx.fillStyle='#e8b730';ctx.fillRect(-5,-10,11,1);
 ctx.fillStyle='#111';ctx.beginPath();ctx.arc(15.6,-22.2,.6,0,7);ctx.fill()}
function catapult(k,team){const arm=-1.2+k*.25;ctx.strokeStyle=PO;ctx.lineWidth=.8;ctx.fillStyle='rgba(20,30,10,.3)';ctx.beginPath();ctx.ellipse(0,0,15,3,0,0,7);ctx.fill();
 ctx.fillStyle='#7a4a24';ctx.fillRect(-13,-7,26,4);ctx.strokeRect(-13,-7,26,4);
 for(const x of [-9,9]){ctx.fillStyle='#5a3a1e';ctx.beginPath();ctx.arc(x,-2.5,3.4,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#a87a48';ctx.beginPath();ctx.arc(x,-2.5,1,0,7);ctx.fill()}
 limb(-4,-7,0,-17,1.8,'#6b4423');limb(4,-7,0,-17,1.8,'#6b4423');
 ctx.save();ctx.translate(0,-15);ctx.rotate(arm);limb(0,0,-16,0,1.6,'#8a5a32');ctx.fillStyle='#5a3a1e';ctx.beginPath();ctx.arc(-16,-1,2.4,0,7);ctx.fill();if(k<4){ctx.fillStyle='#8d8d86';ctx.beginPath();ctx.arc(-16,-2.6,1.8,0,7);ctx.fill()}ctx.restore();
 ctx.fillStyle=team;ctx.fillRect(10,-12,4,3)}
/** Texture di un soldato: look (es. 'milizia', 'nord'), tipo di unità, fase dell'animazione. */
function soldierTex(look,unit,o){o={...o,seed:Math.abs(Math.floor(o.seed||0))};const L=LOOK[look]||LOOK.milizia;const mv=!!o.moving,wk=!!o.work;let f=0;
 if(unit==='catapulte'){f=wk?Math.floor(((o.ph||0)%TAU2+TAU2)%TAU2/TAU2*6):5;return frame(`cat|${o.team}|${f}`,40,34,20,28,()=>catapult(f,o.team))}
 if(wk||mv){const per=wk&&unit!=='cavalieri'?TAU2/1.35:TAU2;f=Math.floor((((o.ph||0)%per)+per)%per/per*8);}
 const tool=unit==='arcieri'?'bow':unit==='picchieri'?'spear':unit==='cavalieri'?'spear':'sword';
 const ph=f/8*(wk&&unit!=='cavalieri'?TAU2/1.35:TAU2);const key=`s|${look}|${unit}|${o.seed%4}|${wk?1:0}|${mv?1:0}|${f}`;
 if(unit==='cavalieri')return frame(key,48,66,20,56,()=>{horse(mv?ph:0,['#6b4423','#3a2a1e','#9a7048','#d8d0c0'][o.seed%4],o.team);ctx.save();ctx.translate(0,-11);person(0,0,L,{seed:o.seed,ph,moving:false,work:wk,tool,role:'soldato',hair:HAIR[o.seed%HAIR.length],skin:SKIN[o.seed%SKIN.length]});ctx.restore()});
 return frame(key,44,62,22,54,()=>person(0,0,L,{seed:o.seed,ph,moving:mv,work:wk,tool,role:'soldato',hair:HAIR[o.seed%HAIR.length],skin:SKIN[o.seed%SKIN.length]}))}
export { soldierTex };
