import { useCallback, useState } from 'react';
import { RES, RN, RI, RC, AGES, BUILDERS } from '../game/data';
import { fmt, esc } from '../game/util';
import * as E from '../game/engine';
import * as Net from '../game/net';
import { ui, openSide, closeSide, stopPlacing, uiBump, openMap } from './store';
import { useUi, useBus } from './hooks';
import type { Toast, ModalData } from '../game/bus';
import { takePendingModals } from '../game/bus';
import { useEffect } from 'react';

/** Barra in alto: risorse, abitanti, felicità, capomastri, età, giocatori online. */
export function TopBar() {
  useUi();
  const S = E.S; if (!S || !S.b || !E.pal()) return null;
  const c = E.capOf(), pl = E.pl();
  const night = ((S.t % 300) / 300) > .3 && ((S.t % 300) / 300) < .7;
  const nOnline = Object.keys(Net.netInfo().online || {}).length;
  return (
    <div id="top">
      {RES.map((r: string) => (
        <div key={r} className={'chip ' + (S.res[r] >= c - 1 ? 'full' : '')} title={RN[r]}>
          <i style={{ background: RC[r] }}>{RI[r]}</i>{fmt(S.res[r])}<small>/{fmt(c)}</small>
        </div>
      ))}
      <div className="chip" title="Abitanti"><i style={{ background: '#6a4a8a' }}>👥</i>{S.vil.length}<small>/{E.popCap()}</small></div>
      <div className="chip" title="Felicità"><i style={{ background: S.happy > 60 ? '#4a9a3a' : S.happy > 35 ? '#c0a020' : '#b03028' }}>{S.happy > 60 ? '😊' : S.happy > 35 ? '😐' : '😠'}</i>{S.happy}</div>
      <div className="chip" title="Capomastri liberi"><i style={{ background: '#a06a2a' }}>🔨</i>{BUILDERS[pl] - E.busyBuilders()}<small>/{BUILDERS[pl]}</small></div>
      <div className="chip" id="age" title="Età">{night ? '🌙' : '☀️'} {AGES[pl]}{S.flags.terraferma ? ' · 🗺️' : ''}</div>
      {Net.MP && <div className="chip" title="Giocatori online"><i style={{ background: '#2f5fb0' }}>🤝</i>{nOnline}{Net.isHost ? ' 👑' : ''}</div>}
    </div>
  );
}

export function RaidBar() {
  useUi();
  const r = E.raid as any;
  const txt = r.warn > 0 && !r.active ? `⚔ Pirati in arrivo: ${Math.ceil(r.warn)}s` : r.active ? `⚔ Battaglia! ${r.who && r.who !== 'pirati' ? 'Invasori' : 'Pirati'} rimasti: ${E.ents.pir.length}` : '';
  return txt ? <div id="raidbar" className="on">{txt}</div> : null;
}

export function QuestBox() {
  useUi();
  const S = E.S; if (!S || Net.inLobby) return null;
  const q = E.QUESTS[S.quest]; if (!q) return null;
  return (
    <div id="quest" className="panel">
      <b>Obiettivo {S.quest + 1}/{E.QUESTS.length}</b>{q.t}<br />
      <small>Ricompensa: {Object.keys(q.r).map((r) => q.r[r] + ' ' + RI[r]).join(' ')}</small>
    </div>
  );
}

export function BottomBar() {
  useUi();
  const [, setSp] = useState(0);
  const toggle = (m: any) => { stopPlacing(); if (ui.side === m) closeSide(); else openSide(m); };
  return (
    <div id="bottom">
      <button onClick={() => toggle('build')}>🔨<span className="lbl"> Costruisci</span></button>
      <button onClick={() => { Net.act('vil'); uiBump(); }}>👶<span className="lbl"> Abitante</span></button>
      <button className="alt" onClick={() => toggle('people')}>👥<span className="lbl"> Abitanti</span></button>
      <button className="alt" onClick={() => toggle('friends')}>🤝<span className="lbl"> Amici</span></button>
      {E.S && E.S.flags && (E.S.flags.terraferma || E.S.land) && <button onClick={() => { stopPlacing(); openMap(); }}>🗺️<span className="lbl"> Mappa</span></button>}
      {!Net.MP && <button className="alt" onClick={() => { const s = E.speed === 1 ? 2 : E.speed === 2 ? 4 : 1; E.setSpeed(s); setSp(s); }}>▶ x{E.speed}</button>}
      <button className="alt" onClick={() => toggle('menu')} aria-label="Menu">☰</button>
    </div>
  );
}

export function PlaceHint() {
  useUi();
  if (!ui.placing) return null;
  return <div id="hint" className="on" onClick={stopPlacing}>Tocca dove costruire — tasto destro, Esc o tocca qui per annullare</div>;
}

export function Toasts() {
  const [list, setList] = useState<Toast[]>([]);
  useBus('toast', useCallback((t: Toast) => {
    setList((l) => [...l.slice(-3), t]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), 3800);
  }, []));
  return <div id="toasts">{list.map((t) => <div key={t.id} className={'toast ' + t.type}>{t.msg}</div>)}</div>;
}

/** Finestre di messaggio: il testo arriva dal gioco già pronto in HTML (con i nomi già "escapati"). */
export function Modal() {
  const [q, setQ] = useState<ModalData[]>([]);
  useBus('modal', useCallback((m: ModalData) => setQ((l) => [...l, m]), []));
  useEffect(() => { const p = takePendingModals(); if (p.length) setQ((l) => [...l, ...p]); }, []);
  const m = q[0]; if (!m) return null;
  const close = (fn?: () => void) => { setQ((l) => l.slice(1)); fn && fn(); };
  return (
    <div id="modal" className="open">
      <div className="panel" id="mbox">
        <div dangerouslySetInnerHTML={{ __html: m.html }} />
        <div className="row" style={{ justifyContent: 'center' }}>
          {m.buttons.map((b, i) => <button key={i} className={b.cls || ''} onClick={() => close(b.fn)}>{b.label}</button>)}
        </div>
      </div>
    </div>
  );
}
export const escHtml = esc;
