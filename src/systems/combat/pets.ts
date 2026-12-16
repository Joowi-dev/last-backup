// Comportamiento de las mascotas dentro de una sala.
import { ENEMIES } from '../../data/balance';
import { pet, PET_LIMITS, type PetId } from '../../data/pets';
import type { Point } from '../rooms/Grid';
import type { World } from './World';
import type { Enemy } from './types';

export interface PetBody {
  readonly id: PetId;
  x: number;
  y: number;
  /** Tiempo hasta la siguiente acción. */
  cooldownMs: number;
  /** Disparo añadido de la manada. */
  packMs: number;
}

export const createPets = (ids: readonly PetId[], at: Point): PetBody[] =>
  ids.map((id) => ({ id, x: at.x, y: at.y, cooldownMs: pet(id).everyMs, packMs: 0 }));

function nearest(world: World, from: Point, range: number): Enemy | null {
  let best: Enemy | null = null;
  let bestDistance = range;
  for (const enemy of world.hostiles) {
    if (enemy.spawnMs > 0 || !world.grid.hasLineOfSight(from, enemy)) continue;
    const distance = Math.hypot(enemy.x - from.x, enemy.y - from.y);
    if (distance >= bestDistance) continue;
    best = enemy;
    bestDistance = distance;
  }
  return best;
}

function approach(body: PetBody, to: Point, speed: number, dt: number, stop: number): void {
  const dx = to.x - body.x;
  const dy = to.y - body.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= stop) return;
  const step = Math.min(distance - stop, (speed * dt) / 1000);
  body.x += (dx / distance) * step;
  body.y += (dy / distance) * step;
}

function shoot(world: World, from: Point, angle: number, damage: number, color: number): void {
  world.addBullet({
    fromX: from.x,
    fromY: from.y,
    x: from.x,
    y: from.y,
    vx: Math.cos(angle) * PET_LIMITS.shotSpeed,
    vy: Math.sin(angle) * PET_LIMITS.shotSpeed,
    radius: 2,
    damage,
    knockback: 40,
    lifeMs: (PET_LIMITS.shotRange / PET_LIMITS.shotSpeed) * 1000,
    friendly: true,
    crit: false,
    color,
    pierce: 0,
    hit: [],
    bounces: 0,
    homing: 0,
    ghost: false,
    hook: 0,
    pet: true,
  });
}

/** `clock`: tiempo de la sala, para que las orbitales queden repartidas. */
export function updatePets(world: World, dt: number, clock: number, firing: boolean): void {
  const { player, run } = world;
  const { petDamage, petRate } = run.stats;
  const orbiting = world.pets.filter((p) => pet(p.id).move === 'orbit');
  let follower = 0;
  for (const body of world.pets) {
    const def = pet(body.id);
    const damage = def.damage * petDamage;
    const rest = def.everyMs / petRate;
    body.cooldownMs = Math.max(0, body.cooldownMs - dt);
    if (def.move === 'orbit') {
      const angle =
        (clock / 1000) * PET_LIMITS.orbitSpeed +
        (orbiting.indexOf(body) * Math.PI * 2) / orbiting.length;
      body.x = player.x + Math.cos(angle) * PET_LIMITS.orbitRadius;
      body.y = player.y + Math.sin(angle) * PET_LIMITS.orbitRadius;
    } else {
      follower += 1;
      const prey = def.move === 'hunt' ? nearest(world, player, PET_LIMITS.huntRange) : null;
      if (prey === null) {
        const behind = player.aim + Math.PI + (follower - 2) * 0.8;
        const home = {
          x: player.x + Math.cos(behind) * PET_LIMITS.followDistance,
          y: player.y + Math.sin(behind) * PET_LIMITS.followDistance,
        };
        approach(body, home, PET_LIMITS.followSpeed, dt, 1);
      } else approach(body, prey, PET_LIMITS.huntSpeed, dt, ENEMIES[prey.kind].radius);
    }

    if (run.stats.petFrenzy > 0) {
      body.packMs -= dt;
      const target = body.packMs <= 0 ? nearest(world, body, PET_LIMITS.shotRange) : null;
      if (target !== null) {
        body.packMs = PET_LIMITS.packShotMs;
        const angle = Math.atan2(target.y - body.y, target.x - body.x);
        shoot(world, body, angle, PET_LIMITS.packDamage * petDamage, 0xffe14d);
      }
    }

    const ready = body.cooldownMs <= 0;
    switch (body.id) {
      case 'guard':
        for (const bullet of world.bullets) {
          if (!bullet.active || bullet.friendly) continue;
          if (Math.hypot(bullet.x - body.x, bullet.y - body.y) > 9 + bullet.radius) continue;
          bullet.active = false;
          world.events.push({ type: 'blocked', x: bullet.x, y: bullet.y });
        }
        break;
      case 'saw':
      case 'hound': {
        if (!ready) break;
        const prey = world.hostiles.find(
          (e) =>
            e.spawnMs <= 0 && Math.hypot(e.x - body.x, e.y - body.y) <= ENEMIES[e.kind].radius + 7,
        );
        if (prey === undefined) break;
        body.cooldownMs = rest;
        world.damageEnemy(prey, damage, Math.atan2(prey.y - body.y, prey.x - body.x), 60, false);
        break;
      }
      case 'gunner': {
        if (!ready) break;
        const target = nearest(world, body, PET_LIMITS.shotRange);
        if (target === null) break;
        body.cooldownMs = rest;
        shoot(world, body, Math.atan2(target.y - body.y, target.x - body.x), damage, def.color);
        break;
      }
      case 'rear':
        if (!firing || !ready) break;
        body.cooldownMs = rest;
        shoot(world, body, player.aim + Math.PI, damage, def.color);
        break;
      case 'jelly': {
        if (!ready) break;
        const target = nearest(world, body, PET_LIMITS.huntRange);
        if (target === null) break;
        body.cooldownMs = rest;
        world.events.push({ type: 'zap', x: body.x, y: body.y, toX: target.x, toY: target.y });
        if (ENEMIES[target.kind].boss !== true) world.stun(target, PET_LIMITS.stunMs);
        world.damageEnemy(target, damage, 0, 0, false);
        break;
      }
      case 'roach':
        if (!ready || world.hostiles.length === 0) break;
        body.cooldownMs = rest;
        world.grenades.push({
          fromX: body.x,
          fromY: body.y,
          toX: body.x,
          toY: body.y,
          t: 0,
          flightMs: PET_LIMITS.mineMs,
          radius: PET_LIMITS.mineRadius,
          damage,
          bossDamage: damage,
          multiplier: 1,
        });
        break;
      case 'beetle':
        for (const pickup of world.pickups) {
          if (pickup.kind !== 'heal' || run.integrity < run.maxIntegrity) pickup.magnet = true;
        }
        break;
      case 'moth':
        break;
    }
  }
}
