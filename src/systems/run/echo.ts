// El eco: el cuerpo que perdiste, con parte de lo que llevaba. Lógica pura.
import type { HeroId } from '../../data/heroes';
import type { ImplantId } from '../../data/implants';
import type { RelicId } from '../../data/relics';
import type { RunState } from './RunState';

export interface Echo {
  hero: HeroId;
  /** Nivel y sala dentro de él a partir de los que te espera. */
  sector: number;
  local: number;
  implants: ImplantId[];
  relics: RelicId[];
}

/** Última sala en la que puede esperar, para que no caiga en la del jefe. [PROV] */
const LAST_ROOM = 6;

/** Lo que deja una muerte; `null` si no llevaba nada que recuperar. */
export function echoOf(run: RunState): Echo | null {
  if (run.hero === null) return null;
  const implants = run.ownedImplants;
  if (implants.length === 0 && run.relics.length === 0) return null;
  return {
    hero: run.hero.id,
    sector: run.node.sector,
    local: Math.min(LAST_ROOM, run.node.local),
    implants,
    relics: [...run.relics],
  };
}
