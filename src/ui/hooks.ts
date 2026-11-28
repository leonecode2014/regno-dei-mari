import { useEffect, useState, useSyncExternalStore } from 'react';
import { uiSubscribe, uiVersion } from './store';
import { on } from '../game/bus';

/** Ridisegna il componente ogni volta che il gioco aggiorna l'interfaccia (circa 3 volte al secondo). */
export function useUi(): number {
  return useSyncExternalStore(uiSubscribe, uiVersion);
}

/** Ascolta un evento del bus finché il componente è montato. */
export function useBus(ev: string, fn: (...a: any[]) => void): void {
  useEffect(() => on(ev, fn), [ev, fn]);
}

export function useForceUpdate(): () => void {
  const [, set] = useState(0);
  return () => set((n) => n + 1);
}
