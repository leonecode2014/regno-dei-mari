import { createRoot } from 'react-dom/client';
import App from './ui/App';
import './ui/style.css';
import { initRenderer, renderFrame, centerCam } from './render/pixi';
import * as E from './game/engine';
import * as Net from './game/net';
import { on, modal, showToast } from './game/bus';
import { uiBump } from './ui/store';
import * as Land from './game/land';

const INTRO = `<h2>Regno dei Mari</h2><p>Mio Signore, siamo naufragati su quest'isola con poche provviste e tre fedeli sudditi.</p><p>Raccogli legna, costruisci case e campi, allarga l'isola con le assi e fai del nostro villaggio il più grande impero del mare.</p><p><small>Segui gli obiettivi in alto a sinistra.</small></p>`;

async function boot() {
  await initRenderer(document.getElementById('game')!);
  createRoot(document.getElementById('ui')!).render(<App />);
  on('intro', () => modal(INTRO, [{ label: 'Inizia il regno' }]));
  on('entered', () => { centerCam(); uiBump(); });
  on('quest', uiBump);
  on('changed', uiBump);

  if (Net.NETOK) {
    E.newGame(); E.happiness(); centerCam(); Net.setInLobby(true);
    try { await Net.initNet(); }
    catch (e) { console.error(e); showToast('Connessione al server non riuscita: gioco in modalità singola', 'bad'); Net.setInLobby(false); E.startOffline(); }
  } else E.startOffline();

  let hudT = 0, saveT = 15;
  const step = (dt: number) => {
    if (Net.inLobby) E.S.t += dt;
    else if (!Net.MP || Net.isHost) { const n = Net.MP ? 1 : E.speed; for (let i = 0; i < n; i++) E.update(dt); Net.netTick(dt); }
    else Net.guestUpdate(dt);
    hudT -= dt; if (hudT <= 0) { hudT = .3; uiBump(); }
    saveT -= dt; if (saveT <= 0) { saveT = 15; E.save(); }
  };
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    try { step(dt); renderFrame(dt); } catch (err) { console.error(err); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  (window as any).__game = { get S() { return E.S; }, raid: () => E.raid, bfs: E.bfs, walkable: (E as any).walkable, setEnemy: (E as any).setEnemy, ents: () => E.ents, update: E.update, place: E.place, startUpgrade: E.startUpgrade, complete: E.complete, act: Net.act, land: Land, get mp() { const i = Net.netInfo(); return { MP: i.MP, isHost: i.isHost, UID: i.UID, WID: i.WID, online: i.online }; } };
}
boot();
