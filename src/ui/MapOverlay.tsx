import { useState } from 'react';
import * as E from '../game/engine';
import * as Net from '../game/net';
import { fmtT } from '../game/util';
import {
  CIVS, CIV_KEYS, UNITS, UNIT_KEYS, HOME, TYPE_N, RES_BONUS_TXT, land, garrison, wallsOf, provLock, transportCap, travelTime,
  predict, emptyArmy, total, unitLock, armyCap, armyUsed, peaceCost, isIsland, known,
  type Army, type Prov, type UnitKey, type CivKey, type Camp, type Report,
} from '../game/land';
import { ui, closeMap, uiBump, watchBattle } from './store';
import { useUi } from './hooks';
import { Cost } from './Cost';

const S = () => E.S as any;
const ME = '#2f5fb0';
const act = (t: string, a: Record<string, unknown> = {}) => { Net.act(t, a); uiBump(); };

// costa occidentale della Terraferma (la mappa è 100 × 70)
const COAST = 'M33,0 L100,0 L100,70 L38,70 C40,67 36,64 39,61 C42,58 37,55 40,51 C44,47 39,44 42,40 C46,36 40,33 43,30 C46,26 37,25 33,22 C29,19 33,15 30,11 C28,7 31,4 33,0 Z';
const ISLAND = 'M8,55 C9,52 14,51 17,53 C20,55 20,59 18,62 C15,65 10,64 8,62 C6,60 7,57 8,55 Z';
/** Contorno irregolare (ma sempre uguale) di un'isola dell'arcipelago attorno alla provincia. */
function islandPath(p: Prov): string {
  const R = p.type === 'capitale' ? 5.4 : p.type === 'citta' ? 4.6 : 3.8; const n = 9; const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; const k = .78 + .3 * Math.abs(Math.sin(p.id * 12.9898 + i * 78.233));
    pts.push([p.x + Math.cos(a) * R * k * 1.15, p.y + .9 + Math.sin(a) * R * k * .85]);
  }
  const z = pts[n - 1]; let d = `M${((z[0] + pts[0][0]) / 2).toFixed(2)},${((z[1] + pts[0][1]) / 2).toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    d += ` Q${a[0].toFixed(2)},${a[1].toFixed(2)} ${m[0].toFixed(2)},${m[1].toFixed(2)}`;
  }
  return d + ' Z';
}

function ProvIcon({ p, sel }: { p: Prov; sel: boolean }) {
  const col = p.owner === 'me' ? ME : CIVS[p.civ].col;
  const lock = provLock(p);
  const s = p.type === 'capitale' ? 1.35 : p.type === 'citta' ? 1.15 : 1;
  return (
    <g style={{ cursor: 'pointer' }}>
    <text x={p.x} y={p.y + 2.4 + 1.6 * s} textAnchor="middle" fontSize={p.type === 'capitale' ? 2.1 : 1.8} fontFamily="Cinzel, serif" fontWeight={700} fill="#3b2a17" stroke="#f3e6c4" strokeWidth=".5" paintOrder="stroke">{p.name}</text>
    <g transform={`translate(${p.x} ${p.y}) scale(${s})`}>
      {sel && <circle r="4.6" fill="none" stroke="#fff3c0" strokeWidth=".5" strokeDasharray="1 .8"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="8s" repeatCount="indefinite" /></circle>}
      <ellipse cx="0" cy="1.6" rx="3" ry=".9" fill="rgba(40,30,10,.3)" />
      {p.type === 'villaggio' && (<>
        <rect x="-1.8" y="-1" width="3.6" height="2.6" fill="#efe2c2" stroke="#4a2c14" strokeWidth=".25" />
        <path d="M-2.3,-1 L0,-3 L2.3,-1 Z" fill={col} stroke="#4a2c14" strokeWidth=".25" />
      </>)}
      {p.type === 'citta' && (<>
        <rect x="-2.8" y="-.8" width="5.6" height="2.4" fill="#d8ccae" stroke="#4a2c14" strokeWidth=".25" />
        <rect x="-3" y="-2.6" width="1.6" height="4.2" fill="#cdbf9d" stroke="#4a2c14" strokeWidth=".25" />
        <rect x="1.4" y="-2.6" width="1.6" height="4.2" fill="#cdbf9d" stroke="#4a2c14" strokeWidth=".25" />
        <path d="M-3.2,-2.6 L-2.2,-4 L-1.2,-2.6 Z M1.2,-2.6 L2.2,-4 L3.2,-2.6 Z" fill={col} />
      </>)}
      {p.type === 'capitale' && (<>
        <rect x="-3" y="-1" width="6" height="2.6" fill="#d8ccae" stroke="#4a2c14" strokeWidth=".25" />
        <rect x="-1.2" y="-3.6" width="2.4" height="3" fill="#cdbf9d" stroke="#4a2c14" strokeWidth=".25" />
        <path d="M-1.5,-3.6 L0,-5.2 L1.5,-3.6 Z" fill={col} />
        <line x1="0" y1="-5.2" x2="0" y2="-7" stroke="#3a2412" strokeWidth=".25" />
        <path d="M0,-7 L1.8,-6.5 L0,-6 Z" fill={col} />
      </>)}
      {p.owner === 'me' && <path d="M2.4,-3.2 L2.4,-5.6 L4.2,-5.1 L2.4,-4.6" fill={ME} stroke="#e8b730" strokeWidth=".2" />}
      {lock && p.owner !== 'me' && <text x="2.6" y="-2" fontSize="2.2">🔒</text>}
    </g>
    </g>
  );
}

function SeaMap({ sel, onSel }: { sel: number; onSel: (id: number) => void }) {
  const L = land()!; const s = S();
  return (
    <svg viewBox="-3 -3 106 76" className="seamap" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mappa della Terraferma">
      <defs>
        <clipPath id="landclip"><path d={COAST} /></clipPath>
        <radialGradient id="vg" cx="50%" cy="50%" r="70%"><stop offset="60%" stopColor="rgba(0,0,0,0)" /><stop offset="100%" stopColor="rgba(60,40,10,.35)" /></radialGradient>
      </defs>
      <rect x="-5" y="-5" width="110" height="80" fill="#a9cbd3" />
      {Array.from({ length: 40 }, (_, i) => { const x = (i * 37) % 100, y = (i * 23) % 70; return x < 38 || y > 64 ? <path key={i} d={`M${x},${y} q1,-.8 2,0 q1,.8 2,0`} fill="none" stroke="rgba(40,90,120,.35)" strokeWidth=".2" /> : null; })}
      <path d={COAST} fill="#e9dbb2" stroke="#6b5530" strokeWidth=".35" />
      <g clipPath="url(#landclip)">
        {L.prov.map((p) => <circle key={p.id} cx={p.x} cy={p.y} r="9.5" fill={p.owner === 'me' ? ME : CIVS[p.civ].col} opacity=".2" />)}
        {/* decorazioni: pini al nord, erba nella steppa, colline in oriente, dune nel deserto */}
        {[[35, 6], [42, 4], [54, 14], [40, 31], [52, 20], [63, 15]].map(([x, y], i) => <path key={'p' + i} d={`M${x},${y} l1,-2.4 l1,2.4 Z`} fill="#3f6b45" opacity=".7" />)}
        {[[78, 6], [66, 22], [88, 27], [80, 16]].map(([x, y], i) => <path key={'g' + i} d={`M${x},${y} l.4,-1 l.4,1 l.4,-1.2 l.4,1.2`} fill="none" stroke="#5d7a2a" strokeWidth=".3" />)}
        {[[67, 33], [80, 46], [70, 50], [93, 44]].map(([x, y], i) => <path key={'h' + i} d={`M${x},${y} q2,-3 4,0`} fill="none" stroke="#7a6a4a" strokeWidth=".35" />)}
        {[[55, 63], [72, 66], [86, 57], [60, 52]].map(([x, y], i) => <path key={'d' + i} d={`M${x},${y} q2,-1.4 4,0 q2,-1.4 4,0`} fill="none" stroke="#b8904a" strokeWidth=".3" />)}
      </g>
      {!S().flags.terraferma && (<g>
        <path d={COAST} fill="#b9b3a2" stroke="#7d7461" strokeWidth=".35" />
        {Array.from({ length: 14 }, (_, i) => <ellipse key={'f' + i} cx={45 + (i * 29) % 52} cy={6 + (i * 17) % 60} rx="9" ry="4" fill="#ddd8cb" opacity=".55" />)}
        <text x="68" y="33" textAnchor="middle" fontSize="4" fontFamily="Cinzel, serif" fill="#5e5646">Terra ignota</text>
        <text x="68" y="38.5" textAnchor="middle" fontSize="1.9" fill="#5e5646">scoprila con la spedizione «Rotta verso l'ignoto» dal Porto</text>
      </g>)}
      <path d={ISLAND} fill="#e9dbb2" stroke="#6b5530" strokeWidth=".35" />
      {L.prov.filter(isIsland).map((p) => <path key={'i' + p.id} d={islandPath(p)} fill={p.owner === 'me' ? '#dfe3d0' : '#e3d6ac'} stroke="#6b5530" strokeWidth=".3" />)}
      {L.prov.filter(isIsland).map((p) => <path key={'t' + p.id} d={islandPath(p)} fill={p.owner === 'me' ? ME : CIVS.corsari.col} opacity=".14" pointerEvents="none" />)}
      {[[12, 16], [15, 38], [30, 55], [29, 24]].map(([x, y], i) => <text key={'sk' + i} x={x} y={y} fontSize="1.8" opacity=".45">🦈</text>)}
      <g transform={`translate(${HOME.x} ${HOME.y})`}>
        <rect x="-1.6" y="-1.6" width="3.2" height="2.6" fill="#d8ccae" stroke="#4a2c14" strokeWidth=".25" />
        <path d="M-2,-1.6 L0,-3.6 L2,-1.6 Z" fill={ME} />
        <text y="4.2" textAnchor="middle" fontSize="1.9" fontFamily="Cinzel, serif" fontWeight={700} fill="#3b2a17" stroke="#f3e6c4" strokeWidth=".5" paintOrder="stroke">Il tuo regno</text>
      </g>
      {(s.camp || []).map((c: Camp) => {
        const p = L.prov.find((q) => q.id === c.prov); if (!p) return null;
        const k = c.phase === 'go' ? 1 - c.t / c.tot : c.t / c.tot; const x = HOME.x + (p.x - HOME.x) * k, y = HOME.y + (p.y - HOME.y) * k;
        return (<g key={c.id}>
          <line x1={HOME.x} y1={HOME.y} x2={p.x} y2={p.y} stroke={ME} strokeWidth=".35" strokeDasharray="1 1" opacity=".8" />
          <text x={x} y={y} fontSize="3" textAnchor="middle" dominantBaseline="middle">⛵</text>
        </g>);
      })}
      {L.prov.filter(known).map((p) => <g key={p.id} onClick={() => onSel(p.id)}><ProvIcon p={p} sel={p.id === sel} /></g>)}
      <g transform="translate(3.5 64) scale(.6)" opacity=".8">
        <circle r="4" fill="none" stroke="#6b5530" strokeWidth=".25" />
        <path d="M0,-5 L.9,0 L0,5 L-.9,0 Z" fill="#6b5530" /><path d="M-5,0 L0,.9 L5,0 L0,-.9 Z" fill="#a08a5a" />
        <text y="-5.6" textAnchor="middle" fontSize="1.8" fontFamily="Cinzel, serif" fill="#4a2c10">N</text>
      </g>
      <text x="40" y="72.3" fontSize="2" fontFamily="Cinzel, serif" fill="rgba(40,80,100,.6)" fontStyle="italic" pointerEvents="none">Mare dei Regni · a ovest l'Arcipelago dei Corsari</text>
      <rect x="-5" y="-5" width="110" height="80" fill="url(#vg)" pointerEvents="none" />
    </svg>
  );
}

function ArmyRow({ a }: { a: Partial<Army> }) {
  const ks = UNIT_KEYS.filter((k) => (a[k] || 0) > 0);
  if (!ks.length) return <span>nessuno</span>;
  return <span>{ks.map((k) => <span key={k} style={{ marginRight: 8, whiteSpace: 'nowrap' }}>{UNITS[k].ic} {Math.round(a[k] || 0)}</span>)}</span>;
}

function ProvPanel({ p }: { p: Prov | undefined }) {
  const s = S();
  const [pick, setPick] = useState<Army>(emptyArmy());
  const [mode, setMode] = useState<'conquista' | 'saccheggio'>('conquista');
  if (!p) return <p style={{ fontSize: 14 }}>Tocca una provincia sulla mappa per vedere la sua guarnigione e preparare l'attacco.</p>;
  const civ = CIVS[p.civ]; const lock = provLock(p); const g = garrison(p); const w = wallsOf(p);
  const avail: Army = Object.assign(emptyArmy(), s.army || {});
  const units = emptyArmy(); for (const k of UNIT_KEYS) units[k] = Math.min(pick[k], avail[k]);
  const n = total(units), cap = transportCap(); const pr = predict(p, units);
  const set = (k: UnitKey, v: number) => setPick({ ...pick, [k]: Math.max(0, Math.min(avail[k], v)) });
  const est = (v: number) => v > 10 ? '~' + Math.round(v / 5) * 5 : String(v);
  return (
    <>
      <h3>{p.name} <small>· {TYPE_N[p.type]}</small></h3>
      <div className="stat"><span>Civiltà</span><b><i className="civdot" style={{ background: civ.col }} /> {civ.n}</b></div>
      {p.owner === 'me' ? (
        <><div className="stat"><span>Stato</span><b style={{ color: ME }}>Provincia del tuo regno</b></div>
          <p style={{ fontSize: 13 }}>Ogni 2 minuti manda tributi al tuo tesoro.</p></>
      ) : (
        <>
          <div className="stat"><span>Guarnigione stimata</span><b>{UNIT_KEYS.filter((k) => g[k] > 0).map((k) => <span key={k} style={{ marginLeft: 6, whiteSpace: 'nowrap' }}>{UNITS[k].ic} {est(g[k])}</span>)}</b></div>
          <div className="stat"><span>Mura</span><b>{w ? w + ' (servono catapulte)' : 'nessuna'}</b></div>
          {p.plunder && p.plunder > s.t && <div className="stat"><span>Saccheggiata</span><b>bottino ridotto per {fmtT(p.plunder - s.t)}</b></div>}
          {lock ? <p><b style={{ color: '#a3322a' }}>{lock}</b></p> : (
            <>
              <h3 style={{ fontSize: 15, marginTop: 10 }}>Prepara l'attacco</h3>
              {UNIT_KEYS.map((k) => avail[k] > 0 && (
                <div key={k} className="job">
                  <div><b>{UNITS[k].ic} {UNITS[k].n}</b><br /><small>disponibili {avail[k]}</small></div>
                  <button className="alt" onClick={() => set(k, units[k] - 5)} aria-label={'meno ' + UNITS[k].n}>−</button>
                  <span>{units[k]}</span>
                  <button onClick={() => set(k, units[k] + 5)} aria-label={'più ' + UNITS[k].n}>+</button>
                </div>
              ))}
              {total(avail) === 0 && <p style={{ fontSize: 13 }}>Non hai soldati pronti: addestrali nella scheda <b>Esercito</b>.</p>}
              {total(avail) > 0 && <div className="row"><button className="alt" onClick={() => setPick({ ...avail })}>Tutti</button><button className="alt" onClick={() => setPick(emptyArmy())}>Nessuno</button></div>}
              <div className="row">
                <button className={mode === 'conquista' ? '' : 'alt'} onClick={() => setMode('conquista')}>🏳️ Conquista</button>
                <button className={mode === 'saccheggio' ? '' : 'alt'} onClick={() => setMode('saccheggio')}>💰 Saccheggio</button>
              </div>
              <p style={{ fontSize: 12.5, margin: '2px 0' }}>{mode === 'conquista' ? 'La provincia diventa tua e paga tributi.' : 'Bottino doppio, ma la provincia resta nemica e la civiltà si arrabbia di più.'}</p>
              <div className="stat"><span>Soldati sulle navi</span><b style={{ color: n > cap ? '#a3322a' : undefined }}>{n} / {cap || 'serve un Porto'}</b></div>
              <div className="stat"><span>Viaggio</span><b>{fmtT(travelTime(p))}</b></div>
              {n > 0 && <div className="stat"><span>Previsione</span><b style={{ color: pr.chance >= .55 ? '#2e7d32' : pr.chance >= .25 ? '#a06a00' : '#a3322a' }}>{pr.label}</b></div>}
              <div className="row"><button disabled={!n || n > cap || !cap} onClick={() => { act('attack', { prov: p.id, units, mode }); setPick(emptyArmy()); }}>⚔ Salpa all'attacco</button></div>
            </>
          )}
        </>
      )}
      <p style={{ fontSize: 12.5, opacity: .85 }}>{civ.motto}</p>
    </>
  );
}

function ArmyPanel() {
  const s = S(); const q = s.armyQ || [];
  return (
    <>
      <h3>Esercito</h3>
      <div className="stat"><span>Soldati (anche in viaggio e in addestramento)</span><b>{armyUsed()} / {armyCap()}</b></div>
      <p style={{ fontSize: 12.5, margin: '4px 0' }}>Più Caserme e livelli più alti = esercito più grande e addestramento più veloce. Le navi dei Porti decidono quanti soldati partono insieme.</p>
      {UNIT_KEYS.map((k) => { const u = UNITS[k]; const lock = unitLock(k); return (
        <div key={k} className="card" style={{ cursor: 'default' }}>
          <div className="ic" style={{ fontSize: 20 }}>{u.ic}</div>
          <div className="nm">{u.n} <small>({(s.army || {})[k] || 0} pronti)</small></div>
          <div className="ds">{u.d}<br />Attacco {u.atk} · Vita {u.hp}{u.siege > 5 ? ' · Assedio ' + u.siege : ''}<br /><Cost c={u.cost} /> <span className="cost">⏱ {u.time}s</span>
            {lock ? <><br /><b style={{ color: '#a3322a' }}>{lock}</b></> : (
              <div className="row" style={{ margin: '6px 0 0' }}><button onClick={() => act('army', { u: k, n: 1 })}>+1</button><button onClick={() => act('army', { u: k, n: 5 })}>+5</button></div>
            )}</div>
        </div>); })}
      {q.length > 0 && <p style={{ fontSize: 13 }}>In addestramento: <b>{q.length}</b> — prossimo: {UNITS[q[0].u as UnitKey]?.n} tra {fmtT(q[0].t)}</p>}
    </>
  );
}

function CampPanel() {
  const s = S(); const L = land()!; const camps: Camp[] = s.camp || []; const reps: Report[] = s.reports || [];
  return (
    <>
      <h3>Campagne in corso</h3>
      {!camps.length && <p style={{ fontSize: 13 }}>Nessun esercito in viaggio.</p>}
      {camps.map((c) => { const p = L.prov.find((q) => q.id === c.prov); return (
        <div key={c.id} className="stat"><span>{c.phase === 'go' ? `⛵ Verso ${p?.name}` : `↩ Ritorno da ${p?.name}`}<br /><small><ArmyRow a={c.units} /></small></span><b>{fmtT(c.t)}</b></div>); })}
      <h3 style={{ marginTop: 12 }}>Resoconti delle battaglie</h3>
      {!reps.length && <p style={{ fontSize: 13 }}>Ancora nessuna battaglia.</p>}
      {reps.map((r) => (
        <div key={r.id} className="stat" style={{ alignItems: 'center' }}>
          <span><b>{r.win ? '🏆' : '💀'} {r.name}</b> <small>{'★'.repeat(r.stars)}{'☆'.repeat(3 - r.stars)}</small><br /><small>{r.mode === 'saccheggio' ? 'Saccheggio' : 'Conquista'}{r.by ? ' · ' + r.by : ''} · {fmtT(Math.max(1, s.t - r.t))} fa</small></span>
          <button className="alt" style={{ minHeight: 34 }} onClick={() => watchBattle(r.id)}>▶ Guarda</button>
        </div>))}
    </>
  );
}

function DiploPanel() {
  const s = S(); const L = land()!;
  return (
    <>
      <h3>Diplomazia</h3>
      {CIV_KEYS.filter((k) => L.civs[k] && L.prov.some((q) => q.civ === k && known(q))).map((k: CivKey) => { const c = L.civs[k]; const civ = CIVS[k]; const mine = L.prov.filter((p) => p.civ === k && p.owner === 'me').length; const tot = L.prov.filter((p) => p.civ === k).length; const peace = c.peace > s.t; return (
        <div key={k} className="card" style={{ cursor: 'default', gridTemplateColumns: '10px 1fr' }}>
          <div style={{ background: civ.col, width: 10, height: '100%', borderRadius: 4, gridRow: 'span 2' }} />
          <div className="nm">{civ.n} <small>· {civ.leader}</small></div>
          <div className="ds">
            {c.defeated ? <b style={{ color: ME }}>Sottomesso — bonus: {RES_BONUS_TXT[k]}</b> : peace ? <b style={{ color: '#2e7d32' }}>In pace ancora per {fmtT(c.peace - s.t)}</b> : <b style={{ color: c.anger > 3 ? '#a3322a' : '#6b4a20' }}>{c.anger > 3 ? 'Furioso: prepara un contrattacco' : c.anger > 0 ? 'Ostile' : 'Diffidente'}</b>}
            <br />Province conquistate: {mine}/{tot} · Forza ×{c.str.toFixed(2)}
            {!c.defeated && !peace && c.anger > 0 && <div className="row" style={{ margin: '6px 0 0' }}><button className="alt" onClick={() => act('peace', { civ: k })}>🕊️ Offri tributo di pace ({peaceCost(k)} 🪙)</button></div>}
          </div>
        </div>); })}
      <p style={{ fontSize: 12.5 }}>Ogni attacco fa arrabbiare la civiltà colpita: prima o poi le sue navi arriveranno alla tua isola. La pace dura 15 minuti.</p>
    </>
  );
}

export function MapOverlay() {
  useUi();
  const [sel, setSel] = useState(0);
  if (!ui.map) return null;
  const L = land();
  if (!L) return (
    <div className="mapwrap"><div className="panel mappanel" style={{ maxWidth: 480, margin: 'auto' }}>
      <button className="x alt" onClick={closeMap} aria-label="Chiudi">✕</button>
      <h3>Il mare è ancora inesplorato</h3>
      <p>Costruisci un <b>Porto</b>: le vedette avvisteranno subito l'<b>Arcipelago dei Corsari</b>. Più tardi, con la spedizione <b>«Rotta verso l'ignoto»</b>, scoprirai anche la Terraferma e le sue quattro civiltà.</p>
    </div></div>
  );
  const p = L.prov.find((q) => q.id === sel && known(q));
  const vis = L.prov.filter(known); const conquered = vis.filter((q) => q.owner === 'me').length;
  const mapName = S().flags.terraferma ? 'Terraferma' : 'Arcipelago';
  const tabs: [typeof ui.mapTab, string][] = [['prov', 'Provincia'], ['army', 'Esercito'], ['camp', 'Campagne'], ['diplo', 'Diplomazia']];
  return (
    <div className="mapwrap">
      <div className="mapview">
        <div className="maptitle">🗺️ {mapName} · <b>{conquered}/{vis.length}</b> province tue</div>
        <SeaMap sel={sel} onSel={(id) => { setSel(id); ui.mapTab = 'prov'; uiBump(); }} />
      </div>
      <aside className="panel mappanel">
        <button className="x alt" onClick={closeMap} aria-label="Chiudi la mappa">✕</button>
        <div className="tabs" style={{ marginTop: 0, paddingRight: 40 }}>
          {tabs.map(([k, n]) => <button key={k} className={(ui.mapTab === k ? 'on ' : '') + 'alt'} onClick={() => { ui.mapTab = k; uiBump(); }}>{n}</button>)}
        </div>
        {ui.mapTab === 'prov' && <ProvPanel key={sel} p={p} />}
        {ui.mapTab === 'army' && <ArmyPanel />}
        {ui.mapTab === 'camp' && <CampPanel />}
        {ui.mapTab === 'diplo' && <DiploPanel />}
      </aside>
    </div>
  );
}
