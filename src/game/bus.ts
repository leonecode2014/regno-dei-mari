// Piccolo sistema di eventi tra gioco, grafica e interfaccia React
type Fn = (...a: any[]) => void;
const subs = new Map<string, Set<Fn>>();

export function on(ev: string, fn: Fn): () => void {
  if (!subs.has(ev)) subs.set(ev, new Set());
  subs.get(ev)!.add(fn);
  return () => { subs.get(ev)?.delete(fn); };
}
export function emit(ev: string, ...a: any[]): void {
  subs.get(ev)?.forEach((f) => f(...a));
}

export interface Toast { id: number; msg: string; type: string }
let tid = 0;
export function showToast(msg: string, type = ''): void {
  emit('toast', { id: ++tid, msg, type } as Toast);
}

export interface ModalButton { label: string; fn?: () => void; cls?: string }
export interface ModalData { html: string; buttons: ModalButton[] }
const pendingModals: ModalData[] = [];
export function modal(html: string, buttons?: ModalButton[]): void {
  const m = { html, buttons: buttons && buttons.length ? buttons : [{ label: 'Avanti' }] } as ModalData;
  if (!subs.get('modal')?.size) pendingModals.push(m); else emit('modal', m);
}
/** Le finestre aperte prima che l'interfaccia fosse pronta. */
export const takePendingModals = (): ModalData[] => pendingModals.splice(0);
