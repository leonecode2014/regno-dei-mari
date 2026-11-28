import { useCallback, useEffect, useState } from 'react';
import * as Net from '../game/net';
import * as E from '../game/engine';
import { AccountBox } from './Account';
import { useBus } from './hooks';

/** Schermata iniziale multiplayer: nome, i tuoi regni, fondazione e ingresso su invito. */
export function Lobby() {
  const [open, setOpen] = useState(() => Net.inLobby && Net.isNetReady());
  useEffect(() => { if (open && new URLSearchParams(location.search).has('solo')) { Net.setInLobby(false); setOpen(false); E.startOffline(); } }, [open]);
  const [name, setName] = useState('');
  const [wname, setWname] = useState('');
  const [worlds, setWorlds] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const inv = Net.inviteFromUrl();

  useBus('lobby', useCallback(() => setOpen(true), []));
  useBus('entered', useCallback(() => setOpen(false), []));
  useEffect(() => {
    if (!open) return;
    { const i = Net.authInfo() as any; setName(Net.netInfo().MYNAME || (i.name ? i.name.split(' ')[0] : '')); }
    Net.listMyWorlds().then(setWorlds).catch(() => setWorlds({}));
  }, [open]);
  if (!open) return null;

  const go = async (fn: () => Promise<unknown>) => {
    const nm = name.trim();
    if (!nm) { setErr('Scrivi il tuo nome'); return; }
    Net.setName(nm); setBusy(true); setErr('');
    try { await fn(); setOpen(false); } catch (e: any) { console.error(e); setErr('Non è stato possibile entrare: ' + (e?.message || e)); }
    setBusy(false);
  };
  return (
    <div id="modal" className="open">
      <div className="panel lobby" id="mbox">
        <h2>Regno dei Mari</h2>
        <p>Gioca con i tuoi amici: costruite insieme lo stesso impero.</p>
        <AccountBox onChange={() => { const i = Net.authInfo() as any; if (!name.trim() && i.name) setName(i.name.split(' ')[0]); Net.listMyWorlds().then(setWorlds).catch(() => {}); }} />
        <label>Il tuo nome<input maxLength={18} value={name} placeholder="Es. Lorenzo" onChange={(e) => setName(e.target.value)} /></label>
        {inv.w && <div className="row"><button disabled={busy} onClick={() => go(() => Net.joinWorld(inv.w, inv.k))}>⚔ Entra nel regno su invito</button></div>}
        {Object.keys(worlds).length > 0 && <h3 style={{ marginTop: 12, fontSize: 16 }}>I tuoi regni</h3>}
        {Object.entries(worlds).map(([w, n]) => (
          <div key={w} className="row"><button className="alt" disabled={busy} onClick={() => go(() => Net.enterWorld(w, false))}>🏰 {n}</button></div>
        ))}
        <h3 style={{ marginTop: 12, fontSize: 16 }}>Fonda un nuovo regno</h3>
        <div className="row">
          <input maxLength={24} value={wname} placeholder="Nome del regno" onChange={(e) => setWname(e.target.value)} style={{ flex: 1, marginTop: 0 }} />
          <button disabled={busy} onClick={() => go(() => Net.createWorld(wname.trim() || 'Regno di ' + name.trim()))}>Fonda</button>
        </div>
        {err && <p style={{ color: '#a3322a', fontWeight: 700 }}>{err}</p>}
        <div className="row" style={{ marginTop: 10 }}><button className="alt" disabled={busy} onClick={() => { Net.setInLobby(false); setOpen(false); E.startOffline(); }}>🏝️ Gioca da solo (salvataggio nel browser)</button></div>
      </div>
    </div>
  );
}
