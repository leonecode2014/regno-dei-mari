// Stato dell'interfaccia condiviso tra React e la mappa (selezione, pannelli, piazzamento)
export type SideMode = null | 'build' | 'people' | 'info' | 'menu' | 'friends';
export interface Selection { bid?: number; vid?: number }

export const ui = {
  side: null as SideMode,
  sel: null as Selection | null,
  placing: null as string | null,
  hover: null as [number, number] | null,
  buildTab: 'citta',
  map: false,
  mapTab: 'prov' as 'prov' | 'army' | 'camp' | 'diplo',
  battle: null as number | null,
  version: 0,
};

const listeners = new Set<() => void>();
export function uiSubscribe(f: () => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
export const uiVersion = (): number => ui.version;
export function uiBump(): void {
  ui.version++;
  listeners.forEach((f) => f());
}
export function select(sel: Selection | null): void {
  ui.sel = sel;
  ui.side = sel ? 'info' : null;
  uiBump();
}
export function openSide(m: SideMode): void {
  ui.side = m;
  if (m !== 'info') ui.sel = null;
  uiBump();
}
export function closeSide(): void {
  ui.side = null;
  ui.sel = null;
  uiBump();
}
export function startPlacing(t: string): void {
  ui.placing = t;
  ui.side = null;
  ui.sel = null;
  uiBump();
}
export function stopPlacing(): void {
  ui.placing = null;
  uiBump();
}
export function openMap(tab?: 'prov' | 'army' | 'camp' | 'diplo'): void {
  ui.map = true; ui.side = null; ui.sel = null; ui.placing = null;
  if (tab) ui.mapTab = tab;
  uiBump();
}
export function closeMap(): void { ui.map = false; uiBump(); }
export function watchBattle(id: number | null): void { ui.battle = id; uiBump(); }
