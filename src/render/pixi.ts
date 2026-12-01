// @ts-nocheck — il renderer usa molti oggetti dinamici del motore; i tipi arriveranno insieme a quelli del motore
// Renderer PixiJS (WebGL): compone terreno, edifici, natura e personaggi generati in art.ts.
// Ogni fotogramma "chiede" gli sprite a dei pool, così l'ordine di disegno è sempre quello di profondità.
import { Application, Container, Sprite, Texture, TilingSprite, Text, Graphics, Rectangle } from 'pixi.js';
import * as PNG from './png';
import * as E from '../game/engine';
import { N, TW, TH, T, BD, JOBS, EXPED, VTIME } from '../game/data';
import { clamp, hash, fmtT, pick } from '../game/util';
import * as A from './art';
import { ui, select, closeSide, stopPlacing, uiBump } from '../ui/store';
import { act } from '../game/net';
import { showToast } from '../game/bus';

export const cam = { x: 0, y: 0, z: 1.2 };
let app, W = 0, H = 0, time = 0, NIGHT = 0, LIT = false;
let base, objL, groundG, top, lightL, overL, fxL, nightRect, vign, water, water2, terrSprite;
let pools = {}, textPool;
let terrPending = true, lastTerr = -9;

// ---------- texture dalle canvas di art.ts ----------
const texMap = new WeakMap();
const trash = [];
function tx(e) { let t = texMap.get(e.c); if (!t) { t = Texture.from(e.c); texMap.set(e.c, t) } return t }
A.setEvict(e => { const t = texMap.get(e.c); if (t) { texMap.delete(e.c); trash.push(t) } });

class Pool {
  constructor(layer) { this.layer = layer; this.items = []; this.i = 0 }
  begin() { this.i = 0 }
  get(tex) {
    let s = this.items[this.i];
    if (!s) { s = new Sprite(tex); this.layer.addChild(s); this.items.push(s) } else s.texture = tex;
    s.visible = true; s.alpha = 1; s.tint = 0xffffff; s.rotation = 0; s.blendMode = 'normal'; s.scale.set(1); s.skew.set(0, 0); s.anchor.set(0);
    this.i++; return s
  }
  end() { for (let k = this.i; k < this.items.length; k++) this.items[k].visible = false }
}
class TextPool {
  constructor(layer) { this.layer = layer; this.items = []; this.i = 0 }
  begin() { this.i = 0 }
  get(str, color = '#ffffff', size = 12) {
    let t = this.items[this.i];
    if (!t) { t = new Text({ text: '', style: { fontFamily: 'Alegreya Sans, sans-serif', fontSize: size, fontWeight: 'bold', fill: color, stroke: { color: '#1e0f05', width: 3 } } }); t.resolution = 2; t.anchor.set(.5, 1); this.layer.addChild(t); this.items.push(t) }
    if (t.text !== str) t.text = str;
    if (t.style.fill !== color) t.style.fill = color;
    if (t.style.fontSize !== size) t.style.fontSize = size;
    t.visible = true; t.alpha = 1; this.i++; return t
  }
  end() { for (let k = this.i; k < this.items.length; k++) this.items[k].visible = false }
}

const S2 = (x, y) => [(x - y) * TW / 2, (x + y) * TH / 2];
const P = (x, y, z = 0) => { const s = S2(x, y); s[1] -= z; return s };

// disegna una voce della cache di art.ts con l'origine nel punto (x,y) del mondo
function put(pool, e, x, y, alpha = 1) {
  const s = pool.get(tx(e)); s.position.set(x - e.ox, y - e.oy); s.scale.set(1 / A.SC); s.alpha = alpha;
  if (LIT) for (const l of e.l) lightAt(x + l[0], y + l[1]);
  return s
}
// sprite con l'origine come punto di ancoraggio (per ribaltare o ruotare)
function putA(pool, e, x, y, opt = {}) {
  const s = pool.get(tx(e)); s.anchor.set(e.ox / e.w, e.oy / e.h); s.position.set(x, y);
  s.scale.set((opt.flip ? -1 : 1) / A.SC * (opt.sc || 1), 1 / A.SC * (opt.sc || 1));
  if (opt.rot) s.rotation = opt.rot; if (opt.alpha != null) s.alpha = opt.alpha; if (opt.skew) s.skew.x = opt.skew;
  return s
}
function bar(x, y, k, col) {
  const p = pools.obj;
  const bg = p.get(Texture.WHITE); bg.tint = 0x000000; bg.alpha = .55; bg.position.set(x - 11, y); bg.width = 22; bg.height = 4;
  const fg = p.get(Texture.WHITE); fg.tint = col; fg.position.set(x - 10, y + 1); fg.width = Math.max(.01, 20 * clamp(k, 0, 1)); fg.height = 2;
}
function lightAt(x, y, r = 20, a = .3) { const s = pools.light.get(tx(A.glowTex())); s.anchor.set(.5); s.position.set(x, y); s.scale.set(r * 2 / (48 * A.SC)); s.tint = 0xffc85a; s.blendMode = 'add'; s.alpha = a * NIGHT }

// ---------- avvio ----------
export async function initRenderer(parent) {
  PNG.loadPng();
  app = new Application();
  await app.init({ resizeTo: window, background: '#226d9e', antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
  parent.appendChild(app.canvas);
  app.canvas.style.touchAction = 'none';
  base = new Container(); top = new Container();
  const wt = Texture.from(A.waterCanvas());
  water = new TilingSprite({ texture: wt, width: (N + 40) * TW, height: (N + 40) * TH }); water.position.set(-(N + 40) * TW / 2, -20 * TH);
  water2 = new TilingSprite({ texture: wt, width: (N + 40) * TW, height: (N + 40) * TH }); water2.position.copyFrom(water.position); water2.alpha = .35; water2.tileScale.set(1.6);
  terrSprite = new Sprite(); groundG = new Graphics(); objL = new Container(); const sparkL = new Container();
  base.addChild(water, water2, sparkL, terrSprite, groundG, objL);
  nightRect = new Sprite(Texture.WHITE); nightRect.tint = 0x0e1840;
  lightL = new Container(); overL = new Container(); fxL = new Container(); const skyL = new Container();
  top.addChild(lightL, skyL, overL, fxL);
  vign = new Sprite();
  app.stage.addChild(base, nightRect, top, vign);
  pools = { obj: new Pool(objL), spark: new Pool(sparkL), light: new Pool(lightL), over: new Pool(overL), sky: new Pool(skyL) };
  textPool = new TextPool(fxL);
  addEventListener('resize', onResize); onResize();
  initInput();
}
function onResize() {
  W = innerWidth; H = innerHeight;
  const c = A.mk(W, H), g = c.getContext('2d');
  const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .75);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(5,20,35,.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (vign.texture && vign.texture !== Texture.EMPTY) trash.push(vign.texture);
  vign.texture = Texture.from(c);
}
export function centerCam() { const p = E.pal(); if (!p) return; const s = S2(p.x + 1, p.y + 1); cam.x = s[0]; cam.y = s[1]; cam.z = innerWidth < 640 ? 1.05 : 1.4 }
function clampCam() { const c = S2(N / 2, N / 2); cam.x = clamp(cam.x, c[0] - N * TW / 2, c[0] + N * TW / 2); cam.y = clamp(cam.y, c[1] - N * TH / 2, c[1] + N * TH / 2) }
export const markTerrain = () => { terrPending = true };
const night = () => { const ph = (E.S.t % 300) / 300; const d = (1 - Math.cos(ph * Math.PI * 2)) / 2; return clamp((d - .55) / .35, 0, 1) };

// ---------- personaggi ----------
const TAU = Math.PI * 2;
function personAt(x, y, lookKey, o) {
  const L = A.LOOK[lookKey] || A.LOOK.libero;
  const mv = !!o.moving, wk = !!o.work && !!o.tool;
  let f = 0, ph = 0;
  if (wk) { const per = TAU / 1.35; f = Math.floor(((o.ph % per + per) % per) / per * 8); ph = f / 8 * per }
  else if (mv) { f = Math.floor(((o.ph % TAU + TAU) % TAU) / TAU * 8); ph = f / 8 * TAU }
  const ct = o.carry && o.carry.n > 0 ? o.carry.t : '';
  const key = `${lookKey}|${o.seed || 0}|${o.female ? 1 : 0}|${o.hair}|${o.skin}|${o.role || ''}|${o.tool || ''}|${wk ? 1 : 0}|${mv ? 1 : 0}|${f}|${ct}`;
  const e = A.personTex(key, L, { ...o, ph, moving: mv, work: wk, carry: ct ? { t: ct, n: 1 } : null });
  putA(pools.obj, e, x, y, { flip: o.flip });
}

// ---------- animazioni sopra gli edifici ----------
function flagAt(x, y, z, col, ph = 0, em = '#e8b730') { const k = Math.floor(((time * 4 + ph) / (Math.PI / 2) * 8) % 8 + 8) % 8; const p = P(x, y, z); putA(pools.obj, A.flagTex(col, em, k), p[0], p[1]) }
function smokeAt(x, y, z, id) { for (let k = 0; k < 4; k++) { const p = (time * .3 + k / 4 + id * .13) % 1; const s = P(x, y, z + p * 28); const sp = pools.obj.get(tx(A.puffTex())); sp.anchor.set(.5); sp.position.set(s[0] + Math.sin(p * 5 + id) * 5 + p * 6, s[1]); sp.scale.set((2.5 + p * 5) * 3.2 / (24 * A.SC)); sp.tint = 0xebebe6; sp.alpha = (1 - p) * .55 } }
function shipAt(sx, sy, sc, sail, emb) { const k = Math.floor((time / Math.PI * 6) % 6); putA(pools.obj, A.shipTex(sail, emb, k), sx, sy, { sc }) }
function fireAt(sx, sy, sc = 1) { const k = Math.floor(time * 10) % 6; putA(pools.obj, A.fireTex(k), sx, sy, { sc }); lightAt(sx, sy - 6) }
const BLUE = '#2f5fb0', GOLD = '#e8b730';
const ANIM = {
  palazzo(b) {
    const lv = b.lv, x = b.x, y = b.y;
    if (lv === 1) { const f = P(x + .15, y + 1.75); putA(pools.obj, A.firePit(), f[0], f[1]); fireAt(f[0], f[1]); smokeAt(x + .15, y + 1.75, 16, b.id); flagAt(x + 1.1, y + 1, 42, BLUE); return }
    if (lv === 2) { flagAt(x + .45, y + .5, 48, BLUE); smokeAt(x + 1.5, y + .8, 42, b.id); return }
    if (lv === 3) { flagAt(x + .48, y + .48, 94, BLUE, 0); flagAt(x + 1.4, y + 1.1, 52, BLUE, 2); return }
    if (lv === 4) { flagAt(x + .75, y + .75, 82, BLUE); flagAt(x + 1.8, y + 1.8, 62, BLUE, 1.5); flagAt(x + .2, y + 1.8, 62, BLUE, 2.5) }
    else { flagAt(x + 1, y + 1, 115, GOLD, 0, BLUE); flagAt(x + 1.8, y + 1.8, 68, BLUE, 1.5); flagAt(x + .2, y + 1.8, 68, BLUE, 2.5); flagAt(x + 1.8, y + .2, 68, BLUE, 3.5) }
  },
  casa(b) { if (b.lv === 2) smokeAt(b.x + .67, b.y + .37, 36, b.id); if (b.lv === 3) smokeAt(b.x + .67, b.y + .37, 44, b.id) },
  taverna(b) { smokeAt(b.x + .74, b.y + .33, 44, b.id); const s = P(b.x + .7, b.y + .82, 18); putA(pools.obj, A.signTex(), s[0] + 8, s[1] + 4, { rot: Math.sin(time * 2) * .12 }) },
  segheria(b) { const s = P(b.x + .62, b.y + .3, 9); putA(pools.obj, A.sawTex(), s[0], s[1], { rot: b.worker ? time * 7 : 0 }) },
  pescatore(b) { if (b.wt && b.worker) { const s = P(b.wt[0] + .5, b.wt[1] + .5); shipAt(s[0], s[1] + Math.sin(time * 2 + b.id) * 1.5, .45, '#f0e8d0') } },
  porto(b) {
    flagAt(b.x + .85, b.y + .15, 4, BLUE); if (!b.wt) return;
    let s = P(b.wt[0] + .5, b.wt[1] + .5), vis = true;
    if (b.ship) { const e = EXPED.find(q => q.k === b.ship.k), el = e.time - b.ship.left; const k = el < 6 ? el / 6 : (b.ship.left < 6 ? b.ship.left / 6 : null); if (k === null) vis = false; else { const dx = b.wt[0] - b.x, dy = b.wt[1] - b.y; s = P(b.wt[0] + .5 + dx * k * 8, b.wt[1] + .5 + dy * k * 8) } }
    if (vis) shipAt(s[0], s[1] + Math.sin(time * 1.6) * 1.5, 1, '#f4ecd8', BLUE)
  },
  torre(b) {
    if (b.lv === 1) { const a = P(b.x + .5, b.y + .5, 37); personAt(a[0], a[1], 'arciere', { tool: 'bow', hair: '#5a3a1a', role: 'arciere', seed: b.id }) }
    else if (b.lv === 2) { const a = P(b.x + .5, b.y + .5, 50); personAt(a[0], a[1] + 3, 'arciere', { tool: 'bow', hair: '#5a3a1a', role: 'arciere', seed: b.id }); flagAt(b.x + .62, b.y + .62, 50, BLUE, b.id) }
  },
  caserma(b) { flagAt(b.x + .5, b.y + .5, 20, BLUE, b.id) },
  cancello(b) {
    if (b.lv < 2) return; const m = A.wallMask(b); const ax = (m & 2 || m & 4) ? 1 : (m & 1 || m & 8) ? 0 : 1;
    // due arcieri sulle torrette
    for (const u of [.11, .89]) { const a = ax ? P(b.x + u, b.y + .5, 40) : P(b.x + .5, b.y + u, 40); personAt(a[0], a[1], 'arciere', { tool: 'bow', hair: '#5a3a1a', role: 'arciere', seed: b.id * 2 + (u < .5 ? 0 : 1) }) }
    if (b.lv >= 3) { const since = 3.4 - (b.cd2 || 0); if (since >= 0 && since < .35 && E.raid.active) { const mz = ax ? P(b.x + .5, b.y + .95, 40) : P(b.x + .95, b.y + .5, 40); lightAt(mz[0], mz[1], 24, .9 * (1 - since / .35)) } }
  },
  cannone(b) {
    const F = BD.cannone.def; const since = F.rate - (b.cd || 0); // secondi dall'ultimo colpo
    if (since >= 0 && since < .35 && E.raid.active) { const m = P(b.x + .3, b.y + .86, (b.lv >= 2 ? 9 : 6) + 12); lightAt(m[0], m[1], 26, .9 * (1 - since / .35)); const sp = pools.obj.get(tx(A.puffTex())); sp.anchor.set(.5); sp.position.set(m[0] - since * 30, m[1] - since * 20); sp.scale.set((5 + since * 30) * 3.2 / (24 * A.SC)); sp.tint = 0xdedad0; sp.alpha = .8 * (1 - since / .35) }
    if (b.lv >= 3) flagAt(b.x + .74, b.y + .2, 9, BLUE, b.id);
  },
  miniera(b) { const l = P(b.x + .32, b.y + .94); putA(pools.obj, A.lanternTex(), l[0], l[1]); lightAt(l[0] + 2, l[1] - 13, 16, .5) },
};

// con l'immagine PNG queste decorazioni disegnate a codice (arciere sulla torre, bandiere) non combaciano più
const PNG_SKIP_ANIM = { torre: 1, caserma: 1 };

// ---------- personaggi da PNG (atlante: 8 direzioni × fotogrammi) ----------
const lastPos = new Map();
function dir8(o) {
  let r = lastPos.get(o.id); if (!r) { r = { x: o.x, y: o.y, d: o.dir < 0 ? 2 : 6 }; lastPos.set(o.id, r) }
  const dx = o.x - r.x, dy = o.y - r.y;
  if (dx * dx + dy * dy > 1e-5) { const sx = dx - dy, sy = (dx + dy) / 2; const a = Math.atan2(sy, sx) * 180 / Math.PI; r.d = ((Math.round((a - 90) / 45) % 8) + 8) % 8; r.x = o.x; r.y = o.y }
  return r.d
}
const uTex = new Map();
function uFrame(a, d, fi) {
  const k = a.f + '|' + d + '|' + fi; let t = uTex.get(k);
  if (!t) { let base = uTex.get(a.f); if (!base) { base = Texture.from(a.img); uTex.set(a.f, base) } t = new Texture({ source: base.source, frame: new Rectangle(fi * a.cwp, d * a.chp, a.cwp, a.chp) }); uTex.set(k, t) }
  return t
}
/** Disegna un personaggio PNG; restituisce false se l'immagine non c'è (allora si usa il disegno a codice). */
function unitPng(kind, anim, o, x, y, ph, fallback) {
  let a = PNG.uPng(kind, anim); if (!a && fallback) a = PNG.uPng(kind, fallback); if (!a) return false;
  const d = dir8(o); const n = a.n[d] || 1; const fi = n > 1 ? Math.floor(((ph % TAU + TAU) % TAU) / TAU * n) % n : 0;
  const s = pools.obj.get(uFrame(a, d, fi)); s.anchor.set(a.ax / a.cw, a.ay / a.ch); s.position.set(x, y); s.scale.set(.5);
  return true
}

const nTex = new Map();
function treePng(o) {
  const pine = (o.id % 7 === 0 ? 0 : o.id % 4) === 0;
  const e = PNG.nPng(pine ? 'pine' : 'tree', o.id); if (!e) return false;
  let t = nTex.get(e.f); if (!t) { t = Texture.from(e.img); nTex.set(e.f, t) }
  const s = S2(o.x + .5, o.y + .5); const sp = pools.obj.get(t);
  sp.anchor.set(e.ax / e.w, e.ay / e.h); sp.position.set(s[0], s[1] + 2); sp.scale.set(.5); sp.skew.x = Math.sin(time * 1.2 + o.id) * .02;
  return true
}

function drawB(b) {
  const d = BD[b.t], w = d.w || 1, h = d.h || 1;
  const isSel = ui.sel && ui.sel.bid === b.id;
  if (isSel) diamond(groundG, b.x, b.y, w, h, 0xffe070, .25, 0xffe070);
  if (d.tile) {
    const s = P(b.x + .5, b.y + .5); const k = 1 - b.build / b.tot;
    put(pools.obj, A.plankStubTex(), ...S2(b.x, b.y));
    for (let i = 0; i < 5; i++) if (i / 5 < k) put(pools.obj, A.plankBoardTex(i), ...S2(b.x, b.y));
    personAt(s[0] + 16, s[1] + 4, 'capomastro', { role: 'capomastro', ph: time * 8, work: true, tool: 'hammer', hair: A.HAIR[2], seed: 1 });
    bar(s[0], s[1] - 24, k, 0xffd040); return
  }
  if (b.dmg) {
    const s = P(b.x + w / 2, b.y + h / 2); put(pools.obj, A.rubbleTex(w, b.id), ...S2(b.x, b.y));
    for (let k = 0; k < 3; k++) { const p = (time * .5 + k / 3) % 1; const sp = pools.obj.get(tx(A.puffTex())); sp.anchor.set(.5); sp.position.set(s[0] + Math.sin(p * 4 + k) * 5, s[1] - 8 - p * 34); sp.scale.set((4 + p * 7) * 3.2 / (24 * A.SC)); sp.tint = 0x3c3c3c; sp.alpha = (1 - p) * .55 }
    fireAt(s[0], s[1] + 2, 1.2); return
  }
  const v = b.t === 'casa' ? b.id % 2 : 0, mask = (b.t === 'mura' || b.t === 'cancello') ? A.wallMask(b) : 0;
  const spr = A.bSprite(b.t, b.lv, v, mask, b.id);
  const building = b.build > 0 && !b.up; const o = S2(b.x, b.y);
  if (building) { const k = 1 - b.build / b.tot; put(pools.obj, spr, o[0], o[1], .3 + k * .55); scaffold(b, w, h) }
  else { put(pools.obj, spr, o[0], o[1]); if (ANIM[b.t] && (!PNG_SKIP_ANIM[b.t] || !A.bHasPng(b.t, b.lv, b.id))) ANIM[b.t](b); if (b.up) scaffold(b, w, h) }
  if (b.hp < E.maxHp(b) && !building) { const s = P(b.x + w / 2, b.y + h / 2, 52); bar(s[0], s[1], b.hp / E.maxHp(b), 0x4ac040) }
  if (d.job && E.ok(b) && !b.worker && !E.raid.active) { const s = P(b.x + w / 2, b.y + h / 2, 50 + Math.sin(time * 3) * 2); putA(pools.obj, A.markTex(), s[0], s[1]) }
  if (b.t === 'palazzo' && b.vq && b.vq.length) { const s = P(b.x + 1, b.y + 1, 70); bar(s[0], s[1], 1 - b.vq[0] / VTIME, 0x7ad0ff); const t = textPool.get('👶 ' + b.vq.length, '#ffffff', 11); t.position.set(s[0], s[1] - 2) }
}
function scaffold(b, w, h) {
  const k = 1 - b.build / b.tot; put(pools.obj, A.scaffoldTex(w, h), ...S2(b.x, b.y));
  const s = P(b.x + w, b.y + h); personAt(s[0] + 2, s[1] - 2, 'capomastro', { role: 'capomastro', seed: b.id, ph: time * 8 + b.id, work: true, tool: 'hammer', hair: A.HAIR[3] });
  const t = P(b.x + w / 2, b.y + h / 2, 60); bar(t[0], t[1], k, 0xffd040); const tt = textPool.get(fmtT(b.build), '#ffffff', 10); tt.position.set(t[0], t[1] - 1)
}
function diamond(g, x, y, w, h, fill, alpha, stroke) {
  const a = P(x, y), b = P(x + w, y), c = P(x + w, y + h), d = P(x, y + h);
  g.poly([a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]]).fill({ color: fill, alpha }); if (stroke != null) g.stroke({ width: 2, color: stroke })
}

// ---------- fotogramma ----------
export function renderFrame(dt) {
  time += dt; A.setTime(time);
  for (const t of trash.splice(0)) t.destroy(true);
  NIGHT = night(); LIT = NIGHT > .2; A.setLit(LIT);
  if (E.takeTerrDirty()) terrPending = true;
  if (terrPending && time - lastTerr > 1.2) {
    terrPending = false; lastTerr = time; const c = A.renderTerrain();
    if (!terrSprite.texture || terrSprite.texture === Texture.EMPTY) terrSprite.texture = Texture.from(c); else terrSprite.texture.source.update();
    terrSprite.position.set(A.WB.x0, A.WB.y0)
  }
  for (const L of [base, top]) { L.scale.set(cam.z); L.position.set(W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z) }
  water.tilePosition.set(time * 6, time * 3); water2.tilePosition.set(-time * 9, time * 4);
  for (const p of Object.values(pools)) p.begin(); textPool.begin(); groundG.clear();

  const vw = W / 2 / cam.z + 90, vh = H / 2 / cam.z + 90;
  const vis = (x, y) => { const s = S2(x + .5, y + .5); return Math.abs(s[0] - cam.x) < vw && Math.abs(s[1] - cam.y) < vh + 70 };
  // riflessi sull'acqua
  for (let i = 0; i < 40; i++) { const gx = hash(i, 1) * N * 1.4 - N * .2, gy = hash(i, 2) * N * 1.4 - N * .2; if (E.inMap(Math.floor(gx), Math.floor(gy)) && E.tile(Math.floor(gx), Math.floor(gy)) !== T.W) continue; const a = Math.sin(time * 1.5 + i * 1.7); if (a < .6) continue; const s = P(gx, gy); const sp = putA(pools.spark, A.sparkTex(), s[0], s[1]); sp.alpha = (a - .6) * 2.5 }

  const list = [];
  for (const n of E.S.nodes) if (vis(n.x, n.y)) list.push([n.x + n.y + 1, 0, n]);
  for (const b of E.S.b) { const d = BD[b.t]; if (vis(b.x, b.y) || vis(b.x + 1, b.y + 1)) list.push([b.x + b.y + (d.w || 1) + (d.h || 1) - 1, 1, b]) }
  for (const v of E.S.vil) if (!v.inside && !v.hidden) list.push([v.x + v.y, 2, v]);
  for (const m of E.S.mil) list.push([m.x + m.y, 3, m]);
  for (const p of E.ents.pir) list.push([p.x + p.y, 4, p]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, k, o] of list) {
    if (k === 0) {
      if (o.t === 'tree' && treePng(o)) { /* albero da PNG */ }
      else if (o.t === 'tree') { const e = A.treeSprite(o.id % 7 === 0 ? 0 : o.id % 4); const s = S2(o.x + .5, o.y + .5); const sp = pools.obj.get(tx(e)); sp.anchor.set(e.ox / e.w, (e.oy + TH / 2) / e.h); sp.position.set(s[0], s[1]); sp.scale.set(1 / A.SC); sp.skew.x = Math.sin(time * 1.2 + o.id) * .025 }
      else if (o.t === 'rock' || o.t === 'gold') put(pools.obj, A.rockSprite(o.t === 'gold' ? 1 : 0, o.id % 2), ...S2(o.x, o.y));
      else put(pools.obj, A.bushSprite(), ...S2(o.x, o.y));
    } else if (k === 1) drawB(o);
    else if (k === 2) {
      const s = P(o.x, o.y); const g = o.st === 'gather';
      const tool = g ? (o.job === 'boscaiolo' ? 'axe' : (o.job === 'cavapietre' || o.job === 'cercatore') ? 'pick' : null) : null;
      const mvV = (o.path && o.path.length > 0) || o.mv;
      if (!unitPng('villager', mvV ? 'walk' : 'idle', o, s[0], s[1] + (g && !mvV ? Math.abs(Math.sin(time * 4.6 + o.id)) * -1.2 : 0), o.ph || 0))
      personAt(s[0], s[1], A.LOOK[o.job] ? o.job : 'libero', { ph: o.ph || 0, moving: (o.path && o.path.length > 0) || o.mv, work: g, carry: o.carry, tool, flip: o.dir < 0, female: o.f, seed: o.id, hair: A.HAIR[o.id % A.HAIR.length], skin: A.SKIN[(o.id * 7) % A.SKIN.length] });
      if (ui.sel && ui.sel.vid === o.id) { groundG.ellipse(s[0], s[1], 9, 4.5).stroke({ width: 2, color: 0xffe070 }) }
    } else if (k === 3) { const s = P(o.x, o.y); const mvM = (o.path && o.path.length > 0) || o.mv; if (!unitPng('spearman', mvM ? 'walk' : (E.raid.active ? 'attack' : 'walk'), o, s[0], s[1], mvM ? (o.ph || 0) : (E.raid.active ? time * 7 + o.id : 0))) personAt(s[0], s[1], 'milizia', { role: 'milizia', seed: o.id, ph: o.ph || 0, moving: (o.path && o.path.length > 0) || o.mv, tool: 'spear', flip: o.dir < 0, hair: A.HAIR[o.id % 6], skin: A.SKIN[o.id % 5] }); bar(s[0], s[1] - 36, o.hp / o.max, 0x4ac040) }
    else { const s = P(o.x, o.y); const pm = (o.path && o.path.length > 0) || o.mv; const lk = o.look && A.LOOK[o.look] ? o.look : 'pirata'; personAt(s[0], s[1], lk, { role: lk === 'pirata' ? 'pirata' : 'soldato', seed: o.id, ph: pm ? (o.ph || 0) : time * 5, moving: pm, work: !pm, tool: 'sword', flip: o.dir < 0, skin: lk === 'pirata' ? '#c98d62' : A.SKIN[o.id % 6], hair: '#1e140c' }); bar(s[0], s[1] - 34, o.hp / o.max, 0xe04030) }
  }
  const rb = E.raid.boat; if (rb) { const k = E.raid.active ? 1 : rb.k; const x = rb.x0 + (rb.x1 - rb.x0) * k, y = rb.y0 + (rb.y1 - rb.y0) * k; const s = P(x, y); shipAt(s[0], s[1] + Math.sin(time * 1.8) * 2, 1.25, rb.sail || '#2a2a2a', rb.emb || '#e8e0d0') }
  for (const p of E.ents.proj) {
    const k = p.t / p.dur, a = P(p.x0, p.y0, p.z0), b = P(p.x1, p.y1, p.ball ? 4 : 10); const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * (p.ball ? 46 : 16);
    if (p.ball) { const s = pools.obj.get(tx(A.puffTex())); s.anchor.set(.5); s.position.set(x, y); s.scale.set(3.4 * 3.2 / (24 * A.SC)); s.tint = 0x141416; s.alpha = 1; continue }
    const s = pools.obj.get(Texture.WHITE); s.tint = 0x3a2a1a; s.anchor.set(1, .5); s.position.set(x, y); s.width = 7; s.height = 1.5; s.rotation = Math.atan2(b[1] - a[1], b[0] - a[0])
  }
  for (const f of E.ents.fx) if (f.boom) { const k = f.t / f.d, s = P(f.x, f.y, 4); lightAt(s[0], s[1], 30, (1 - k) * .9); for (let i = 0; i < 5; i++) { const a2 = i * 1.26 + f.x; const sp = pools.obj.get(tx(A.puffTex())); sp.anchor.set(.5); sp.position.set(s[0] + Math.cos(a2) * k * 16, s[1] - 6 + Math.sin(a2) * k * 7 - k * 10); sp.scale.set((6 + k * 12) * 3.2 / (24 * A.SC)); sp.tint = i % 2 ? 0xff9a30 : 0x8a8478; sp.alpha = (1 - k) * .85 } }
  // nuvole e gabbiani
  for (let i = 0; i < 3; i++) { const t2 = time * .015 + i * .33; const s = P(-10 + ((t2 % 1) * (N + 20)), N * (.2 + .3 * i)); putA(pools.sky, A.cloudTex(), s[0], s[1]) }
  for (let i = 0; i < 4; i++) { const a = time * .12 + i * 1.7; const s = P(N / 2 + Math.cos(a) * (12 + i * 2), N / 2 + Math.sin(a) * (10 + i * 3)); putA(pools.sky, A.gullTex(Math.floor(time * 6 + i) % 3), s[0], s[1] - 90) }
  drawGhost();
  nightRect.width = W; nightRect.height = H; nightRect.alpha = NIGHT * .5; nightRect.visible = NIGHT > 0;
  for (const f of E.ents.fx) { if (f.boom) continue; const s = P(f.x, f.y, 32 + f.t * 22); const t = textPool.get(f.txt, f.c, 12); t.position.set(s[0], s[1]); t.alpha = 1 - f.t / f.d }
  for (const p of Object.values(pools)) p.end(); textPool.end();
}
function drawGhost() {
  if (!ui.placing || !ui.hover) return; const t = ui.placing, d = BD[t], w = d.w || 1, h = d.h || 1; const [x, y] = ui.hover;
  const why = E.canPlace(t, x, y) || E.buildLock(t);
  diamond(groundG, x, y, w, h, why ? 0xdc3228 : 0x50dc5a, .45, why ? 0xff4a3a : 0xc0ffc0);
  if (!d.tile && !why) { const o = S2(x, y); put(pools.over, A.bSprite(t, 1, 0, 0, 0), o[0], o[1], .65) }
  if (d.def) { const s = S2(x + w / 2, y + h / 2); groundG.ellipse(s[0], s[1], d.def.r * TW / 1.41, d.def.r * TH / 1.41).stroke({ width: 1.5, color: 0xffffff, alpha: .7 }) }
}

// ---------- input: trascina, zoom, tocca ----------
function toWorld(sx, sy) { return [(sx - W / 2) / cam.z + cam.x, (sy - H / 2) / cam.z + cam.y] }
function toTile(sx, sy) { const [wx, wy] = toWorld(sx, sy); const a = wx / (TW / 2), b = wy / (TH / 2); return [Math.floor((a + b) / 2), Math.floor((b - a) / 2)] }
function initInput() {
  const cv = app.canvas, ptrs = new Map(); let drag = null, pinch = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z }; drag = null }
  });
  cv.addEventListener('pointermove', e => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    ui.hover = toTile(e.clientX, e.clientY);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; cam.z = clamp(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, .45, 2.1); return }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 7) drag.moved = true; if (drag.moved) { cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; clampCam() } }
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (drag && !drag.moved && ptrs.size === 0) click(e.clientX, e.clientY, e.button); if (ptrs.size === 0) drag = null };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null });
  cv.addEventListener('wheel', e => { e.preventDefault(); const b0 = toWorld(e.clientX, e.clientY); cam.z = clamp(cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), .45, 2.1); const a0 = toWorld(e.clientX, e.clientY); cam.x += b0[0] - a0[0]; cam.y += b0[1] - a0[1]; clampCam() }, { passive: false });
  cv.addEventListener('contextmenu', e => { e.preventDefault(); if (ui.placing) stopPlacing() });
  addEventListener('keydown', e => { if (e.key === 'Escape') { stopPlacing(); closeSide() } });
}
function click(sx, sy, btn) {
  if (btn === 2) return;
  const t = toTile(sx, sy);
  if (ui.placing) { if (act('place', { t: ui.placing, x: t[0], y: t[1] })) { if (!BD[ui.placing].multi || E.buildLock(ui.placing)) stopPlacing(); uiBump() } return }
  const [wx, wy] = toWorld(sx, sy);
  let best = null, bd = 14; for (const v of E.S.vil) { if (v.inside || v.hidden) continue; const s = P(v.x, v.y, 12); const d = Math.hypot(s[0] - wx, s[1] - wy); if (d < bd) { bd = d; best = v } }
  if (best) { best.line = pick(JOBS[best.job].l); select({ vid: best.id }); return }
  for (const off of [0, 14, 28, 42]) { const tt = toTile(sx, sy + off * cam.z); if (!E.inMap(tt[0], tt[1])) continue; const b = E.bAt(tt[0], tt[1]) || E.S.b.find(b => BD[b.t].tile && b.x === tt[0] && b.y === tt[1]); if (b) { select({ bid: b.id }); return } }
  if (E.inMap(t[0], t[1]) && E.nodeAt[t[1] * N + t[0]]) { const n = E.nById(E.nodeAt[t[1] * N + t[0]]); const nm = { tree: ['Albero', 'legna', 'boscaioli'], rock: ['Roccia', 'pietra', 'cavapietre'], gold: ["Vena d'oro", 'oro', "cercatori d'oro"], bush: ['Cespuglio di bacche', 'cibo', 'raccoglitori'] }[n.t]; showToast(`${nm[0]}: ${n.amt} ${nm[1]} — assegna ${nm[2]} dal menu Abitanti`); return }
  closeSide()
}
export function getApp() { return app }
