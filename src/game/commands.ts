// @ts-nocheck — modulo portato dalla versione a file unico: i tipi verranno aggiunti un po' alla volta
// Comandi del giocatore: ogni azione passa da qui (anche quelle degli amici, eseguite dall'host)
import { S,bById,place,startUpgrade,speedCost,canPay,pay,maxHp,repath,addRes,releaseWorker,pal,rebuild,pl,queueVillager } from './engine';
import { BD,EXPED,RN } from './data';
import { fmtT } from './util';
import { toast,bcast,MP,UID } from './net';
import { trainArmy,launchAttack,makePeace } from './land';
// ---- comandi: chiunque agisce, l'host esegue ----
export function pRec(uid,name){S.players=S.players||{};const p=S.players[uid]=S.players[uid]||{n:name||'?',b:0,h:0,g:0};if(name)p.n=name;return p}
export function repairCost(b){const d=BD[b.t],c=d.cost||{legna:200},o={};for(const r in c)o[r]=Math.ceil(c[r]*.3*b.lv);return o}
export function execCmd(type,a,who){const b=a&&a.bid?bById(a.bid):null;
 switch(type){
 case 'hello':pRec(who.uid,who.name);if(who.uid!==UID)bcast(`👋 ${who.name} è arrivato nel regno`,'good');return true;
 case 'place':if(place(a.t,a.x,a.y)){pRec(who.uid,who.name).b++;if(MP&&who.uid!==UID)bcast(`🔨 ${who.name} costruisce: ${BD[a.t].n}`);return true}return false;
 case 'up':if(b)startUpgrade(b);return;
 case 'speed':if(b&&b.build>0){const c=speedCost(b);if(S.res.oro<c){toast('Oro insufficiente','bad');return}S.res.oro-=c;b.build=.01}return;
 case 'repair':if(b&&b.dmg){const rc=repairCost(b);if(!canPay(rc)){toast('Risorse insufficienti','bad');return}pay(rc);b.dmg=false;b.hp=maxHp(b)*.5;repath(true);bcast(BD[b.t].n+' riparato','good')}return;
 case 'train':if(b){const c={cibo:30,oro:15},cur=S.mil.filter(m=>m.home===b.id).length+b.q.length;if(cur>=4*b.lv){toast('La caserma è al completo','bad');return}if(b.q.length>=5){toast('Coda piena','bad');return}if(!canPay(c)){toast('Risorse insufficienti','bad');return}pay(c);b.q.push(12)}return;
 case 'demo':if(b&&b.t!=='palazzo'){for(const r in BD[b.t].cost)addRes(r,Math.floor(BD[b.t].cost[r]/2));releaseWorker(b);S.b=S.b.filter(x=>x!==b);for(const m of S.mil)if(m.home===b.id)m.home=pal().id;rebuild()}return;
 case 'exped':if(b&&!b.ship){const e=EXPED.find(x=>x.k===a.k);if(!e||pl()<e.minTH)return;if(!canPay(e.cost)){toast('Provviste insufficienti','bad');return}pay(e.cost);b.ship={k:e.k,left:e.time};bcast('⛵ La nave salpa: '+e.n)}return;
 case 'sell':if(S.res[a.r]<100){toast('Non hai abbastanza '+RN[a.r],'bad');return}S.res[a.r]-=100;addRes('oro',a.p);return;
 case 'buy':if(S.res.oro<a.p){toast('Oro insufficiente','bad');return}S.res.oro-=a.p;addRes(a.r,100);return;
 case 'vil':if(queueVillager())toast('👶 Un nuovo abitante è in arrivo dal Palazzo','good');return;
 case 'jobd':{if(a.d>0){const v=S.vil.find(v=>v.job==='libero'&&!v.hidden);if(!v){toast('Nessun abitante libero: togline uno da un altro mestiere o produci nuovi abitanti','bad');return}v.job=a.j;v.st='idle';v.path=[]}
  else{const v=S.vil.find(v=>v.job===a.j);if(!v)return;v.job='libero';v.st='idle';v.path=[];if(S.auto){S.auto=false;toast('Assegnazione automatica disattivata')}}return}
 case 'setjob':{const v=S.vil.find(x=>x.id===a.vid);if(!v)return;v.job=a.j;v.st='idle';v.path=[];v.work=0;if(S.auto){S.auto=false;toast('Assegnazione automatica disattivata')}return}
 case 'auto':S.auto=!!a.v;return;
 case 'help':if(b&&b.build>0&&!b.dmg){b.help=b.help||{};if(b.help[who.uid]){toast('Hai già aiutato questo cantiere','bad');return}b.help[who.uid]=1;const cut=b.build*.25;b.build=Math.max(.5,b.build-cut);pRec(who.uid,who.name).h++;bcast(`🤝 ${who.name} aiuta il cantiere: ${BD[b.t].n} (−${fmtT(cut)})`,'good')}return;
 case 'army':trainArmy(a.u,Math.max(1,Math.min(20,a.n|0)));return;
 case 'attack':if(launchAttack(a.prov,a.units||{},a.mode==='saccheggio'?'saccheggio':'conquista',who.name)&&MP&&who.uid!==UID)bcast(`⚔️ ${who.name} guida l'esercito all'attacco!`);return;
 case 'peace':makePeace(a.civ);return;
 case 'gift':{S.gift=S.gift||{};const nx=S.gift[who.uid]||0;if(S.t<nx){toast('Il prossimo dono sarà pronto tra '+fmtT(nx-S.t),'bad');return}S.gift[who.uid]=S.t+600;const g={legna:60,cibo:60,oro:15};for(const r in g)addRes(r,g[r]);pRec(who.uid,who.name).g++;bcast(`🎁 ${who.name} porta provviste al regno: +60 🪵 +60 🍞 +15 🪙`,'good');return}
 }}

