// @ts-nocheck — modulo portato dalla versione a file unico: i tipi verranno aggiunti un po' alla volta
// Multiplayer con Firebase Realtime Database: un giocatore (host) simula il mondo, gli altri vedono e inviano comandi
import { S,ents,raid,rebuild,resetEnts,happiness,offline,bById,fixSand,tLvl,newGame } from './engine';
import { N,RES,JOBS } from './data';
import { execCmd,pRec } from './commands';
import { emit,showToast,modal } from './bus';
import { defaultFirebaseConfig } from './firebaseConfig';
// ================= MULTIPLAYER (Firebase) =================
let MP=false,isHost=false,UID='local',MYNAME='',WID=null,NET=null,curActor=null,joinT=0,hostInfo=null,online={},worldInfo=null,inviteCode='',inLobby=false,cmdSub=false,pruneN=0;
const env=import.meta.env;
const D0=defaultFirebaseConfig;
const fbCfg={apiKey:env.VITE_FIREBASE_API_KEY||D0.apiKey,authDomain:env.VITE_FIREBASE_AUTH_DOMAIN||D0.authDomain,databaseURL:env.VITE_FIREBASE_DATABASE_URL||D0.databaseURL,projectId:env.VITE_FIREBASE_PROJECT_ID||D0.projectId,storageBucket:env.VITE_FIREBASE_STORAGE_BUCKET||D0.storageBucket,messagingSenderId:env.VITE_FIREBASE_MESSAGING_SENDER_ID||D0.messagingSenderId,appId:env.VITE_FIREBASE_APP_ID||D0.appId};
const NETOK=!!window.__MOCKNET||!!(fbCfg.apiKey&&fbCfg.databaseURL);
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const clean=o=>JSON.parse(JSON.stringify(o));
const rid=n=>{let s='';const a='abcdefghijkmnpqrstuvwxyz23456789';for(let i=0;i<n;i++)s+=a[Math.floor(Math.random()*a.length)];return s};
async function makeFB(){
 const [A,Au,D]=await Promise.all([import('firebase/app'),import('firebase/auth'),import('firebase/database')]);
 const app=A.initializeApp(fbCfg),auth=Au.getAuth(app);
 const user=auth.currentUser||await new Promise(res=>{const un=Au.onAuthStateChanged(auth,u=>{if(u){un();res(u)}else Au.signInAnonymously(auth).catch(e=>{console.error(e);res(null)})})});
 if(!user)throw new Error('Accesso anonimo non riuscito: abilitalo nella console Firebase');
 const db=D.getDatabase(app);let off=0;D.onValue(D.ref(db,'.info/serverTimeOffset'),s=>off=s.val()||0);const r=p=>D.ref(db,p);
 return {uid:user.uid,set:(p,v)=>D.set(r(p),v),update:(p,v)=>D.update(r(p),v),push:(p,v)=>D.push(r(p),v),remove:p=>D.remove(r(p)),
  get:async p=>(await D.get(r(p))).val(),on:(p,cb)=>D.onValue(r(p),s=>cb(s.val())),
  onLast:(p,n,cb)=>D.onChildAdded(D.query(r(p),D.limitToLast(n)),s=>cb(s.key,s.val())),
  onAdd:(p,cb,since)=>D.onChildAdded(since!=null?D.query(r(p),D.orderByChild('t'),D.startAt(since)):r(p),s=>cb(s.key,s.val())),
  onDisc:p=>D.onDisconnect(r(p)).remove(),tx:(p,fn)=>D.runTransaction(r(p),fn),now:()=>Date.now()+off,
  authInfo:()=>{const u=auth.currentUser;if(!u)return {anon:true};const pd=u.providerData&&u.providerData[0]||{};return {anon:u.isAnonymous,name:u.displayName||pd.displayName||'',email:u.email||pd.email||'',photo:u.photoURL||pd.photoURL||''}},
  google:async()=>{const prov=new Au.GoogleAuthProvider();prov.setCustomParameters({prompt:'select_account'});const u=auth.currentUser;
   try{if(u&&u.isAnonymous){const res=await Au.linkWithPopup(u,prov);const pd=res.user.providerData[0]||{};if(!res.user.displayName&&pd.displayName)await Au.updateProfile(res.user,{displayName:pd.displayName,photoURL:pd.photoURL||null});return 'linked'}
    await Au.signInWithPopup(auth,prov);return 'switched'}
   catch(e){if(e&&(e.code==='auth/credential-already-in-use'||e.code==='auth/email-already-in-use')){const cred=Au.GoogleAuthProvider.credentialFromError(e);if(cred){const carry=await carryWorlds();await Au.signInWithCredential(auth,cred);await restoreWorlds(carry,auth.currentUser.uid);return 'switched'}}throw e}},
  signOut:async()=>{await Au.signOut(auth)}}
 // quando l'account Google esisteva già: porto i regni dell'ospite sul nuovo account (finché posso ancora leggere gli inviti)
 async function carryWorlds(){const uid=auth.currentUser.uid;const my=(await D.get(r('users/'+uid+'/worlds'))).val()||{};const out=[];for(const w in my){try{const code=(await D.get(r(`worlds/${w}/invite`))).val();if(code)out.push([w,my[w],code])}catch(e){}}return out}
 async function restoreWorlds(list,uid){for(const [w,name,code] of list){try{await D.set(r(`worlds/${w}/members/${uid}`),code)}catch(e){}try{await D.set(r(`users/${uid}/worlds/${w}`),name)}catch(e){}}}
}
const AUTH_ERR={'auth/popup-blocked':'Il browser ha bloccato la finestra di Google: consenti i popup per questo sito e riprova.','auth/unauthorized-domain':'Questo indirizzo non è autorizzato in Firebase (Authentication → Domini autorizzati).','auth/network-request-failed':'Connessione assente: riprova tra poco.','auth/operation-not-allowed':'L\'accesso con Google non è attivo nel progetto Firebase.'};
const authInfo=()=>NET&&NET.authInfo?NET.authInfo():{anon:true};
/** Collega l'account Google. Se era già usato altrove, cambia account (e ricarica la pagina per ripartire pulito). */
async function googleSignIn(){if(!NET||!NET.google)throw new Error('Accesso Google non disponibile in questa versione');
 try{const how=await NET.google();const i=authInfo();if(i.name&&(!MYNAME||MYNAME==='Tu')){MYNAME=i.name.split(' ')[0];lsSet('rdm_name',MYNAME);NET.set('users/'+UID+'/name',MYNAME)}
  if(how==='switched'){setTimeout(()=>location.reload(),600)}return how}
 catch(e){if(e&&e.code==='auth/popup-closed-by-user'||e&&e.code==='auth/cancelled-popup-request')return 'cancelled';throw new Error(AUTH_ERR[e&&e.code]||(e&&e.message)||String(e))}}
async function googleSignOut(){if(NET&&NET.signOut){await NET.signOut();lsSet('rdm_name','');location.href=location.pathname}}


function act(type,a={}){const who={uid:UID,name:MYNAME||'Tu'};
 if(!MP||isHost){curActor=who;try{return execCmd(type,a,who)}finally{curActor=null}}
 NET.push(`worlds/${WID}/cmds`,clean({type,a,uid:UID,n:MYNAME,t:NET.now()}));return true}
function bcast(msg,type){const c=curActor;curActor=null;toast(msg,type);curActor=c}
// ---- messaggi per tutti ----
function toast(msg,type=''){if(MP&&isHost){if(curActor&&curActor.uid!==UID){sendLog({to:curActor.uid,m:msg,ty:type});return}if(!curActor)sendLog({m:msg,ty:type})}showToast(msg,type)}
function announce(html){modal(html);if(MP&&isHost)sendLog({md:html})}
function sendLog(o){NET.push(`worlds/${WID}/log`,clean({...o,t:NET.now(),from:UID}))}
function onLog(v){if(!v||v.from===UID||(v.to&&v.to!==UID))return;if(v.md)modal(v.md);else if(v.m)showToast(v.m,v.ty||'')}

// ---- codifica dello stato ----
const CK=['v','t','idc','res','nextRaid','raids','nextEvent','quest','festa','flags','stats','auto','growT','saved','happy','players','gift','land','army','armyQ','camp','reports'];
const JK=Object.keys(JOBS),STK=['idle','wander','toNode','gather','toDrop','toWork','toWorkBack','atWork','hide'];
const r1=x=>Math.round((x||0)*10)/10;
function encCore(){const o={};for(const k of CK)o[k]=S[k];o.res={};for(const r of RES)o.res[r]=r1(S.res[r]);o.saved=S.saved=Date.now();return clean(o)}
function encB(b){return clean({id:b.id,t:b.t,x:b.x,y:b.y,lv:b.lv,hp:Math.round(b.hp),build:r1(b.build),tot:b.tot,up:b.up?1:0,dmg:b.dmg?1:0,worker:b.worker||0,stock:Math.floor(b.stock||0),ship:b.ship?{k:b.ship.k,left:Math.round(b.ship.left)}:null,q:(b.q||[]).map(r1),vq:(b.vq||[]).map(r1),help:b.help||null})}
const arr=x=>x?Object.values(x):[];
function decB(o){return {...o,up:!!o.up,dmg:!!o.dmg,q:arr(o.q),vq:arr(o.vq),ship:o.ship||null,help:o.help||null,cd:0,stock:o.stock||0,worker:o.worker||0}}
const encV=v=>[v.id,Math.round(v.x*100),Math.round(v.y*100),JK.indexOf(v.job),STK.indexOf(v.st),RES.indexOf(v.carry.t),v.carry.n||0,(v.inside?1:0)|(v.hidden?2:0)|(v.f?4:0),v.work||0,v.name];
function encUnits(){return clean({v:S.vil.map(encV),m:S.mil.map(m=>[m.id,Math.round(m.x*100),Math.round(m.y*100),Math.round(m.hp),m.max,m.home,m.dmg]),p:ents.pir.map(p=>[p.id,Math.round(p.x*100),Math.round(p.y*100),Math.round(p.hp),p.max,p.dmg,p.look||'pirata']),
 r:{who:raid.who||'pirati',a:raid.active?1:0,w:r1(raid.warn),b:raid.boat||null,t:r1(raid.t),k:raid.killed||0,d:raid.destroyed||0,tot:raid.total||0,l:raid.lost||{}}})}
function fullState(){const nodes={};for(const n of S.nodes)nodes['n'+n.id]=[n.t,n.x,n.y,Math.round(n.amt)];const b={};for(const x of S.b)b['b'+x.id]=encB(x);
 return {core:encCore(),map:{tiles:S.tiles.join(''),trf:S.trf.map(v=>v|0)},nodes,b,u:encUnits()}}
let lastOut={b:{},n:{},map:''},uT=0,outT=0,outN=0;
function syncOut(full){if(!MP||!isHost)return;if(++outN%10===0)full=true;const up={},P0='s/';
 up[P0+'core']=encCore();
 const seen=new Set();for(const b of S.b){const k='b'+b.id,e=encB(b),s=JSON.stringify(e);seen.add(k);if(full||lastOut.b[k]!==s){up[P0+'b/'+k]=e;lastOut.b[k]=s}}
 for(const k in lastOut.b)if(!seen.has(k)){up[P0+'b/'+k]=null;delete lastOut.b[k]}
 const sn=new Set();for(const n of S.nodes){const k='n'+n.id,e=[n.t,n.x,n.y,Math.round(n.amt)],s=e.join();sn.add(k);if(full||lastOut.n[k]!==s){up[P0+'nodes/'+k]=e;lastOut.n[k]=s}}
 for(const k in lastOut.n)if(!sn.has(k)){up[P0+'nodes/'+k]=null;delete lastOut.n[k]}
 const sig=S.tiles.join('')+'|'+S.trf.map(tLvl).join('');if(full||sig!==lastOut.map){lastOut.map=sig;up[P0+'map']={tiles:S.tiles.join(''),trf:S.trf.map(v=>v|0)}}
 NET.update(`worlds/${WID}`,up)}
function syncUnits(){if(MP&&isHost)NET.set(`worlds/${WID}/s/u`,encUnits())}
function applyPart(part,v){
 if(part==='core'){const q=S.quest;for(const k of CK)if(v[k]!==undefined)S[k]=v[k];S.flags=S.flags||{};S.players=S.players||{};S.gift=S.gift||{};S.stats=Object.assign({plat:0,exped:0,raidsWon:0,born:0},S.stats||{});S.armyQ=arr(S.armyQ);S.camp=arr(S.camp).map(c=>({...c,units:Object.assign({fanti:0,arcieri:0,picchieri:0,cavalieri:0,catapulte:0},c.units||{})}));S.reports=arr(S.reports).map(r=>({...r,rounds:arr(r.rounds)}));if(S.land)S.land.prov=arr(S.land.prov);if(q!==S.quest)emit('quest');return}
 if(part==='map'){S.tiles=String(v.tiles).split('').map(Number);S.trf=arr(v.trf).map(x=>x||0);while(S.trf.length<N*N)S.trf.push(0);fixSand();rebuild();return}
 if(part==='nodes'){S.nodes=Object.entries(v||{}).map(([k,a])=>({id:+k.slice(1),t:a[0],x:a[1],y:a[2],amt:a[3]}));rebuild();return}
 if(part==='b'){S.b=arr(v).map(decB).sort((a,b)=>a.id-b.id);rebuild();emit('changed');return}
 if(part==='u'){const mk2=(list,old,fn)=>{const m=new Map(old.map(o=>[o.id,o]));return arr(list).map(a=>{let o=m.get(a[0]);const tx=a[1]/100,ty=a[2]/100;if(!o)o={id:a[0],x:tx,y:ty,path:[],ph:Math.random()*6,dir:1,tg:0,tm:0,cd:0,rp:0,line:'',carry:{t:null,n:0}};o.tx=tx;o.ty=ty;fn(o,a);return o})};
  S.vil=mk2(v.v,S.vil,(o,a)=>{o.job=JK[a[3]]||'libero';o.st=STK[a[4]]||'idle';o.carry={t:RES[a[5]]||null,n:a[6]||0};o.inside=!!(a[7]&1);o.hidden=!!(a[7]&2);o.f=!!(a[7]&4);o.work=a[8]||0;o.name=a[9]||''});
  S.mil=mk2(v.m,S.mil,(o,a)=>{o.hp=a[3];o.max=a[4];o.home=a[5];o.dmg=a[6]});
  ents.pir=mk2(v.p,ents.pir,(o,a)=>{o.hp=a[3];o.max=a[4];o.dmg=a[5];o.look=a[6]||'pirata'});
  const r=v.r||{};raid.who=r.who||'pirati';raid.active=!!r.a;raid.warn=r.w||0;raid.boat=r.b||null;raid.t=r.t||0;raid.killed=r.k||0;raid.destroyed=r.d||0;raid.total=r.tot||0;raid.lost=r.l||{};}}
function applyFull(st){for(const p of ['core','map','nodes','b','u'])if(st[p]!=null)applyPart(p,st[p]);else if(p==='nodes'||p==='b'||p==='u')applyPart(p,{})}
function guestUpdate(dt){
 S.t+=dt;if(raid.warn>0&&!raid.active)raid.warn=Math.max(0,raid.warn-dt);
 const lerpU=(u,spd)=>{if(u.tx==null)return;const dx=u.tx-u.x,dy=u.ty-u.y,d=Math.hypot(dx,dy);if(d>4){u.x=u.tx;u.y=u.ty;u.mv=false;return}if(d<.01){u.mv=false;return}const s=Math.max(spd,d*1.8)*dt;if(s>=d){u.x=u.tx;u.y=u.ty}else{u.x+=dx/d*s;u.y+=dy/d*s}u.mv=true;u.ph=(u.ph||0)+dt*10;u.dir=dx-dy>=0?1:-1};
 for(const v of S.vil){lerpU(v,1.7);if(v.st==='gather')v.ph+=dt*6}for(const m of S.mil)lerpU(m,2);for(const p of ents.pir){lerpU(p,1.5);if(!p.mv)p.ph=(p.ph||0)+dt*5}
 for(const b of S.b){if(b.build>0&&!b.dmg)b.build=Math.max(.05,b.build-dt);if(b.ship)b.ship.left=Math.max(1,b.ship.left-dt);if(b.vq&&b.vq.length)b.vq[0]=Math.max(0,b.vq[0]-dt)}
 for(const f of ents.fx)f.t+=dt;ents.fx=ents.fx.filter(f=>f.t<f.d)}

// ---- host: chi tiene il mondo in vita ----
const STALE=20000;
function checkHost(){if(!MP)return;const h=hostInfo,me=!!h&&h.uid===UID;
 if(me&&!isHost)becomeHost();else if(!me&&isHost){isHost=false;showToast('Ora il regno è gestito da '+(h?h.n:'un altro giocatore'))}
 if((!h||NET.now()-h.t>STALE)&&!document.hidden)tryHost()}
function tryHost(){return NET.tx(`worlds/${WID}/host`,c=>(!c||NET.now()-c.t>STALE||c.uid===UID)?{uid:UID,n:MYNAME,t:NET.now()}:undefined)}
function hostTick(){if(!MP)return;if(isHost){NET.update(`worlds/${WID}/host`,{t:NET.now()});if(++pruneN%15===0)NET.get(`worlds/${WID}/log`).then(l=>{if(!l)return;const up={},lim=NET.now()-90000;for(const k in l)if(!l[k]||!l[k].t||l[k].t<lim)up[k]=null;if(Object.keys(up).length)NET.update(`worlds/${WID}/log`,up)});if(pruneN%15===7)pruneChat()}else checkHost()}
// ---------- chat tra giocatori dello stesso regno ----------
const CHATMAX=60;let chat=[],chatSub=false,lastSend=0;
function pruneChat(){NET.get(`worlds/${WID}/chat`).then(c=>{if(!c)return;const ks=Object.keys(c).sort();if(ks.length<=CHATMAX)return;const up={};for(const k of ks.slice(0,ks.length-CHATMAX))up[k]=null;NET.update(`worlds/${WID}/chat`,up)}).catch(()=>{})}
function subChat(){if(chatSub)return;chatSub=true;chat=[];
 const add=(k,v)=>{if(!v||!v.txt||chat.some(m=>m.k===k))return;chat.push({k,uid:v.uid,n:String(v.n||'Amico').slice(0,24),txt:String(v.txt).slice(0,200),t:v.t||0});chat.sort((a,b)=>a.t-b.t);if(chat.length>CHATMAX)chat.splice(0,chat.length-CHATMAX);emit('chat',chat[chat.length-1])};
 if(NET.onLast)NET.onLast(`worlds/${WID}/chat`,40,add);else NET.onAdd(`worlds/${WID}/chat`,add)}
const chatMsgs=()=>chat;
/** Gli altri giocatori online adesso in questo regno (io escluso). */
const othersOnline=()=>MP?Object.entries(online||{}).filter(([u,v])=>u!==UID&&v).map(([u,v])=>({uid:u,n:v.n||'Amico'})):[];
function sendChat(txt){txt=String(txt||'').replace(/\s+/g,' ').trim().slice(0,200);if(!txt||!MP)return false;const now=Date.now();if(now-lastSend<800)return false;lastSend=now;
 NET.push(`worlds/${WID}/chat`,{uid:UID,n:MYNAME||'Tu',txt,t:NET.now()});return true}
function becomeHost(){isHost=true;NET.onDisc(`worlds/${WID}/host`);
 for(const v of S.vil){v.path=[];v.st='idle';v.tg=0;v.tm=0;v.inside=false;v.hidden=false;v.line=v.line||'';delete v.tx}
 for(const m of S.mil){m.path=[];m.cd=0;delete m.tx}for(const p of ents.pir){p.path=[];p.tg=0;p.cd=0;p.rp=0;p.dmg=p.dmg||6;delete p.tx}
 raid.lost=raid.lost||{};rebuild();lastOut={b:{},n:{},map:''};
 offline();syncOut(true);syncUnits();
 if(!cmdSub){cmdSub=true;NET.onAdd(`worlds/${WID}/cmds`,(k,c)=>{if(!isHost||!c)return;NET.remove(`worlds/${WID}/cmds/${k}`);if(NET.now()-(c.t||0)>60000)return;const who={uid:c.uid,name:c.n||'Amico'};curActor=who;try{execCmd(c.type,c.a||{},who)}catch(e){console.error(e)}finally{curActor=null}})}}
addEventListener('visibilitychange',()=>{if(!MP)return;if(document.hidden&&isHost){syncOut(true);syncUnits();isHost=false;NET.remove(`worlds/${WID}/host`)}else if(!document.hidden)setTimeout(checkHost,500)});

// ---- lobby, creazione e inviti ----
async function listMyWorlds(){return (await NET.get('users/'+UID+'/worlds'))||{}}
function setName(nm){MYNAME=nm;lsSet('rdm_name',nm);NET.set('users/'+UID+'/name',nm)}
function inviteFromUrl(){const q=new URLSearchParams(location.search);return {w:q.get('w'),k:q.get('k')}}
async function createWorld(name){const w='w'+rid(11);
 await NET.set(`worlds/${w}/info`,{owner:UID,name,created:NET.now()});await NET.set(`worlds/${w}/members/${UID}`,'owner');await NET.set(`worlds/${w}/invite`,rid(10));await NET.set(`users/${UID}/worlds/${w}`,name);
 newGame();pRec(UID,MYNAME);await NET.set(`worlds/${w}/s`,clean(fullState()));await enterWorld(w,true)}
async function joinWorld(w,k){try{await NET.set(`worlds/${w}/members/${UID}`,k)}catch(e){}const info=await NET.get(`worlds/${w}/info`);if(!info)throw new Error('invito non valido o scaduto');await NET.set(`users/${UID}/worlds/${w}`,info.name);history.replaceState(null,'',location.pathname);await enterWorld(w)}
async function enterWorld(w,fresh){
 const st=await NET.get(`worlds/${w}/s`);if(!st)throw new Error('il regno non esiste o non hai il permesso');
 WID=w;MP=true;inLobby=false;worldInfo=await NET.get(`worlds/${w}/info`);inviteCode=await NET.get(`worlds/${w}/invite`)||'';
 resetEnts();S.vil=[];S.mil=[];applyFull(st);happiness();emit('entered');
 joinT=NET.now();NET.set(`worlds/${WID}/online/${UID}`,{n:MYNAME,t:joinT});NET.onDisc(`worlds/${WID}/online/${UID}`);
 NET.on(`worlds/${WID}/online`,v=>{online=v||{};emit('online')});subChat();
 for(const part of ['core','b','nodes','map','u'])NET.on(`worlds/${WID}/s/${part}`,v=>{if(!isHost&&v!=null)applyPart(part,v)});
 NET.onAdd(`worlds/${WID}/log`,(k,v)=>onLog(v),joinT);
 NET.on(`worlds/${WID}/host`,h=>{hostInfo=h;checkHost()});
 setInterval(hostTick,4000);
 act('hello');showToast(`Benvenuto nel regno «${worldInfo?worldInfo.name:''}»`,'good');if(fresh)setTimeout(()=>emit('intro'),300)}
function inviteLink(){return `${location.origin}${location.pathname}?w=${WID}&k=${inviteCode}`}

function setInLobby(v){inLobby=v}
let netReady=false;const isNetReady=()=>netReady;
async function initNet(){NET=window.__MOCKNET||await makeFB();UID=NET.uid;MYNAME=lsGet('rdm_name')||'';netReady=true;emit('lobby');return true}
function netTick(dt){if(!MP||!isHost)return;uT-=dt;outT-=dt;if(uT<=0){uT=.6;syncUnits()}if(outT<=0){outT=1;syncOut(false)}}
const netInfo=()=>({MP,isHost,UID,WID,online,hostInfo,worldInfo,MYNAME,NETOK});
export { chatMsgs,othersOnline,sendChat,authInfo,googleSignIn,googleSignOut,isNetReady,MP,isHost,UID,MYNAME,WID,NETOK,inLobby,online,hostInfo,worldInfo,act,toast,announce,bcast,initNet,netTick,guestUpdate,listMyWorlds,setName,inviteFromUrl,createWorld,joinWorld,enterWorld,inviteLink,setInLobby,netInfo,lsGet,lsSet };
