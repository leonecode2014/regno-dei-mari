// La Terraferma: civiltà rivali, province da conquistare, esercito, battaglie, tributi e contrattacchi.
// Tutto lo stato vive in S (S.land, S.army, S.armyQ, S.camp, S.reports) così si salva e si sincronizza da solo.
import * as E from './engine';
import { RI } from './data';
import { fmt, fmtT, esc } from './util';
import { toast, announce } from './net';

export type UnitKey = 'fanti' | 'arcieri' | 'picchieri' | 'cavalieri' | 'catapulte';
export type Army = Record<UnitKey, number>;
export type CivKey = 'nord' | 'steppa' | 'oriente' | 'deserto' | 'corsari';
export type ProvType = 'villaggio' | 'citta' | 'capitale';
type Res = Record<string, number>;

export interface UnitDef { n: string; ic: string; atk: number; hp: number; siege: number; cost: Res; time: number; req: { caserma: number; palazzo: number }; d: string }
export const UNIT_KEYS: UnitKey[] = ['fanti', 'arcieri', 'picchieri', 'cavalieri', 'catapulte'];
export const UNITS: Record<UnitKey, UnitDef> = {
  fanti: { n: 'Fanti', ic: '⚔️', atk: 10, hp: 40, siege: 3, cost: { cibo: 30, oro: 10 }, time: 10, req: { caserma: 1, palazzo: 3 }, d: 'Spada e scudo. Forti contro picchieri e catapulte.' },
  arcieri: { n: 'Arcieri', ic: '🏹', atk: 12, hp: 26, siege: 1, cost: { cibo: 25, legna: 25, oro: 10 }, time: 12, req: { caserma: 1, palazzo: 3 }, d: 'Colpiscono da lontano, anche oltre le mura. Forti contro i fanti.' },
  picchieri: { n: 'Picchieri', ic: '🔱', atk: 9, hp: 46, siege: 2, cost: { cibo: 30, legna: 20 }, time: 10, req: { caserma: 2, palazzo: 3 }, d: 'Lunghe picche: fermano la cavalleria.' },
  cavalieri: { n: 'Cavalieri', ic: '🐎', atk: 15, hp: 55, siege: 2, cost: { cibo: 55, oro: 45 }, time: 20, req: { caserma: 2, palazzo: 4 }, d: 'Cariche devastanti contro arcieri e catapulte.' },
  catapulte: { n: 'Catapulte', ic: '🪨', atk: 5, hp: 50, siege: 45, cost: { legna: 120, pietra: 60, oro: 30 }, time: 30, req: { caserma: 3, palazzo: 4 }, d: 'Abbattono le mura delle città e delle capitali.' },
};
// chi è forte contro chi (danno ×1,6)
export const BEATS: Record<UnitKey, UnitKey[]> = {
  fanti: ['picchieri', 'catapulte'], arcieri: ['fanti'], picchieri: ['cavalieri'], cavalieri: ['arcieri', 'catapulte'], catapulte: [],
};

export interface CivDef { the: string; of: string; n: string; leader: string; col: string; res: string; look: string; sail: string; mix: Partial<Army>; atk: number; walls: number; motto: string }
export const CIV_KEYS: CivKey[] = ['nord', 'steppa', 'oriente', 'deserto', 'corsari'];
export const CIVS: Record<CivKey, CivDef> = {
  nord: { the: 'Il Regno del Nord', of: 'del Regno del Nord', n: 'Regno del Nord', leader: 'Jarl Ragnvald', col: '#4d6f93', res: 'legna', look: 'nord', sail: '#d9dee3', mix: { fanti: .5, arcieri: .2, picchieri: .2, cavalieri: .1 }, atk: 1.1, walls: 1, motto: 'Guerrieri feroci con asce e scudi rotondi.' },
  steppa: { the: "L'Orda delle Steppe", of: "dell'Orda delle Steppe", n: 'Orda delle Steppe', leader: 'Khan Temur', col: '#6f8a3a', res: 'cibo', look: 'steppa', sail: '#e6d3a3', mix: { cavalieri: .5, arcieri: .35, fanti: .15 }, atk: 1.05, walls: .6, motto: 'Cavalieri velocissimi e arcieri a cavallo.' },
  oriente: { the: "L'Impero d'Oriente", of: "dell'Impero d'Oriente", n: "Impero d'Oriente", leader: 'Basileus Teodoro', col: '#7a3f8f', res: 'pietra', look: 'oriente', sail: '#e8c75a', mix: { picchieri: .4, arcieri: .3, fanti: .2, cavalieri: .1 }, atk: 1, walls: 1.6, motto: 'Mura possenti e falangi di picchieri.' },
  deserto: { the: 'Il Sultanato del Deserto', of: 'del Sultanato del Deserto', n: 'Sultanato del Deserto', leader: 'Sultano Al-Rashid', col: '#c4892a', res: 'oro', look: 'deserto', sail: '#f2ead8', mix: { cavalieri: .35, arcieri: .35, fanti: .2, picchieri: .1 }, atk: 1.08, walls: 1.2, motto: 'Ricchi mercanti e cavalleria leggera.' },
  corsari: { the: 'La Fratellanza dei Corsari', of: 'della Fratellanza dei Corsari', n: 'Fratellanza dei Corsari', leader: 'Capitan Barbanera', col: '#3c3c46', res: 'cibo', look: 'pirata', sail: '#2a2a2a', mix: { fanti: .45, arcieri: .4, picchieri: .15 }, atk: 1, walls: .7, motto: "Le isole dell'arcipelago non hanno re, solo capitani. Conquista la Rocca e i pirati smetteranno di assaltare il tuo regno." },
};
export const RES_BONUS_TXT: Record<CivKey, string> = { nord: '+20% legna raccolta', steppa: '+20% cibo raccolto', oriente: '+20% pietra raccolta', deserto: '+20% oro raccolto', corsari: '+20% cibo raccolto e niente più grandi assalti pirati' };

export interface Prov { id: number; civ: CivKey; name: string; type: ProvType; x: number; y: number; owner: 'civ' | 'me'; loss: number; since?: number; plunder?: number }
export interface CivState { anger: number; peace: number; defeated: boolean; str: number }
export interface Land { t0: number; civs: Record<CivKey, CivState>; prov: Prov[]; tribT: number }
export interface Camp { id: number; prov: number; units: Army; mode: 'conquista' | 'saccheggio'; t: number; tot: number; phase: 'go' | 'back'; loot?: Res; by?: string }
export interface Round { a: Army; d: Army; w: number }
export interface Report { id: number; prov: number; civ: CivKey; name: string; mode: string; att: Army; def: Army; walls: number; rounds: Round[]; win: boolean; stars: number; loot: Res; t: number; by?: string; capital?: boolean }

// posizione sulla mappa (0-100 × 0-70) e nomi delle province
const LAYOUT: [CivKey, string, ProvType, number, number][] = [
  ['nord', 'Vikholm', 'villaggio', 37, 16], ['nord', 'Skarnes', 'villaggio', 49, 17], ['nord', 'Jarnfjord', 'citta', 43, 27], ['nord', 'Trondgard', 'capitale', 59, 7],
  ['steppa', 'Kara-Su', 'villaggio', 71, 13], ['steppa', 'Ulan-Tal', 'villaggio', 84, 20], ['steppa', 'Saray-Bek', 'citta', 74, 28], ['steppa', 'Altan-Ordu', 'capitale', 90, 9],
  ['oriente', 'Pyrgos', 'villaggio', 58, 36], ['oriente', 'Kalamos', 'villaggio', 73, 42], ['oriente', 'Neapolis Aurea', 'citta', 62, 47], ['oriente', 'Porfirogenita', 'capitale', 87, 36],
  ['deserto', 'Wadi Sabil', 'villaggio', 48, 55], ['deserto', 'Qasr al-Ramal', 'villaggio', 64, 60], ['deserto', 'Bab al-Nur', 'citta', 78, 55], ['deserto', 'Madinat al-Shams', 'capitale', 92, 61],
  // l'Arcipelago: isole in mare aperto, più vicine al tuo regno (id 17-23)
  ['corsari', 'Isola dei Gabbiani', 'villaggio', 25, 47], ['corsari', 'Scoglio Nero', 'villaggio', 5, 40], ['corsari', 'Isola delle Perle', 'villaggio', 28, 63],
  ['corsari', 'Isola dei Venti', 'villaggio', 23, 14], ['corsari', 'Porto Franco', 'citta', 19, 31], ['corsari', 'Isola Smeraldo', 'citta', 6, 22],
  ['corsari', 'Rocca dei Corsari', 'capitale', 8, 7],
];
/** Le province che stanno su un'isola dell'arcipelago. */
export const isIsland = (p: { civ: CivKey }) => p.civ === 'corsari';
/** Una provincia è sulla mappa se è un'isola oppure se la Terraferma è già stata scoperta. */
export const known = (p: { civ: CivKey }) => isIsland(p) || !!(E.S as any).flags.terraferma;
export const hasPorto = () => (E.S as any).b.some((b: any) => b.t === 'porto' && E.ok(b));
export const HOME = { x: 13, y: 58 };
const GARR: Record<ProvType, number> = { villaggio: 14, citta: 28, capitale: 52 };
const WALLS: Record<ProvType, number> = { villaggio: 0, citta: 320, capitale: 750 };
const LOOT: Record<ProvType, number> = { villaggio: 160, citta: 380, capitale: 900 };
const TRIB: Record<ProvType, number> = { villaggio: 20, citta: 45, capitale: 90 };
export const TYPE_N: Record<ProvType, string> = { villaggio: 'Villaggio', citta: 'Città', capitale: 'Capitale' };

const S = () => E.S as any;
export const emptyArmy = (): Army => ({ fanti: 0, arcieri: 0, picchieri: 0, cavalieri: 0, catapulte: 0 });
export const total = (a: Partial<Army>) => UNIT_KEYS.reduce((s, k) => s + (a[k] || 0), 0);
export const land = (): Land | null => { const L = S().land as Land | undefined; if (!L) return null; if (L.civs && !L.civs.corsari) migrateLand(); return L; };

export function initLand(): void {
  const s = S(); if (s.land) return;
  const civs = {} as Record<CivKey, CivState>;
  CIV_KEYS.forEach((k, i) => { civs[k] = { anger: 0, peace: 0, defeated: false, str: civStr0(k, i) }; });
  s.land = { t0: s.t, civs, prov: LAYOUT.map(([civ, name, type, x, y], i) => ({ id: i + 1, civ, name, type, x, y, owner: 'civ', loss: 0 })), tribT: 0 } as Land;
  ensureArmy();
}
// i corsari sono il bersaglio più facile: le isole sono il primo passo
const civStr0 = (k: CivKey, i: number) => k === 'corsari' ? .8 : 1 + i * .1;
/** Salvataggi vecchi: aggiunge l'arcipelago e le civiltà mancanti senza toccare il resto. */
export function migrateLand(): void {
  const L = S().land as Land | undefined; if (!L || !L.civs) return;
  CIV_KEYS.forEach((k, i) => { if (!L.civs[k]) L.civs[k] = { anger: 0, peace: 0, defeated: false, str: civStr0(k, i) }; });
  if (!Array.isArray(L.prov)) return;
  LAYOUT.forEach(([civ, name, type, x, y], i) => { if (!L.prov.some(p => p.id === i + 1)) L.prov.push({ id: i + 1, civ, name, type, x, y, owner: 'civ', loss: 0 }); });
  L.prov.sort((a, b) => a.id - b.id);
}
export function ensureArmy(): void {
  const s = S(); s.army = Object.assign(emptyArmy(), s.army || {}); s.armyQ = s.armyQ || []; s.camp = s.camp || []; s.reports = s.reports || [];
}

// ---------- esercito ----------
const caserme = () => S().b.filter((b: any) => b.t === 'caserma' && E.ok(b));
const maxCaserma = () => caserme().reduce((m: number, b: any) => Math.max(m, b.lv), 0);
export function unitLock(u: UnitKey): string {
  const r = UNITS[u].req;
  if (!caserme().length) return 'Serve una Caserma';
  if (E.pl() < r.palazzo) return 'Richiede Palazzo liv. ' + r.palazzo;
  if (maxCaserma() < r.caserma) return 'Richiede Caserma liv. ' + r.caserma;
  return '';
}
export const armyCap = () => 20 + 15 * caserme().reduce((s: number, b: any) => s + b.lv, 0);
export const armyUsed = () => { const s = S(); return total(s.army || {}) + (s.armyQ || []).length + (s.camp || []).reduce((t: number, c: Camp) => t + total(c.units), 0) };
export function trainArmy(u: UnitKey, n: number): boolean {
  ensureArmy(); const s = S(); const lock = unitLock(u); if (lock) { toast(lock, 'bad'); return false; }
  let done = 0;
  for (let i = 0; i < n; i++) {
    if (s.armyQ.length >= 20) { if (!done) toast('Coda di addestramento piena (20)', 'bad'); break; }
    if (armyUsed() >= armyCap()) { if (!done) toast('Esercito al completo: potenzia o costruisci Caserme', 'bad'); break; }
    if (!E.canPay(UNITS[u].cost)) { if (!done) toast('Risorse insufficienti', 'bad'); break; }
    E.pay(UNITS[u].cost); s.armyQ.push({ u, t: UNITS[u].time }); done++;
  }
  if (done) toast(`${UNITS[u].ic} ${done} ${UNITS[u].n.toLowerCase()} in addestramento`, 'good');
  return done > 0;
}

// ---------- province ----------
export function growth(): number { const L = land(); if (!L) return 1; return 1 + Math.min(1.5, (S().t - L.t0) / 3600 * .25); }
export function garrison(p: Prov): Army {
  const L = land()!; const c = L.civs[p.civ]; const g = GARR[p.type] * c.str * growth() * (1 - p.loss);
  const a = emptyArmy(); for (const k of UNIT_KEYS) a[k] = Math.max(0, Math.round(g * (CIVS[p.civ].mix[k] || 0)));
  if (p.type !== 'villaggio') a.picchieri += p.type === 'capitale' ? 6 : 3;
  return a;
}
export const wallsOf = (p: Prov) => Math.round(WALLS[p.type] * CIVS[p.civ].walls * Math.min(1.6, growth()));
export function provLock(p: Prov): string {
  const L = land()!; if (p.owner === 'me') return 'Già tua';
  if (!known(p)) return "Terra ancora ignota: scoprila con la spedizione «Rotta verso l'ignoto»";
  if (L.civs[p.civ].peace > S().t) return 'Sei in pace con questa civiltà';
  if (p.type === 'capitale' && L.prov.some(q => q.civ === p.civ && q.type !== 'capitale' && q.owner !== 'me')) return 'Conquista prima le altre province di ' + CIVS[p.civ].n;
  return '';
}
export const transportCap = () => S().b.filter((b: any) => b.t === 'porto' && E.ok(b)).reduce((s: number, b: any) => s + 25 * b.lv, 0);
export const travelTime = (p: Prov) => Math.round(45 + Math.hypot(p.x - HOME.x, p.y - HOME.y) * 1.3);
export const resBonus = (r: string) => { const L = land(); if (!L) return 1; let m = 1; for (const k of CIV_KEYS) if (L.civs[k].defeated && CIVS[k].res === r) m += .2; return m; };

// ---------- battaglia (deterministica: stessi dati, stesso risultato, così tutti vedono la stessa replica) ----------
function rng(seed: number) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const MELEE: UnitKey[] = ['fanti', 'picchieri', 'cavalieri'];
const beat = (a: UnitKey, t: UnitKey) => BEATS[a].includes(t) ? (a === 'picchieri' ? 2.2 : 1.6) : 1;
let behindWalls = false;
function dealt(from: Army, to: Army, mult: number, r: () => number): Army {
  const out = emptyArmy(); const tt = total(to); if (tt <= 0) return out;
  for (const a of UNIT_KEYS) {
    const c = from[a]; if (c <= 0) continue;
    const dmg = c * UNITS[a].atk * mult * (.85 + r() * .3);
    let wsum = 0; const w = emptyArmy();
    for (const t of UNIT_KEYS) { w[t] = to[t] * beat(a, t); wsum += w[t]; }
    for (const t of UNIT_KEYS) if (w[t] > 0) out[t] += dmg * (w[t] / wsum) * beat(a, t) * (behindWalls && MELEE.includes(a) ? .6 : 1);
  }
  return out;
}
const r1 = (a: Army) => { const o = emptyArmy(); for (const k of UNIT_KEYS) o[k] = Math.round(a[k] * 10) / 10; return o; };
export function simulate(att: Army, def: Army, walls: number, civAtk: number, seed: number) {
  const r = rng(seed); let a = { ...att }, d = { ...def }, W = walls; const rounds: Round[] = [{ a: r1(a), d: r1(d), w: Math.round(W) }];
  for (let i = 0; i < 10 && total(a) >= .5 && total(d) >= .5; i++) {
    W = Math.max(0, W - UNIT_KEYS.reduce((s, k) => s + a[k] * UNITS[k].siege, 0) * (.85 + r() * .3));
    const behind = W > 0;
    behindWalls = behind; const toD = dealt(a, d, 1, r); // con le mura in piedi i soldati in mischia colpiscono meno
    behindWalls = false; const toA = dealt(d, a, civAtk * (behind ? 1.1 : 1), r);
    for (const k of UNIT_KEYS) { d[k] = Math.max(0, d[k] - toD[k] / UNITS[k].hp); a[k] = Math.max(0, a[k] - toA[k] / UNITS[k].hp); if (d[k] < .3) d[k] = 0; if (a[k] < .3) a[k] = 0; }
    rounds.push({ a: r1(a), d: r1(d), w: Math.round(W) });
  }
  const win = total(d) < .5 && total(a) >= .5;
  return { rounds, win, left: a, defLeft: d, walls: W };
}
/** Previsione per il pannello d'attacco: media di qualche simulazione. */
export function predict(p: Prov, units: Army): { chance: number; label: string } {
  if (total(units) < 1) return { chance: 0, label: '' };
  let wins = 0; for (let i = 1; i <= 7; i++) if (simulate(units, garrison(p), wallsOf(p), CIVS[p.civ].atk, i * 7919).win) wins++;
  const c = wins / 7; return { chance: c, label: c >= .85 ? 'Vittoria quasi certa' : c >= .55 ? 'Vittoria probabile' : c >= .25 ? 'Battaglia incerta' : 'Sconfitta probabile' };
}

export function launchAttack(provId: number, units: Partial<Army>, mode: 'conquista' | 'saccheggio', by?: string): boolean {
  const L = land(); const s = S(); if (!L) return false; ensureArmy();
  const p = L.prov.find(q => q.id === provId); if (!p) return false;
  const lock = provLock(p); if (lock) { toast(lock, 'bad'); return false; }
  const u = emptyArmy(); for (const k of UNIT_KEYS) u[k] = Math.max(0, Math.min(s.army[k], Math.floor(units[k] || 0)));
  const n = total(u); if (n < 1) { toast('Scegli almeno un soldato', 'bad'); return false; }
  const cap = transportCap(); if (!cap) { toast('Serve un Porto per trasportare l\'esercito', 'bad'); return false; }
  if (n > cap) { toast(`Le navi portano al massimo ${cap} soldati`, 'bad'); return false; }
  for (const k of UNIT_KEYS) s.army[k] -= u[k];
  const tt = travelTime(p); s.camp.push({ id: s.idc++, prov: p.id, units: u, mode, t: tt, tot: tt, phase: 'go', by } as Camp);
  L.civs[p.civ].anger += mode === 'saccheggio' ? 2 : 1;
  toast(`⛵ L'esercito salpa verso ${p.name} (${fmtT(tt)})`, 'good');
  return true;
}

function resolve(c: Camp): void {
  const L = land()!; const s = S(); const p = L.prov.find(q => q.id === c.prov)!; const civ = CIVS[p.civ];
  const def = garrison(p), walls = wallsOf(p);
  const seed = (c.id * 7919 + p.id * 104729 + Math.floor(s.t)) % 2147483647;
  const res = simulate(c.units, def, walls, civ.atk, seed);
  const lostA = total(c.units) - total(res.left);
  const stars = res.win ? (lostA / Math.max(1, total(c.units)) < .2 ? 3 : lostA / total(c.units) < .5 ? 2 : 1) : 0;
  const loot: Res = {};
  if (res.win) {
    const base = LOOT[p.type] * (c.mode === 'saccheggio' ? 2 : 1) * (p.plunder && p.plunder > s.t ? .3 : 1);
    loot[civ.res] = Math.round(base * .5); loot.oro = (loot.oro || 0) + Math.round(base * .3); loot.legna = (loot.legna || 0) + Math.round(base * .1); loot.cibo = (loot.cibo || 0) + Math.round(base * .1);
  }
  // le perdite del difensore restano per un po'
  const killed = 1 - total(res.defLeft) / Math.max(1, total(def));
  if (!res.win) p.loss = Math.min(.6, p.loss + killed * (1 - p.loss));
  let capital = false, txt = '';
  if (res.win && c.mode === 'conquista') {
    p.owner = 'me'; p.since = s.t; p.loss = 0;
    if (p.type === 'capitale') { capital = true; L.civs[p.civ].defeated = true; for (const q of L.prov) if (q.civ === p.civ) q.owner = 'me'; }
  } else if (res.win) { p.plunder = s.t + 900; p.loss = .7; }
  const rep: Report = { id: s.idc++, prov: p.id, civ: p.civ, name: p.name, mode: c.mode, att: c.units, def, walls, rounds: res.rounds, win: res.win, stars, loot, t: s.t, by: c.by, capital };
  s.reports.unshift(rep); s.reports = s.reports.slice(0, 6);
  c.phase = 'back'; c.units = { ...res.left }; for (const k of UNIT_KEYS) c.units[k] = Math.round(c.units[k]); c.loot = loot; c.t = c.tot;
  if (total(c.units) < 1) c.t = 0;
  const lootTxt = Object.keys(loot).map(r => `+${fmt(loot[r])} ${(RI as any)[r]}`).join(' ');
  if (capital) txt = `<p><b>${esc(civ.n)}</b> è sottomesso! Tutte le sue province sono tue.<br>Bonus permanente: <b>${RES_BONUS_TXT[p.civ]}</b>.</p>`;
  announce(`<h2>${res.win ? (capital ? 'Capitale conquistata!' : c.mode === 'conquista' ? `${esc(p.name)} è nostra!` : `${esc(p.name)} saccheggiata!`) : `Sconfitta a ${esc(p.name)}`}</h2>
   <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
   <p>Soldati persi: <b>${Math.round(lostA)}</b> su ${total(c.units) + Math.round(lostA)} · Nemici abbattuti: <b>${Math.round(total(def) - total(res.defLeft))}</b></p>
   ${res.win ? `<p>Bottino (arriva con l'esercito): ${lootTxt}</p>` : '<p>I superstiti tornano a casa. Rinforza l\'esercito e riprova.</p>'}${txt}
   <p><small>Apri la 🗺️ Mappa → Resoconti per rivedere la battaglia.</small></p>`);
  if (L.prov.every(q => q.owner === 'me') && !s.flags.imperatore) {
    s.flags.imperatore = true;
    setTimeout(() => announce(`<h2>Imperatore dei Mari!</h2><p>Tutte le civiltà della Terraferma si sono sottomesse al tuo regno. Il tuo nome sarà cantato dai menestrelli per secoli.</p>`), 1500);
  }
}

// ---------- tempo che passa ----------
export function updateLand(dt: number): void {
  const s = S();
  if (!s.land && (s.flags.terraferma || hasPorto())) {
    initLand();
    if (!s.flags.terraferma) announce(`<h2>Vele all'orizzonte!</h2><p>Dal nuovo Porto le vedette avvistano a ovest l'<b>Arcipelago dei Corsari</b>: sette isole governate da Capitan Barbanera.</p><p>Addestra un esercito in <b>Caserma</b> e apri la <b>🗺️ Mappa</b> per conquistarle. La Terraferma oltre le isole è ancora ignota: la scoprirai con la spedizione «Rotta verso l'ignoto».</p>`);
  }
  const L = land(); if (!L) return; ensureArmy();
  if (!L.civs.corsari || L.prov.length < LAYOUT.length) migrateLand();
  if (s.armyQ.length && caserme().length) {
    const q = s.armyQ[0]; q.t -= dt * caserme().length;
    if (q.t <= 0) { s.armyQ.shift(); s.army[q.u as UnitKey]++; if (!s.armyQ.length) toast('⚔️ Addestramento completato: l\'esercito è pronto', 'good'); }
  }
  for (const c of [...s.camp] as Camp[]) {
    c.t -= dt;
    if (c.t > 0) continue;
    if (c.phase === 'go') resolve(c);
    else {
      for (const k of UNIT_KEYS) s.army[k] += c.units[k] || 0;
      const got: string[] = []; for (const r in c.loot || {}) { const g = E.addRes(r, c.loot![r]); if (g) got.push(`+${fmt(g)} ${(RI as any)[r]}`); }
      s.camp = s.camp.filter((x: Camp) => x !== c);
      toast(`⛵ L'esercito è tornato a casa${got.length ? ': ' + got.join(' ') : ''}`, 'good');
    }
  }
  for (const p of L.prov) if (p.owner === 'civ' && p.loss > 0) p.loss = Math.max(0, p.loss - dt / 3000);
  for (const k of CIV_KEYS) { const c = L.civs[k]; if (!c.defeated) c.str = Math.min(3, c.str + dt / 7200 * .1); }
  L.tribT += dt;
  if (L.tribT >= 120) {
    L.tribT = 0; const got: Res = {};
    for (const p of L.prov) if (p.owner === 'me') { const r = CIVS[p.civ].res; got[r] = (got[r] || 0) + TRIB[p.type]; got.oro = (got.oro || 0) + Math.round(TRIB[p.type] / 4); }
    const parts: string[] = []; for (const r in got) { const g = E.addRes(r, got[r]); if (g) parts.push(`+${g} ${(RI as any)[r]}`); }
    if (parts.length) toast('📜 Tributi dalle province: ' + parts.join(' '), 'good');
  }
}
export function offlineLand(away: number): void { const L = land(); if (!L) return; for (let t = 0; t < away; t += 5) updateLand(5); }

export function makePeace(civ: CivKey): boolean {
  const L = land(); if (!L) return false; const c = L.civs[civ]; const s = S();
  if (c.defeated) return false; const cost = peaceCost(civ);
  if (s.res.oro < cost) { toast(`Servono ${cost} 🪙 per la pace`, 'bad'); return false; }
  s.res.oro -= cost; c.peace = s.t + 900; c.anger = Math.max(0, c.anger - 3);
  toast(`🕊️ ${CIVS[civ].leader} accetta il tributo: pace per 15 minuti`, 'good'); return true;
}
export const peaceCost = (civ: CivKey) => { const L = land()!; return 120 + 80 * L.civs[civ].anger + 60 * L.prov.filter(p => p.civ === civ && p.owner === 'me').length; };

/** Chi attacca l'isola: i pirati oppure una civiltà arrabbiata. */
export function pickRaider(): { who: string; look: string; name: string; of: string; sail: string; emb: string; mult: number } {
  const L = land(); const s = S();
  if (L) {
    const cand = CIV_KEYS.filter(k => !L.civs[k].defeated && L.civs[k].peace <= s.t && L.civs[k].anger > 0);
    if (cand.length && Math.random() < .65) {
      const k = cand.sort((a, b) => L.civs[b].anger - L.civs[a].anger)[0]; const c = L.civs[k];
      return { who: k, look: CIVS[k].look, name: CIVS[k].the, of: CIVS[k].of, sail: CIVS[k].sail, emb: CIVS[k].col, mult: 1 + Math.min(1.5, c.anger * .12) * c.str / 1.2 };
    }
  }
  // sconfitta la Fratellanza restano solo pochi pirati sbandati
  if (L && L.civs.corsari && L.civs.corsari.defeated) return { who: 'pirati', look: 'pirata', name: 'I pirati sbandati', of: 'dei pirati sbandati', sail: '#5a5048', emb: '#e8e0d0', mult: .45 };
  return { who: 'pirati', look: 'pirata', name: 'I pirati', of: 'dei pirati', sail: '#2a2a2a', emb: '#e8e0d0', mult: 1 };
}
export function raidRepelled(who: string): void { const L = land(); if (L && who in CIVS) L.civs[who as CivKey].anger = Math.max(0, L.civs[who as CivKey].anger - 1); }
