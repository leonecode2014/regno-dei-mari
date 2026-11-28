import { useState } from 'react';
import * as Net from '../game/net';
import { showToast } from '../game/bus';
import { uiBump } from './store';

export function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6, background: '#fff', borderRadius: 4, padding: 1 }}>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6C12.3 13.4 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-4 7-9.9 7-17.1z" />
      <path fill="#FBBC05" d="M10.4 28.8c-.5-1.4-.8-3-.8-4.8s.3-3.3.8-4.8l-7.8-6C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.3 0-11.7-4.2-13.6-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** Riquadro account: ospite (con invito a collegare Google) oppure connesso con Google. */
export function AccountBox({ onChange, compact }: { onChange?: () => void; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const info = Net.authInfo() as { anon: boolean; name?: string; email?: string; photo?: string };
  const link = async () => {
    setBusy(true); setErr('');
    try {
      const how = await Net.googleSignIn();
      if (how === 'linked') showToast('Account Google collegato: i tuoi regni ora ti seguono su ogni dispositivo', 'good');
      else if (how === 'switched') showToast('Accesso con il tuo account Google...', 'good');
      onChange && onChange(); uiBump();
    } catch (e: any) { setErr(e?.message || String(e)); }
    setBusy(false);
  };
  if (!info.anon) return (
    <div className="account">
      {info.photo ? <img src={info.photo} alt="" referrerPolicy="no-referrer" /> : <span className="avatar">{(info.name || '?')[0]}</span>}
      <div style={{ flex: 1, minWidth: 0 }}><b>{info.name || 'Account Google'}</b><br /><small>{info.email}</small></div>
      <button className="alt" disabled={busy} onClick={() => Net.googleSignOut()}>Esci</button>
    </div>
  );
  return (
    <div className="account guest">
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>Stai giocando come ospite</b>
        {!compact && <><br /><small>I tuoi regni sono legati a questo browser. Collega Google per ritrovarli su ogni dispositivo.</small></>}
        {err && <><br /><small style={{ color: '#a3322a', fontWeight: 700 }}>{err}</small></>}
      </div>
      <button className="gbtn" disabled={busy} onClick={link}><GoogleG />{busy ? 'Attendi…' : 'Accedi con Google'}</button>
    </div>
  );
}
