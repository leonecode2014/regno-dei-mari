import { useEffect, useRef, useState } from 'react';
import * as Net from '../game/net';
import { useBus, useForceUpdate } from './hooks';

type Msg = { k: string; uid: string; n: string; txt: string; t: number };
const QUICK = ['👋 Ciao!', '⚔️ Attacchiamo?', '🪵 Mi serve legna', '🏰 Costruisco io', '👍', '❤️'];

const hhmm = (t: number) => { const d = new Date(t); return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'); };

/** Chat del regno: compare solo quando ci sono altri giocatori online nello stesso regno. */
export function Chat() {
  const force = useForceUpdate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [peek, setPeek] = useState<Msg | null>(null);
  const [txt, setTxt] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(open); openRef.current = open;

  useBus('online', force);
  useBus('chat', (m: Msg) => {
    force();
    if (!m || m.uid === Net.UID) return;
    if (!openRef.current) { setUnread((u) => u + 1); setPeek(m); }
  });
  useEffect(() => { if (!peek) return; const id = setTimeout(() => setPeek(null), 4500); return () => clearTimeout(id); }, [peek]);
  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; });

  const others = Net.othersOnline() as { uid: string; n: string }[];
  if (!others.length) return null;
  const msgs = Net.chatMsgs() as Msg[];
  const send = (t: string) => { if (Net.sendChat(t)) setTxt(''); };

  if (!open) return (
    <div className="chatwrap">
      {peek && <button className="chatpeek" onClick={() => { setOpen(true); setUnread(0); setPeek(null); }}><b>{peek.n}:</b> {peek.txt}</button>}
      <button className="chatbtn" onClick={() => { setOpen(true); setUnread(0); setPeek(null); }} aria-label={`Apri la chat${unread ? `, ${unread} messaggi nuovi` : ''}`}>
        💬<span className="lbl"> Chat</span>{unread > 0 && <i className="badge">{unread > 9 ? '9+' : unread}</i>}
      </button>
    </div>
  );
  return (
    <div className="chatwrap">
      <div className="panel chatbox" role="dialog" aria-label="Chat del regno">
        <div className="chathead">
          <b>💬 Chat del regno</b>
          <small>{others.map((o) => o.n).join(', ')} online</small>
          <button className="alt x" onClick={() => setOpen(false)} aria-label="Chiudi la chat">✕</button>
        </div>
        <div className="chatlist" ref={listRef} aria-live="polite">
          {!msgs.length && <p className="chatempty">Nessun messaggio. Saluta i tuoi alleati!</p>}
          {msgs.map((m) => (
            <div key={m.k} className={'msg' + (m.uid === Net.UID ? ' me' : '')}>
              {m.uid !== Net.UID && <b>{m.n}</b>}
              <span>{m.txt}</span>
              <small>{hhmm(m.t)}</small>
            </div>
          ))}
        </div>
        <div className="chatquick">{QUICK.map((q) => <button key={q} className="alt" onClick={() => send(q)}>{q}</button>)}</div>
        <form className="chatin" onSubmit={(e) => { e.preventDefault(); send(txt); }}>
          <input value={txt} maxLength={200} placeholder="Scrivi un messaggio…" onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.stopPropagation()} aria-label="Messaggio" />
          <button type="submit" disabled={!txt.trim()}>Invia</button>
        </form>
      </div>
    </div>
  );
}
