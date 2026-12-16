// El eco: el cuerpo que perdiste, con parte de lo que llevaba. Lógica pura.
import { ECHO } from '../../data/balance';
import type { HeroId } from '../../data/heroes';
import { MAX_LEVEL, type ImplantId } from '../../data/implants';
import { relic, type RelicId } from '../../data/relics';
import type { RunState } from './RunState';

export interface Echo {
  hero: HeroId;
  /** Nivel y sala dentro de él a partir de los que te espera. */
  sector: number;
  local: number;
  implants: ImplantId[];
  relics: RelicId[];
}

/** Lo que el eco saca de su build al pelear como minijefe. */
export interface EchoKit {
  /** Multiplicador de la vida de su cuerpo. */
  hp: number;
  /** Balas por disparo. */
  volley: number;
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

/** Cuanto más llevaba al morir, más aguanta y más balas echa. */
export function echoKit(echo: Echo): EchoKit {
  const pieces = echo.implants.length + echo.relics.length;
  const caliber = echo.relics.filter((id) => relic(id).tag === 'caliber').length;
  return {
    hp: Math.min(ECHO.maxHp, ECHO.hp + ECHO.hpPerPiece * pieces),
    volley: Math.min(ECHO.maxVolley, 1 + Math.floor(pieces / ECHO.piecesPerShot) + caliber),
  };
}

/**
 * Objetos suyos que se pueden recuperar: los que no se llevan ya y no son de otro personaje.
 * Si no queda ninguno, los implantes que aún se pueden mejorar.
 */
export function echoLoot(
  echo: Echo,
  run: RunState,
): { type: 'relic'; ids: RelicId[] } | { type: 'implant'; ids: ImplantId[] } {
  const relics = echo.relics.filter((id) => {
    const { hero } = relic(id);
    return !run.relics.includes(id) && (hero === undefined || hero === run.hero?.id);
  });
  if (relics.length > 0) return { type: 'relic', ids: relics };
  return { type: 'implant', ids: echo.implants.filter((id) => run.levelOf(id) < MAX_LEVEL) };
}
