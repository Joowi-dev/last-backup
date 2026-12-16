// Forma del aviso de cada ataque, para pintarlo en el suelo. Sin Phaser.
import {
  BRAWLERS,
  CHARGERS,
  ENEMIES,
  FX,
  GUNNERS,
  TACTICS,
  THROWERS,
  TURRETS,
} from '../../data/balance';
import type { Enemy } from './types';

export type TelegraphShape =
  /** Línea en la dirección del enemigo; `ground` = a ras de suelo (embestidas). */
  | { type: 'line'; length: number; width: number; ground: boolean }
  | { type: 'cone'; radius: number; arcDeg: number }
  /** Golpe alrededor o delante: 360° es un círculo. */
  | { type: 'area'; radius: number; arcDeg: number };

/** Lo que hay que pintar mientras el enemigo avisa; `null` si no está avisando de nada. */
export function telegraphOf(enemy: Enemy): TelegraphShape | null {
  const { kind, state } = enemy;
  if (state === 'windup') {
    if (kind === 'fisher')
      return { type: 'area', radius: TACTICS.fisher.anchorRadius, arcDeg: 360 };
    if (kind === 'colossus') {
      return { type: 'area', radius: TACTICS.colossus.poundRadius, arcDeg: 360 };
    }
    const brawl = BRAWLERS[kind];
    return brawl === undefined
      ? null
      : { type: 'area', radius: brawl.radius, arcDeg: brawl.arcDeg };
  }
  if (state === 'sweepAim') {
    if (kind === 'colossus') {
      const { cannonRange, cannonSpreadDeg } = TACTICS.colossus;
      return { type: 'cone', radius: cannonRange, arcDeg: cannonSpreadDeg };
    }
    return { type: 'cone', radius: TACTICS.boss.sweepRange, arcDeg: TACTICS.boss.sweepArcDeg };
  }
  if (state !== 'aim') return null;
  // Lo que se lanza ya marca en el suelo dónde caerá.
  if (THROWERS[kind] !== undefined) return null;
  const charger = CHARGERS[kind];
  if (charger !== undefined) {
    const length = (charger.chargeSpeed * charger.chargeMs) / 1000;
    return { type: 'line', length, width: ENEMIES[kind].radius * 1.5, ground: true };
  }
  if (kind === 'colossus') {
    const { chargeSpeed, chargeMs } = TACTICS.colossus;
    const length = (chargeSpeed * chargeMs) / 1000;
    return { type: 'line', length, width: ENEMIES.colossus.radius * 2, ground: true };
  }
  if (kind === 'fisher') {
    return { type: 'line', length: TACTICS.fisher.hookLength, width: 2, ground: false };
  }
  if (kind === 'heavy') {
    return { type: 'cone', radius: TACTICS.heavy.range, arcDeg: TACTICS.heavy.spreadDeg };
  }
  const gunner = GUNNERS[kind];
  if (gunner !== undefined && gunner.pellets > 1) {
    return { type: 'cone', radius: gunner.range, arcDeg: gunner.spreadDeg };
  }
  if (gunner !== undefined) return { type: 'line', length: gunner.range, width: 1, ground: false };
  const turret = TURRETS[kind];
  if (turret !== undefined && turret.pellets > 1) {
    return { type: 'cone', radius: turret.range * 0.7, arcDeg: turret.spreadDeg };
  }
  if (turret !== undefined) {
    return { type: 'line', length: turret.range, width: turret.hook ? 2 : 1, ground: false };
  }
  return { type: 'line', length: FX.telegraphLength, width: 1, ground: false };
}
