// Jefe de la calle, «Bastión»: un guardia de seguridad gigante, casi todo metal, que defiende la
// entrada de la torre. Embiste en línea recta (si se estampa contra algo queda expuesto y recibe
// más daño), golpea el suelo si lo tienes cerca y barre con el cañón del brazo. A media vida la
// fachada suelta cascotes y llama a dos agentes. Números en TACTICS.colossus; todos provisionales.
import { ENEMIES, TACTICS } from '../data/balance';
import type { World } from '../systems/combat/World';
import type { Enemy } from '../systems/combat/types';
import { DEG, angleTo, distance, inStrike, startAim } from './shared';

function callGuards(world: World, enemy: Enemy): void {
  const cfg = TACTICS.colossus;
  for (let i = 0; i < cfg.guards; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    // Junto al jefe, pero nunca fuera del mapa ni dentro de una pared.
    world.spawn('officer', world.openSpot(enemy.x + side * 70, enemy.y), true);
  }
  enemy.summonMs = cfg.resummonMs;
  world.events.push({ type: 'notice', text: 'EL BASTIÓN PIDE REFUERZOS', danger: true });
}

function dropDebris(world: World): void {
  const cfg = TACTICS.colossus;
  const rng = world.random();
  const { player } = world;
  for (let i = 0; i < cfg.debris; i++) {
    const angle = rng.float(0, Math.PI * 2);
    const spread = i === 0 ? 0 : rng.float(cfg.debrisMinSpread, cfg.debrisMaxSpread);
    world.addMissile(
      player.x + Math.cos(angle) * spread,
      player.y + Math.sin(angle) * spread,
      cfg.debrisDelayMs + i * 120,
      { radius: cfg.debrisRadius, damage: 1, effect: 'blast' },
    );
  }
}

export function colossus(world: World, enemy: Enemy, rawDt: number): void {
  const { player } = world;
  const cfg = TACTICS.colossus;
  const def = ENEMIES.colossus;

  if (!enemy.phaseTwo && enemy.hp <= enemy.maxHp * cfg.phaseTwoAt) {
    enemy.phaseTwo = true;
    world.events.push({ type: 'bossPhase' });
    callGuards(world, enemy);
  }
  const dt = rawDt * (enemy.phaseTwo ? cfg.phaseTwoSpeed : 1);
  enemy.t += dt - rawDt;
  if (enemy.phaseTwo) {
    enemy.summonMs -= rawDt;
    if (enemy.summonMs <= 0 && !world.enemies.some((e) => e.escort)) callGuards(world, enemy);
  }

  const target = world.targetOf(enemy) ?? player;
  if (enemy.state !== 'charge' && distance(enemy, player) < def.radius + 7) {
    world.hurtPlayer(cfg.contactDamage);
  }
  if (enemy.hp <= 0) return;

  switch (enemy.state) {
    case 'aim':
      // Aviso de la embestida: un carril en el suelo que deja de seguirte al final.
      if (enemy.t < def.telegraphMs * 0.6) enemy.angle = angleTo(enemy, target);
      if (enemy.t >= def.telegraphMs) world.setState(enemy, 'charge');
      return;
    case 'charge': {
      const amount = (cfg.chargeSpeed * dt) / 1000;
      const blocked = world.shift(
        enemy,
        Math.cos(enemy.angle) * amount,
        Math.sin(enemy.angle) * amount,
      );
      if (distance(enemy, player) < def.radius + 9) world.hurtPlayer(def.damage * 2);
      if (!blocked && enemy.t < cfg.chargeMs) return;
      world.setState(enemy, 'recover');
      if (blocked) {
        // Estampado: se queda aturdido y con la guardia baja.
        enemy.shots = 1;
        world.events.push({ type: 'crash', x: enemy.x, y: enemy.y });
        world.events.push({ type: 'notice', text: '¡EL BASTIÓN ESTÁ EXPUESTO!' });
      }
      return;
    }
    case 'recover':
      if (enemy.t >= (enemy.shots > 0 ? cfg.stunnedMs : cfg.recoverMs)) {
        world.setState(enemy, 'idle');
      }
      return;
    case 'windup':
      if (enemy.t < def.telegraphMs) return;
      world.events.push({ type: 'slam', x: enemy.x, y: enemy.y, radius: cfg.poundRadius });
      if (inStrike(enemy, player, cfg.poundRadius + 7, 360)) world.hurtPlayer(cfg.poundDamage);
      for (let i = 0; i < cfg.ring; i++) {
        world.enemyFire(enemy, enemy.angle + (i / cfg.ring) * Math.PI * 2);
      }
      world.setState(enemy, 'idle');
      if (enemy.phaseTwo) dropDebris(world);
      return;
    case 'sweepAim':
      if (enemy.t < def.telegraphMs * 0.7) enemy.angle = angleTo(enemy, target);
      if (enemy.t >= def.telegraphMs) world.setState(enemy, 'sweep');
      return;
    case 'sweep': {
      while (enemy.shots < cfg.cannonWaves && enemy.shots * cfg.cannonGapMs <= enemy.t) {
        // Las oleadas impares van entre los huecos de las pares, sin salirse del cono avisado.
        const staggered = enemy.shots % 2 === 1;
        const count = staggered ? cfg.cannonPellets - 1 : cfg.cannonPellets;
        for (let i = 0; i < count; i++) {
          const at = (i + (staggered ? 0.5 : 0)) / (cfg.cannonPellets - 1) - 0.5;
          world.enemyFire(enemy, enemy.angle + at * cfg.cannonSpreadDeg * DEG);
        }
        enemy.shots += 1;
      }
      if (enemy.t < cfg.cannonWaves * cfg.cannonGapMs) return;
      world.setState(enemy, 'idle');
      if (enemy.phaseTwo) dropDebris(world);
      return;
    }
    default: {
      enemy.angle = angleTo(enemy, target);
      const gap = distance(enemy, target);
      if (gap > 110) world.walk(enemy, target, def.speed, dt);
      if (enemy.t < cfg.idleMs) return;
      if (distance(enemy, player) < cfg.poundRange) {
        startAim(world, enemy, 'windup');
        return;
      }
      enemy.pattern += 1;
      if (enemy.pattern % 2 === 1) startAim(world, enemy);
      else startAim(world, enemy, 'sweepAim');
    }
  }
}
