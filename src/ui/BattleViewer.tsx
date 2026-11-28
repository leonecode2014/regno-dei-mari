import { useEffect, useRef, useState } from 'react';
import * as E from '../game/engine';
import { CIVS, UNITS, UNIT_KEYS, total, type Army, type Report, type UnitKey } from '../game/land';
import { soldierTex } from '../render/art';
import { ui, watchBattle } from './store';
import { useUi } from './hooks';

const ME_COL = '#2f5fb0';
const PLAYER_LOOK: Record<UnitKey, string> = { fanti: 'milizia', arcieri: 'arciere', picchieri: 'milizia', cavalieri: 'milizia', catapulte: 'milizia' };
const GROUND: Record<string, [string, string]> = { nord: ['#8fa874', '#6d8a58'], steppa: ['#b9b56c', '#98964e'], oriente: ['#9fb06a', '#7f9450'], deserto: ['#e4cb8e', '#c9ab6a'] };
const ROUND = 1.15, INTRO = 1.3;

interface Fig { side: 0 | 1; unit: UnitKey; x: number; y: number; seed: number; dead: number }

/** Rivede una battaglia della Terraferma: due eserciti che si scontrano round per round, con le perdite reali del resoconto. */
export function BattleViewer() {
  useUi();
  const rep: Report | undefined = ui.battle != null ? ((E.S as any).reports || []).find((r: Report) => r.id === ui.battle) : undefined;
  if (!rep) return null;
  return <BattleScene key={rep.id + ':' + ui.battle} rep={rep} />;
}

function BattleScene({ rep }: { rep: Report }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);
  const civ = CIVS[rep.civ];
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!;
    let raf = 0, t0 = performance.now(); setDone(false);
    const per = Math.max(1, Math.ceil(Math.max(total(rep.att), total(rep.def)) / 26));
    const figs: Fig[] = [];
    const place = (side: 0 | 1, a: Army) => {
      const order: UnitKey[] = side === 0 ? ['catapulte', 'arcieri', 'cavalieri', 'picchieri', 'fanti'] : ['fanti', 'picchieri', 'cavalieri', 'arcieri', 'catapulte'];
      let col = 0;
      for (const u of order) {
        const n = a[u] > 0 ? Math.max(1, Math.round(a[u] / per)) : 0;
        for (let i = 0; i < n; i++) { const row = i % 5, c = col + Math.floor(i / 5); figs.push({ side, unit: u, x: c, y: row + (c % 2) * .5, seed: Math.floor(i * 7 + c * 13 + side * 101) % 97, dead: -1 }); }
        if (n) col += Math.ceil(n / 5) + .4;
      }
      // colonne: dal fondo del campo verso il centro
      const cols = Math.max(1, col);
      for (const f of figs) if (f.side === side) f.x = side === 0 ? .06 + (f.x / cols) * .28 : .94 - ((cols - f.x) / cols) * .28;
    };
    place(0, rep.att); place(1, rep.def);
    const alive = (side: 0 | 1, u: UnitKey) => figs.filter((f) => f.side === side && f.unit === u && f.dead < 0);
    let lastRound = 0;
    const arrows: { x0: number; y0: number; x1: number; y1: number; t: number; stone: boolean }[] = [];
    const draw = (now: number) => {
      const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = (now - t0) / 1000; const nR = rep.rounds.length - 1;
      const ri = Math.min(nR, Math.max(0, Math.floor((t - INTRO) / ROUND) + 1));
      // applica le perdite del round
      while (lastRound < ri) {
        lastRound++; const r = rep.rounds[lastRound];
        for (const side of [0, 1] as const) for (const u of UNIT_KEYS) {
          const want = (side === 0 ? r.a : r.d)[u] > 0 ? Math.max(1, Math.round((side === 0 ? r.a : r.d)[u] / per)) : 0;
          const al = alive(side, u); for (let k = 0; k < al.length - want; k++) al[al.length - 1 - k].dead = t;
        }
      }
      const fight = t > INTRO;
      // cielo, colline e terreno
      const [g1, g2] = GROUND[rep.civ] || GROUND.nord;
      let gr = ctx.createLinearGradient(0, 0, 0, H * .35); gr.addColorStop(0, '#9cc9e4'); gr.addColorStop(1, '#e8eef0'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H * .35);
      ctx.fillStyle = '#8aa4a0'; ctx.beginPath(); ctx.moveTo(0, H * .35); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H * .3 + Math.sin(x * .013) * 12 + Math.sin(x * .04) * 4); ctx.lineTo(W, H * .35); ctx.fill();
      gr = ctx.createLinearGradient(0, H * .33, 0, H); gr.addColorStop(0, g1); gr.addColorStop(1, g2); ctx.fillStyle = gr; ctx.fillRect(0, H * .33, W, H * .67);
      for (let i = 0; i < 70; i++) { const x = (i * 97) % W, y = H * .38 + ((i * 53) % (H * .6)); ctx.strokeStyle = 'rgba(40,60,20,.25)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 4); ctx.moveTo(x + 2, y); ctx.lineTo(x + 3, y - 5); ctx.stroke(); }
      // mura dei difensori
      const wNow = rep.rounds[Math.min(ri, nR)].w, wMax = rep.walls;
      if (wMax > 0) {
        const k = wNow / wMax, wx = W * .62;
        ctx.fillStyle = '#b7aa8c'; ctx.strokeStyle = 'rgba(60,45,25,.6)';
        for (let i = 0; i < 9; i++) { const y = H * .42 + i * H * .055; const h = (k > .05 ? 26 * k + 6 : 6) * (1 + (i % 3) * .08); ctx.fillRect(wx - 6, y - h, 14, h + 6); ctx.strokeRect(wx - 6, y - h, 14, h + 6); if (k > .3) ctx.fillRect(wx - 6, y - h - 4, 5, 4); }
        if (k <= .05) { ctx.fillStyle = '#8a7a64'; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.ellipse(wx + (i % 3) * 6 - 6, H * .45 + i * H * .035, 5, 3, 0, 0, 7); ctx.fill(); } }
      }
      // soldati
      const list = [...figs].sort((a, b) => a.y - b.y);
      const scale = Math.min(2.1, Math.max(1.1, H / 210));
      for (const f of list) {
        const advance = fight && f.unit !== 'arcieri' && f.unit !== 'catapulte' ? Math.min(1, (t - INTRO) / 1.2) : 0;
        const toward = (f.side === 0 ? 1 : -1) * advance * (wMax > 0 && f.side === 0 && wNow > 0 ? .1 : .14);
        const jitter = fight && f.dead < 0 ? Math.sin(t * 9 + f.seed) * 4 : 0;
        const x = (f.x + toward) * W + jitter * (f.side === 0 ? 1 : -1), y = H * .44 + f.y * H * .1;
        const team = f.side === 0 ? ME_COL : civ.col;
        const look = f.side === 0 ? PLAYER_LOOK[f.unit] : civ.look;
        const moving = !fight || (advance < 1 && advance > 0);
        const e: any = soldierTex(look, f.unit, { seed: f.seed, ph: t * 8 + f.seed, moving, work: fight && f.dead < 0, team });
        ctx.save(); ctx.translate(x, y);
        if (f.dead >= 0) { const d = Math.min(1, (t - f.dead) / .5); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - f.dead - .6) / .6); ctx.rotate((f.side === 0 ? -1 : 1) * d * 1.35); }
        if (f.side === 1) ctx.scale(-1, 1);
        ctx.drawImage(e.c, -e.ox * scale, -e.oy * scale, e.w * scale, e.h * scale);
        ctx.restore();
        if (fight && f.dead < 0 && (f.unit === 'arcieri' || f.unit === 'catapulte') && Math.random() < (f.unit === 'arcieri' ? .02 : .006) && ri < nR) {
          const foes = figs.filter((o) => o.side !== f.side && o.dead < 0);
          const tg = f.unit === 'catapulte' && wMax > 0 && wNow > 0 ? { x: .62, y: 2 + Math.random() * 2 } : foes[Math.floor(Math.random() * foes.length)];
          if (tg) arrows.push({ x0: x, y0: y - 18, x1: tg.x * W, y1: H * .44 + tg.y * H * .1 - 12, t, stone: f.unit === 'catapulte' });
        }
      }
      for (const a of arrows) {
        const k = (t - a.t) / (a.stone ? 1 : .55); if (k > 1) continue;
        const x = a.x0 + (a.x1 - a.x0) * k, y = a.y0 + (a.y1 - a.y0) * k - Math.sin(k * Math.PI) * (a.stone ? 60 : 30);
        if (a.stone) { ctx.fillStyle = '#6d6a62'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); }
        else { ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(a.x1 - a.x0) * 7, y + 1); ctx.stroke(); }
      }
      for (let i = arrows.length - 1; i >= 0; i--) if (t - arrows[i].t > 1.1) arrows.splice(i, 1);
      // contatori
      const r = rep.rounds[Math.min(ri, nR)];
      ctx.font = '700 14px "Alegreya Sans", sans-serif';
      const label = (txt: string, x: number, align: CanvasTextAlign, col: string) => { ctx.textAlign = align; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,4,.75)'; ctx.strokeText(txt, x, 24); ctx.fillStyle = col; ctx.fillText(txt, x, 24); };
      label(`Il tuo esercito: ${Math.round(total(r.a))}`, 14, 'left', '#cfe0ff');
      label(`${civ.n}: ${Math.round(total(r.d))}`, W - 14, 'right', '#ffe7b0');
      if (wMax > 0) { ctx.font = '600 12px "Alegreya Sans", sans-serif'; label(`Mura ${Math.round(wNow)}/${wMax}`, W - 14, 'right', '#f3e6c4'); }
      if (t < INTRO + ROUND * nR + 1.2) raf = requestAnimationFrame(draw); else setDone(true);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [rep, run]);
  const lost = total(rep.att) - total(rep.rounds[rep.rounds.length - 1].a);
  return (
    <div className="battlewrap">
      <div className="panel battlepanel">
        <button className="x alt" onClick={() => watchBattle(null)} aria-label="Chiudi la battaglia">✕</button>
        <h3>Battaglia di {rep.name} <small>· {rep.mode === 'saccheggio' ? 'Saccheggio' : 'Conquista'} contro {civ.n}</small></h3>
        <div className="battlecanvas"><canvas ref={ref} />
          {done && <div className="battleend"><div className={'bigres ' + (rep.win ? 'win' : 'lose')}>{rep.win ? 'Vittoria!' : 'Sconfitta'}</div><div className="stars">{'★'.repeat(rep.stars)}{'☆'.repeat(3 - rep.stars)}</div></div>}
        </div>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <small>Soldati persi: <b>{Math.round(lost)}</b> · Nemici abbattuti: <b>{Math.round(total(rep.def) - total(rep.rounds[rep.rounds.length - 1].d))}</b></small>
          <span><button className="alt" onClick={() => setRun((n) => n + 1)}>↻ Rivedi</button> <button onClick={() => watchBattle(null)}>Chiudi</button></span>
        </div>
        <p style={{ fontSize: 12, margin: 0, opacity: .8 }}>Ogni figura rappresenta un gruppo di soldati. {UNIT_KEYS.filter((k) => rep.att[k] > 0).map((k) => UNITS[k].ic + ' ' + UNITS[k].n).join(' · ')}</p>
      </div>
    </div>
  );
}
