// Habilidades activas de los implantes. Lógica pura: actúan sobre World, que es quien avanza el tiempo.
import {
  ABILITIES,
  BLADES,
  CAMO,
  FISTS,
  FRENZY,
  OVERCHARGE,
  LAUNCHER,
  MINE,
  PULSE,
  RAIL,
  STOMP,
  WIRE,
  type AbilityId,
  type AbilitySlot,
} from '../../data/abilities';
import { ENEMIES, HEAT, IMPLANT_VALUES } from '../../data/balance';
import { HACK_SHOCK, SABER } from '../../data/heroes';
import { IMPLANTS, type AbilityScaling } from '../../data/implants';
import { atLevel } from '../implants/stats';
import type { World } from '../combat/World';
import type { Enemy } from '../combat/types';
import type { RunState } from '../run/RunState';

const DEG = Math.PI / 180;

/** Habilidad del implante que ocupa una ranura, o `null` si no tiene. */
export function abilityIn(run: RunState, slot: AbilitySlot): AbilityId | null {
  const id = run.implants[slot];
  return id === undefined ? null : (IMPLANTS[id].active ?? null);
}

/** Multiplicador (o cargas) de la habilidad de una ranura según el nivel de su implante. */
export function scaleOf(run: RunState, slot: AbilitySlot, key: keyof AbilityScaling): number {
  const id = run.implants[slot];
  const values = id === undefined ? undefined : IMPLANTS[id].scaling?.[key];
  return values === undefined ? 1 : atLevel(values, run.levels[slot] ?? 1);
}

/** Recarga de una carga de la habilidad, con el nivel y la pasiva del protagonista. */
export function cooldownOf(run: RunState, slot: AbilitySlot): number {
  const id = abilityIn(run, slot);
  if (id === null) return 0;
  const passive = slot === 'arms' ? run.stats.armsCooldown : 1;
  return ABILITIES[id].cooldownMs * scaleOf(run, slot, 'cooldown') * passive;
}

/** Cargas máximas de la habilidad de una ranura. */
export const chargesOf = (run: RunState, slot: AbilitySlot): number =>
  scaleOf(run, slot, 'charges');

/** Efecto en marcha de la habilidad de una ranura: hasta que no acaba, no recarga. */
function isRunning({ player, run }: World, slot: AbilitySlot): boolean {
  switch (abilityIn(run, slot)) {
    case 'slow':
      return player.slowMs > 0;
    case 'frenzy':
      return player.frenzyMs > 0;
    case 'overcharge':
      return player.overchargeMs > 0;
    case 'camo':
      return player.camoMs > 0;
    default:
      return false;
  }
}

/** Recarga las cargas gastadas, de una en una. */
export function updateCharges(world: World, slot: AbilitySlot, dt: number): void {
  const { player, run } = world;
  const max = chargesOf(run, slot);
  if (!isRunning(world, slot)) {
    player.cooldowns[slot] = Math.max(0, player.cooldowns[slot] - dt);
  }
  if (player.charges[slot] >= max) {
    player.charges[slot] = max;
    return;
  }
  if (player.cooldowns[slot] > 0) return;
  player.charges[slot] += 1;
  if (player.charges[slot] < max) player.cooldowns[slot] = cooldownOf(run, slot);
}

export function useAbility(world: World, slot: AbilitySlot, aimX: number, aimY: number): void {
  const { player, run } = world;
  const id = abilityIn(run, slot);
  if (id === null || player.charges[slot] < 1 || player.leapMs > 0) return;
  // Con el efecto ya en marcha, la pulsación no se gasta.
  if (id === 'slow' && player.slowMs > 0) return;
  if (run.heat.locked) {
    world.events.push({ type: 'denied', text: 'SOBRECALENTADO' });
    return;
  }
  const block = BLOCKS[id]?.(world) ?? null;
  if (block !== null) {
    world.events.push({ type: 'denied', text: block });
    return;
  }
  const total = cooldownOf(run, slot);
  // Sin recarga (cámara lenta) no se gasta carga.
  if (total > 0) {
    player.charges[slot] -= 1;
    if (player.cooldowns[slot] <= 0) player.cooldowns[slot] = total;
  }
  // El calor se paga antes: pasarse de 100 duele aunque la habilidad proteja del daño.
  world.addHeat(ABILITIES[id].heat * scaleOf(run, slot, 'heat'));
  if (world.finished !== null) return;
  CASTS[id](world, aimX, aimY);
}

/** Condiciones propias de algunas habilidades: devuelven el aviso si no se puede lanzar. */
const BLOCKS: Partial<Record<AbilityId, (world: World) => string | null>> = {
  vent: (world) => world.ventBlock(),
  discharge: (world) => world.dischargeBlock(),
};

const CASTS: Record<AbilityId, (world: World, aimX: number, aimY: number) => void> = {
  vent(world) {
    world.vent(scaleOf(world.run, 'skin', 'damage'));
  },

  discharge(world) {
    const { run } = world;
    world.discharge(scaleOf(run, 'nerves', 'duration'), scaleOf(run, 'nerves', 'damage'));
  },

  slow({ player, events, run }) {
    player.slowMs = IMPLANT_VALUES.slowMs * scaleOf(run, 'nerves', 'duration');
    events.push({ type: 'slow' });
  },

  blades(world, aimX, aimY) {
    const { player } = world;
    const wanted = Math.hypot(aimX - player.x, aimY - player.y);
    const distance = Math.min(BLADES.maxLeap, Math.max(BLADES.minLeap, wanted));
    player.leapMultiplier = world.attackPower() * scaleOf(world.run, 'arms', 'damage');
    player.dashMs = 0;
    // Saltar suelta el arpón, como el dash.
    player.pullMs = 0;
    player.dashX = Math.cos(player.aim);
    player.dashY = Math.sin(player.aim);
    player.leapMs = (distance / BLADES.leapSpeed) * 1000;
    world.events.push({ type: 'dash', x: player.x, y: player.y });
  },

  wire(world) {
    const { player, run } = world;
    const { radius, arcDeg, knockback } = WIRE;
    const heat = Math.min(1, run.heat.value / HEAT.max);
    const power = world.attackPower() * scaleOf(run, 'arms', 'damage');
    const damage = (WIRE.damage + WIRE.heatDamage * heat) * power;
    const { x, y, aim: angle } = player;
    world.events.push({ type: 'slash', style: 'wire', x, y, angle, arcDeg, radius });
    for (const enemy of targetsInArc(world, radius, arcDeg)) {
      if (run.stats.wireStun > 0 && ENEMIES[enemy.kind].boss !== true)
        world.stun(enemy, run.stats.wireStun);
      world.damageEnemy(enemy, damage, angleTo(world, enemy), knockback, false);
    }
    cutBullets(world, radius, arcDeg);
  },

  fists(world) {
    const { player } = world;
    const { radius, arcDeg } = FISTS;
    const multiplier = world.attackPower() * scaleOf(world.run, 'arms', 'damage');
    const { x, y, aim: angle } = player;
    world.events.push({ type: 'slash', style: 'fists', x, y, angle, arcDeg, radius });
    for (const enemy of targetsInArc(world, radius, arcDeg)) {
      const anchored = ENEMIES[enemy.kind].knockbackFactor === 0;
      if (!anchored) {
        world.stun(enemy, FISTS.throwMs);
        enemy.thrownMs = FISTS.throwMs;
        enemy.thrownAngle = angle;
      }
      const damage = anchored ? FISTS.anchoredDamage : FISTS.damage;
      world.damageEnemy(enemy, damage * multiplier, angle, 0, false);
    }
  },

  launcher(world, aimX, aimY) {
    const { player } = world;
    const wanted = Math.hypot(aimX - player.x, aimY - player.y);
    const distance = Math.min(LAUNCHER.range, wanted);
    world.grenades.push({
      fromX: player.x,
      fromY: player.y,
      toX: player.x + Math.cos(player.aim) * distance,
      toY: player.y + Math.sin(player.aim) * distance,
      t: 0,
      flightMs: LAUNCHER.flightMs,
      radius: LAUNCHER.radius * world.run.stats.blastRadius,
      damage: LAUNCHER.damage,
      bossDamage: LAUNCHER.bossDamage,
      multiplier: world.attackPower() * scaleOf(world.run, 'arms', 'damage'),
    });
    world.events.push({ type: 'launch' });
  },

  rail(world) {
    const { player, grid } = world;
    const { x, y, aim: angle } = player;
    const length = grid.raycast(x, y, angle, RAIL.length);
    const damage = RAIL.damage * world.attackPower() * scaleOf(world.run, 'arms', 'damage');
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    world.events.push({ type: 'beam', x, y, toX: x + dx * length, toY: y + dy * length });
    world.lineHit(x, y, angle, length, RAIL.width, damage, RAIL.knockback);
  },

  overcharge(world) {
    world.player.overchargeMs = OVERCHARGE.ms * scaleOf(world.run, 'nerves', 'duration');
    world.events.push({ type: 'overcharge' });
  },

  pulse(world) {
    const { x, y } = world.player;
    const { radius, damage, stunMs } = PULSE;
    const { ram, stats } = world.run;
    const power = world.attackPower() * scaleOf(world.run, 'nerves', 'damage');
    const targets = targetsInArc(world, radius, 360);
    world.events.push({ type: 'shock', x, y, radius });
    ram.restore(Math.min(stats.pulseRam, targets.length), stats.ram);
    for (const enemy of targets) {
      if (ENEMIES[enemy.kind].boss !== true) world.stun(enemy, stunMs);
      world.damageEnemy(enemy, damage * power, angleTo(world, enemy), 0, false);
    }
  },

  frenzy(world) {
    world.player.frenzyMs = FRENZY.ms * scaleOf(world.run, 'nerves', 'duration');
    world.cancelHack();
    world.events.push({ type: 'frenzy' });
  },

  camo(world) {
    const { player } = world;
    player.camoMs = CAMO.ms * scaleOf(world.run, 'skin', 'duration');
    world.decoy = { x: player.x, y: player.y };
    world.events.push({ type: 'camo', on: true });
  },
};

/** Avanza el salto de las cuchillas y corta al llegar, o antes si se topa con alguien. */
export function updateLeap(world: World, dt: number): void {
  const { player, grid } = world;
  const step = Math.min(dt, player.leapMs);
  const distance = (BLADES.leapSpeed * step) / 1000;
  const { x, y } = player;
  grid.move(player, world.playerRadius, player.dashX * distance, player.dashY * distance);
  player.leapMs -= step;
  // Rozar una pared solo desvía el salto; lo corta chocar de frente.
  const blocked = Math.hypot(player.x - x, player.y - y) < distance * 0.5;
  const contact = world.enemies.some(
    (e) =>
      isTarget(e) &&
      Math.hypot(e.x - player.x, e.y - player.y) < ENEMIES[e.kind].radius + world.playerRadius + 4,
  );
  if (!blocked && !contact && player.leapMs > 0) return;
  player.leapMs = 0;
  slash(world);
}

function slash(world: World): void {
  const { player, run } = world;
  const { x, y, aim: angle } = player;
  const { radius, damage, knockback } = BLADES;
  world.events.push({ type: 'slash', style: 'blades', x, y, angle, arcDeg: 360, radius });
  let kills = 0;
  for (const enemy of targetsInArc(world, radius, 360)) {
    const toward = angleTo(world, enemy);
    world.damageEnemy(enemy, damage * player.leapMultiplier, toward, knockback, false);
    if (enemy.hp <= 0) kills += 1;
  }
  if (kills === 0) return;
  // Una baja devuelve una carga; la recarga solo se anula si ya están todas.
  const max = chargesOf(run, 'arms');
  player.charges.arms = Math.min(max, player.charges.arms + 1);
  if (player.charges.arms === max) player.cooldowns.arms = 0;
  run.heat.cool(BLADES.heatPerKill * kills);
  const dashes = player.dashCharges + run.stats.bladeDash;
  player.dashCharges = Math.min(run.stats.dashCharges, dashes);
}

/** Tajo con el que termina el dash. Invisible no se da, para no descubrirse sin querer. */
export function dashSlash(world: World): void {
  const { player } = world;
  if (player.camoMs > 0) return;
  const { x, y, aim: angle } = player;
  const { radius, damage, knockback } = SABER;
  world.events.push({ type: 'slash', style: 'saber', x, y, angle, arcDeg: 360, radius });
  for (const enemy of targetsInArc(world, radius, 360)) {
    world.damageEnemy(enemy, damage, angleTo(world, enemy), knockback, false);
  }
  cutBullets(world, radius, 360);
}

/** Onda de choque de los Servos de impacto al terminar el dash. */
export function dashBlast(world: World): void {
  const { player, run } = world;
  if (player.camoMs > 0) return;
  const { x, y } = player;
  const { radius, knockback } = STOMP;
  world.events.push({ type: 'shock', x, y, radius });
  for (const enemy of targetsInArc(world, radius, 360)) {
    const damage = run.stats.dashBlast * run.fury;
    if (run.stats.blastStun > 0 && ENEMIES[enemy.kind].boss !== true)
      world.stun(enemy, run.stats.blastStun);
    world.damageEnemy(enemy, damage, angleTo(world, enemy), knockback, false);
  }
}

/** Mina de las Suelas minadas: se queda donde empieza el dash. */
export function dropMine(world: World): void {
  const { player, run } = world;
  const { x, y } = player;
  world.grenades.push({
    fromX: x,
    fromY: y,
    toX: x,
    toY: y,
    t: 0,
    flightMs: MINE.delayMs,
    radius: MINE.radius * run.stats.blastRadius,
    damage: run.stats.dashMine,
    bossDamage: run.stats.dashMine,
    multiplier: run.fury,
  });
}

/** Descarga de los cables al completar un hackeo. El jefe la sufre, pero no se aturde. */
export function hackShock(world: World): void {
  const { x, y } = world.player;
  const { radius, stunMs } = HACK_SHOCK;
  // La pasiva vale 1; cada objeto que la suma sube el daño.
  const damage = HACK_SHOCK.damage * (1 + (world.run.stats.hackShock - 1) / 5);
  world.events.push({ type: 'shock', x, y, radius });
  for (const enemy of targetsInArc(world, radius, 360)) {
    if (ENEMIES[enemy.kind].boss !== true) world.stun(enemy, stunMs);
    world.damageEnemy(enemy, damage, angleTo(world, enemy), 0, false);
  }
}

/** Enemigo lanzado por un puñetazo. Devuelve `false` cuando ya no vuela. */
export function updateThrown(world: World, enemy: Enemy, dt: number): boolean {
  if (enemy.thrownMs <= 0) return false;
  enemy.thrownMs = Math.max(0, enemy.thrownMs - dt);
  const amount = (FISTS.throwSpeed * dt) / 1000;
  const { x, y } = enemy;
  const dx = Math.cos(enemy.thrownAngle) * amount;
  const dy = Math.sin(enemy.thrownAngle) * amount;
  world.shift(enemy, dx, dy);
  // Rozar una pared solo lo desvía; se estampa si choca de frente y deja de avanzar.
  if (Math.hypot(enemy.x - x, enemy.y - y) < amount * 0.5) {
    enemy.thrownMs = 0;
    world.stun(enemy, FISTS.wallStunMs);
    world.events.push({ type: 'crash', x: enemy.x, y: enemy.y });
    world.damageEnemy(enemy, FISTS.wallDamage * world.run.fury, enemy.thrownAngle, 0, false);
    return true;
  }
  const other = world.enemies.find(
    (e) =>
      e !== enemy &&
      isTarget(e) &&
      Math.hypot(e.x - enemy.x, e.y - enemy.y) <
        ENEMIES[e.kind].radius + ENEMIES[enemy.kind].radius + 3,
  );
  if (other !== undefined) {
    const damage = FISTS.crashDamage * world.run.fury;
    enemy.thrownMs = 0;
    world.events.push({ type: 'crash', x: enemy.x, y: enemy.y });
    world.damageEnemy(other, damage, enemy.thrownAngle, 220, false);
    world.damageEnemy(enemy, damage, enemy.thrownAngle + Math.PI, 60, false);
  }
  return true;
}

export function updateGrenades(world: World, dt: number): void {
  const { grenades } = world;
  for (let i = grenades.length - 1; i >= 0; i--) {
    const grenade = grenades[i];
    if (grenade === undefined) continue;
    grenade.t += dt;
    if (grenade.t < grenade.flightMs) continue;
    grenades.splice(i, 1);
    const { toX, toY, multiplier, radius, damage, bossDamage } = grenade;
    world.explode(toX, toY, radius, damage * multiplier, bossDamage * multiplier);
  }
}

function cutBullets(world: World, radius: number, arcDeg: number): void {
  for (const bullet of world.bullets) {
    if (!bullet.active || bullet.friendly) continue;
    if (!inArc(world, bullet.x, bullet.y, radius + bullet.radius, arcDeg)) continue;
    bullet.active = false;
    world.events.push({ type: 'impact', x: bullet.x, y: bullet.y, color: bullet.color });
  }
}

function isTarget(enemy: Enemy): boolean {
  return enemy.hp > 0 && enemy.allyMs <= 0 && enemy.spawnMs <= 0;
}

function angleTo({ player }: World, enemy: Enemy): number {
  return Math.atan2(enemy.y - player.y, enemy.x - player.x);
}

function inArc({ player }: World, x: number, y: number, radius: number, arcDeg: number): boolean {
  const dx = x - player.x;
  const dy = y - player.y;
  if (Math.hypot(dx, dy) > radius) return false;
  const gap = Math.atan2(dy, dx) - player.aim;
  return Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap))) <= (arcDeg * DEG) / 2;
}

/** Enemigos al alcance de un golpe, sin paredes de por medio. Copia: alguno puede morir al golpearlo. */
function targetsInArc(world: World, radius: number, arcDeg: number): Enemy[] {
  return world.enemies.filter((enemy) => {
    if (!isTarget(enemy)) return false;
    const size = ENEMIES[enemy.kind].radius;
    // Pegado al jugador, la dirección no importa.
    const touching =
      Math.hypot(enemy.x - world.player.x, enemy.y - world.player.y) < size + world.playerRadius;
    if (!touching && !inArc(world, enemy.x, enemy.y, radius + size, arcDeg)) return false;
    return world.grid.hasLineOfSight(world.player, enemy);
  });
}
