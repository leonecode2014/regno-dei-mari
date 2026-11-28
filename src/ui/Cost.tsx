import { RI } from '../game/data';
import { fmt } from '../game/util';
import { S } from '../game/engine';

/** Mostra un costo (es. 🪵 30 🪨 10), in rosso le risorse che mancano. */
export function Cost({ c }: { c: Record<string, number> | null | undefined }) {
  if (!c) return null;
  return (
    <>
      {Object.keys(c).map((r) => (
        <span key={r} className={'cost ' + ((S as any).res[r] < c[r] ? 'no' : '')}>
          {(RI as any)[r]} {fmt(c[r])}{' '}
        </span>
      ))}
    </>
  );
}
