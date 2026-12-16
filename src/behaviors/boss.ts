// Jefe del Sector 1, «Cerbero» (GDD §6.7): barrido en arco y misiles.
// Por debajo de media vida invoca drones y acelera los patrones.
import { TACTICS, ENEMIES } from '../data/balance';
import type { World } from '../systems/combat/World';
import type { Enemy } from '../systems/combat/types';

const DEG = Math.PI / 180;

function summon(world: World, enemy: Enemy): void {
  const { drones, droneOrbit } = TACTICS.boss;
  for (let i = 0; i < drones; i++) {
    // Repartidos por toda la órbita, para que no vayan amontonados.
    const angle = Math.PI + (2 * Math.PI * i) / drones;
    const at = {
      x: enemy.x + Math.cos(angle) * droneOrbit,
      y: enemy.y + Math.sin(angle) * droneOrbit,
    };
    const drone = world.spawn('drone', at, true);
    drone.orbit = angle;
    drone.side = 1;
  }
  enemy.summonMs = TACTICS.boss.resummonMs;
  world.events.push({ type: 'notice', text: 'CERBERO INVOCA DRONES: ¡HACKÉALOS!', danger: true });
}

function launchMissiles(world: World, enemy: Enemy): void {
  const cfg = TACTICS.boss;
  const target = world.targetOf(enemy) ?? world.player;
  const rng = world.random();
  const count = enemy.phaseTwo ? cfg.missileCountPhaseTwo : cfg.missileCount;
  for (let i = 0; i < count; i++) {
    // El primero cae sobre el jugador; el resto, alrededor.
    const angle = rng.float(0, Math.PI * 2);
    const spread = i === 0 ? 0 : rng.float(45, cfg.missileSpread);
    world.addMissile(
      target.x + Math.cos(angle) * spread,
      target.y + Math.sin(angle) * spread,
      cfg.missileDelayMs + i * cfg.missileStaggerMs,
    );
  }
  world.events.push({ type: 'telegraph', x: enemy.x, y: enemy.y });
}

export function boss(world: World, enemy: Enemy, rawDt: number): void {
  const { player } = world;
  const cfg = TACTICS.boss;
  const def = ENEMIES.boss;

  if (!enemy.phaseTwo && enemy.hp <= enemy.maxHp * cfg.phaseTwoAt) {
    enemy.phaseTwo = true;
    world.events.push({ type: 'bossPhase' });
    summon(world, enemy);
  }
  // En la fase 2 todo el patrón va más rápido.
  const dt = rawDt * (enemy.phaseTwo ? cfg.phaseTwoSpeed : 1);
  enemy.t += dt - rawDt;

  if (enemy.phaseTwo) {
    enemy.summonMs -= rawDt;
    if (enemy.summonMs <= 0 && !world.enemies.some((e) => e.escort)) summon(world, enemy);
  }

  const target = world.targetOf(enemy) ?? player;
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const gap = Math.hypot(dx, dy) || 1;
  const contact = Math.hypot(player.x - enemy.x, player.y - enemy.y);
  if (contact < def.radius + 7) world.hurtPlayer(cfg.contactDamage);
  // Las Placas reactivas pueden haber acabado con él.
  if (enemy.hp <= 0) return;

  switch (enemy.state) {
    case 'sweepAim':
      if (enemy.t >= def.telegraphMs) world.setState(enemy, 'sweep');
      return;
    case 'sweep': {
      const until = Math.min(enemy.t, cfg.sweepMs);
      while (enemy.shots * cfg.sweepShotMs < until) {
        const at = (enemy.shots * cfg.sweepShotMs) / cfg.sweepMs - 0.5;
        world.enemyFire(enemy, enemy.angle + at * cfg.sweepArcDeg * DEG * enemy.side);
        enemy.shots += 1;
      }
      if (enemy.t < cfg.sweepMs) return;
      enemy.side = enemy.side === 1 ? -1 : 1;
      world.setState(enemy, 'idle');
      return;
    }
    case 'missiles':
      if (enemy.t >= cfg.missileDelayMs) world.setState(enemy, 'idle');
      return;
    default: {
      enemy.angle = Math.atan2(dy, dx);
      if (gap > 120) {
        const amount = (def.speed * dt) / 1000;
        const blocked = world.shift(enemy, (dx / gap) * amount, (dy / gap) * amount);
        // Si topa con una cobertura, la rodea de lado.
        if (blocked) {
          const side = enemy.side * amount * 1.5;
          world.shift(enemy, (-dy / gap) * side, (dx / gap) * side);
        }
      }
      if (enemy.t < cfg.idleMs) return;
      enemy.pattern += 1;
      if (enemy.pattern % 2 === 1) {
        world.setState(enemy, 'sweepAim');
        world.events.push({ type: 'telegraph', x: enemy.x, y: enemy.y });
      } else {
        world.setState(enemy, 'missiles');
        launchMissiles(world, enemy);
      }
    }
  }
}
