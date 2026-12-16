// Jefe del muelle, «Salitre»: un pescador con un arpón por brazo. Arrastra al jugador con el
// arpón, le lanza redes que frenan y, si se acerca, barre con el ancla. A media vida llama a
// dos estibadores y lo acelera todo. Números en TACTICS.fisher; todos provisionales.
import { ENEMIES, TACTICS } from '../data/balance';
import type { World } from '../systems/combat/World';
import type { Enemy } from '../systems/combat/types';
import { angleTo, distance, inStrike, startAim } from './shared';

function callCrew(world: World, enemy: Enemy): void {
  for (let i = 0; i < TACTICS.fisher.crew; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    // Junto al jefe, pero nunca en el agua ni dentro de una pared.
    world.spawn('thug', world.openSpot(enemy.x + side * 60, enemy.y + 30), true);
  }
  world.events.push({ type: 'notice', text: 'EL SALITRE LLAMA A SU TRIPULACIÓN', danger: true });
}

function throwNets(world: World, enemy: Enemy): void {
  const cfg = TACTICS.fisher;
  const target = world.targetOf(enemy) ?? world.player;
  const rng = world.random();
  const count = enemy.phaseTwo ? cfg.netCountPhaseTwo : cfg.netCount;
  for (let i = 0; i < count; i++) {
    const angle = rng.float(0, Math.PI * 2);
    const spread = i === 0 ? 0 : rng.float(30, cfg.netSpread);
    world.addMissile(
      target.x + Math.cos(angle) * spread,
      target.y + Math.sin(angle) * spread,
      cfg.netDelayMs + i * 90,
      { radius: cfg.netRadius, damage: 0, effect: 'net' },
    );
  }
  world.events.push({ type: 'telegraph', x: enemy.x, y: enemy.y });
}

export function fisher(world: World, enemy: Enemy, rawDt: number): void {
  const { player } = world;
  const cfg = TACTICS.fisher;
  const def = ENEMIES.fisher;

  if (!enemy.phaseTwo && enemy.hp <= enemy.maxHp * cfg.phaseTwoAt) {
    enemy.phaseTwo = true;
    world.events.push({ type: 'bossPhase' });
    callCrew(world, enemy);
  }
  const dt = rawDt * (enemy.phaseTwo ? cfg.phaseTwoSpeed : 1);
  enemy.t += dt - rawDt;

  const target = world.targetOf(enemy) ?? player;
  if (distance(enemy, player) < def.radius + 7) world.hurtPlayer(cfg.contactDamage);
  if (enemy.hp <= 0) return;

  switch (enemy.state) {
    case 'aim':
      // Apunta el arpón: la línea deja de seguir al jugador al final del aviso.
      if (enemy.t < def.telegraphMs * 0.7) enemy.angle = angleTo(enemy, target);
      if (enemy.t < def.telegraphMs) return;
      world.enemyFire(enemy, enemy.angle, {
        speed: cfg.hookSpeed,
        hook: true,
        lifeMs: (cfg.hookLength / cfg.hookSpeed) * 1000,
      });
      world.setState(enemy, 'idle');
      return;
    case 'windup':
      if (enemy.t < def.telegraphMs) return;
      world.events.push({ type: 'slam', x: enemy.x, y: enemy.y, radius: cfg.anchorRadius });
      if (inStrike(enemy, player, cfg.anchorRadius + 7, 360)) world.hurtPlayer(cfg.anchorDamage);
      world.setState(enemy, 'idle');
      return;
    case 'missiles':
      if (enemy.t >= cfg.netDelayMs) world.setState(enemy, 'idle');
      return;
    default: {
      enemy.angle = angleTo(enemy, target);
      const gap = distance(enemy, target);
      // Prefiere la media distancia: ahí le funcionan el arpón y las redes.
      if (gap > cfg.keep + 40) world.walk(enemy, target, def.speed, dt);
      if (enemy.t < cfg.idleMs) return;
      if (distance(enemy, player) < cfg.anchorRadius + 24) {
        startAim(world, enemy, 'windup');
        return;
      }
      enemy.pattern += 1;
      if (enemy.pattern % 2 === 1) startAim(world, enemy);
      else {
        world.setState(enemy, 'missiles');
        throwNets(world, enemy);
      }
    }
  }
}
