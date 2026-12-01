// @ts-nocheck — modulo portato dalla versione a file unico: i tipi verranno aggiunti un po' alla volta
// Motore di gioco: stato, mappa, abitanti, economia, costruzioni, combattimento, salvataggio
import { N,TW,TH,T,RES,RN,RI,RC,TH_NAMES,AGES,TH_UP,TH_STORE,BUILDERS,SAVE_KEY,VCOST,VTIME,VQMAX,BD,CATS,EXPED,JOBS,GATHER,NM,NF,SN } from './data';
import { rnd,clamp,pick,fmt,fmtT,esc,D4,D8,shade } from './util';
import { toast,announce,MP,inLobby } from './net';
import { emit } from './bus';
import { updateLand, offlineLand, initLand, pickRaider, raidRepelled, resBonus } from './land';
// ================= STATO =================
let S, occ, nodeAt, shore, ents={pir:[],proj:[],fx:[]};
const inMap=(x,y)=>x>=0&&y>=0&&x<N&&y<N;
let terrDirty=true;
const takeTerrDirty=()=>{const d=terrDirty;terrDirty=false;return d};
const tLvl=v=>v>=110?2:v>=28?1:0;
function fx(x,y,txt,c){ents.fx.push({x,y,txt,c,t:0,d:1.6})}
function hitFx(x,y){if(Math.random()<.4)ents.fx.push({x,y,txt:'✶',c:'#fff4a0',t:0,d:.4})}
function resetEnts(){ents.pir=[];ents.proj=[];ents.fx=[]}
function resetRaid(){Object.assign(raid,{active:false,warn:0,boat:null,t:0,lost:{},killed:0,destroyed:0,total:0})}
let speed=1;const setSpeed=v=>{speed=v};
let raid={active:false,warn:0,boat:null,t:0,lost:{},killed:0,destroyed:0,total:0};
function newGame(){
 S={v:2,t:0,idc:1,res:{legna:120,pietra:0,cibo:80,oro:0,assi:0},tiles:[],nodes:[],b:[],vil:[],mil:[],nextRaid:1e9,raids:0,nextEvent:240,quest:0,festa:0,flags:{},stats:{plat:0,exped:0,raidsWon:0,born:0},auto:true,growT:0,players:{},gift:{},saved:Date.now(),trf:new Array(N*N).fill(0)};
 S.happy=60;genMap();
 addBuilding('palazzo',21,21,1,true);
 rebuild();
 for(let i=0;i<3;i++)spawnVillager(['boscaiolo','boscaiolo','raccoglitore'][i]);
}
function genMap(){
 const t=new Array(N*N).fill(T.W), c=N/2, ph=[Math.random()*6,Math.random()*6,Math.random()*6];
 const carve=(cx,cy,R0,amp)=>{for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=x+.5-cx,dy=y+.5-cy,a=Math.atan2(dy,dx),r=Math.hypot(dx,dy);
  const R=R0+amp*(1.2*Math.sin(3*a+ph[0])+.7*Math.sin(5*a+ph[1])+.4*Math.sin(7*a+ph[2]));if(r<R)t[y*N+x]=T.GRASS}};
 carve(c,c,7.4,1);
 const isl=[];const a0=Math.random()*6;
 for(let k=0;k<3;k++){const a=a0+k*2.09+Math.random()*.5,d=13+Math.random()*2.5;const ix=c+Math.cos(a)*d,iy=c+Math.sin(a)*d;carve(ix,iy,2.3+Math.random()*.9,.35);isl.push([ix,iy])}
 S.tiles=t; fixSand();
 const free=(x,y)=>t[y*N+x]!==T.W&&!S.nodes.some(n=>n.x===x&&n.y===y)&&!(x>=19&&x<=24&&y>=19&&y<=24);
 const addN=(ty,x,y,amt)=>S.nodes.push({id:S.idc++,t:ty,x,y,amt});
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){if(!free(x,y))continue;const tt=t[y*N+x],dc=Math.hypot(x+.5-c,y+.5-c);
  if(tt===T.GRASS&&dc>3.5&&Math.random()<.27)addN('tree',x,y,60);
  else if(dc>11&&Math.random()<.35)addN(Math.random()<.5?'tree':'rock',x,y,Math.random()<.5?60:200)}
 const spots=[];for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(free(x,y)&&Math.hypot(x+.5-c,y+.5-c)<8)spots.push([x,y]);
 spots.sort(()=>Math.random()-.5);
 let i=0;for(let k=0;k<5;k++){const s=spots[i++];if(s)addN('rock',s[0],s[1],200)}
 for(let k=0;k<2;k++){const s=spots[i++];if(s)addN('gold',s[0],s[1],150)}
 for(let k=0;k<6;k++){const s=spots[i++];if(s)addN('bush',s[0],s[1],40)}
 for(const [ix,iy] of isl){let g=0;for(let y=0;y<N&&g<2;y++)for(let x=0;x<N&&g<2;x++)if(Math.hypot(x+.5-ix,y+.5-iy)<1.6&&free(x,y)){S.nodes=S.nodes.filter(n=>!(n.x===x&&n.y===y));addN('gold',x,y,250);g++}}
}
function fixSand(){const t=S.tiles;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;if(t[i]!==T.GRASS&&t[i]!==T.SAND)continue;
 let w=false;for(const [dx,dy] of D8){const X=x+dx,Y=y+dy;if(!inMap(X,Y)||t[Y*N+X]===T.W){w=true;break}}t[i]=w?T.SAND:T.GRASS}}
function rebuild(){
 occ=new Int32Array(N*N);nodeAt=new Int32Array(N*N);
 for(const b of S.b){if(BD[b.t].tile)continue;const d=BD[b.t];for(let y=0;y<(d.h||1);y++)for(let x=0;x<(d.w||1);x++)occ[(b.y+y)*N+b.x+x]=b.id}
 for(const n of S.nodes)nodeAt[n.y*N+n.x]=n.id;
 shore=new Uint8Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(S.tiles[y*N+x]===T.W)for(const [dx,dy] of D4){const X=x+dx,Y=y+dy;if(inMap(X,Y)&&S.tiles[Y*N+X]!==T.W)shore[y*N+x]=1}
 for(const b of S.b)if(BD[b.t].coast)b.wt=waterNeighbor(b);
 const sig=S.tiles.join('')+'|'+S.b.filter(b=>!BD[b.t].tile).map(b=>b.id+':'+b.x+':'+b.y).join(',')+'|'+(pal()?pal().lv:0);if(sig!==rebuild.sig){rebuild.sig=sig;terrDirty=true}
}
const tile=(x,y)=>inMap(x,y)?S.tiles[y*N+x]:T.W;
const isLand=(x,y)=>{const t=tile(x,y);return t!==T.W};
const bById=id=>S.b.find(b=>b.id===id);
const nById=id=>S.nodes.find(n=>n.id===id);
// ENEMY: mentre si calcola il percorso di un invasore il cancello è chiuso
let ENEMY=false;
const setEnemy=(v)=>{ENEMY=v};
function walkable(x,y){if(!inMap(x,y)||S.tiles[y*N+x]===T.W||nodeAt[y*N+x])return false;const o=occ[y*N+x];if(!o)return true;const b=bById(o);return b&&((b.t==='mura'&&b.dmg)||b.t==='trincea'||(b.t==='cancello'&&(b.dmg||!ENEMY)))}
const pal=()=>S.b.find(b=>b.t==='palazzo');
const pl=()=>pal().lv;
function countB(t,doneOnly){return S.b.filter(b=>b.t===t&&(!doneOnly||(b.build<=0||b.up))).length}
const jobCount=j=>S.vil.filter(v=>v.job===j).length;
function capOf(){let c=TH_STORE[pl()];for(const b of S.b)if(b.t==='magazzino'&&ok(b))c+=300*b.lv;return c}
function popCap(){let c=5;for(const b of S.b)if(b.t==='casa'&&(b.build<=0||b.up)&&!b.dmg)c+=5+2*(b.lv-1);return c}
const ok=b=>!b.dmg&&(b.build<=0||b.up);           // edificio funzionante
const busyBuilders=()=>S.b.filter(b=>b.build>0).length;
function addRes(r,n){const c=capOf();const before=S.res[r];S.res[r]=clamp(S.res[r]+n,0,Math.max(c,before));return Math.round(S.res[r]-before)}
const canPay=c=>Object.keys(c||{}).every(r=>S.res[r]>=c[r]);
function pay(c){for(const r in c)S.res[r]-=c[r]}
function upCost(b){if(b.t==='palazzo')return TH_UP[b.lv+1]?TH_UP[b.lv+1].cost:null;const d=BD[b.t],o={};for(const r in d.cost)o[r]=Math.round(d.cost[r]*Math.pow(1.8,b.lv));return o}
function upTime(b){return b.t==='palazzo'?(TH_UP[b.lv+1]||{}).time:Math.round(BD[b.t].time*Math.pow(1.6,b.lv))}
const maxHp=b=>Math.round((BD[b.t].hp||100)*(1+.5*(b.lv-1)));
const maxLv=b=>b.t==='palazzo'?5:(b.t==='mura'?3:b.t==='trincea'?2:Math.min(3,pl()));

function addBuilding(t,x,y,lv=1,done=false){
 const d=BD[t];const b={id:S.idc++,t,x,y,lv,hp:0,build:done?0:d.time,tot:d.time,up:false,dmg:false,worker:0,stock:0,cd:0,ship:null,q:[],vq:[]};
 b.hp=maxHp(b);S.b.push(b);
 if(!d.tile){for(let yy=0;yy<(d.h||1);yy++)for(let xx=0;xx<(d.w||1);xx++)occ&&(occ[(y+yy)*N+x+xx]=b.id)}
 if(d.coast&&occ)b.wt=waterNeighbor(b);
 return b;
}
function waterNeighbor(b){const d=BD[b.t];for(let y=-1;y<=(d.h||1);y++)for(let x=-1;x<=(d.w||1);x++){const X=b.x+x,Y=b.y+y;if(inMap(X,Y)&&S.tiles[Y*N+X]===T.W&&(x<0||y<0||x>=(d.w||1)||y>=(d.h||1)))return [X,Y]}return null}

function spawnVillager(job='libero',x,y){
 const p=pal();const f=Math.random()<.5;
 const v={id:S.idc++,name:(f?pick(NF):pick(NM))+' '+pick(SN),f,job,x:x??p.x+1,y:y??p.y+2.5,path:[],st:'idle',tg:0,carry:{t:null,n:0},tm:0,work:0,inside:false,hidden:false,ph:Math.random()*6,line:''};
 const sp=findNear(Math.floor(v.x),Math.floor(v.y));v.x=sp[0]+.5;v.y=sp[1]+.5;
 S.vil.push(v);return v;
}
function findNear(x,y){if(walkable(x,y))return [x,y];for(let r=1;r<8;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(walkable(x+dx,y+dy))return [x+dx,y+dy];return [x,y]}

// ================= PATHFINDING =================
const prev=new Int32Array(N*N);
function bfs(sx,sy,goal,limit=N*N){
 prev.fill(-2);const q=[sy*N+sx];prev[q[0]]=-1;let h=0;
 while(h<q.length&&h<limit){const i=q[h++],x=i%N,y=(i/N)|0;
  if(goal(x,y)){const p=[];let k=i;while(prev[k]!==-1){p.push([k%N,(k/N)|0]);k=prev[k]}p.reverse();return p}
  for(const [dx,dy] of D8){const X=x+dx,Y=y+dy;if(!inMap(X,Y))continue;const j=Y*N+X;if(prev[j]!==-2||!walkable(X,Y))continue;
   if(dx&&dy&&(!walkable(x+dx,y)||!walkable(x,y+dy)))continue;prev[j]=i;q.push(j)}}
 return null}
const adj=(x,y,test)=>{for(const [dx,dy] of D4){const X=x+dx,Y=y+dy;if(inMap(X,Y)&&test(X,Y))return [X,Y]}return null};
const adjNodeType=t=>(x,y)=>adj(x,y,(X,Y)=>{const id=nodeAt[Y*N+X];if(!id)return false;const n=nById(id);return n&&n.t===t&&n.amt>0});
const adjB=pred=>(x,y)=>adj(x,y,(X,Y)=>{const id=occ[Y*N+X];if(!id)return false;const b=bById(id);return b&&pred(b)});
const isDrop=b=>(b.t==='palazzo')||(b.t==='magazzino'&&ok(b));
function bAt(x,y){const id=occ[y*N+x];return id?bById(id):null}

// ================= VILLAGERS =================
function moveAlong(u,dt,spd,trk){
 if(!u.path.length)return true;
 const [tx,ty]=u.path[0];const gx=tx+.5,gy=ty+.5,dx=gx-u.x,dy=gy-u.y,d=Math.hypot(dx,dy),s=spd*dt;
 u.ph+=dt*10;u.dir=dx-dy>=0?1:-1;
 if(d<=s){u.x=gx;u.y=gy;u.path.shift();if(trk)track(tx,ty);return !u.path.length}
 u.x+=dx/d*s;u.y+=dy/d*s;return false}
function track(x,y){const i=y*N+x;if(S.tiles[i]===T.PLANK)return;const a=tLvl(S.trf[i]||0);S.trf[i]=Math.min(300,(S.trf[i]||0)+1);if(tLvl(S.trf[i])!==a)terrDirty=true}
function goTo(u,goal){const p=bfs(Math.floor(u.x),Math.floor(u.y),goal);if(!p)return false;u.path=p;return true}
function mult(){return .7+S.happy/100*.5}
function updVillager(v,dt){
 if(raid.active){
  if(v.hidden)return;
  if(v.st!=='hide'){v.inside=false;v.st='hide';if(!goTo(v,adjB(b=>b.t==='palazzo'))){v.hidden=true}return}
  if(moveAlong(v,dt,2.6,true))v.hidden=true;return}
 if(v.hidden||v.st==='hide'){v.hidden=false;v.st='idle';v.path=[]}
 const J=JOBS[v.job];
 if(v.path.length){if(!moveAlong(v,dt,1.7,true))return}
 switch(v.st){
  case 'idle':{
   if(v.carry.n>0&&(v.job==='libero'||!J.res||v.carry.t!==J.res||v.carry.n>=10)){v.st='toDrop';if(!goTo(v,adjB(isDrop))){v.carry.n=0;v.st='idle'}return}
   if(J.node){const g=adjNodeType(J.node);if(goTo(v,g)){v.st='toNode'}else{v.st='wander';v.tm=3;if(!v.warned){v.warned=1}}return}
   if(v.work){const b=bById(v.work);if(!b||!ok(b)){v.work=0;v.job='libero';return}v.st='toWork';if(!goTo(v,adjB(x=>x.id===b.id))){v.st='wander';v.tm=2}return}
   v.st='wander';v.tm=1+Math.random()*3;return}
  case 'wander':{v.tm-=dt;if(v.tm<=0){
    if(v.job!=='libero'){v.st='idle';return}
    const p=pal();const tx=p.x+rnd(-5,6),ty=p.y+rnd(-5,6);if(walkable(tx,ty))goTo(v,(x,y)=>x===tx&&y===ty);v.tm=2+Math.random()*4;}return}
  case 'toNode':{const a=adjNodeType(J.node)(Math.floor(v.x),Math.floor(v.y));if(!a){v.st='idle';return}v.tg=nodeAt[a[1]*N+a[0]];v.st='gather';v.tm=0;v.fx=a;return}
  case 'gather':{const n=nById(v.tg);if(!n||n.amt<=0){v.st='idle';return}
   v.tm+=dt*mult()*resBonus(J.res);v.ph+=dt*6;
   if(v.tm>=1.1){v.tm=0;n.amt--;if(v.carry.t!==J.res){v.carry.t=J.res;v.carry.n=0}v.carry.n++;
    if(n.amt<=0){removeNode(n)}
    if(v.carry.n>=10||n.amt<=0){v.st='idle'}}
   return}
  case 'toDrop':{const got=addRes(v.carry.t,v.carry.n);if(got>0)fx(v.x,v.y,'+'+got+' '+RI[v.carry.t],'#fff');else if(v.carry.n)fx(v.x,v.y,'Magazzini pieni!','#ff9a7a');
   v.carry.n=0;v.st=v.work?'toWorkBack':'idle';
   if(v.work){const b=bById(v.work);if(!b||!goTo(v,adjB(x=>x.id===b.id))){v.st='idle'}}return}
  case 'toWork':case 'toWorkBack':{v.inside=true;v.st='atWork';v.tm=0;return}
  case 'atWork':{const b=bById(v.work);if(!b||!ok(b)){v.inside=false;v.work=0;v.job='libero';v.st='idle';return}
   const d=BD[b.t];if((d.prod||d.conv)&&b.stock>=10){const r=d.conv?d.conv.to:Object.keys(d.prod)[0];b.stock-=10;v.carry={t:r,n:10};v.inside=false;v.st='toDrop';if(!goTo(v,adjB(isDrop))){v.inside=true;v.st='atWork';addRes(r,10)}}
   return}
 }
}
function removeNode(n){S.nodes=S.nodes.filter(x=>x!==n);nodeAt[n.y*N+n.x]=0}

function assignJobs(){
 const free=()=>S.vil.find(v=>v.job==='libero'&&!v.hidden);
 for(const b of S.b){const d=BD[b.t];if(!d.job||!ok(b))continue;
  const w=b.worker&&S.vil.find(v=>v.id===b.worker&&v.work===b.id);
  if(!w){let v=free();if(!v){const gs=GATHER.map(j=>S.vil.filter(x=>x.job===j&&!x.hidden)).sort((a,b)=>b.length-a.length)[0];if(gs.length>1||(gs.length&&S.vil.length>4))v=gs[0];if(v&&v.carry.n){addRes(v.carry.t,v.carry.n);v.carry.n=0}}if(!v){b.worker=0;continue}v.job=d.job;v.work=b.id;v.st='idle';v.path=[];b.worker=v.id}}
 if(S.auto){let v;let guard=0;while((v=free())&&guard++<50){
  const c=capOf();const opts=[['boscaiolo','legna','tree'],['raccoglitore','cibo','bush'],['cavapietre','pietra','rock']].filter(o=>S.nodes.some(n=>n.t===o[2]));
  if(!opts.length)break;opts.sort((a,b)=>S.res[a[1]]/c-S.res[b[1]]/c);v.job=opts[0][0];v.st='idle';v.path=[]}}
}
function releaseWorker(b){const v=S.vil.find(v=>v.work===b.id);if(v){v.work=0;v.job='libero';v.inside=false;v.st='idle'}b.worker=0}

// ================= ECONOMIA =================
function economy(dt){
 const m=mult();
 for(const b of S.b){const d=BD[b.t];if(!ok(b)||!d.job||!b.worker)continue;
  const w=S.vil.find(v=>v.id===b.worker);if(!w||w.hidden)continue;
  const cap=20*b.lv;
  if(d.prod){let r=Object.keys(d.prod)[0],rate=d.prod[r]*b.lv*m;if(b.t==='mercato')rate=.012*S.vil.length*b.lv*m;b.stock=Math.min(cap,b.stock+rate*dt)}
  if(d.conv&&b.stock<cap){const c=d.conv;const need=c.k*c.rate*b.lv*dt*m;if(S.res[c.from]>=need){S.res[c.from]-=need;b.stock+=c.rate*b.lv*dt*m}}
 }
 // consumo cibo
 S.res.cibo=Math.max(0,S.res.cibo-S.vil.length*.045*dt);
 // crescita
 S.growT+=dt;const cap=popCap();
 if(S.growT>=45){S.growT=0;if(S.vil.length<cap&&S.res.cibo>=25&&S.happy>=35){S.res.cibo-=25;const v=spawnVillager('libero');fx(v.x,v.y,'Benvenuto, '+v.name.split(' ')[0]+'!','#ffe8a0')}}
 // ricrescita alberi e bacche
 if(Math.random()<dt/25){const p=pal();for(let k=0;k<20;k++){const x=p.x+rnd(-9,10),y=p.y+rnd(-9,10);if(tile(x,y)===T.GRASS&&walkable(x,y)&&Math.abs(x-p.x-.5)+Math.abs(y-p.y-.5)>3){const n={id:S.idc++,t:Math.random()<.75?'tree':'bush',x,y,amt:0};n.amt=n.t==='tree'?60:40;S.nodes.push(n);nodeAt[y*N+x]=n.id;break}}}
}
function happiness(){
 let h=55;for(const b of S.b){const d=BD[b.t];if(d.happy&&ok(b)&&b.worker)h+=d.happy*b.lv}
 if(S.res.cibo<=0)h-=30;if(S.vil.length>=popCap())h-=5;if(S.festa>0)h+=12;h-=S.b.filter(b=>b.dmg).length*3;
 S.happy=clamp(Math.round(h),0,100)}

// ================= COSTRUZIONE =================
function canPlace(t,x,y){
 const d=BD[t],w=d.w||1,h=d.h||1;
 if(t==='piattaforma'){if(!inMap(x,y)||x<1||y<1||x>N-2||y>N-2)return 'Troppo lontano dal regno';if(tile(x,y)!==T.W)return 'Va posata sull\'acqua';if(S.b.some(b=>BD[b.t].tile&&b.x===x&&b.y===y))return 'Già in costruzione';
  if(!adj(x,y,(X,Y)=>isLand(X,Y)))return 'Deve toccare la terra o un\'altra piattaforma';return ''}
 if(t==='terrapieno'){if(tile(x,y)!==T.PLANK)return 'Va costruito su una piattaforma di assi';if(occ[y*N+x]||nodeAt[y*N+x])return 'Casella occupata';if(S.b.some(b=>BD[b.t].tile&&b.x===x&&b.y===y))return 'Già in costruzione';return ''}
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const X=x+xx,Y=y+yy;if(!inMap(X,Y)||!isLand(X,Y))return 'Serve terraferma';
  if(tile(X,Y)===T.PLANK&&!d.light)return 'Le assi reggono solo edifici leggeri: usa un terrapieno';
  if(occ[Y*N+X]&&!(t==='cancello'&&wallAt(X,Y)))return 'Casella occupata';if(nodeAt[Y*N+X])return 'Prima abbatti alberi o rocce';
  if(S.b.some(b=>BD[b.t].tile&&b.x===X&&b.y===Y))return 'Casella in costruzione'}
 if(d.coast){let c=false;for(let yy=-1;yy<=h;yy++)for(let xx=-1;xx<=w;xx++)if(tile(x+xx,y+yy)===T.W&&inMap(x+xx,y+yy))c=true;if(!c)return 'Va costruito sulla riva'}
 return ''}
// il cancello si può costruire sopra un pezzo di palizzata: lo sostituisce
const wallAt=(x,y)=>{const o=occ[y*N+x];const b=o&&bById(o);return b&&b.t==='mura'?b:null};
function buildLock(t){
 const d=BD[t];if(pl()<d.minTH)return 'Richiede Palazzo liv. '+d.minTH;
 if(countB(t)>=d.max[pl()])return 'Limite raggiunto ('+d.max[pl()]+')';
 if(busyBuilders()>=BUILDERS[pl()])return 'Tutti i capomastri sono occupati';
 if(!canPay(d.cost))return 'Risorse insufficienti';return ''}
function place(t,x,y){
 const lock=buildLock(t);if(lock){toast(lock,'bad');return false}
 const why=canPlace(t,x,y);if(why){toast(why,'bad');return false}
 if(t==='cancello'){const w=wallAt(x,y);if(w){S.b=S.b.filter(o=>o!==w);rebuild()}}
 pay(BD[t].cost);const b=addBuilding(t,x,y);b.tot=b.build=BD[t].time;
 if(BD[t].coast)b.wt=waterNeighbor(b);
 repath(true);
 return true}
function repath(onlyBlocked){for(const v of S.vil){if(!v.path.length||v.st==='hide')continue;if(onlyBlocked&&v.path.every(([px,py])=>walkable(px,py)))continue;v.path=[];v.st='idle';v.inside=false}}
function complete(b,quiet){
 const d=BD[b.t];b.build=0;
 if(d.tile){
  if(b.t==='piattaforma'){S.tiles[b.y*N+b.x]=T.PLANK;S.stats.plat++}else S.tiles[b.y*N+b.x]=T.GRASS;
  S.b=S.b.filter(x=>x!==b);fixSand();rebuild();return}
 if(b.up){b.up=false;b.lv++;b.hp=maxHp(b);
  if(b.t==='palazzo'&&!quiet){const lv=b.lv;
   announce(`<h2>${TH_NAMES[lv]}!</h2><p>Il tuo palazzo è ora di livello ${lv}.${AGES[lv]!==AGES[lv-1]?`<br>Il regno entra nell'<b>${AGES[lv]}</b>.`:''}</p><p>Nuovi edifici, più capomastri (${BUILDERS[lv]}) e magazzini più grandi.</p>`);
   if(lv===2&&S.nextRaid>1e8){S.nextRaid=S.t+300;setTimeout(()=>toast('Al porto si mormora di vele pirata nei paraggi... prepara le difese!','bad'),3000)}}
  else if(!quiet)toast(BD[b.t].n+' potenziato al liv. '+b.lv,'good')}
 else{b.hp=maxHp(b);if(!quiet)toast(d.n+' completato!','good')}
}
function queueVillager(){const p=pal();if(p.dmg){toast('Il Palazzo è in rovina: riparalo prima','bad');return false}
 if(p.vq.length>=VQMAX){toast('Coda piena (max '+VQMAX+')','bad');return false}
 if(S.vil.length+p.vq.length>=popCap()){toast('Non ci sono letti liberi: costruisci o potenzia le Case','bad');return false}
 if(!canPay(VCOST)){toast('Servono 5 cibo e 5 legna','bad');return false}
 pay(VCOST);p.vq.push(VTIME);return true}
function startUpgrade(b){
 const c=upCost(b);if(!c||b.lv>=maxLv(b)){toast(b.t==='palazzo'?'Livello massimo':'Potenzia prima il Palazzo','bad');return}
 if(busyBuilders()>=BUILDERS[pl()]){toast('Tutti i capomastri sono occupati','bad');return}
 if(!canPay(c)){toast('Risorse insufficienti','bad');return}
 if(b.t==='palazzo'){const cap=capOf();if(Object.values(c).some(v=>v>cap)){toast('Magazzini troppo piccoli: costruisci o potenzia i Magazzini','bad');return}}
 pay(c);b.up=true;b.tot=b.build=upTime(b);emit('changed')}
const speedCost=b=>Math.ceil(b.build/8)+1;

// ================= COMBATTIMENTO =================
function scheduleRaid(dt){
 if(raid.active)return;
 if(raid.warn>0){raid.warn-=dt;if(raid.boat){raid.boat.k=1-raid.warn/20}if(raid.warn<=0)startRaid();return}
 if(S.t>=S.nextRaid){
  // scegli approdo
  const p=pal(),c=[];for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(walkable(x,y)&&shoreLand(x,y)&&Math.hypot(x-p.x,y-p.y)>4&&bfs(x,y,adjB(b=>b.t==='palazzo')))c.push([x,y]);
  if(!c.length){S.nextRaid=S.t+120;return}
  const l=pick(c);const w=adj(l[0],l[1],(X,Y)=>tile(X,Y)===T.W)||l;const ang=Math.atan2(w[1]-p.y,w[0]-p.x);
  const rd=pickRaider();raid.who=rd.who;raid.look=rd.look;raid.rname=rd.name;raid.mult=rd.mult;
  raid.boat={x0:w[0]+.5+Math.cos(ang)*14,y0:w[1]+.5+Math.sin(ang)*14,x1:w[0]+.5,y1:w[1]+.5,k:0,land:l,sail:rd.sail,emb:rd.emb};
  raid.warn=20;toast(rd.who==='pirati'?'⚔ Vele nere all\'orizzonte! I pirati attaccano tra 20 secondi!':`⚔ Le navi ${rd.of} puntano sull'isola! Attacco tra 20 secondi!`,'bad');
 }}
function shoreLand(x,y){return !!adj(x,y,(X,Y)=>inMap(X,Y)&&S.tiles[Y*N+X]===T.W)}
function startRaid(){
 const lv=pl(),rm=raid.mult||1,n=Math.min(28,Math.round((2+lv*2+S.raids*1)*Math.min(1.6,rm)));
 raid.active=true;raid.t=0;raid.lost={};raid.killed=0;raid.destroyed=0;raid.total=S.b.filter(b=>!BD[b.t].tile&&b.t!=='mura'&&b.t!=='cancello'&&!BD[b.t].trench).length;
 const [lx,ly]=raid.boat.land;
 for(let i=0;i<n;i++){const hp=Math.round((40+lv*14+S.raids*4)*Math.sqrt(rm));ents.pir.push({look:raid.look||'pirata',id:S.idc++,x:lx+.5+(Math.random()-.5)*.5,y:ly+.5+(Math.random()-.5)*.5,hp,max:hp,dmg:5+lv*1.5,path:[],tg:0,cd:0,ph:Math.random()*6,rp:Math.random()})}
 toast((raid.rname||'I pirati')+(raid.who&&raid.who!=='pirati'?' è sbarcato':' sono sbarcati')+'! Gli abitanti si rifugiano nel palazzo.','bad');
}
function updPirate(p,dt){
 p.cd-=dt;
 // milizia vicina
 const m=S.mil.find(m=>Math.hypot(m.x-p.x,m.y-p.y)<1.1);
 if(m){if(p.cd<=0){p.cd=1;m.hp-=p.dmg;hitFx(m.x,m.y)}return}
 let b=p.tg&&bById(p.tg);
 if(!b||b.dmg){p.tg=0;b=null;p.rp-=dt;if(p.rp>0&&!p.path.length)return;p.rp=.8;
  ENEMY=true;const path=bfs(Math.floor(p.x),Math.floor(p.y),adjB(x=>!x.dmg&&!BD[x.t].tile&&!BD[x.t].trench));ENEMY=false;
  if(!path){p.flee=true;return}p.path=path;const end=path.length?path[path.length-1]:[Math.floor(p.x),Math.floor(p.y)];
  const a=adj(end[0],end[1],(X,Y)=>{const o=bAt(X,Y);return o&&!o.dmg});if(a)p.tg=occ[a[1]*N+a[0]];return}
 if(p.path.length){const tr=trenchAt(p);if(tr)p.hp-=dt*(2.5+2*tr.lv);moveAlong(p,dt,tr?.5:1.5);return}
 if(p.cd<=0){p.cd=1;b.hp-=p.dmg*1.2;hitFx(b.x+.5,b.y+.5);if(b.hp<=0)destroyB(b,p)}
}
// trincea sotto i piedi di un invasore (rallenta e ferisce)
function trenchAt(u){const X=Math.floor(u.x),Y=Math.floor(u.y);if(!inMap(X,Y))return null;const o=occ[Y*N+X];if(!o)return null;const b=bById(o);return b&&b.t==='trincea'&&!(b.build>0&&!b.up)?b:null}
function destroyB(b,p){
 b.hp=0;b.dmg=true;if(b.build>0&&!b.up)b.build=b.build;releaseWorker(b);
 if(b.t!=='mura'&&b.t!=='cancello'){raid.destroyed++;let txt=[];for(const r of ['legna','pietra','cibo','oro']){const s=Math.floor(S.res[r]*.07);if(s>0){S.res[r]-=s;raid.lost[r]=(raid.lost[r]||0)+s;txt.push('-'+s+RI[r])}}if(txt.length)fx(b.x+.5,b.y+.5,txt.join(' '),'#ff8a6a')}
 if(b.t==='mura'||b.t==='cancello')repath(false)
}
// difese del cancello: liv. 2 arcieri, liv. 3 cannone (e gli arcieri restano)
const GATE_ARCH={r:4.8,dmg:9,rate:1.1},GATE_CANN={r:6,dmg:22,rate:3.4,splash:1.2};
function gateDefend(b,dt){
 if(b.lv<2||b.dmg||(b.build>0&&!b.up))return;const cx=b.x+.5,cy=b.y+.5;
 const shoot=(F,ball)=>{let best=null,bd=1e9;for(const p of ents.pir){const dd=Math.hypot(p.x-cx,p.y-cy);if(dd<F.r&&dd<bd){bd=dd;best=p}}if(!best)return false;
  if(ball)ents.proj.push({x0:cx,y0:cy,z0:34,x1:best.x,y1:best.y,t:0,dur:.8,tg:best.id,dmg:F.dmg,ball:1,splash:F.splash});
  else ents.proj.push({x0:cx,y0:cy,z0:32,x1:best.x,y1:best.y,t:0,dur:.35,tg:best.id,dmg:F.dmg});return true};
 b.cd-=dt;if(b.cd<=0&&shoot(GATE_ARCH,false))b.cd=GATE_ARCH.rate;
 if(b.lv>=3){b.cd2=(b.cd2||0)-dt;if(b.cd2<=0&&shoot(GATE_CANN,true))b.cd2=GATE_CANN.rate}
}
function defend(dt){
 for(const b of S.b){const d=BD[b.t];if(b.t==='cancello'){gateDefend(b,dt);continue}if(!d.def||b.dmg||(b.build>0&&!b.up&&b.t!=='palazzo'))continue;
  b.cd-=dt;if(b.cd>0)continue;const w=d.w||1,cx=b.x+w/2,cy=b.y+(d.h||1)/2,F=d.def;const r=F.r+(b.lv-1)*.4;
  let best=null,bd=1e9;for(const p of ents.pir){const dd=Math.hypot(p.x-cx,p.y-cy);if(dd<r&&dd<bd){bd=dd;best=p}}
  if(best){b.cd=F.rate;const dmg=F.dmg*(1+.45*(b.lv-1));
   if(F.splash)ents.proj.push({x0:cx-.25,y0:cy+.3,z0:18,x1:best.x,y1:best.y,t:0,dur:.8,tg:best.id,dmg,ball:1,splash:F.splash+(b.lv-1)*.15});
   else ents.proj.push({x0:cx,y0:cy,z0:b.t==='torre'?50:30,x1:best.x,y1:best.y,t:0,dur:.35,tg:best.id,dmg})}}
}
function updMil(m,dt){
 m.cd-=dt;let t=null,bd=1e9;for(const p of ents.pir){const d=Math.hypot(p.x-m.x,p.y-m.y);if(d<9&&d<bd){bd=d;t=p}}
 if(t){if(bd<1.05){m.path=[];if(m.cd<=0){m.cd=.9;t.hp-=m.dmg;hitFx(t.x,t.y)}return}
  m.rp=(m.rp||0)-dt;if(m.rp<=0||!m.path.length){m.rp=.6;const tx=Math.floor(t.x),ty=Math.floor(t.y);const p=bfs(Math.floor(m.x),Math.floor(m.y),(x,y)=>Math.abs(x-tx)<=1&&Math.abs(y-ty)<=1,1200);if(p)m.path=p}
  moveAlong(m,dt,2);return}
 if(m.path.length){moveAlong(m,dt,1.6);return}
 const h=bById(m.home);if(h&&Math.hypot(h.x+.5-m.x,h.y+.5-m.y)>3)goTo(m,adjB(x=>x.id===h.id));
}
function endRaid(win){
 raid.active=false;raid.boat=null;S.raids++;
 const lostTxt=Object.keys(raid.lost).map(r=>fmt(raid.lost[r])+' '+RI[r]).join(', ')||'nulla';
 const perc=raid.total?Math.round(raid.destroyed/raid.total*100):0;
 const palDown=pal().dmg;
 const stars=win?(raid.destroyed===0?3:(perc<25&&!palDown?2:1)):0;
 const gold=raid.killed*5;addRes('oro',gold);
 if(win){S.stats.raidsWon++;raidRepelled(raid.who||'pirati')}
 for(const p of ents.pir)fx(p.x,p.y,'Ritirata!','#fff');ents.pir=[];
 S.nextRaid=S.t+rnd(360,600);
 announce(`<h2>${win?'Attacco respinto!':(raid.who&&raid.who!=='pirati'?'Gli invasori sono fuggiti col bottino':'I pirati sono fuggiti col bottino')}</h2><div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</div>
 <p>${raid.who&&raid.who!=='pirati'?'Soldati nemici':'Pirati'} abbattuti: <b>${raid.killed}</b> (+${gold} 🪙)<br>Edifici distrutti: <b>${raid.destroyed}</b> (${perc}%)<br>Risorse rubate: ${lostTxt}</p>
 ${raid.destroyed?'<p>Seleziona gli edifici in rovina e premi <b>Ripara</b>.</p>':''}<p><small>Prossimo attacco tra circa ${Math.round((S.nextRaid-S.t)/60)} minuti.</small></p>`);
}
function combat(dt){
 if(!raid.active)return;raid.t+=dt;
 defend(dt);
 for(const p of ents.pir)updPirate(p,dt);
 for(const m of S.mil)updMil(m,dt);
 for(const p of ents.pir)if(p.hp<=0){raid.killed++;fx(p.x,p.y,'+5🪙','#ffe070')}
 ents.pir=ents.pir.filter(p=>p.hp>0);
 for(const m of S.mil)if(m.hp<=0)fx(m.x,m.y,'Caduto in battaglia','#ff8a6a');
 S.mil=S.mil.filter(m=>m.hp>0);
 if(!ents.pir.length)endRaid(true);
 else if(raid.t>150||ents.pir.every(p=>p.flee))endRaid(false);
}

// ================= EVENTI =================
function events(){
 if(S.t<S.nextEvent||raid.active||raid.warn>0)return;S.nextEvent=S.t+rnd(180,320);
 const ev=pick(['raccolto','festa','incendio','pellegrini','mercante','tempesta']);
 if(ev==='raccolto'){const g=addRes('cibo',120);toast(`🌾 Raccolto abbondante! +${g} cibo`,'good')}
 if(ev==='festa'){S.festa=120;toast('🎶 Un menestrello è arrivato al villaggio: festa per 2 minuti! (+12 felicità)','good')}
 if(ev==='incendio'){const c=S.b.filter(b=>ok(b)&&b.t!=='palazzo'&&b.t!=='mura'&&b.t!=='trincea'&&b.t!=='cancello');if(c.length){const b=pick(c);b.hp=Math.round(b.hp*.5);toast(`🔥 Un incendio ha danneggiato: ${BD[b.t].n}`,'bad');fx(b.x+.5,b.y+.5,'🔥','#fff')}}
 if(ev==='pellegrini'){if(S.vil.length<popCap()){spawnVillager();toast('🧳 Un pellegrino ha deciso di restare nel tuo regno!','good')}else{addRes('oro',30);toast('🧳 Dei pellegrini di passaggio lasciano un\'offerta: +30 oro','good')}}
 if(ev==='mercante'){const g=addRes('oro',rnd(20,50));toast(`⛵ Un mercante esotico paga dazio al tuo porto: +${g} oro`,'good')}
 if(ev==='tempesta'){const g=Math.floor(S.res.legna*.08);S.res.legna-=g;toast(`🌧 Una tempesta ha bagnato le cataste: -${g} legna`,'bad')}
}

// ================= UPDATE =================
let assignT=0,questT=0;
function update(dt){
 S.t+=dt;if(S.festa>0)S.festa-=dt;
 for(const b of [...S.b]){if(b.build>0&&!b.dmg){b.build-=dt;if(b.build<=0)complete(b)}
  if(b.dmg)continue;
  if(!raid.active&&b.hp<maxHp(b)&&ok(b))b.hp=Math.min(maxHp(b),b.hp+dt*2);
  if(b.ship){b.ship.left-=dt;if(b.ship.left<=0)shipBack(b)}
  if(b.vq&&b.vq.length){b.vq[0]-=dt;if(b.vq[0]<=0){b.vq.shift();const v=spawnVillager('libero');S.stats.born++;fx(v.x,v.y,'Nuovo abitante: '+v.name.split(' ')[0]+'!','#bfe8ff')}}
  if(b.q.length&&ok(b)){b.q[0]-=dt;if(b.q[0]<=0){b.q.shift();const m={id:S.idc++,home:b.id,x:b.x+.5,y:b.y+1.5,hp:70+20*(b.lv-1),max:70+20*(b.lv-1),dmg:9+3*(b.lv-1),cd:0,path:[],ph:0};const sp=findNear(b.x,b.y+1);m.x=sp[0]+.5;m.y=sp[1]+.5;S.mil.push(m);toast('Un miliziano è pronto a difendere il regno','good')}}}
 assignT-=dt;if(assignT<=0){assignT=1;assignJobs();happiness()}
 economy(dt);
 for(const v of S.vil)updVillager(v,dt);
 if(!raid.active)for(const m of S.mil)updMil(m,dt);
 scheduleRaid(dt);combat(dt);events();updateLand(dt);
 for(const p of ents.proj){p.t+=dt;if(p.t>=p.dur&&!p.done){p.done=1;
  if(p.splash){let n=0;for(const t of ents.pir){const d=Math.hypot(t.x-p.x1,t.y-p.y1);if(d<p.splash){t.hp-=p.dmg*(d<.5?1:.65);n++}}ents.fx.push({x:p.x1,y:p.y1,txt:n>1?'BUM! ×'+n:'BUM!',c:'#ffb040',t:0,d:.9});ents.fx.push({x:p.x1,y:p.y1,txt:'',c:'',t:0,d:.5,boom:1})}
  else{const t=ents.pir.find(x=>x.id===p.tg);if(t){t.hp-=p.dmg;hitFx(t.x,t.y)}}}}
 ents.proj=ents.proj.filter(p=>!p.done);
 for(const f of ents.fx)f.t+=dt;ents.fx=ents.fx.filter(f=>f.t<f.d);
 questT-=dt;if(questT<=0){questT=.5;checkQuest()}
}
function shipBack(b){const e=EXPED.find(x=>x.k===b.ship.k);const l=e.loot();const got=[];for(const r in l){const g=addRes(r,l[r]);if(g)got.push(g+' '+RI[r])}
 S.stats.exped++;b.ship=null;
 if(e.k==='ignoto'&&!S.flags.terraferma&&(S.stats.ignoto=(S.stats.ignoto||0)+1)&&(Math.random()<.45||S.stats.ignoto>=3)){S.flags.terraferma=true;initLand();
  announce(`<h2>Terra all'orizzonte!</h2><p>Dopo giorni di mare aperto, le vedette hanno avvistato una costa immensa: la <b>Terraferma</b>.</p><p>Quattro civiltà se la contendono: il <b>Regno del Nord</b>, l'<b>Orda delle Steppe</b>, l'<b>Impero d'Oriente</b> e il <b>Sultanato del Deserto</b>. Più vicino a te, tra gli scogli, si nasconde l'<b>Arcipelago dei Corsari</b>: le sue isole sono il primo bersaglio ideale.</p><p>Recluta un esercito in Caserma e apri la <b>🗺️ Mappa</b> per conquistarle, una provincia alla volta.</p><p>Bottino: ${got.join(', ')}</p>`)}
 else toast(`⛵ La nave è tornata: ${got.join(', ')||'stive vuote'}`,'good');
 }
function checkQuest(){const q=QUESTS[S.quest];if(!q)return;
 if(q.f()){for(const r in q.r)addRes(r,q.r[r]);toast('📜 Obiettivo completato: '+q.t+' — Ricompensa: '+Object.keys(q.r).map(r=>q.r[r]+RI[r]).join(' '),'good');S.quest++;emit('quest')}}

const QUESTS=[
 {t:'Costruisci una Casa',f:()=>countB('casa',1)>=1,r:{legna:50}},
 {t:'Produci un nuovo abitante dal Palazzo (5 🍞 + 5 🪵)',f:()=>S.stats.born>=1,r:{cibo:30}},
 {t:'Costruisci un Campo di grano',f:()=>countB('campo',1)>=1,r:{cibo:60}},
 {t:'Assegna un cavapietre (menu Abitanti)',f:()=>jobCount('cavapietre')>=1,r:{pietra:40}},
 {t:'Costruisci una Segheria',f:()=>countB('segheria',1)>=1,r:{legna:80}},
 {t:'Allarga l\'isola con una Piattaforma di assi',f:()=>S.stats.plat>=1,r:{assi:20}},
 {t:'Raggiungi 8 abitanti',f:()=>S.vil.length>=8,r:{cibo:100}},
 {t:'Potenzia il Palazzo Centrale al liv. 2',f:()=>pl()>=2,r:{oro:50}},
 {t:'Costruisci una Torre degli arcieri',f:()=>countB('torre',1)>=1,r:{pietra:80}},
 {t:'Costruisci un Porto',f:()=>countB('porto',1)>=1,r:{oro:60}},
 {t:'Completa una spedizione navale',f:()=>S.stats.exped>=1,r:{assi:50}},
 {t:'Respingi un attacco dei pirati',f:()=>S.stats.raidsWon>=1,r:{oro:100}},
 {t:"Raggiungi l'Età Feudale (Palazzo liv. 3)",f:()=>pl()>=3,r:{oro:150}},
 {t:'Raggiungi 25 abitanti',f:()=>S.vil.length>=25,r:{oro:200}},
 {t:'Scopri la Terraferma',f:()=>!!S.flags.terraferma,r:{oro:300}},
 {t:'Recluta 10 soldati per la Terraferma (in Caserma)',f:()=>!!S.army&&Object.values(S.army).reduce((a,b)=>a+b,0)+(S.camp||[]).length*5>=10,r:{cibo:200}},
 {t:'Conquista una provincia della Terraferma',f:()=>!!S.land&&S.land.prov.some(p=>p.owner==='me'),r:{oro:300}},
 {t:"Raggiungi l'Età dei Castelli",f:()=>pl()>=4,r:{oro:400}},
 {t:"Raggiungi l'Età dei Regni",f:()=>pl()>=5,r:{oro:800}},
 {t:'Sottometti una civiltà rivale (conquista la sua capitale)',f:()=>!!S.land&&Object.values(S.land.civs).some(c=>c.defeated),r:{oro:1000}},
 {t:'Diventa Imperatore dei Mari: conquista tutta la Terraferma',f:()=>!!S.flags.imperatore,r:{oro:3000}},
];
// ================= SALVATAGGIO =================
function save(){if(MP||inLobby||raid.active)return;try{S.saved=Date.now();const o={...S,vil:S.vil.map(v=>({id:v.id,name:v.name,f:v.f,job:v.job,x:v.x,y:v.y,work:v.work,carry:v.carry})),mil:S.mil.map(m=>({...m,path:[]}))};localStorage.setItem(SAVE_KEY,JSON.stringify(o))}catch(e){}}
function load(){try{const s=localStorage.getItem(SAVE_KEY);if(!s)return false;const o=JSON.parse(s);if(!o||(o.v!==1&&o.v!==2))return false;S=o;S.v=2;S.trf=S.trf||new Array(N*N).fill(0);
 S.vil=S.vil.map(v=>({...v,path:[],st:'idle',tg:0,tm:0,inside:false,hidden:false,ph:Math.random()*6,line:''}));for(const b of S.b){b.q=b.q||[];b.vq=b.vq||[];b.stock=b.stock||0}
 S.flags=S.flags||{};S.stats=S.stats||{plat:0,exped:0,raidsWon:0};S.stats.born=S.stats.born||0;rebuild();
 for(const v of S.vil){const p=findNear(Math.floor(v.x),Math.floor(v.y));v.x=p[0]+.5;v.y=p[1]+.5}
 offline();return true}catch(e){return false}}
function offline(){
 const away=Math.min((Date.now()-S.saved)/1000,8*3600);if(away<30)return;
 const g={};const add=(r,n)=>{const got=addRes(r,n);if(got>0)g[r]=(g[r]||0)+got};
 for(const b of [...S.b]){const d=BD[b.t];
  if(ok(b)&&d.job&&b.worker){if(d.prod){const r=Object.keys(d.prod)[0];const rate=b.t==='mercato'?.012*S.vil.length*b.lv:d.prod[r]*b.lv;add(r,rate*away*.5)}
   if(d.conv){const n=Math.min(d.conv.rate*b.lv*away*.5,S.res.legna/d.conv.k);S.res.legna-=n*d.conv.k;add('assi',n)}}
  if(b.build>0&&!b.dmg){b.build-=away;if(b.build<=0)complete(b,true)}
  if(b.ship){b.ship.left=Math.max(1,b.ship.left-away)}
  if(b.q.length){b.q[0]=Math.max(.5,b.q[0]-away)}}
 offlineLand(away);
 const txt=Object.keys(g).map(r=>`<b>+${fmt(g[r])}</b> ${RI[r]} ${RN[r]}`).join('<br>');
 setTimeout(()=>announce(`<h2>Bentornato, mio Signore!</h2><p>Sei stato via ${fmtT(away)}. Nel frattempo i tuoi sudditi hanno lavorato:</p><p>${txt||'Le botteghe erano chiuse: nessuna produzione.'}</p><p><small>I cantieri sono andati avanti anche senza di te.</small></p>`),300)}
addEventListener('visibilitychange',()=>{if(document.hidden&&!MP)save()});addEventListener('pagehide',save);
export { setEnemy, setSpeed, takeTerrDirty, fx, hitFx, resetEnts, resetRaid, tLvl, terrDirty, QUESTS, S, addBuilding, addRes, adj, adjB, adjNodeType, assignJobs, bAt, bById, bfs, buildLock, busyBuilders, canPay, canPlace, capOf, checkQuest, combat, complete, countB, defend, destroyB, economy, endRaid, ents, events, findNear, fixSand, genMap, goTo, happiness, inMap, isDrop, isLand, jobCount, load, maxHp, maxLv, moveAlong, mult, nById, newGame, nodeAt, occ, offline, ok, pal, pay, pl, place, popCap, prev, queueVillager, raid, rebuild, releaseWorker, removeNode, repath, save, scheduleRaid, shipBack, shore, shoreLand, spawnVillager, speed, speedCost, startRaid, startUpgrade, tile, track, upCost, upTime, updMil, updPirate, updVillager, update, walkable, waterNeighbor };
export function resetGame(){try{localStorage.removeItem(SAVE_KEY)}catch(e){}resetEnts();resetRaid();newGame();happiness();emit('entered');emit('quest');setTimeout(()=>emit('intro'),100)}
export function startOffline(){if(!load()){newGame();setTimeout(()=>emit('intro'),200)}happiness();emit('entered');emit('quest')}
