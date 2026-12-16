// Utilidades comunes a las máquinas de estado de los enemigos y de los jefes.
import type { World } from '../systems/combat/World';
import type { Enemy } from '../systems/combat/types';
import type { Point } from '../systems/rooms/Grid';

export const DEG = Math.PI / 180;

export const angleTo = (from: Point, to: Point): number => Math.atan2(to.y - from.y, to.x - from.x);
export const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

export function startAim(world: World, enemy: Enemy, state: Enemy['state'] = 'aim'): void {
  world.setState(enemy, state);
  world.events.push({ type: 'telegraph', x: enemy.x, y: enemy.y });
}

/** Gira hacia un ángulo sin pasar de `max` radianes. */
export function turnToward(enemy: Enemy, wanted: number, max: number): number {
  const turn = Math.atan2(Math.sin(wanted - enemy.angle), Math.cos(wanted - enemy.angle));
  enemy.angle += Math.max(-max, Math.min(max, turn));
  return turn;
}

/** ¿Está `point` dentro del golpe de `enemy`? */
export function inStrike(enemy: Enemy, point: Point, radius: number, arcDeg: number): boolean {
  if (distance(enemy, point) > radius) return false;
  if (arcDeg >= 360) return true;
  const gap = angleTo(enemy, point) - enemy.angle;
  return Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap))) <= (arcDeg * DEG) / 2;
}
