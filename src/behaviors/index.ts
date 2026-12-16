// Máquinas de estado de los enemigos (GDD §6.6). Todo ataque pasa por un estado de aviso.
// Cada familia lee sus números de su tabla en balance.ts: añadir un enemigo no pide código nuevo.
import { PSYCHOSIS } from '../data/abilities';
import {
  BRAWLERS,
  CHARGERS,
  ENEMIES,
  GUNNERS,
  DRONES,
  TACTICS,
  THROWERS,
  TURRETS,
  type EnemyKind,
} from '../data/balance';
import type { World } from '../systems/combat/World';
import type { Enemy } from '../systems/combat/types';
import type { Point } from '../systems/rooms/Grid';
import { boss } from './boss';
import { colossus } from './colossus';
import { fisher } from './fisher';
import { DEG, angleTo, distance, inStrike, startAim, turnToward } from './shared';

export type Behavior = (world: World, enemy: Enemy, dt: number) => void;

function table<T>(tables: Partial<Record<EnemyKind, T>>, kind: EnemyKind): T {
  const found = tables[kind];
  if (found === undefined) throw new Error(`${kind} no tiene tácticas`);
  return found;
}

/** Avanza, apunta, dispara una ráfaga y se cubre (o se desplaza de lado si no hay cobertura). */
const gunner: Behavior = (world, enemy, dt) => {
  const { grid } = world;
  const target = world.targetOf(enemy);
  if (target === null) return;
  const def = ENEMIES[enemy.kind];
  const cfg = table(GUNNERS, enemy.kind);
  switch (enemy.state) {
    case 'aim':
      // Deja de corregir la puntería al final del aviso, para que se pueda esquivar.
      if (enemy.t < def.telegraphMs * 0.7) enemy.angle = angleTo(enemy, target);
      if (enemy.t >= def.telegraphMs) world.setState(enemy, 'fire');
      return;
    case 'fire': {
      if (enemy.t < enemy.shots * cfg.shotGapMs) return;
      const half = (cfg.spreadDeg * DEG) / 2;
      if (cfg.pellets > 1) {
        for (let i = 0; i < cfg.pellets; i++) {
          const offset = (i / (cfg.pellets - 1) - 0.5) * cfg.spreadDeg * DEG;
          world.enemyFire(enemy, enemy.angle + offset);
        }
      } else world.enemyFire(enemy, enemy.angle + world.random().float(-half, half));
      enemy.shots += 1;
      if (enemy.shots < cfg.burst) return;
      enemy.cooldownMs = world.random().float(cfg.restMs[0], cfg.restMs[1]);
      enemy.side = enemy.side === 1 ? -1 : 1;
      enemy.path = grid.findPath(enemy, (p) => !grid.hasLineOfSight(target, p), 5);
      world.setState(enemy, enemy.path.length > 0 ? 'cover' : 'strafe');
      return;
    }
    case 'cover': {
      const next = enemy.path[0];
      if (next === undefined) {
        enemy.angle = angleTo(enemy, target);
        if (enemy.cooldownMs <= 0 && enemy.t > cfg.coverWaitMs) world.setState(enemy, 'move');
        return;
      }
      enemy.angle = angleTo(enemy, next);
      if (world.walk(enemy, next, def.speed * 1.25, dt) < 3) {
        enemy.path.shift();
        enemy.t = 0;
      }
      if (enemy.t > 2000) world.setState(enemy, 'move');
      return;
    }
    case 'strafe': {
      enemy.angle = angleTo(enemy, target);
      const side = enemy.angle + (Math.PI / 2) * enemy.side;
      const amount = (def.speed * dt) / 1000;
      const blocked = world.shift(enemy, Math.cos(side) * amount, Math.sin(side) * amount);
      if (blocked || enemy.t > cfg.strafeMs) world.setState(enemy, 'move');
      return;
    }
    default: {
      enemy.angle = angleTo(enemy, target);
      const sees = grid.hasLineOfSight(enemy, target);
      const gap = distance(enemy, target);
      if (sees && gap < cfg.flee) {
        // El tirador no quiere a nadie cerca: retrocede antes de volver a apuntar.
        const amount = (def.speed * dt) / 1000;
        world.shift(enemy, -Math.cos(enemy.angle) * amount, -Math.sin(enemy.angle) * amount);
        if (enemy.cooldownMs <= 0 && enemy.t > 900) startAim(world, enemy);
      } else if (sees && gap < cfg.range && enemy.cooldownMs <= 0) startAim(world, enemy);
      else if (!sees || gap > cfg.keep) world.walk(enemy, target, def.speed, dt);
    }
  }
};

/** Orbita (al jugador, o al jefe si es su escolta) y dispara de uno en uno. */
const drone: Behavior = (world, enemy, dt) => {
  const target = world.targetOf(enemy);
  if (target === null) return;
  const def = ENEMIES[enemy.kind];
  const cfg = table(DRONES, enemy.kind);
  const leader = enemy.escort ? world.boss : undefined;
  const center: Point = leader ?? target;
  const radius = leader === undefined ? cfg.orbit : TACTICS.boss.droneOrbit;
  const seconds = dt / 1000;
  enemy.orbit += cfg.turnPerSecond * enemy.side * seconds;
  const dx = center.x + Math.cos(enemy.orbit) * radius - enemy.x;
  const dy = center.y + Math.sin(enemy.orbit) * radius - enemy.y;
  const gap = Math.hypot(dx, dy) || 1;
  const speed = enemy.state === 'aim' ? def.speed * 0.35 : def.speed;
  const amount = Math.min(gap, speed * seconds);
  world.shift(enemy, (dx / gap) * amount, (dy / gap) * amount);

  if (enemy.state !== 'aim') {
    enemy.angle = angleTo(enemy, target);
    if (enemy.cooldownMs <= 0 && enemy.visible && distance(enemy, target) < cfg.range) {
      startAim(world, enemy);
    }
    return;
  }
  if (enemy.t < def.telegraphMs * 0.7) enemy.angle = angleTo(enemy, target);
  if (enemy.t < def.telegraphMs) return;
  for (let i = 0; i < cfg.pellets; i++) {
    const fan = cfg.pellets === 1 ? 0 : (i / (cfg.pellets - 1) - 0.5) * cfg.spreadDeg * DEG;
    world.enemyFire(enemy, enemy.angle + fan);
  }
  enemy.cooldownMs = cfg.reloadMs;
  world.setState(enemy, 'move');
};

/** Fija: gira hacia su objetivo y dispara. Hackeada, su objetivo son los enemigos. */
const turret: Behavior = (world, enemy, dt) => {
  const def = ENEMIES[enemy.kind];
  const cfg = table(TURRETS, enemy.kind);
  const ally = enemy.allyMs > 0;
  let target = world.targetOf(enemy);
  if (ally) {
    target = null;
    let best: number = cfg.range;
    for (const other of world.enemies) {
      if (other.allyMs > 0 || other.spawnMs > 0) continue;
      const gap = distance(enemy, other);
      if (gap < best && world.grid.hasLineOfSight(enemy, other)) {
        best = gap;
        target = other;
      }
    }
  }
  if (enemy.state === 'fire') {
    if (enemy.t < enemy.shots * cfg.shotGapMs) return;
    for (let i = 0; i < cfg.pellets; i++) {
      const offset = cfg.pellets > 1 ? (i / (cfg.pellets - 1) - 0.5) * cfg.spreadDeg * DEG : 0;
      const lifeMs = cfg.hook ? (cfg.range / def.bulletSpeed) * 1000 : undefined;
      world.enemyFire(enemy, enemy.angle + offset, { hook: cfg.hook, lifeMs });
    }
    enemy.shots += 1;
    if (enemy.shots < cfg.burst) return;
    enemy.cooldownMs = ally ? cfg.reloadMs / 2 : cfg.reloadMs;
    world.setState(enemy, 'move');
    return;
  }
  if (enemy.state === 'aim') {
    if (enemy.t >= (ally ? def.telegraphMs / 2 : def.telegraphMs)) world.setState(enemy, 'fire');
    return;
  }
  if (target === null) return;
  const max = (cfg.turnPerSecond * (ally ? 2 : 1) * dt) / 1000;
  const turn = turnToward(enemy, angleTo(enemy, target), max);
  const ready = Math.abs(turn) < 0.08 && enemy.cooldownMs <= 0;
  if (ready && distance(enemy, target) < cfg.range && world.grid.hasLineOfSight(enemy, target)) {
    startAim(world, enemy);
  }
};

/** Enloquecido por el Virus de psicosis: cada golpe hiere una vez al primero que alcanza. */
function hitEnemies(world: World, enemy: Enemy, reach: number): void {
  if (enemy.shots > 0) return;
  const prey = world.enemies.find(
    (e) =>
      e !== enemy &&
      e.allyMs <= 0 &&
      e.spawnMs <= 0 &&
      distance(e, enemy) < ENEMIES[e.kind].radius + reach,
  );
  if (prey === undefined) return;
  enemy.shots = 1;
  world.damageEnemy(prey, PSYCHOSIS.houndDamage, enemy.angle, 160, false);
}

/** Persigue, avisa con una línea y embiste en línea recta. */
const charger: Behavior = (world, enemy, dt) => {
  const { player } = world;
  const target = world.targetOf(enemy);
  if (target === null) return;
  const def = ENEMIES[enemy.kind];
  const cfg = table(CHARGERS, enemy.kind);
  switch (enemy.state) {
    case 'aim':
      if (enemy.t < def.telegraphMs * 0.6) {
        const wanted = angleTo(enemy, target);
        if (cfg.turnPerSecond === null) enemy.angle = wanted;
        else turnToward(enemy, wanted, (cfg.turnPerSecond * dt) / 1000);
      }
      if (enemy.t >= def.telegraphMs) world.setState(enemy, 'charge');
      return;
    case 'charge': {
      const amount = (cfg.chargeSpeed * dt) / 1000;
      const blocked = world.shift(
        enemy,
        Math.cos(enemy.angle) * amount,
        Math.sin(enemy.angle) * amount,
      );
      if (enemy.allyMs > 0) hitEnemies(world, enemy, def.radius + 3);
      else if (distance(enemy, player) < def.radius + 9) world.hurtPlayer(def.damage);
      if (blocked || enemy.t >= cfg.chargeMs) world.setState(enemy, 'recover');
      return;
    }
    case 'recover':
      if (enemy.t >= cfg.recoverMs) world.setState(enemy, 'move');
      return;
    default: {
      // El antidisturbios gira despacio: se le puede rodear para esquivar su escudo.
      const wanted = angleTo(enemy, target);
      if (cfg.turnPerSecond === null) enemy.angle = wanted;
      else turnToward(enemy, wanted, (cfg.turnPerSecond * dt) / 1000);
      const near = distance(enemy, target) < cfg.triggerRange;
      if (near && world.grid.hasClearPath(enemy, target, def.radius)) startAim(world, enemy);
      else world.walk(enemy, target, def.speed, dt);
    }
  }
};

/** Se acerca, levanta el arma (aviso en el suelo) y golpea en un arco o a su alrededor. */
const brawler: Behavior = (world, enemy, dt) => {
  const { player } = world;
  const target = world.targetOf(enemy);
  if (target === null) return;
  const def = ENEMIES[enemy.kind];
  const cfg = table(BRAWLERS, enemy.kind);
  switch (enemy.state) {
    case 'windup':
      if (enemy.t < def.telegraphMs * 0.5) enemy.angle = angleTo(enemy, target);
      if (enemy.t < def.telegraphMs) return;
      world.events.push({ type: 'slam', x: enemy.x, y: enemy.y, radius: cfg.radius });
      // El golpe no atraviesa paredes ni coberturas.
      if (enemy.allyMs > 0) {
        for (const other of [...world.enemies]) {
          if (other === enemy || other.allyMs > 0 || other.spawnMs > 0) continue;
          if (!inStrike(enemy, other, cfg.radius + ENEMIES[other.kind].radius, cfg.arcDeg))
            continue;
          if (!world.grid.hasLineOfSight(enemy, other)) continue;
          world.damageEnemy(other, PSYCHOSIS.houndDamage, angleTo(enemy, other), 200, false);
        }
      } else if (
        inStrike(enemy, player, cfg.radius + 7, cfg.arcDeg) &&
        world.grid.hasLineOfSight(enemy, player)
      ) {
        world.hurtPlayer(def.damage);
      }
      world.setState(enemy, 'recover');
      return;
    case 'recover':
      if (enemy.t >= cfg.recoverMs) world.setState(enemy, 'move');
      return;
    default: {
      enemy.angle = angleTo(enemy, target);
      const gap = distance(enemy, target);
      const close = gap < cfg.reach + def.radius && world.grid.hasLineOfSight(enemy, target);
      if (close && enemy.cooldownMs <= 0) startAim(world, enemy, 'windup');
      else if (gap > cfg.reach * 0.6) world.walk(enemy, target, def.speed, dt);
    }
  }
};

/** Mantiene la distancia y lanza algo que cae donde estabas; la marca del suelo es el aviso. */
const thrower: Behavior = (world, enemy, dt) => {
  const target = world.targetOf(enemy);
  if (target === null) return;
  const def = ENEMIES[enemy.kind];
  const cfg = table(THROWERS, enemy.kind);
  if (enemy.state === 'aim') {
    if (enemy.t < def.telegraphMs * 0.7) enemy.angle = angleTo(enemy, target);
    if (enemy.t < def.telegraphMs) return;
    const rng = world.random();
    for (let i = 0; i < cfg.count; i++) {
      const side = cfg.count > 1 ? (i / (cfg.count - 1) - 0.5) * cfg.spread : 0;
      const across = enemy.angle + Math.PI / 2;
      const jitter = rng.float(-8, 8);
      world.addMissile(
        target.x + Math.cos(across) * side + jitter,
        target.y + Math.sin(across) * side + jitter,
        cfg.flightMs,
        {
          radius: cfg.radius,
          damage: cfg.damage,
          effect: cfg.effect,
          friendly: enemy.allyMs > 0,
        },
      );
    }
    enemy.cooldownMs = cfg.reloadMs;
    world.setState(enemy, 'move');
    return;
  }
  enemy.angle = angleTo(enemy, target);
  const gap = distance(enemy, target);
  const sees = world.grid.hasLineOfSight(enemy, target);
  const amount = (def.speed * dt) / 1000;
  if (sees && gap < cfg.range && enemy.cooldownMs <= 0) startAim(world, enemy);
  else if (!sees || gap > cfg.range * 0.85) world.walk(enemy, target, def.speed, dt);
  else if (gap < cfg.keep) {
    world.shift(enemy, -Math.cos(enemy.angle) * amount, -Math.sin(enemy.angle) * amount);
  }
};

/** Lento y resistente: se acerca y dispara una perdigonada. */
const heavy: Behavior = (world, enemy, dt) => {
  const target = world.targetOf(enemy);
  if (target === null) return;
  const def = ENEMIES.heavy;
  const cfg = TACTICS.heavy;
  if (enemy.state === 'aim') {
    if (enemy.t < def.telegraphMs * 0.6) enemy.angle = angleTo(enemy, target);
    if (enemy.t < def.telegraphMs) return;
    for (let i = 0; i < cfg.pellets; i++) {
      const offset = (i / (cfg.pellets - 1) - 0.5) * cfg.spreadDeg * DEG;
      world.enemyFire(enemy, enemy.angle + offset);
    }
    enemy.cooldownMs = cfg.reloadMs;
    world.setState(enemy, 'move');
    return;
  }
  enemy.angle = angleTo(enemy, target);
  const gap = distance(enemy, target);
  const sees = world.grid.hasLineOfSight(enemy, target);
  if (sees && gap < cfg.range && enemy.cooldownMs <= 0) startAim(world, enemy);
  else if (!sees || gap > 70) world.walk(enemy, target, def.speed, dt);
};

export const BEHAVIORS: Record<EnemyKind, Behavior> = {
  guard: gunner,
  drone,
  turret,
  hound: charger,
  heavy,
  boss,
  thug: brawler,
  smuggler: gunner,
  firebug: thrower,
  harpoon: turret,
  brute: brawler,
  fisher,
  officer: gunner,
  riot: charger,
  marksman: gunner,
  grenadier: thrower,
  sentry: turret,
  exo: gunner,
  colossus,
  gull: drone,
  scrapper: charger,
  copter: drone,
  courier: charger,
  blade: brawler,
  demolisher: thrower,
};
