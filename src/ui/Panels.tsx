import { useState, type ReactNode } from 'react';
import * as PNG from '../render/png';
import { BD, CATS, JOBS, GATHER, RI, RN, AGES, TH_NAMES, BUILDERS, EXPED, VCOST, VTIME, VQMAX } from '../game/data';
import { fmt, fmtT } from '../game/util';
import * as E from '../game/engine';
import * as Net from '../game/net';
import { ui, closeSide, startPlacing, uiBump, openMap } from './store';
import { UNITS, UNIT_KEYS, armyCap, armyUsed } from '../game/land';
import { Cost } from './Cost';
import { repairCost } from '../game/commands';
import { AccountBox } from './Account';
import { modal, showToast } from '../game/bus';
import { useUi } from './hooks';

const act = (t: string, a: Record<string, unknown> = {}) => { Net.act(t, a); uiBump(); };

function Stat({ k, children }: { k: ReactNode; children: ReactNode }) {
  return <div className="stat"><span>{k}</span><b>{children}</b></div>;
}
function Close() {
  return <button className="x alt" onClick={closeSide} aria-label="Chiudi">✕</button>;
}

export function SidePanel() {
  useUi();
  if (!ui.side) return null;
  let body: ReactNode = null;
  if (ui.side === 'build') body = <BuildPanel />;
  else if (ui.side === 'people') body = <PeoplePanel />;
  else if (ui.side === 'info') body = <InfoPanel />;
  else if (ui.side === 'menu') body = <MenuPanel />;
  else if (ui.side === 'friends') body = <FriendsPanel />;
  return <aside id="side" className="panel open"><Close />{body}</aside>;
}

function BuildPanel() {
  const pl = E.pl();
  return (
    <>
      <h3>Costruisci</h3>
      <div className="tabs">
        {CATS.map(([k, n]: string[]) => (
          <button key={k} className={(ui.buildTab === k ? 'on ' : '') + 'alt'} onClick={() => { ui.buildTab = k; uiBump(); }}>{n}</button>
        ))}
      </div>
      {Object.keys(BD).filter((k) => BD[k].cat === ui.buildTab).map((k) => {
        const d = BD[k]; const lock = E.buildLock(k); const cnt = E.countB(k, 0), mx = d.max[pl];
        return (
          <div key={k} className={'card ' + (lock && lock !== 'Risorse insufficienti' ? 'lock' : '')}
            onClick={() => { if (lock) { showToast(lock, 'bad'); return; } startPlacing(k); }}>
            <div className="ic">{d.ic}</div>
            <div className="nm">{d.n} <small>{mx < 900 ? `(${cnt}/${mx})` : ''}</small></div>
            <div className="ds">{d.d}<br /><Cost c={d.cost} /> <span className="cost">⏱ {fmtT(d.time)}</span>
              {lock && <><br /><b style={{ color: '#a3322a' }}>{lock}</b></>}</div>
          </div>
        );
      })}
    </>
  );
}

function PeoplePanel() {
  const S = E.S;
  const crafts = ['contadino', 'pescatore', 'segantino', 'minatore', 'mercante', 'oste', 'prete'].filter((j) => E.jobCount(j));
  return (
    <>
      <h3>Abitanti ({S.vil.length}/{E.popCap()})</h3>
      <p style={{ fontSize: 13, margin: '6px 0' }}>Assegna i mestieri ai tuoi sudditi. Gli artigiani (contadini, pescatori, segantini...) vengono assegnati da soli quando costruisci le loro botteghe.</p>
      {GATHER.map((j: string) => (
        <div key={j} className="job">
          <div><b>{JOBS[j].n}</b><br /><small>{RI[JOBS[j].res]} {RN[JOBS[j].res]}</small></div>
          <button className="alt" onClick={() => act('jobd', { j, d: -1 })}>−</button>
          <span>{E.jobCount(j)}</span>
          <button onClick={() => act('jobd', { j, d: 1 })}>+</button>
        </div>
      ))}
      <Stat k="Senza mestiere">{E.jobCount('libero')}</Stat>
      {crafts.map((j) => <Stat key={j} k={JOBS[j].n}>{E.jobCount(j)}</Stat>)}
      {S.mil.length > 0 && <Stat k="Miliziani">{S.mil.length}</Stat>}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, fontWeight: 700 }}>
        <input type="checkbox" checked={!!S.auto} onChange={(e) => act('auto', { v: e.target.checked })} style={{ width: 20, height: 20 }} />
        Assegna automaticamente chi è senza mestiere
      </label>
      <p style={{ fontSize: 13 }}>Ogni abitante mangia. Col pulsante 👶 produci nuovi abitanti per 5 cibo e 5 legna, se nelle Case ci sono letti liberi.</p>
    </>
  );
}

const DOING: Record<string, string> = { gather: 'Al lavoro', toNode: 'Va a raccogliere', toDrop: 'Porta le risorse al deposito', atWork: 'In bottega', wander: 'Passeggia', hide: 'Si rifugia!', idle: 'Riflette' };

function InfoPanel() {
  const S = E.S; const sel = ui.sel;
  if (!sel) return null;
  if (sel.vid) {
    const v = S.vil.find((x: any) => x.id === sel.vid);
    if (!v) return <p>Questo abitante non c'è più.</p>;
    const J = JOBS[v.job];
    return (
      <>
        <h3>{v.name}</h3>
        <Stat k="Mestiere">{J.n}</Stat>
        <Stat k="Attività">{DOING[v.st] || '—'}</Stat>
        {v.carry.n > 0 && <Stat k="Trasporta">{v.carry.n} {RI[v.carry.t]}</Stat>}
        {v.line && <p style={{ fontStyle: 'italic', margin: '10px 0' }}>«{v.line}»</p>}
        {(GATHER.includes(v.job) || v.job === 'libero') && (
          <div className="row">{GATHER.map((j: string) => (
            <button key={j} className="alt" disabled={v.job === j} onClick={() => act('setjob', { vid: v.id, j })}>{JOBS[j].n}</button>
          ))}</div>
        )}
      </>
    );
  }
  const b = E.bById(sel.bid);
  if (!b) return <p>Questo edificio non c'è più.</p>;
  const d = BD[b.t]; const bid = b.id; const m = E.mult();
  if (d.tile) return (
    <>
      <h3>{d.n}</h3><p style={{ fontSize: 13, margin: '6px 0' }}>{d.d}</p>
      <Stat k="Completamento">{fmtT(b.build)}</Stat>
      <div className="row"><button onClick={() => act('speed', { bid })}>Accelera ({E.speedCost(b)} 🪙)</button>
        {Net.MP && <button className="alt" disabled={!!(b.help && b.help[Net.UID])} onClick={() => act('help', { bid })}>🤝 Aiuta</button>}</div>
    </>
  );
  const w = d.job ? S.vil.find((v: any) => v.id === b.worker) : null;
  const c = E.upCost(b); const maxLv = b.t === 'palazzo' ? 5 : 3; const lockUp = b.lv >= E.maxLv(b) ? 'Richiede Palazzo liv. ' + (b.lv + 1) : '';
  const full = S.vil.length + (b.vq ? b.vq.length : 0) >= E.popCap();
  const rc = b.dmg ? repairCost(b) : null;
  return (
    <>
      <h3>{b.t === 'palazzo' ? TH_NAMES[b.lv] : d.n} <small>liv. {b.lv}</small></h3>
      <p style={{ fontSize: 13, margin: '6px 0' }}>{d.d}</p>
      {b.t === 'palazzo' && !b.dmg && (
        <>
          <h3 style={{ fontSize: 15, marginTop: 8 }}>Produci abitanti</h3>
          <div className="row"><button disabled={full || b.vq.length >= VQMAX} onClick={() => act('vil')}>👶 Nuovo abitante <Cost c={VCOST} /> ⏱ {VTIME}s</button></div>
          <div style={{ fontSize: 13 }}>
            {b.vq.length > 0 && <>In arrivo: <b>{b.vq.length}</b> (prossimo tra {fmtT(b.vq[0])})<br /></>}
            Letti: {S.vil.length + b.vq.length}/{E.popCap()}{full && <> — <b style={{ color: '#a3322a' }}>costruisci altre Case!</b></>}
          </div>
        </>
      )}
      {!b.dmg && <Stat k="Salute">{Math.round(b.hp)}/{E.maxHp(b)}</Stat>}
      {b.t === 'palazzo' && <><Stat k="Età">{AGES[b.lv]}</Stat><Stat k="Capienza magazzini">{fmt(E.capOf())}</Stat><Stat k="Capomastri">{BUILDERS[b.lv]}</Stat></>}
      {d.pop && <Stat k="Posti letto">{5 + 2 * (b.lv - 1)}</Stat>}
      {d.job && <Stat k={JOBS[d.job].n}>{w ? w.name : <span style={{ color: '#a3322a' }}>Nessuno! Servono abitanti liberi</span>}</Stat>}
      {d.prod && b.t !== 'mercato' && (() => { const r = Object.keys(d.prod)[0]; return <Stat k="Produzione">{(d.prod[r] * b.lv * 60 * m).toFixed(0)} {RI[r]}/min</Stat>; })()}
      {b.t === 'mercato' && <Stat k="Tasse">{(.012 * S.vil.length * b.lv * 60 * m).toFixed(0)} 🪙/min</Stat>}
      {d.conv && <Stat k="Produzione">{(d.conv.rate * b.lv * 60 * m).toFixed(0)} {RI.assi}/min (−{(d.conv.rate * d.conv.k * b.lv * 60 * m).toFixed(0)} {RI.legna})</Stat>}
      {(d.prod || d.conv) && !b.dmg && <Stat k="In bottega">{Math.floor(b.stock)}/{20 * b.lv}</Stat>}
      {d.happy && <Stat k="Felicità">+{d.happy * b.lv}</Stat>}
      {d.def && <Stat k="Danno / gittata">{(d.def.dmg * (1 + .45 * (b.lv - 1))).toFixed(0)} / {(d.def.r + (b.lv - 1) * .4).toFixed(1)}</Stat>}
      {b.dmg ? (
        <><p><b style={{ color: '#a3322a' }}>In rovina!</b> Non funziona finché non lo ripari.</p>
          <div className="row"><button onClick={() => act('repair', { bid })}>Ripara <Cost c={rc} /></button></div></>
      ) : b.build > 0 ? (
        <><Stat k={b.up ? 'Potenziamento' : 'Costruzione'}>{fmtT(b.build)}</Stat>
          <div className="row"><button onClick={() => act('speed', { bid })}>Accelera ({E.speedCost(b)} 🪙)</button>
            {Net.MP && <button className="alt" disabled={!!(b.help && b.help[Net.UID])} onClick={() => act('help', { bid })}>🤝 Aiuta (−25%)</button>}</div></>
      ) : (
        <>
          {c && b.lv < maxLv && (
            <><div className="row"><button disabled={!!lockUp} onClick={() => act('up', { bid })}>⬆ Potenzia a liv. {b.lv + 1}</button></div>
              <div style={{ fontSize: 13 }}><Cost c={c} /> <span className="cost">⏱ {fmtT(E.upTime(b))}</span>{lockUp && <><br /><b style={{ color: '#a3322a' }}>{lockUp}</b></>}</div></>
          )}
          {b.t === 'palazzo' && b.lv < 5 && <p style={{ fontSize: 13 }}>Il livello {b.lv + 1} porta nuovi edifici{AGES[b.lv + 1] !== AGES[b.lv] && <> e l'<b>{AGES[b.lv + 1]}</b></>}.</p>}
          {d.train && (() => { const max = 4 * b.lv, cur = S.mil.filter((x: any) => x.home === b.id).length + b.q.length; return (
            <><h3 style={{ fontSize: 15, marginTop: 10 }}>Milizia ({cur}/{max})</h3>
              <div className="row"><button disabled={cur >= max} onClick={() => act('train', { bid })}>Addestra miliziano <Cost c={{ cibo: 30, oro: 15 }} /></button></div>
              {b.q.length > 0 && <small>In addestramento: {b.q.length} (prossimo tra {fmtT(b.q[0])})</small>}</>); })()}
          {d.train && (
            <><h3 style={{ fontSize: 15, marginTop: 10 }}>Esercito di conquista</h3>
              {S.land ? (
                <><div style={{ fontSize: 13 }}>{UNIT_KEYS.map((k) => <span key={k} style={{ marginRight: 8, whiteSpace: 'nowrap' }}>{UNITS[k].ic} {(S.army || {})[k] || 0}</span>)}<br />Soldati: {armyUsed()}/{armyCap()}</div>
                  <div className="row"><button onClick={() => openMap('army')}>🗺️ Recluta e conquista</button></div></>
              ) : <p style={{ fontSize: 13 }}>Costruisci un Porto: le navi ti porteranno all'Arcipelago dei Corsari.</p>}</>
          )}
          {d.port && (
            <><h3 style={{ fontSize: 15, marginTop: 10 }}>Spedizioni</h3>
              {b.ship ? <p>⛵ {EXPED.find((x: any) => x.k === b.ship.k)?.n}: ritorno tra <b>{fmtT(b.ship.left)}</b></p>
                : EXPED.map((e: any) => { const lk = E.pl() < e.minTH; return (
                  <div key={e.k} className="row"><button disabled={lk} onClick={() => act('exped', { bid, k: e.k })}>{e.n} · {fmtT(e.time)}<br /><small><Cost c={e.cost} />{lk && ' · Palazzo liv. ' + e.minTH}</small></button></div>); })}</>
          )}
          {d.trade && b.worker && (
            <><h3 style={{ fontSize: 15, marginTop: 10 }}>Commercio</h3>
              {([['legna', 15, 45], ['pietra', 20, 60], ['cibo', 15, 45], ['assi', 30, 90]] as [string, number, number][]).map(([r, s, bu]) => (
                <div key={r} className="row">
                  <button className="alt" onClick={() => act('sell', { r, p: s })}>Vendi 100 {RI[r]} → {s} 🪙</button>
                  <button className="alt" onClick={() => act('buy', { r, p: bu })}>Compra 100 {RI[r]} ← {bu} 🪙</button>
                </div>))}</>
          )}
          {b.t !== 'palazzo' && <div className="row"><button className="red" onClick={() => modal(`<h2>Demolire?</h2><p>${d.n} verrà abbattuto. Recuperi metà del costo.</p>`, [{ label: 'Demolisci', cls: 'red', fn: () => { act('demo', { bid }); closeSide(); } }, { label: 'Annulla', cls: 'alt' }])}>Demolisci</button></div>}
        </>
      )}
    </>
  );
}

/** Scelta della grafica e crediti degli autori delle immagini (le licenze CC-BY chiedono di citarli). */
function GraphicsBox() {
  const [on, setOn] = useState(PNG.enabled());
  return (
    <>
      <h3 style={{ fontSize: 15, marginTop: 10 }}>Grafica</h3>
      <div className="row">
        <button className={on ? '' : 'alt'} onClick={() => { PNG.setEnabled(true); setOn(true); }}>🏰 Dettagliata</button>
        <button className={on ? 'alt' : ''} onClick={() => { PNG.setEnabled(false); setOn(false); }}>🎨 Classica</button>
      </div>
      <details style={{ fontSize: 12.5 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Crediti delle immagini</summary>
        <p style={{ margin: '6px 0' }}>Immagini da <a href="https://opengameart.org" target="_blank" rel="noreferrer">OpenGameArt.org</a>:<br />
          • Abitanti, milizia, taverna, capanna del pescatore: <b>Bleed</b> (remusprites.carbonmade.com) — CC-BY 3.0 / 4.0<br />
          • Case, castello, caserma e torri: <b>feudalwars</b> — CC0<br />
          • Case grandi, magazzino, segheria e bancarelle: <b>rubberduck</b> — CC0<br />
          • Chiesa: <b>yd</b> — CC0<br />
          • Alberi: <b>Bleed</b> — CC-BY 3.0<br />
          • Pino, cannone, porto e miniera: generati con Kive<br />
          Le immagini sono state ridimensionate e ritagliate per il gioco. Elenco completo in CREDITS.md.</p>
      </details>
    </>
  );
}

function MenuPanel() {
  const S = E.S;
  return (
    <>
      <h3>Regno dei Mari</h3>
      <p style={{ fontSize: 14 }}>Fai crescere il tuo villaggio su un'isola sperduta e trasformalo in un impero dei mari.</p>
      <Stat k="Tempo di gioco">{fmtT(S.t)}</Stat>
      <Stat k="Attacchi respinti">{S.stats.raidsWon}/{S.raids}</Stat>
      <Stat k="Spedizioni">{S.stats.exped}</Stat>
      <h3 style={{ fontSize: 15, marginTop: 10 }}>Come si gioca</h3>
      <p style={{ fontSize: 13 }}>
        • Trascina per muovere la mappa, rotellina o pizzico per lo zoom.<br />
        • Gli abitanti raccolgono da soli: decidi tu i mestieri nel menu Abitanti.<br />
        • Col pulsante 👶 produci nuovi abitanti per 5 cibo e 5 legna, se nelle Case ci sono letti liberi.<br />
        • Le botteghe hanno bisogno di un abitante libero (il punto rosso «!» indica che manca).<br />
        • Le assi della Segheria servono a costruire Piattaforme sul mare per raggiungere gli isolotti.<br />
        • Dal Palazzo liv. 2 arrivano i pirati: torri, palizzate e milizia sono la tua salvezza.
      </p>
      {Net.MP ? (
        <><AccountBox compact />
          <div className="row"><button className="alt" onClick={() => { location.href = location.pathname; }}>↩ Lista dei regni</button></div>
          <p style={{ fontSize: 13 }}>Il regno si salva da solo online per tutti i giocatori.</p></>
      ) : (
        <div className="row">
          <button onClick={() => { E.save(); showToast('Partita salvata', 'good'); }}>💾 Salva ora</button>
          <button className="red" onClick={() => modal('<h2>Nuova partita?</h2><p>Il regno attuale andrà perduto per sempre.</p>', [
            { label: 'Ricomincia', cls: 'red', fn: () => { E.resetGame(); closeSide(); } }, { label: 'Annulla', cls: 'alt' }])}>Nuova partita</button>
        </div>
      )}
      <GraphicsBox />
    </>
  );
}

function FriendsPanel() {
  const S = E.S;
  if (!Net.MP) return (
    <>
      <h3>Gioca con gli amici</h3>
      <p style={{ fontSize: 14 }}>Il multiplayer si attiva quando il gioco è collegato al tuo progetto Firebase: imposta le variabili <code>VITE_FIREBASE_*</code> (vedi il README del progetto).</p>
      <p style={{ fontSize: 14 }}>Potrai fondare un regno, mandare il link d'invito agli amici e costruire insieme: aiutare i cantieri, portare provviste e difendervi dai pirati.</p>
    </>
  );
  const info: any = Net.netInfo(); const on = Object.entries(info.online || {}) as [string, any][];
  const players = Object.entries(S.players || {}) as [string, any][];
  const nx = (S.gift || {})[Net.UID] || 0; const link = Net.inviteLink();
  const copy = () => { const done = () => showToast('Link copiato: mandalo ai tuoi amici!', 'good'); navigator.clipboard?.writeText(link).then(done, () => showToast(link)); };
  return (
    <>
      <h3>{info.worldInfo ? info.worldInfo.name : 'Il regno'}</h3>
      <AccountBox compact />
      <h3 style={{ fontSize: 15, marginTop: 8 }}>Online ora ({on.length})</h3>
      {on.map(([u, o]) => (
        <div key={u} className="stat"><span>{info.hostInfo && info.hostInfo.uid === u ? '👑 ' : '🟢 '}{o.n || '?'}{u === Net.UID ? ' (tu)' : ''}</span>
          <small>{info.hostInfo && info.hostInfo.uid === u ? 'tiene vivo il mondo' : ''}</small></div>
      ))}
      <h3 style={{ fontSize: 15, marginTop: 10 }}>Invita un amico</h3>
      <p style={{ fontSize: 13, margin: '4px 0' }}>Manda questo link: chi lo apre entra nel tuo regno e costruisce con te.</p>
      <input readOnly value={link} onFocus={(e) => e.target.select()} style={{ width: '100%', fontSize: 13, padding: 7, border: '2px solid #b89a62', borderRadius: 8 }} />
      <div className="row"><button onClick={copy}>📋 Copia link</button></div>
      <div className="row"><button disabled={S.t < nx} onClick={() => act('gift')}>🎁 Porta provviste (+60 🪵 +60 🍞 +15 🪙){S.t < nx && <><br /><small>pronto tra {fmtT(nx - S.t)}</small></>}</button></div>
      <p style={{ fontSize: 13, margin: '2px 0' }}>Ogni giocatore può anche premere <b>🤝 Aiuta</b> su un cantiere per accorciarne i tempi del 25%.</p>
      <h3 style={{ fontSize: 15, marginTop: 10 }}>Costruttori del regno</h3>
      {players.sort((a, b) => (b[1].b + b[1].h) - (a[1].b + a[1].h)).map(([u, p]) => (
        <div key={u} className="stat"><span>{p.n}</span><small>🔨 {p.b || 0} · 🤝 {p.h || 0} · 🎁 {p.g || 0}</small></div>
      ))}
      <div className="row" style={{ marginTop: 12 }}><button className="alt" onClick={() => { location.href = location.pathname; }}>↩ Torna alla lista dei regni</button></div>
    </>
  );
}
