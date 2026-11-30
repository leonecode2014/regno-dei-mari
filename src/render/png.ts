// Grafica da immagini PNG (pacchetti liberi, vedi CREDITS.md).
// Se per un edificio o un personaggio c'è un'immagine in public/sprites, il gioco usa quella;
// altrimenti continua a disegnarlo con il codice (art.ts). Così si può sostituire la grafica un pezzo alla volta.

export interface BEntry { f: string; w: number; h: number; ax: number; ay: number; img?: HTMLImageElement }
export interface UAnim { f: string; cw: number; ch: number; cwp: number; chp: number; ax: number; ay: number; n: number[]; img?: HTMLImageElement }
interface Manifest { b: Record<string, Record<string, BEntry[]>>; u: Record<string, Record<string, UAnim>>; n?: Record<string, BEntry[]> }

let M: Manifest | null = null;
/** Cambia ogni volta che le immagini sono pronte (o si attiva/disattiva la grafica): serve a rinnovare le cache. */
export let ver = 0;
const BASE = (import.meta as any).env?.BASE_URL || '/';

export function enabled(): boolean {
  try { return localStorage.getItem('rdm_png') !== '0'; } catch { return true; }
}
export function setEnabled(on: boolean): void {
  try { localStorage.setItem('rdm_png', on ? '1' : '0'); } catch { /* niente */ }
  ver++;
  if (on && !M) loadPng();
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('immagine mancante: ' + src)); i.src = src; });
}

let loading: Promise<void> | null = null;
export function loadPng(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      const r = await fetch(BASE + 'sprites/manifest.json'); if (!r.ok) return;
      const m = (await r.json()) as Manifest;
      const all: { f: string; img?: HTMLImageElement }[] = [];
      for (const t in m.b) for (const lv in m.b[t]) all.push(...m.b[t][lv]);
      for (const k in m.u) for (const a in m.u[k]) all.push(m.u[k][a]);
      for (const k in m.n || {}) all.push(...m.n![k]);
      const cache = new Map<string, Promise<HTMLImageElement>>();
      await Promise.all(all.map(async (e) => {
        if (!cache.has(e.f)) cache.set(e.f, loadImg(BASE + 'sprites/' + e.f));
        try { e.img = await cache.get(e.f)!; } catch (err) { console.warn(err); }
      }));
      M = m; ver++;
    } catch (e) { console.warn('Grafica PNG non disponibile', e); }
  })();
  return loading;
}

/** L'immagine di un edificio a quel livello (varia con l'id, così le case non sono tutte uguali). */
export function bPng(t: string, lv: number, id: number): BEntry | null {
  if (!M || !enabled()) return null;
  const L = M.b[t]; if (!L) return null;
  let arr: BEntry[] | undefined;
  for (let l = lv; l >= 1 && !arr; l--) arr = L[String(l)];
  if (!arr || !arr.length) return null;
  const e = arr[Math.abs(id) % arr.length];
  return e.img ? e : null;
}
export function uPng(kind: string, anim: string): UAnim | null {
  if (!M || !enabled()) return null;
  const a = M.u[kind] && M.u[kind][anim];
  return a && a.img ? a : null;
}
/** Natura (alberi): una variante scelta dall'id, così il bosco non è tutto uguale. */
export function nPng(kind: string, id: number): BEntry | null {
  if (!M || !enabled() || !M.n || !M.n[kind] || !M.n[kind].length) return null;
  const arr = M.n[kind]; const e = arr[Math.abs(id * 7919) % arr.length];
  return e.img ? e : null;
}
