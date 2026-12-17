// Simulación de una sala: jugador, enemigos, balas, hackeo y recompensas. No importa Phaser:
// la escena le pasa la entrada y el delta, y pinta el estado resultante.
import type { Offer } from '../run/RunState';
import { PET_LIMITS } from '../../data/pets';
import { createPets, updatePets, type PetBody } from './pets';
import {
  ABILITY_SLOTS,
  BLOOD_HEAL,
  BOOST_MS,
  CAMO,
  BEAM,
  FRENZY,
  OVERCHARGE,
  PSYCHOSIS,
  REFLEX,
  THORNS_RADIUS,
  type AbilitySlot,
} from '../../data/abilities';
import {
  ALLY_SHOT_DAMAGE,
  TACTICS,
  ELITE,
  ECHO,
  ENEMIES,
  HACK,
  HAZARDS,
  HOOK,
  TURRETS,
  HEAT,
  VENT,
  ENEMY_DAMAGE,
  DISCHARGE,
  EXPOSED,
  COLD_HEAT,
  IMPLANT_VALUES,
  MIN_TELEGRAPH_MS,
  PLAYER,
  RUN,
  WEAPONS,
  type EnemyKind,
} from '../../data/balance';
import { PURGE } from '../../data/heroes';
import { INTERFERENCES, type InterferenceDef } from '../../data/interferences';
import { SECTORS, hpIn } from '../../data/sectors';
import { VARIANT_ODDS, VARIANTS, VOLATILE, type VariantId } from '../../data/variants';
import type { Rng } from '../../core/rng';
import { sectorOf } from '../rooms/runGenerator';
import { BEHAVIORS } from '../../behaviors';
import {
  chargesOf,
  dashBlast,
  dashSlash,
  dropMine,
  hackShock,
  updateCharges,
  updateGrenades,
  updateLeap,
  updateThrown,
  useAbility,
} from '../abilities/abilities';
import { CELL, type Grid, type Point } from '../rooms/Grid';
import { parseLayout, type ParsedRoom } from '../rooms/parseLayout';
import { buildWaves, rollVariant, type Waves } from '../rooms/waves';
import {
  doubleOffers,
  bonusOffers,
  DEBT,
  rewardOffers,
  rewardChoice,
  eliteRelics,
  REWARD_CHOICES,
  roomOffers,
  type PricedOffer,
} from '../run/offers';
import { echoKit, echoLoot } from '../run/echo';
import type { RunState } from '../run/RunState';
import type {
  Hazard,
  Bullet,
  ShotEffects,
  Door,
  EmpTrail,
  Enemy,
  Grenade,
  HackTarget,
  Missile,
  Pedestal,
  Pickup,
  PickupKind,
  PlayerBody,
  WorldEvent,
  WorldInput,
} from './types';

const MAX_SLICE_MS = 17;
const VISIBILITY_MS = 80;
/** Vida de una bala enemiga sin alcance propio: cruza cualquier sala. */
const ENEMY_BULLET_MS = 4000;
/** Columnas de las puertas según el número de salidas. */
export const DOOR_COLUMNS: Record<number, readonly number[]> = {
  1: [12],
  2: [8, 15],
  3: [6, 12, 17],
};
const DEG = Math.PI / 180;
/** Apertura entre las balas añadidas del Cañón dividido. */
const FAN = 7 * DEG;

/** Un tramo recto del rayo de la Lente de descarga. */
interface BeamSegment {
  x: number;
  y: number;
  toX: number;
  toY: number;
  /** Rebotes que lleva el rayo al llegar a este tramo. */
  bounce: number;
}

/** Distancia de un punto al tramo a-b. */
function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length > 0 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / length : 0;
  const k = Math.min(1, Math.max(0, t));
  return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
}

/** Objetos. [PROV] */
const POISON = { ms: 2000, tickMs: 500, stunMs: 500 } as const;
const REVIVE = { integrity: 2, invulnMs: 1500 } as const;
const CHAIN_RANGE = 110;
/** Quién cobra la deuda y con qué cuerpo pelea tu eco, en cada nivel. [PROV] */
const COLLECTORS: readonly EnemyKind[] = ['brute', 'exo', 'heavy'];
const ECHO_BODIES: readonly EnemyKind[] = ['smuggler', 'officer', 'guard'];
const BLAST_RADIUS = 36;
/** Transformaciones y objetos que actúan solos. [PROV] */
const PERK = {
  /** Esquirlas de la Bala fragmentaria: fracción del daño, vida y velocidad (las del rayo). */
  splitDamage: 0.4,
  splitMs: 220,
  splitSpeed: 420,
  shellRadius: 44,
  shellDamage: 1.5,
  hitBlast: 0.6,
  slowMs: 1500,
  slowPace: 0.45,
  waveSpeed: 110,
  puddleEvery: 20,
  puddleMs: 2500,
  puddleRadius: 14,
  puddleTickMs: 400,
  puddleDamage: 1,
  arcMs: 1400,
  arcRange: 100,
  arcTargets: 3,
  novaMs: 4000,
  novaRadius: 64,
  scrapRadius: 20,
  scrapSpeed: 3.4,
  spines: 6,
  ring: 10,
  shardSpeed: 260,
  shardMs: 320,
} as const;

export class World {
  readonly room: ParsedRoom;
  readonly grid: Grid;
  readonly player: PlayerBody;
  readonly enemies: Enemy[] = [];
  readonly bullets: Bullet[] = [];
  readonly missiles: Missile[] = [];
  readonly hazards: Hazard[] = [];
  readonly grenades: Grenade[] = [];
  readonly trails: EmpTrail[] = [];
  readonly pickups: Pickup[] = [];
  readonly pedestals: Pedestal[] = [];
  readonly puddles: { x: number; y: number; ms: number }[] = [];
  private shots = 0;
  private arcMs = 0;
  private novaMs = 0;
  private puddleMs = 0;
  readonly doors: Door[] = [];
  events: WorldEvent[] = [];
  readonly pets: PetBody[] = [];

  /** Hackeo en curso. */
  hack: { target: HackTarget; ms: number } | null = null;
  camera: { x: number; y: number; active: boolean } | null;
  sealedDoor: Point | null;
  /** Señuelo del camuflaje: mientras dura, los enemigos lo atacan a él. */
  decoy: Point | null = null;
  readonly playerRadius = PLAYER.radius;
  cleared = false;
  finished: 'dead' | 'victory' | null = null;
  /** Salida elegida al cruzar una puerta. */
  chosenExit: number | null = null;
  god = false;
  /** Las puertas no se activan hasta que el jugador se aparta de ellas con la sala despejada. */
  private doorsArmed = false;

  private readonly waves: Waves;
  private readonly rng: Rng;
  private readonly lootRng: Rng;
  private readonly variantRng: Rng;
  private readonly relicRng: Rng;
  private clock = 0;
  private nextId = 1;
  private reinforcementMs: number | null = null;
  private minibossSpawned = false;
  private victoryMs: number | null = null;
  private visibilityMs = 0;
  private readonly interference: InterferenceDef | null;

  constructor(readonly run: RunState) {
    const { node } = run;
    this.interference = node.interference === null ? null : INTERFERENCES[node.interference];
    this.room = parseLayout(node.layout);
    this.grid = this.room.grid;
    this.rng = run.rng.stream(`combat_${node.id}`);
    this.lootRng = run.rng.stream(`loot_${node.id}`);
    this.variantRng = run.rng.stream(`variants_${node.id}`);
    this.relicRng = run.rng.stream(`relics_${node.id}`);
    this.player = {
      x: this.room.player.x,
      y: this.room.player.y,
      vx: 0,
      vy: 0,
      aim: -Math.PI / 2,
      invulnMs: 0,
      dashMs: 0,
      dashX: 0,
      dashY: -1,
      dashCharges: run.stats.dashCharges,
      dashRechargeMs: 0,
      dashCount: 0,
      fireMs: 0,
      slowMs: 0,
      shield: run.stats.roomShield,
      charges: {
        arms: chargesOf(run, 'arms'),
        nerves: chargesOf(run, 'nerves'),
        skin: chargesOf(run, 'skin'),
      },
      boostMs: 0,
      cooldowns: { arms: 0, nerves: 0, skin: 0 },
      leapMs: 0,
      leapMultiplier: 1,
      frenzyMs: 0,
      overchargeMs: 0,
      beamMs: 0,
      camoMs: 0,
      reflexDash: 0,
      pullMs: 0,
      pullX: 0,
      pullY: 0,
    };
    this.pets.push(...createPets(run.pets, this.player));
    this.camera = this.room.camera === null ? null : { ...this.room.camera, active: true };
    this.sealedDoor = this.room.sealedDoor;
    (DOOR_COLUMNS[run.exits.length] ?? []).forEach((column, exit) => {
      this.doors.push({ x: (column + 0.5) * CELL, exit });
    });

    this.waves = buildWaves(
      run.rng.stream(`waves_${node.id}`),
      node,
      this.room.turrets.length,
      this.room.camera !== null,
    );
    this.spawnWave(this.waves.first);
    if (this.waves.first.length > 0) this.spawnVisitors();
    if (this.waves.reinforcements.length === 0 && this.camera !== null) this.camera.active = false;

    if (this.waves.first.length === 0) {
      const { offers, exclusive } = roomOffers(this.lootRng, run, node);
      // Con muchas (el mercado) van en dos filas, para que no se pisen los carteles.
      const rows = offers.length > 5 ? 2 : 1;
      const each = Math.ceil(offers.length / rows);
      for (let i = 0; i < rows; i++) {
        const y = this.grid.height * (rows === 1 ? 0.5 : 0.42 + 0.3 * i);
        this.placeOffers(offers.slice(i * each, (i + 1) * each), exclusive, y);
      }
      this.cleared = true;
    }
  }

  // --- Consultas -------------------------------------------------------------------------------

  /** Regla cambiada por la interferencia de la sala; se acaba al despejarla. */
  get rule(): InterferenceDef | null {
    return this.cleared ? null : this.interference;
  }

  /** Líder de la sala élite, mientras siga vivo. */
  get miniboss(): Enemy | undefined {
    return this.enemies.find((e) => e.miniboss && e.hp > 0);
  }

  get boss(): Enemy | undefined {
    return this.enemies.find((e) => ENEMIES[e.kind].boss === true);
  }

  get hostiles(): Enemy[] {
    return this.enemies.filter((e) => e.allyMs <= 0);
  }

  /** Pedestal al alcance del jugador. */
  get nearbyPedestal(): Pedestal | null {
    let best: Pedestal | null = null;
    let bestDistance: number = PLAYER.interactRadius;
    for (const pedestal of this.pedestals) {
      const distance = Math.hypot(pedestal.x - this.player.x, pedestal.y - this.player.y);
      if (distance < bestDistance) {
        best = pedestal;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** A quién ataca un enemigo: al jugador, a su señuelo o, si ha cambiado de bando, a los suyos. */
  targetOf(enemy: Enemy): Point | null {
    if (enemy.allyMs <= 0) return this.decoy ?? this.player;
    let target: Enemy | null = null;
    let best = Infinity;
    for (const other of this.enemies) {
      if (other.allyMs > 0 || other.spawnMs > 0) continue;
      const gap = Math.hypot(other.x - enemy.x, other.y - enemy.y);
      if (gap >= best) continue;
      best = gap;
      target = other;
    }
    return target;
  }

  random(): Rng {
    return this.rng;
  }

  /** Objetivo hackeable bajo el cursor y dentro del alcance. */
  hackTargetAt(x: number, y: number): HackTarget | null {
    const candidates: { target: HackTarget; at: Point; radius: number }[] = [];
    for (const enemy of this.enemies) {
      if (!this.isHackable(enemy)) continue;
      const { radius } = ENEMIES[enemy.kind];
      candidates.push({ target: { type: 'enemy', enemy }, at: enemy, radius });
    }
    if (this.camera?.active) {
      const { x: cx, y: cy } = this.camera;
      candidates.push({
        target: { type: 'camera', x: cx, y: cy },
        at: this.camera,
        radius: CELL / 2,
      });
    }
    if (this.sealedDoor !== null) {
      const { x: dx, y: dy } = this.sealedDoor;
      candidates.push({
        target: { type: 'door', x: dx, y: dy },
        at: this.sealedDoor,
        radius: CELL / 2,
      });
    }
    let best: HackTarget | null = null;
    let bestDistance = Infinity;
    for (const { target, at, radius } of candidates) {
      const distance = Math.hypot(at.x - x, at.y - y);
      if (distance > radius + HACK.cursorTolerance || distance >= bestDistance) continue;
      if (
        Math.hypot(at.x - this.player.x, at.y - this.player.y) >
        HACK.range * this.run.stats.hackRange
      )
        continue;
      best = target;
      bestDistance = distance;
    }
    return best;
  }

  private isHackable(enemy: Enemy): boolean {
    return (
      (ENEMIES[enemy.kind].hack !== null ||
        (ENEMIES[enemy.kind].boss !== true && this.run.stats.psychosis > 0)) &&
      enemy.spawnMs <= 0 &&
      enemy.allyMs <= 0 &&
      (enemy.visible || this.run.stats.thermalVision > 0)
    );
  }

  // --- Bucle -----------------------------------------------------------------------------------

  update(dt: number, input: WorldInput): void {
    let left = dt;
    let current = input;
    while (left > 0 && this.finished === null) {
      const slice = Math.min(left, MAX_SLICE_MS);
      this.step(slice, current);
      left -= slice;
      // Las pulsaciones solo cuentan una vez por frame.
      current = {
        ...input,
        dash: false,
        hack: false,
        arms: false,
        nerves: false,
        skin: false,
        interact: false,
      };
    }
  }

  private step(dt: number, input: WorldInput): void {
    const { player, run } = this;
    run.tally.timeMs += dt;
    player.slowMs = Math.max(0, player.slowMs - dt);
    player.frenzyMs = Math.max(0, player.frenzyMs - dt);
    player.overchargeMs = Math.max(0, player.overchargeMs - dt);
    for (const slot of ABILITY_SLOTS) updateCharges(this, slot, dt);
    player.boostMs = Math.max(0, player.boostMs - dt);
    if (player.camoMs > 0) {
      player.camoMs -= dt;
      if (player.camoMs <= 0) this.endCamo();
    }
    const worldDt = player.slowMs > 0 ? dt * IMPLANT_VALUES.slowFactor : dt;

    run.heat.shift = run.stats.overclockShift;
    run.heat.update(dt, run.stats.dissipationMultiplier * (this.rule?.dissipation ?? 1));
    run.ram.update(dt / run.stats.ramRecharge, run.stats.ram);
    this.updatePlayer(dt, input);
    if (this.finished === null) this.updateHack(dt, input);
    if (this.finished !== null) return;

    this.updateVisibility(dt);
    for (const enemy of [...this.enemies]) {
      // Mientras está de tu lado no corre: queda expuesto cuando vuelve a ser enemigo.
      if (enemy.allyMs <= 0) enemy.exposedMs = Math.max(0, enemy.exposedMs - worldDt);
      this.updateEnemy(enemy, worldDt);
    }
    this.separateEnemies(worldDt);
    this.updateBullets(dt, worldDt);
    this.updateMissiles(worldDt);
    updateGrenades(this, dt);
    this.clock += dt;
    updatePets(this, dt, this.clock, input.fire);
    this.updatePerks(dt);
    this.updatePickups(dt);
    if (input.interact) this.interact();
    if (this.finished === null) this.updateProgress(dt);
  }

  /** Posición de cada trozo de chatarra que gira. */
  get scrapSpots(): Point[] {
    const { scrap } = this.run;
    return Array.from({ length: scrap }, (_, i) => {
      const angle = (this.clock / 1000) * PERK.scrapSpeed + (i * Math.PI * 2) / scrap;
      return {
        x: this.player.x + Math.cos(angle) * PERK.scrapRadius,
        y: this.player.y + Math.sin(angle) * PERK.scrapRadius,
      };
    });
  }

  private updatePerks(dt: number): void {
    const { run, player } = this;
    const { stats } = run;
    for (const id of run.transformations) {
      if (run.announced.has(id)) continue;
      run.announced.add(id);
      this.events.push({ type: 'transform', id });
    }
    this.updatePuddles(dt, stats.toxicTrail > 0);
    if (stats.arcPulse > 0) {
      this.arcMs += dt;
      if (this.arcMs >= PERK.arcMs) {
        const near = this.hostiles
          .filter((e) => e.spawnMs <= 0 && this.grid.hasLineOfSight(player, e))
          .map((e) => ({ e, d: Math.hypot(e.x - player.x, e.y - player.y) }))
          .filter(({ d }) => d <= PERK.arcRange)
          .sort((a, b) => a.d - b.d)
          .slice(0, PERK.arcTargets);
        if (near.length > 0) this.arcMs = 0;
        for (const { e } of near) {
          this.events.push({ type: 'zap', x: player.x, y: player.y, toX: e.x, toY: e.y });
          this.damageEnemy(e, stats.arcPulse, 0, 0, false);
        }
      }
    }
    if (stats.nova > 0 && this.hostiles.length > 0) {
      this.novaMs += dt;
      if (this.novaMs >= PERK.novaMs) {
        this.novaMs = 0;
        this.explode(player.x, player.y, PERK.novaRadius, stats.nova, stats.nova);
      }
    }
    if (run.scrap <= 0) return;
    const spots = this.scrapSpots;
    for (const bullet of this.bullets) {
      if (!bullet.active || bullet.friendly || run.scrap <= 0) continue;
      const hit = spots.some(
        (s) => Math.hypot(bullet.x - s.x, bullet.y - s.y) <= 8 + bullet.radius,
      );
      if (!hit) continue;
      bullet.active = false;
      run.scrap -= 1;
      this.events.push({ type: 'blocked', x: bullet.x, y: bullet.y });
    }
  }

  private updatePuddles(dt: number, leaving: boolean): void {
    const { player, puddles } = this;
    for (let i = puddles.length - 1; i >= 0; i--) {
      const puddle = puddles[i];
      if (puddle !== undefined && (puddle.ms -= dt) <= 0) puddles.splice(i, 1);
    }
    const last = puddles[puddles.length - 1];
    if (
      leaving &&
      (last === undefined || Math.hypot(player.x - last.x, player.y - last.y) >= PERK.puddleEvery)
    ) {
      puddles.push({ x: player.x, y: player.y, ms: PERK.puddleMs });
    }
    if (puddles.length === 0) return;
    this.puddleMs += dt;
    if (this.puddleMs < PERK.puddleTickMs) return;
    this.puddleMs = 0;
    for (const enemy of [...this.hostiles]) {
      const wet = puddles.some(
        (p) =>
          Math.hypot(enemy.x - p.x, enemy.y - p.y) <=
          PERK.puddleRadius + ENEMIES[enemy.kind].radius,
      );
      if (!wet || enemy.spawnMs > 0) continue;
      this.poison(enemy, this.run.stats.poison);
      this.damageEnemy(enemy, PERK.puddleDamage, 0, 0, false);
    }
  }

  /** Corona de balas propias sin efectos de objetos (púas y estelas de dash). */
  private burst(at: Point, count: number, damage: number, color: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (i * Math.PI * 2) / count;
      this.addBullet({
        fromX: at.x,
        fromY: at.y,
        x: at.x,
        y: at.y,
        vx: Math.cos(angle) * PERK.shardSpeed,
        vy: Math.sin(angle) * PERK.shardSpeed,
        radius: 2,
        damage,
        knockback: 40,
        lifeMs: PERK.shardMs,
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
  }

  private updatePlayer(dt: number, input: WorldInput): void {
    const { player, run } = this;
    const seconds = dt / 1000;
    player.invulnMs = Math.max(0, player.invulnMs - dt);
    // Conserva el tiempo sobrante (como mucho un paso) para que la cadencia no dependa de los FPS.
    player.fireMs = Math.max(-dt, player.fireMs - dt);
    player.aim = Math.atan2(input.aimY - player.y, input.aimX - player.x);

    const maxCharges = run.stats.dashCharges;
    if (player.dashCharges >= maxCharges) {
      player.dashCharges = maxCharges;
      player.dashRechargeMs = 0;
    } else {
      player.dashRechargeMs += dt;
      if (player.dashRechargeMs >= PLAYER.dashRechargeMs * run.stats.dashRecharge) {
        player.dashRechargeMs = 0;
        player.dashCharges += 1;
      }
    }

    const length = Math.hypot(input.moveX, input.moveY);
    const mx = length > 0 ? input.moveX / length : 0;
    const my = length > 0 ? input.moveY / length : 0;

    if (input.dash) this.tryDash(mx, my);
    for (const slot of ABILITY_SLOTS) {
      if (input[slot]) useAbility(this, slot, input.aimX, input.aimY);
    }
    if (this.finished !== null) return;

    if (player.leapMs > 0) updateLeap(this, dt);
    else if (player.pullMs > 0) {
      // Un arpón lo arrastra; el dash lo suelta.
      player.pullMs = Math.max(0, player.pullMs - dt);
      const distance = HOOK.pullSpeed * seconds;
      if (this.grid.move(player, PLAYER.radius, player.pullX * distance, player.pullY * distance)) {
        player.pullMs = 0;
      }
      player.vx = player.vy = 0;
    } else if (player.dashMs > 0) {
      player.dashMs = Math.max(0, player.dashMs - dt);
      const distance = PLAYER.dashSpeed * seconds;
      this.grid.move(player, PLAYER.radius, player.dashX * distance, player.dashY * distance);
      player.vx = player.dashX * PLAYER.speed;
      player.vy = player.dashY * PLAYER.speed;
      this.dashEffects();
      if (player.dashMs === 0 && run.stats.dashSlash > 0) dashSlash(this);
      if (player.dashMs === 0 && run.stats.dashBlast > 0) dashBlast(this);
    } else {
      const rate = (length > 0 ? PLAYER.accel : PLAYER.friction) * seconds;
      const netted = this.hazards.some(
        (h) => h.kind === 'net' && !h.friendly && this.inHazard(h, player),
      );
      const speed =
        PLAYER.speed *
        run.stats.moveSpeed *
        (1 + (run.stats.heatSpeed * run.heat.value) / HEAT.max) *
        (netted ? HAZARDS.netSlow : 1);
      const dx = mx * speed - player.vx;
      const dy = my * speed - player.vy;
      const gap = Math.hypot(dx, dy);
      const change = gap > rate ? rate / gap : 1;
      player.vx += dx * change;
      player.vy += dy * change;
      this.grid.move(player, PLAYER.radius, player.vx * seconds, player.vy * seconds);
    }

    const steady = player.leapMs <= 0 && (player.dashMs <= 0 || run.stats.reflex > 0);
    // La carga es del arma con la que se empezó: cambiar de arma la descarta.
    if (this.beamWeapon !== run.weapon.id) {
      player.beamMs = 0;
      this.beamWeapon = run.weapon.id;
    }
    // Durante el dash o el salto la carga del rayo se conserva: ni crece ni se suelta.
    if (run.stats.beam > 0) {
      if (steady) this.chargeBeam(dt, input.fire);
    } else if (input.fire && player.fireMs <= 0 && steady) this.fireWeapon();
  }

  private beamWeapon: string | null = null;

  /** Daño y cadencia que suman el frenesí, la sobrecarga y la Glándula de adrenalina. */
  private fireRateNow(): number {
    const { player, run } = this;
    return (
      run.stats.fireRate *
      (player.frenzyMs > 0 ? FRENZY.fireRate : 1) *
      (player.overchargeMs > 0 ? OVERCHARGE.fireRate : 1) *
      (player.boostMs > 0 ? run.stats.killBoost : 1)
    );
  }

  /** Daño de una bala del arma, sin crítico, con todo lo que lo multiplica. */
  private shotDamage(): number {
    const { player, run } = this;
    const { power, stats } = run;
    const moving = Math.hypot(player.vx, player.vy) > PLAYER.speed / 2;
    return (
      WEAPONS[run.weapon.id].damage *
      power *
      this.attackPower() *
      stats.bulletDamage *
      (1 + (stats.heatDamage * run.heat.value) / HEAT.max) *
      (moving ? 1 + stats.moveDamage : 1) *
      (run.heat.value < COLD_HEAT ? 1 + stats.coldDamage : 1) *
      (player.overchargeMs > 0 ? OVERCHARGE.damage : 1)
    );
  }

  /** Tiempo de carga completa de la Lente de descarga. */
  get beamChargeMs(): number {
    return BEAM.chargeMs / this.run.power / this.fireRateNow();
  }

  /** Lente de descarga: mientras se mantiene el disparo se carga; al soltarlo, sale el rayo. */
  private chargeBeam(dt: number, holding: boolean): void {
    const { player, run } = this;
    const carried = run.weapon;
    if (WEAPONS[carried.id].heat !== undefined && run.heat.locked) {
      player.beamMs = 0;
      return;
    }
    if (holding) {
      if (carried.ammo !== null && carried.ammo <= 0) {
        this.fireWeapon();
        return;
      }
      const full = this.beamChargeMs;
      if (player.beamMs < full && player.beamMs + dt >= full)
        this.events.push({ type: 'beamReady' });
      player.beamMs = Math.min(full, player.beamMs + dt);
      return;
    }
    // Si la cadencia ha subido entre fotogramas, la carga no pasa del máximo.
    const charge = Math.min(1, player.beamMs / this.beamChargeMs);
    player.beamMs = 0;
    if (charge < BEAM.minCharge) return;
    const def = WEAPONS[carried.id];
    // Con menos munición de la que cuesta, el rayo sale más flojo.
    const fuel = carried.ammo === null ? 1 : Math.min(carried.ammo, BEAM.ammo) / BEAM.ammo;
    if (carried.ammo !== null) carried.ammo = Math.max(0, carried.ammo - BEAM.ammo);
    const { stats } = run;
    const crit = this.rng.chance(stats.critChance);
    // Lo que harían en ese tiempo las balas de un perdigón; el rayo central lleva los del arma.
    const perPellet =
      this.shotDamage() *
      (BEAM.chargeMs / def.intervalMs) *
      BEAM.efficiency *
      stats.beam *
      charge *
      fuel *
      (crit ? PLAYER.critMultiplier : 1);
    const width = BEAM.width * (0.6 + 0.4 * charge) * stats.bulletSize;
    const push = BEAM.knockback * stats.knockback;
    const forward = def.pellets + stats.extraPellets;
    this.shots += 1;
    // Las mismas sinergias que las balas: perdigones extra en abanico, disparo trasero, rebotes,
    // alcance, tamaño, atravesar paredes, ida y vuelta, crecer con la distancia y esquirlas.
    for (let i = def.pellets - 1; i < forward + stats.backShot; i++) {
      const extra = i - def.pellets + 1;
      const back = i >= forward;
      const fan = back || extra <= 0 ? 0 : Math.ceil(extra / 2) * FAN * (extra % 2 === 0 ? -1 : 1);
      const angle = player.aim + (back ? Math.PI : 0) + fan;
      const damage = perPellet * (i === def.pellets - 1 ? def.pellets : 1);
      const path = this.beamPath(player, angle, stats.bounces, width);
      const speed = def.bulletSpeed * stats.bulletSpeed;
      const reach = this.beamStrike(path, width, damage, push, speed, 0);
      if (stats.boomerang > 0) {
        // De vuelta sigue contando recorrido y rebotes, como una bala que vuelve.
        const turns = path[path.length - 1]?.bounce ?? 0;
        const home = [...path].reverse().map((seg) => ({
          x: seg.toX,
          y: seg.toY,
          toX: seg.x,
          toY: seg.y,
          bounce: 2 * turns - seg.bounce,
        }));
        this.beamStrike(home, width, damage, push, speed, reach);
      }
      const last = path[path.length - 1];
      if (
        i === def.pellets - 1 &&
        last !== undefined &&
        stats.shellEvery > 0 &&
        this.shots % stats.shellEvery === 0
      ) {
        // El obús cae al final del rayo, sin salirse de la sala, y lleva el daño de todos los rayos.
        const lastAngle = Math.atan2(last.toY - last.y, last.toX - last.x);
        const lastLength = Math.hypot(last.toX - last.x, last.toY - last.y);
        this.shell(this.muzzle(last, lastAngle, lastLength), perPellet * forward);
      }
      // Solo el primer tramo del disparo suena y hace temblar la pantalla; el último salpica.
      path.forEach(({ x: fromX, y: fromY, toX, toY }, n) =>
        this.events.push({
          type: 'beam',
          x: fromX,
          y: fromY,
          toX,
          toY,
          quiet: n > 0 || i > def.pellets - 1,
          end: n === path.length - 1,
        }),
      );
    }
    // El rayo calienta como los disparos que sustituye.
    if (def.heat !== undefined) {
      this.addHeat(def.heat * (BEAM.chargeMs / def.intervalMs) * charge * run.stats.weaponHeat);
    }
  }

  /**
   * Tramos del rayo. Solo rebota en las paredes con rebotes de objeto (no con los del arma), o las
   * atraviesa con fase. Con balas
   * guiadas avanza a pasos cortos y se curva hacia el enemigo más cercano que tenga delante.
   */
  private beamPath(from: Point, angle: number, bounces: number, width: number): BeamSegment[] {
    const { grid, run } = this;
    const { homing, wallPierce, bounceSeek } = run.stats;
    const segments: BeamSegment[] = [];
    // Para las guiadas y la Bala sabueso: no vuelve a buscar a quien ya ha atravesado.
    const crossed = new Set<number>();
    let left = BEAM.length * run.stats.range;
    let { x, y } = from;
    let heading = angle;
    let bounce = 0;
    const step = homing > 0 ? BEAM.homingStep : Infinity;
    // Presa fijada: solo se busca otra cuando la atraviesa, muere o se queda atrás.
    let prey: Enemy | null = null;
    while (left > 1) {
      const len = Math.min(step, left);
      const before = heading;
      if (homing > 0) {
        if (prey !== null && !this.isPrey(prey, x, y, heading, crossed)) prey = null;
        prey ??= this.findPrey(x, y, heading, crossed);
        if (prey !== null) {
          const maxTurn = Math.min(BEAM.homingMaxTurn, homing * BEAM.homingTurn * len);
          heading = this.turnToward(x, y, heading, prey, maxTurn);
        }
      }
      const dx = Math.cos(heading);
      const dy = Math.sin(heading);
      const free = wallPierce > 0 ? len : grid.raycast(x, y, heading, len);
      const seg = { x, y, toX: x + dx * free, toY: y + dy * free, bounce };
      // Los pasos que siguen recto se juntan en un solo tramo.
      const last = segments[segments.length - 1];
      const straight = last !== undefined && heading === before && last.bounce === bounce;
      if (straight && last.toX === x && last.toY === y) {
        last.toX = seg.toX;
        last.toY = seg.toY;
      } else segments.push(seg);
      for (const enemy of this.enemies)
        if (this.inBeam(enemy, seg, width) !== null) crossed.add(enemy.id);
      // Con fase no hay pared que lo pare, pero no sale de la sala.
      left -= Math.max(free, 4);
      x = seg.toX;
      y = seg.toY;
      if (wallPierce > 0 && (x < 0 || y < 0 || x > grid.width || y > grid.height)) break;
      if (free >= len) continue;
      if (bounce >= bounces) break;
      // Se refleja el eje por el que ha entrado en la pared, como en bounce().
      bounce += 1;
      const backX = x - dx * 4;
      const backY = y - dy * 4;
      const sideways = grid.isOpaqueAt(x, backY);
      const vertical = grid.isOpaqueAt(backX, y);
      let rx = dx;
      let ry = dy;
      if (sideways || !vertical) rx = -rx;
      if (vertical || !sideways) ry = -ry;
      x = backX;
      y = backY;
      heading = Math.atan2(ry, rx);
      // La Bala sabueso: tras rebotar sale hacia el enemigo visible más cercano.
      const seek = bounceSeek > 0 ? this.nearestVisible({ x, y }, crossed) : null;
      if (seek !== null) heading = Math.atan2(seek.y - y, seek.x - x);
    }
    return segments;
  }

  /** Enemigo visible más cercano que el rayo tiene delante y aún no ha atravesado. */
  private findPrey(x: number, y: number, heading: number, skip: ReadonlySet<number>): Enemy | null {
    // Primero por distancia; la línea de visión, que es lo caro, solo hasta dar con uno.
    const ahead = this.enemies
      .filter((enemy) => this.isAhead(enemy, x, y, heading, skip))
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    return ahead.find((enemy) => this.grid.hasLineOfSight({ x, y }, enemy)) ?? null;
  }

  private isAhead(
    enemy: Enemy,
    x: number,
    y: number,
    heading: number,
    skip: ReadonlySet<number>,
  ): boolean {
    if (enemy.hp <= 0 || enemy.allyMs > 0 || enemy.spawnMs > 0 || skip.has(enemy.id)) return false;
    const gap = Math.atan2(enemy.y - y, enemy.x - x) - heading;
    return Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap))) <= Math.PI / 2;
  }

  private isPrey(
    enemy: Enemy,
    x: number,
    y: number,
    heading: number,
    skip: ReadonlySet<number>,
  ): boolean {
    return this.enemies.includes(enemy) && this.isAhead(enemy, x, y, heading, skip);
  }

  /**
   * Gira hasta `maxTurn` hacia la presa. Si está tan cerca que no la alcanzaría girando, va
   * derecho a ella: así no la rodea sin tocarla.
   */
  private turnToward(x: number, y: number, heading: number, prey: Enemy, maxTurn: number): number {
    const toward = Math.atan2(prey.y - y, prey.x - x);
    const gap = Math.atan2(Math.sin(toward - heading), Math.cos(toward - heading));
    const radius = BEAM.homingStep / Math.max(1e-6, maxTurn);
    if (Math.hypot(prey.x - x, prey.y - y) < radius * 2) return toward;
    return heading + Math.min(maxTurn, Math.max(-maxTurn, gap));
  }

  private nearestVisible(from: Point, skip: ReadonlySet<number>): Enemy | null {
    let best: Enemy | null = null;
    let distance = Infinity;
    for (const enemy of this.hostiles) {
      const d = Math.hypot(enemy.x - from.x, enemy.y - from.y);
      if (enemy.spawnMs > 0 || skip.has(enemy.id) || d >= distance) continue;
      if (!this.grid.hasLineOfSight(from, enemy)) continue;
      best = enemy;
      distance = d;
    }
    return best;
  }

  /** Golpea una vez a cada enemigo que toca el rayo entero y aplica los efectos de impacto. */
  private beamStrike(
    path: readonly BeamSegment[],
    width: number,
    damage: number,
    knockback: number,
    speed: number,
    startTravelled: number,
  ): number {
    const hit = new Set<number>();
    const { growth, bounceDamage, splitShot } = this.run.stats;
    let travelled = startTravelled;
    path.forEach((seg) => {
      const length = Math.hypot(seg.toX - seg.x, seg.toY - seg.y);
      const angle = Math.atan2(seg.toY - seg.y, seg.toX - seg.x);
      const bounced = (1 + bounceDamage) ** seg.bounce;
      for (const enemy of [...this.enemies]) {
        if (hit.has(enemy.id) || enemy.hp <= 0 || enemy.spawnMs > 0 || enemy.allyMs > 0) continue;
        const along = this.inBeam(enemy, seg, width);
        if (along === null) continue;
        hit.add(enemy.id);
        // El Acelerador: gana daño como lo ganaría una bala en ese recorrido.
        const flightMs = ((travelled + along) / Math.max(1, speed)) * 1000;
        const grown = growth > 0 ? 1 + (growth * flightMs) / 4000 : 1;
        const base = damage * bounced * grown;
        const intact = enemy.hp >= enemy.maxHp && enemy.shield >= enemy.maxShield;
        const bonus = intact ? 1 + this.run.stats.firstStrike : 1;
        this.damageEnemy(enemy, base * bonus, angle, knockback, false);
        this.onImpact(enemy, base, angle);
        if (splitShot > 0) this.shardsFrom(enemy, angle, base);
      }
      travelled += length;
    });
    return travelled;
  }

  /** Distancia a lo largo del tramo a la que el rayo toca al enemigo, o `null` si no lo toca. */
  private inBeam(enemy: Enemy, seg: BeamSegment, width: number): number | null {
    const length = Math.hypot(seg.toX - seg.x, seg.toY - seg.y);
    const angle = Math.atan2(seg.toY - seg.y, seg.toX - seg.x);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const along = (enemy.x - seg.x) * dx + (enemy.y - seg.y) * dy;
    const across = Math.abs((enemy.y - seg.y) * dx - (enemy.x - seg.x) * dy);
    const size = ENEMIES[enemy.kind].radius;
    return along < 0 || along > length + size || across > width / 2 + size ? null : along;
  }

  /** Esquirlas de la Bala fragmentaria saliendo de un enemigo alcanzado por el rayo. */
  private shardsFrom(enemy: Enemy, angle: number, damage: number): void {
    const speed = PERK.splitSpeed;
    for (const side of [-1, 1]) {
      const turned = angle + (side * Math.PI) / 2;
      this.addBullet({
        x: enemy.x,
        y: enemy.y,
        fromX: enemy.x,
        fromY: enemy.y,
        vx: Math.cos(turned) * speed,
        vy: Math.sin(turned) * speed,
        radius: 2,
        damage: damage * PERK.splitDamage,
        knockback: 0,
        lifeMs: PERK.splitMs,
        turnAt: 0,
        friendly: true,
        crit: false,
        color: WEAPONS[this.run.weapon.id].color,
        pierce: 0,
        hit: [enemy.id],
        bounces: 0,
        homing: 0,
        ghost: false,
        hook: 0,
        shell: false,
        wave: 0,
        pet: true,
      });
    }
  }

  /** Daña a todo lo que toca una franja recta (rayos). */
  lineHit(
    x: number,
    y: number,
    angle: number,
    length: number,
    width: number,
    damage: number,
    knockback: number,
    shot = false,
  ): void {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (const enemy of [...this.enemies]) {
      if (enemy.hp <= 0 || enemy.spawnMs > 0 || enemy.allyMs > 0) continue;
      const along = (enemy.x - x) * dx + (enemy.y - y) * dy;
      const across = Math.abs((enemy.y - y) * dx - (enemy.x - x) * dy);
      const size = ENEMIES[enemy.kind].radius;
      if (along < 0 || along > length + size || across > width / 2 + size) continue;
      const intact = enemy.hp >= enemy.maxHp && enemy.shield >= enemy.maxShield;
      const bonus = shot && intact ? 1 + this.run.stats.firstStrike : 1;
      this.damageEnemy(enemy, damage * bonus, angle, knockback, false);
      if (shot) this.onImpact(enemy, damage, angle);
    }
  }

  private tryDash(mx: number, my: number): void {
    const { player, run } = this;
    if (player.dashMs > 0 || player.leapMs > 0 || player.dashCharges < 1) return;
    if (this.rule?.noDash) {
      this.events.push({ type: 'denied', text: 'SIN DASH EN ESTA SALA' });
      return;
    }
    if (run.heat.locked) {
      this.events.push({ type: 'denied', text: 'SOBRECALENTADO' });
      return;
    }
    const moving = mx !== 0 || my !== 0;
    player.dashX = moving ? mx : Math.cos(player.aim);
    player.dashY = moving ? my : Math.sin(player.aim);
    player.dashMs = PLAYER.dashMs;
    player.pullMs = 0;
    player.dashCharges -= 1;
    player.dashCount += 1;
    this.events.push({ type: 'dash', x: player.x, y: player.y });
    if (run.stats.dashMine > 0) dropMine(this);
    if (run.stats.dashRing > 0) this.burst(player, PERK.ring, run.stats.dashRing, 0xc05cff);
    if (run.stats.dashRam > 0) run.ram.update(run.stats.dashRam, run.stats.ram);
    this.addHeat(HEAT.dash);
  }

  private dashEffects(): void {
    const { player, run } = this;
    if (run.stats.reflex > 0) this.checkReflex();
    if (run.stats.dashEmp > 0) {
      const last = this.trails[this.trails.length - 1];
      if (last === undefined || Math.hypot(last.x - player.x, last.y - player.y) > 12) {
        this.trails.push({ x: player.x, y: player.y, ms: IMPLANT_VALUES.empTrailMs });
      }
    }
    if (run.stats.dashDamage <= 0) return;
    for (const enemy of [...this.enemies]) {
      if (enemy.allyMs > 0 || enemy.spawnMs > 0 || enemy.lastDash === player.dashCount) continue;
      const reach = ENEMIES[enemy.kind].radius + PLAYER.radius + 5;
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) > reach) continue;
      enemy.lastDash = player.dashCount;
      const angle = Math.atan2(player.dashY, player.dashX);
      const damage = run.stats.dashDamage * run.fury;
      this.damageEnemy(enemy, damage, angle, IMPLANT_VALUES.ramKnockback, false);
    }
  }

  /** Esquivar un ataque por poco frena el tiempo y devuelve la carga de dash. */
  private checkReflex(): void {
    const { player } = this;
    if (player.reflexDash === player.dashCount) return;
    const near = (p: Point, range: number): boolean =>
      Math.hypot(p.x - player.x, p.y - player.y) < range;
    const dodged =
      this.bullets.some((b) => b.active && !b.friendly && near(b, REFLEX.bulletRange)) ||
      this.enemies.some((e) => e.state === 'charge' && e.allyMs <= 0 && near(e, REFLEX.houndRange));
    if (!dodged) return;
    player.reflexDash = player.dashCount;
    player.slowMs = Math.max(player.slowMs, REFLEX.slowMs);
    player.dashCharges = Math.min(this.run.stats.dashCharges, player.dashCharges + 1);
    this.events.push({ type: 'slow' });
  }

  /** Multiplicador de un ataque: emboscada desde el camuflaje y furia por integridad perdida. */
  attackPower(): number {
    return this.ambush() * this.run.fury;
  }

  private ambush(): number {
    if (this.player.camoMs <= 0) return 1;
    this.endCamo();
    return CAMO.ambushMultiplier + this.run.stats.ambush;
  }

  private endCamo(): void {
    this.player.camoMs = 0;
    this.decoy = null;
    this.events.push({ type: 'camo', on: false });
  }

  cancelHack(): void {
    this.hack = null;
  }

  private fireWeapon(): void {
    const { player, run } = this;
    const carried = run.weapon;
    if (carried.ammo !== null && carried.ammo <= 0) {
      this.events.push({ type: 'empty' });
      run.selectWeapon(0);
      player.fireMs = 200;
      return;
    }
    const def = WEAPONS[carried.id];
    const { power, stats } = run;
    // Bloqueado por sobrecalentamiento, las armas de calor no disparan.
    if (def.heat !== undefined && run.heat.locked) {
      player.fireMs = 200;
      return;
    }
    const damage = this.shotDamage();
    player.fireMs += def.intervalMs / power / this.fireRateNow();
    if (carried.ammo !== null) carried.ammo -= 1;
    const spread = def.spreadDeg * DEG * run.stats.spreadMultiplier;
    const muzzle = this.muzzle(player, player.aim, PLAYER.radius + 5);
    const speed = def.bulletSpeed * stats.bulletSpeed;
    // La que vuelve necesita el doble de vida: la ida y la vuelta.
    const lifeMs = ((def.rangePx * stats.range) / speed) * 1000 * (stats.boomerang > 0 ? 2 : 1);
    const forward = def.pellets + stats.extraPellets;
    this.shots += 1;
    const shelled = stats.shellEvery > 0 && this.shots % stats.shellEvery === 0;
    for (let i = 0; i < forward + stats.backShot; i++) {
      // Las balas añadidas se abren a los lados, una a cada uno.
      const extra = i - def.pellets + 1;
      const back = i >= forward;
      const fan = back || extra <= 0 ? 0 : Math.ceil(extra / 2) * FAN * (extra % 2 === 0 ? -1 : 1);
      const angle =
        player.aim + (back ? Math.PI : 0) + fan + this.rng.float(-spread / 2, spread / 2);
      const crit = this.rng.chance(run.stats.critChance);
      this.addBullet({
        fromX: player.x,
        fromY: player.y,
        x: back ? player.x : muzzle.x,
        y: back ? player.y : muzzle.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 * stats.bulletSize * (shelled && i === 0 ? 2.2 : 1),
        shell: shelled && i === 0,
        wave: stats.wavy > 0 ? 1 : 0,
        damage: damage * (crit ? PLAYER.critMultiplier : 1),
        knockback: def.knockback * stats.knockback,
        lifeMs,
        turnAt: stats.boomerang > 0 ? lifeMs / 2 : 0,
        friendly: true,
        crit,
        color: def.color,
        shot: def.shot,
        pierce: (def.pierce ?? 0) + run.stats.pierce,
        hit: [],
        bounces: (def.bounces ?? 0) + run.stats.bounces,
        homing: run.stats.homing,
        ghost: stats.wallPierce > 0,
        hook: 0,
        fx: {
          poison: stats.poison,
          stunChance: stats.stunChance,
          slowShot: stats.slowShot,
          explodeShot: stats.explodeShot,
        },
      });
    }
    this.events.push({ type: 'shot', ...muzzle, angle: player.aim, weapon: carried.id });
    if (def.heat !== undefined) this.addHeat(def.heat * stats.weaponHeat);
  }

  /** Punta del arma, sin llegar a atravesar una pared. */
  private muzzle(from: Point, angle: number, distance: number): Point {
    const free = Math.max(0, this.grid.raycast(from.x, from.y, angle, distance) - 4);
    const d = Math.min(distance, free);
    return { x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d };
  }

  addBullet(data: Omit<Bullet, 'active'>): void {
    const free = this.bullets.find((b) => !b.active);
    if (free === undefined) this.bullets.push({ ...data, active: true });
    else
      Object.assign(free, { turnAt: 0, pet: false, shell: false, wave: 0 }, data, { active: true });
  }

  addHeat(amount: number): void {
    if (!this.run.heat.add(amount)) return;
    this.run.tally.overheats += 1;
    this.hack = null;
    const { overheatRam, ram } = this.run.stats;
    if (overheatRam > 0) this.run.ram.restore(overheatRam, ram);
    this.events.push({ type: 'overheat' });
    if (this.run.stats.purge > 0) {
      const { x, y } = this.player;
      this.explode(x, y, PURGE.radius, PURGE.damage, PURGE.bossDamage);
      return;
    }
    if (!this.god) this.loseIntegrity(HEAT.overheatDamage);
  }

  private loseIntegrity(amount: number): void {
    const { run } = this;
    // Con el jefe muerto la partida ya está ganada.
    if (this.victoryMs !== null || this.player.frenzyMs > 0) return;
    run.integrity = Math.max(0, run.integrity - amount);
    run.tally.damageTaken += amount;
    if (!run.dead) return;
    if (run.revives < run.stats.revive) {
      run.revives += 1;
      run.integrity = Math.min(run.maxIntegrity, REVIVE.integrity);
      this.player.invulnMs = REVIVE.invulnMs;
      this.events.push({ type: 'notice', text: 'RESTAURADO DESDE LA CÉLULA DE RESPALDO' });
      return;
    }
    this.finished = 'dead';
    this.events.push({ type: 'playerDead' });
  }

  hurtPlayer(amount: number): void {
    const { player } = this;
    if (this.finished !== null || this.victoryMs !== null) return;
    if (player.invulnMs > 0 || player.dashMs > 0 || player.leapMs > 0) return;
    player.invulnMs = PLAYER.hitInvulnMs;
    const { stats, heat } = this.run;
    if (player.frenzyMs > 0) {
      this.events.push({ type: 'absorbed', x: player.x, y: player.y });
      if (stats.frenzyThorns > 0) this.burstThorns();
      return;
    }
    if (player.shield > 0) {
      player.shield -= 1;
      if (stats.shieldBoost > 0) player.boostMs = BOOST_MS;
      this.events.push({ type: 'shield', x: player.x, y: player.y });
      return;
    }
    if (this.hack !== null && HACK.interruptedByDamage && this.run.stats.hackSteady <= 0) {
      this.hack = null;
      this.events.push({ type: 'hackBroken' });
    }
    this.events.push({ type: 'hurt', x: player.x, y: player.y });
    const armor = heat.overclocked ? stats.hotArmor : 1;
    if (!this.god)
      this.loseIntegrity(amount * ENEMY_DAMAGE * armor * (this.rule?.damageTaken ?? 1));
    if (this.finished === null) this.burstThorns();
  }

  private burstThorns(): void {
    const { thorns } = this.run.stats;
    const { x, y } = this.player;
    if (thorns > 0) this.explode(x, y, THORNS_RADIUS, thorns, thorns);
  }

  // --- Calor y RAM -----------------------------------------------------------------------------

  /** Por qué no se puede purgar ahora, o `null` si se puede. */
  ventBlock(): string | null {
    return this.run.heat.value < VENT.minHeat ? `PURGA: FALTA CALOR (${VENT.minHeat})` : null;
  }

  /** Purga (Válvula de purga): cambia todo el calor por una onda que daña y borra balas. */
  vent(power: number): void {
    const { run, player } = this;
    const heat = run.heat.value;
    run.heat.cool(heat);
    const radius = VENT.radius + heat * VENT.radiusPerHeat;
    const damage = (heat / 10) * VENT.damagePer10Heat * run.stats.ventPower * run.fury * power;
    this.eraseBullets(radius);
    this.explode(player.x, player.y, radius, damage, damage);
  }

  /** Por qué no se puede descargar ahora, o `null` si se puede. */
  dischargeBlock(): string | null {
    if (this.rule?.noHack) return 'SIN RED EN ESTA SALA';
    if (this.player.frenzyMs > 0) return 'SIN HACKEO EN FRENESÍ';
    return this.run.ram.charges < 1 ? 'SIN RAM' : null;
  }

  /** Descarga (Descargador de RAM): gasta RAM para borrar las balas cercanas y aturdir. */
  discharge(stunScale: number, damageScale: number): void {
    const { run, player } = this;
    if (!run.ram.spend()) return;
    const { dischargeDamage, dischargeCool } = run.stats;
    const damage = DISCHARGE.damage * damageScale + dischargeDamage;
    this.eraseBullets(DISCHARGE.radius);
    if (dischargeCool > 0) run.heat.cool(dischargeCool);
    this.events.push({
      type: 'explosion',
      x: player.x,
      y: player.y,
      radius: DISCHARGE.radius,
      friendly: true,
    });
    for (const enemy of [...this.hostiles]) {
      if (enemy.spawnMs > 0) continue;
      const reach = DISCHARGE.radius + ENEMIES[enemy.kind].radius;
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) > reach) continue;
      // Si se está recuperando de una embestida, aturdirlo le cerraría el punto débil.
      const open = ENEMIES[enemy.kind].exposed !== undefined && enemy.state === 'recover';
      if (ENEMIES[enemy.kind].boss !== true && !open)
        this.stun(enemy, DISCHARGE.stunMs * stunScale);
      if (damage > 0) this.damageEnemy(enemy, damage, 0, 0, false);
    }
  }

  private eraseBullets(radius: number): void {
    const { x, y } = this.player;
    for (const bullet of this.bullets) {
      if (!bullet.active || bullet.friendly) continue;
      if (Math.hypot(bullet.x - x, bullet.y - y) > radius) continue;
      bullet.active = false;
      this.events.push({ type: 'blocked', x: bullet.x, y: bullet.y });
    }
  }

  // --- Hackeo ----------------------------------------------------------------------------------

  private updateHack(dt: number, input: WorldInput): void {
    const { run } = this;
    if (input.hack && this.hack === null) {
      const target = this.hackTargetAt(input.aimX, input.aimY);
      if (this.rule?.noHack) this.events.push({ type: 'denied', text: 'SIN RED EN ESTA SALA' });
      else if (run.heat.locked) this.events.push({ type: 'denied', text: 'SOBRECALENTADO' });
      else if (this.player.frenzyMs > 0) {
        this.events.push({ type: 'denied', text: 'SIN HACKEO EN FRENESÍ' });
      } else if (target === null) this.events.push({ type: 'denied', text: 'SIN OBJETIVO' });
      else if (run.ram.charges < 1) this.events.push({ type: 'denied', text: 'SIN RAM' });
      else {
        this.hack = { target, ms: 0 };
        this.events.push({ type: 'hackStart' });
      }
    }
    if (this.hack === null) return;
    const { target } = this.hack;
    if (target.type === 'enemy' && !this.enemies.includes(target.enemy)) {
      this.hack = null;
      return;
    }
    this.hack.ms += dt;
    if (this.hack.ms < HACK.castMs * run.stats.hackTime) return;
    this.hack = null;
    // La RAM puede haberse gastado en una descarga mientras tanto.
    if (!run.ram.spend()) {
      this.events.push({ type: 'denied', text: 'SIN RAM' });
      return;
    }
    run.tally.hacks += 1;
    this.applyHack(target, { x: this.player.x, y: this.player.y });
    if (run.stats.hackShock > 0) hackShock(this);
    if (run.stats.hackSlow > 0) {
      this.player.slowMs = Math.max(this.player.slowMs, run.stats.hackSlow);
      this.events.push({ type: 'slow' });
    }
    if (run.stats.hackCool > 0) run.heat.cool(run.stats.hackCool);
    else this.addHeat(this.hackHeat(target));
  }

  private hackHeat(target: HackTarget): number {
    if (target.type !== 'enemy') return HACK.heat[target.type] ?? 0;
    const { kind } = target.enemy;
    if (ENEMIES[kind].boss === true) return 0;
    // Los que solo se hackean con el Virus de psicosis no tienen calor propio.
    return HACK.heat[kind] ?? PSYCHOSIS.guardHeat;
  }

  private applyHack(target: HackTarget, from: Point): void {
    if (target.type === 'camera') {
      this.linkEvent(target, from);
      if (this.camera !== null) this.camera.active = false;
      this.reinforcementMs = null;
      this.events.push({ type: 'notice', text: 'CÁMARA ANULADA: SIN REFUERZOS' });
      return;
    }
    if (target.type === 'door') {
      this.linkEvent(target, from);
      this.openSecret();
      return;
    }
    // El Gusano encadena el hackeo con el objetivo más cercano.
    const done = new Set<Enemy>();
    let enemy: Enemy | undefined = target.enemy;
    let origin = from;
    for (let jump = 0; jump <= this.run.stats.hackChain && enemy !== undefined; jump++) {
      const position: Point = { x: enemy.x, y: enemy.y };
      done.add(enemy);
      const next: Enemy | undefined = this.enemies
        .filter((e) => !done.has(e) && this.isHackable(e))
        .map((e) => ({ e, d: Math.hypot(e.x - position.x, e.y - position.y) }))
        .filter(({ d }) => d <= HACK.chainRange)
        .sort((a, b) => a.d - b.d)[0]?.e;
      this.linkEvent(position, origin);
      this.hackEnemy(enemy);
      origin = position;
      enemy = next;
    }
  }

  private linkEvent(to: Point, from: Point): void {
    this.events.push({ type: 'hackDone', x: to.x, y: to.y, fromX: from.x, fromY: from.y });
  }

  private hackEnemy(enemy: Enemy): void {
    // Puede haber muerto por la explosión del salto anterior.
    if (enemy.hp <= 0) return;
    this.breakShield(enemy);
    enemy.exposedMs = EXPOSED.ms;
    const { hack } = ENEMIES[enemy.kind];
    if (this.run.stats.psychosis > 0 && (hack === 'stun' || hack === null)) {
      enemy.allyMs = enemy.allyTotalMs = PSYCHOSIS.ms * this.run.stats.allyTime;
      enemy.path = [];
      enemy.cooldownMs = 0;
      this.setState(enemy, 'move');
      return;
    }
    switch (hack) {
      case 'ally':
        enemy.allyMs = enemy.allyTotalMs = HACK.allyMs * this.run.stats.allyTime;
        this.setState(enemy, 'move');
        break;
      case 'stun':
        this.stun(enemy, HACK.stunMs);
        break;
      case 'explode':
        this.kill(enemy);
        this.explode(
          enemy.x,
          enemy.y,
          HACK.explosionRadius,
          HACK.explosionDamage,
          HACK.explosionBossDamage,
        );
        break;
      case null:
        break;
    }
  }

  explode(x: number, y: number, radius: number, damage: number, bossDamage: number): void {
    this.events.push({ type: 'explosion', x, y, radius, friendly: true });
    for (const enemy of [...this.enemies]) {
      if (enemy.allyMs > 0 || enemy.spawnMs > 0) continue;
      const distance = Math.hypot(enemy.x - x, enemy.y - y);
      if (distance > radius + ENEMIES[enemy.kind].radius) continue;
      const amount = ENEMIES[enemy.kind].boss === true ? bossDamage : damage;
      this.damageEnemy(enemy, amount, Math.atan2(enemy.y - y, enemy.x - x), 200, false);
    }
  }

  private openSecret(): void {
    const { sealedDoor, room } = this;
    if (sealedDoor === null) return;
    this.grid.open(sealedDoor.x, sealedDoor.y);
    this.sealedDoor = null;
    const at = room.secret ?? sealedDoor;
    this.drop('fragment', RUN.secretFragments, at);
    for (let i = 0; i < 5; i++) this.drop('credit', RUN.secretCredits / 5, at);
    this.drop('heal', 1, at);
    this.events.push({ type: 'secret' }, { type: 'notice', text: 'SALA SECRETA ABIERTA' });
  }

  // --- Enemigos --------------------------------------------------------------------------------

  /** El cobrador de la deuda y el eco, cuando toca, se suman a la primera oleada. */
  private spawnVisitors(): void {
    const { run } = this;
    const { node, setup } = run;
    if (node.kind !== 'combat' && node.kind !== 'elite') return;
    const far = [...this.room.spawns].sort(
      (a, b) =>
        Math.hypot(b.x - this.player.x, b.y - this.player.y) -
        Math.hypot(a.x - this.player.x, a.y - this.player.y),
    );
    if (
      run.owed >= DEBT.collectorFrom &&
      node.local >= DEBT.collectorRoom &&
      !run.collected.has(node.sector)
    ) {
      run.collected.add(node.sector);
      const enemy = this.spawn(COLLECTORS[node.sector] ?? 'heavy', far[0] ?? this.room.player);
      enemy.collector = true;
      enemy.hp = enemy.maxHp = enemy.maxHp * DEBT.collectorHp;
      this.events.push({ type: 'notice', text: 'UN COBRADOR DE HALCYON', danger: true });
    }
    const { echo } = setup;
    if (echo === null || run.echoSeen) return;
    if (node.sector !== echo.sector || node.local < echo.local) return;
    run.echoSeen = true;
    // Minijefe con la build con la que moriste: más vida y más balas cuanto más llevabas.
    const kit = echoKit(echo);
    const enemy = this.spawn(ECHO_BODIES[node.sector] ?? 'guard', far[1] ?? this.room.player);
    enemy.echo = echo.hero;
    enemy.miniboss = true;
    enemy.volley = kit.volley;
    enemy.hp = enemy.maxHp = enemy.maxHp * kit.hp;
    this.events.push({ type: 'notice', text: 'TU ECO TE ESPERA', danger: true });
  }

  /**
   * Lo que suelta el eco: una elección entre objetos de esa partida o, si no queda ninguno que
   * sirva, uno de sus implantes.
   */
  private dropEcho(at: Point): void {
    const { run } = this;
    const echo = run.setup.echo;
    if (echo === null) return;
    const loot = echoLoot(echo, run);
    const offers: Offer[] =
      loot.type === 'relic'
        ? this.relicRng
            .shuffle(loot.ids)
            .slice(0, ECHO.choices)
            .map((id) => ({ type: 'relic', id }))
        : loot.ids.length > 0
          ? [{ type: 'implant', id: this.relicRng.pick(loot.ids) }]
          : [];
    const gap = 40;
    offers.forEach((offer, i) => {
      const x = at.x + (i - (offers.length - 1) / 2) * gap;
      this.pedestals.push({ ...this.openSpot(x, at.y, true), offer, price: 0, group: 'echo' });
    });
    this.events.push({ type: 'echoDown' });
  }

  private spawnWave(kinds: readonly EnemyKind[]): void {
    const far = this.room.spawns.filter(
      (p) => Math.hypot(p.x - this.player.x, p.y - this.player.y) > 130,
    );
    const ground = this.rng.shuffle(far.length > 0 ? far : this.room.spawns);
    const turrets = this.rng.shuffle(this.room.turrets);
    let used = 0;
    for (const kind of kinds) {
      const variant = rollVariant(this.variantRng, kind, this.run.node);
      if (ENEMIES[kind].fixed === true) {
        const spot = turrets.pop();
        if (spot !== undefined) this.spawn(kind, spot, false, variant, true);
        continue;
      }
      // Si hay más enemigos que puntos, comparten punto: la separación los aparta.
      const base = ground[used % ground.length] as Point;
      const offset = used < ground.length ? 0 : 1;
      this.spawn(kind, { x: base.x + offset, y: base.y + offset }, false, variant, true);
      used += 1;
    }
  }

  /** `fromWave`: sale en una oleada de la sala (en las élite, aguanta más). */
  spawn(
    kind: EnemyKind,
    at: Point,
    escort = false,
    variant: VariantId | null = null,
    fromWave = false,
  ): Enemy {
    const def = ENEMIES[kind];
    const traits = variant === null ? null : VARIANTS[variant];
    // Cada nivel los hace más duros, porque se llega con más implantes; al jefe no le afecta.
    // En las élite todos aguantan más, y el primero del tipo de élite es el minijefe (solo uno
    // por sala, aunque luego lleguen refuerzos).
    const elite = fromWave && this.run.node.kind === 'elite';
    const leader =
      elite && !this.minibossSpawned && kind === sectorOf(this.run.node).elite && !def.fixed;
    if (leader) this.minibossSpawned = true;
    const hardy = elite ? ELITE.hp * (leader ? ELITE.leaderHp : 1) : 1;
    const base = hpIn(kind, this.run.node.sector) * hardy;
    const hp = base * (traits?.hp ?? 1);
    const shield = base * (traits?.shield ?? 0);
    const enemy: Enemy = {
      id: this.nextId++,
      kind,
      variant,
      shield,
      maxShield: shield,
      x: at.x,
      y: at.y,
      hp,
      maxHp: hp,
      angle: Math.PI / 2,
      state: 'move',
      t: 0,
      spawnMs: def.boss === true ? 1800 : TACTICS.spawnMs + this.rng.float(0, 350),
      stunMs: 0,
      allyMs: 0,
      allyTotalMs: 1,
      exposedMs: 0,
      hurtMs: 0,
      knockX: 0,
      knockY: 0,
      cooldownMs: this.rng.float(300, 1100),
      shots: 0,
      side: this.rng.chance(0.5) ? 1 : -1,
      orbit: this.rng.float(0, Math.PI * 2),
      path: [],
      visible: true,
      escort,
      phaseTwo: false,
      pattern: 0,
      summonMs: 0,
      lastDash: 0,
      thrownMs: 0,
      thrownAngle: 0,
      poisonMs: 0,
      poisonTickMs: 0,
      poisonDps: 0,
      slowMs: 0,
      collector: false,
      miniboss: leader,
      echo: null,
      volley: 1,
    };
    const { welcome } = this.run.stats;
    if (welcome > 0 && !escort) enemy.hp = enemy.maxHp = Math.max(1, enemy.hp - welcome);
    this.enemies.push(enemy);
    return enemy;
  }

  private updateEnemy(enemy: Enemy, dt: number): void {
    if (enemy.poisonMs > 0 && enemy.spawnMs <= 0) {
      enemy.poisonMs -= dt;
      enemy.poisonTickMs += dt;
      if (enemy.poisonTickMs >= POISON.tickMs) {
        enemy.poisonTickMs -= POISON.tickMs;
        const damage = (enemy.poisonDps * POISON.tickMs) / 1000;
        if (damage > 0) this.damageEnemy(enemy, damage, 0, 0, false);
        if (enemy.hp <= 0) return;
      }
    }
    if (enemy.hp <= 0) return;
    enemy.hurtMs = Math.max(0, enemy.hurtMs - dt);
    if (enemy.spawnMs > 0) {
      enemy.spawnMs -= dt;
      return;
    }
    const def = ENEMIES[enemy.kind];
    const seconds = dt / 1000;
    if (enemy.knockX !== 0 || enemy.knockY !== 0) {
      this.shift(enemy, enemy.knockX * seconds, enemy.knockY * seconds);
      const decay = Math.exp(-dt / 90);
      enemy.knockX *= decay;
      enemy.knockY *= decay;
      if (Math.hypot(enemy.knockX, enemy.knockY) < 4) enemy.knockX = enemy.knockY = 0;
    }
    if (updateThrown(this, enemy, dt)) return;
    if (enemy.allyMs > 0) {
      enemy.allyMs = Math.max(0, enemy.allyMs - dt);
      if (enemy.allyMs === 0) this.setState(enemy, 'move');
    }
    if (def.flying) {
      for (const trail of this.trails) {
        if (Math.hypot(trail.x - enemy.x, trail.y - enemy.y) > IMPLANT_VALUES.empRadius) continue;
        this.stun(enemy, IMPLANT_VALUES.empStunMs);
      }
    }
    if (enemy.stunMs > 0) {
      enemy.stunMs = Math.max(0, enemy.stunMs - dt);
      return;
    }
    const pace = enemy.variant === null ? 1 : VARIANTS[enemy.variant].pace;
    let speed = pace * (this.rule?.enemySpeed ?? 1);
    if (enemy.slowMs > 0) {
      enemy.slowMs -= dt;
      speed *= PERK.slowPace;
    }
    // Ni el más rápido avisa con menos tiempo del que pide el diseño.
    if (enemy.state === 'aim' || enemy.state === 'sweepAim' || enemy.state === 'windup') {
      speed = Math.min(speed, Math.max(1, def.telegraphMs / MIN_TELEGRAPH_MS));
    }
    const own = dt * speed;
    enemy.t += own;
    enemy.cooldownMs = Math.max(0, enemy.cooldownMs - own);
    BEHAVIORS[enemy.kind](this, enemy, own);
  }

  setState(enemy: Enemy, state: Enemy['state']): void {
    enemy.state = state;
    enemy.t = 0;
    enemy.shots = 0;
  }

  stun(enemy: Enemy, ms: number): void {
    enemy.stunMs = Math.max(enemy.stunMs, ms);
    this.setState(enemy, 'move');
    enemy.path = [];
  }

  /** Desplaza a un enemigo respetando las paredes, salvo que vuele. Devuelve `true` si choca. */
  shift(enemy: Enemy, dx: number, dy: number): boolean {
    const def = ENEMIES[enemy.kind];
    if (!def.flying) return this.grid.move(enemy, def.radius, dx, dy);
    const margin = CELL + def.radius;
    enemy.x = Math.min(this.grid.width - margin, Math.max(margin, enemy.x + dx));
    enemy.y = Math.min(this.grid.height - margin, Math.max(margin, enemy.y + dy));
    return false;
  }

  /** Avanza hacia un punto, rodeando obstáculos si hace falta. Devuelve la distancia restante. */
  walk(enemy: Enemy, target: Point, speed: number, dt: number): number {
    const { radius } = ENEMIES[enemy.kind];
    const direct = this.grid.hasClearPath(enemy, target, radius);
    const goal = direct ? target : (this.grid.nextStep(enemy, target) ?? target);
    const dx = goal.x - enemy.x;
    const dy = goal.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0.5) {
      const amount = Math.min(distance, (speed * dt) / 1000);
      this.shift(enemy, (dx / distance) * amount, (dy / distance) * amount);
    }
    return Math.hypot(target.x - enemy.x, target.y - enemy.y);
  }

  /**
   * Bala de un enemigo. `speed` cambia la de su ficha; `hook` la convierte en arpón y `lifeMs`
   * limita hasta dónde llega.
   */
  enemyFire(
    enemy: Enemy,
    angle: number,
    options: { speed?: number; hook?: boolean; lifeMs?: number | undefined } = {},
  ): void {
    // Con varias balas por disparo (el eco) salen en abanico.
    for (let i = 0; i < enemy.volley; i++) {
      this.enemyBullet(enemy, angle + (i - (enemy.volley - 1) / 2) * ECHO.spread, options);
    }
  }

  private enemyBullet(
    enemy: Enemy,
    angle: number,
    options: { speed?: number; hook?: boolean; lifeMs?: number | undefined },
  ): void {
    const def = ENEMIES[enemy.kind];
    const friendly = enemy.allyMs > 0;
    const muzzle = this.muzzle(enemy, angle, def.radius + 4);
    const speed = options.speed ?? def.bulletSpeed;
    this.addBullet({
      fromX: enemy.x,
      fromY: enemy.y,
      x: muzzle.x,
      y: muzzle.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: friendly ? 3 : 4,
      damage: friendly ? (TURRETS[enemy.kind]?.allyDamage ?? ALLY_SHOT_DAMAGE) : def.damage,
      knockback: 30,
      lifeMs: options.lifeMs ?? ENEMY_BULLET_MS,
      friendly,
      crit: false,
      color: friendly ? 0x5dffb0 : 0xff4d6d,
      pierce: 0,
      hit: [],
      bounces: 0,
      homing: 0,
      ghost: false,
      hook: options.hook === true && !friendly ? enemy.id : 0,
    });
    this.events.push({ type: 'enemyShot', ...muzzle });
  }

  /** Algo que caerá en (x, y) tras `delayMs`; por defecto, un misil del jefe del edificio. */
  addMissile(
    x: number,
    y: number,
    delayMs: number,
    options: Partial<Pick<Missile, 'radius' | 'damage' | 'effect' | 'friendly'>> = {},
  ): void {
    this.missiles.push({
      x: Math.min(this.grid.width - CELL, Math.max(CELL, x)),
      y: Math.min(this.grid.height - CELL, Math.max(CELL, y)),
      t: 0,
      delayMs,
      radius: options.radius ?? TACTICS.boss.missileRadius,
      damage: options.damage ?? TACTICS.boss.missileDamage,
      effect: options.effect ?? 'blast',
      volatile: false,
      friendly: options.friendly ?? false,
    });
  }

  /** Arpón clavado: el jugador sale despedido hacia quien lo ha lanzado. */
  private pullPlayer(from: number): void {
    const source = this.enemies.find((e) => e.id === from);
    const { player } = this;
    if (source === undefined || player.dashMs > 0 || player.leapMs > 0) return;
    const dx = source.x - player.x;
    const dy = source.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    const reach = ENEMIES[source.kind].radius + PLAYER.radius + 6;
    player.pullMs = Math.min(HOOK.pullMs, ((distance - reach) / HOOK.pullSpeed) * 1000);
    player.pullX = dx / distance;
    player.pullY = dy / distance;
    const event = { x: player.x, y: player.y, fromX: source.x, fromY: source.y };
    this.events.push({ type: 'hooked', ...event });
  }

  inHazard(hazard: Hazard, at: Point): boolean {
    return Math.hypot(hazard.x - at.x, hazard.y - at.y) < hazard.radius;
  }

  damageEnemy(enemy: Enemy, amount: number, angle: number, knockback: number, crit: boolean): void {
    if (enemy.hp <= 0) return;
    const def = ENEMIES[enemy.kind];
    // El gigante, tras estamparse contra una pared, queda expuesto un momento.
    const exposed = def.exposed !== undefined && enemy.state === 'recover' && enemy.shots > 0;
    const hacked = enemy.exposedMs > 0 ? 1 + EXPOSED.bonus + this.run.stats.exploit : 1;
    const damage =
      amount * (this.rule?.damageDealt ?? 1) * (exposed ? (def.exposed ?? 1) : 1) * hacked;
    const intact = enemy.hp >= enemy.maxHp && enemy.shield >= enemy.maxShield;
    const absorbed = Math.min(enemy.shield, damage);
    enemy.shield -= absorbed;
    if (absorbed > 0 && enemy.shield <= 0) {
      this.events.push({ type: 'shieldBreak', x: enemy.x, y: enemy.y });
    }
    enemy.hp -= damage - absorbed;
    if (intact && enemy.hp <= 0 && this.run.stats.oneShotHeal > 0 && !enemy.escort) {
      this.run.heal(this.run.stats.oneShotHeal);
    }
    enemy.hurtMs = 90;
    enemy.knockX += Math.cos(angle) * knockback * def.knockbackFactor;
    enemy.knockY += Math.sin(angle) * knockback * def.knockbackFactor;
    this.events.push({ type: 'hit', x: enemy.x, y: enemy.y, damage, crit });
    if (enemy.hp <= 0) this.kill(enemy);
  }

  private breakShield(enemy: Enemy): void {
    if (enemy.shield <= 0) return;
    enemy.shield = 0;
    this.events.push({ type: 'shieldBreak', x: enemy.x, y: enemy.y });
  }

  /** `quiet`: se retira sin dejar su carga explosiva. */
  private kill(enemy: Enemy, quiet = false): void {
    const index = this.enemies.indexOf(enemy);
    if (index < 0) return;
    enemy.hp = 0;
    this.enemies.splice(index, 1);
    const def = ENEMIES[enemy.kind];
    // Los esbirros no cuentan: los jefes los reponen y las misiones se cultivarían.
    if (!enemy.escort) this.run.tally.kills += 1;
    if (this.run.stats.killBoost > 1) this.player.boostMs = BOOST_MS;
    if (this.player.frenzyMs > 0 && !enemy.escort) this.run.heal(FRENZY.healPerKill);
    this.events.push({ type: 'kill', x: enemy.x, y: enemy.y, kind: enemy.kind, defeated: !quiet });
    // Los drones del jefe no sueltan nada: si no, se podrían cultivar créditos.
    if (enemy.escort) return;
    if (enemy.echo !== null && !quiet) this.dropEcho(enemy);
    if (enemy.collector && !quiet) {
      for (let left = DEBT.collectorCredits; left > 0; left -= 10) this.drop('credit', 10, enemy);
    }
    this.drawBlood();
    this.drawLeech();
    const { spines, scrapShield } = this.run.stats;
    if (!quiet && spines > 0) this.burst(enemy, PERK.spines, spines, 0xff3b5c);
    if (scrapShield > 0) this.run.scrap = Math.min(scrapShield, this.run.scrap + 1);
    const { killRam, killCool, blastChance, killBlast, ram } = this.run.stats;
    if (killRam > 0) this.run.ram.update(killRam, ram);
    if (killCool > 0) this.run.heat.cool(killCool);
    if (!quiet && blastChance > 0 && this.relicRng.chance(blastChance)) {
      this.explode(enemy.x, enemy.y, BLAST_RADIUS, killBlast, killBlast);
    }
    if (enemy.variant !== null && VARIANTS[enemy.variant].volatile && !quiet) {
      const { x, y } = enemy;
      this.missiles.push({
        x,
        y,
        t: 0,
        delayMs: VOLATILE.delayMs,
        radius: VOLATILE.radius,
        damage: VOLATILE.playerDamage,
        effect: 'blast',
        volatile: true,
        friendly: false,
      });
      this.events.push({ type: 'telegraph', x, y });
    }
    const full = def.credits + (enemy.variant === null ? 0 : VARIANT_ODDS.extraCredits);
    const credits = Math.max(1, Math.round(full * RUN.killCreditShare));
    for (let left = credits; left > 0; left -= 5) this.drop('credit', Math.min(5, left), enemy);
    const luck = 1 + this.run.stats.luck * 0.5;
    if (this.lootRng.chance(RUN.healDropChance * luck)) this.drop('heal', RUN.healDrop, enemy);
    if (
      this.run.weapons.some((w) => w.ammo !== null) &&
      this.lootRng.chance(RUN.ammoDropChance * this.run.stats.ammoDrop * luck)
    ) {
      this.drop('ammo', RUN.ammoDropFraction, enemy);
    }
    if (def.boss !== true) return;
    this.run.fragments += RUN.bossFragments;
    this.run.tally.bosses += 1;
    this.missiles.length = 0;
    this.hazards.length = 0;
    this.player.pullMs = 0;
    for (const bullet of this.bullets) if (!bullet.friendly) bullet.active = false;
    for (const other of [...this.enemies]) this.kill(other);
    this.events.push({ type: 'explosion', x: enemy.x, y: enemy.y, radius: 90, friendly: true });
    // Solo el jefe del último nivel acaba la partida; los demás abren paso al siguiente.
    if (this.run.node.sector >= SECTORS.length - 1) this.victoryMs = RUN.victoryDelayMs;
    else {
      this.run.heal(RUN.bossHeal);
      this.events.push({ type: 'sectorClear' });
    }
  }

  /** Bomba hemática: cada tantas bajas, una cura. */
  private drawLeech(): void {
    const { run } = this;
    if (run.stats.leechKills <= 0) return;
    run.leech += 1;
    if (run.leech < run.stats.leechKills) return;
    run.leech = 0;
    run.heal(BLOOD_HEAL);
    this.events.push({ type: 'pickup', kind: 'heal' });
  }

  private drawBlood(): void {
    const { run } = this;
    if (run.stats.bloodKills <= 0) return;
    run.blood += 1;
    if (run.blood < run.stats.bloodKills) return;
    run.blood = 0;
    run.heal(BLOOD_HEAL);
    this.events.push({ type: 'pickup', kind: 'heal' });
  }

  private separateEnemies(dt: number): void {
    const strength = Math.min(0.5, (0.25 * dt) / 16.7);
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i] as Enemy;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j] as Enemy;
        if (ENEMIES[a.kind].flying !== ENEMIES[b.kind].flying) continue;
        const reach = ENEMIES[a.kind].radius + ENEMIES[b.kind].radius + 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= reach) continue;
        const push = (reach - distance) * strength;
        const nx = distance > 0 ? dx / distance : 1;
        const ny = distance > 0 ? dy / distance : 0;
        if (ENEMIES[a.kind].speed > 0) this.shift(a, -nx * push, -ny * push);
        if (ENEMIES[b.kind].speed > 0) this.shift(b, nx * push, ny * push);
      }
    }
  }

  private updateVisibility(dt: number): void {
    this.visibilityMs -= dt;
    if (this.visibilityMs > 0) return;
    this.visibilityMs = VISIBILITY_MS;
    for (const enemy of this.enemies) {
      enemy.visible =
        ENEMIES[enemy.kind].boss === true || this.grid.hasLineOfSight(this.player, enemy);
    }
  }

  // --- Balas, misiles y objetos ----------------------------------------------------------------

  private updateBullets(dt: number, worldDt: number): void {
    const { player } = this;
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const step = bullet.friendly ? dt : worldDt;
      bullet.lifeMs -= step;
      if (bullet.homing > 0) this.steer(bullet, step);
      if (bullet.friendly && !bullet.pet) this.shapeBullet(bullet, step);
      bullet.x += (bullet.vx * step) / 1000;
      bullet.y += (bullet.vy * step) / 1000;
      const from = { x: bullet.fromX, y: bullet.fromY };
      bullet.fromX = bullet.x;
      bullet.fromY = bullet.y;
      if (bullet.lifeMs <= 0) {
        bullet.active = false;
        continue;
      }
      if (!bullet.friendly) {
        const reach = PLAYER.radius - 1 + bullet.radius;
        if (segmentDistance(player, from, bullet) > reach) {
          this.hitWall(bullet);
          continue;
        }
        // El dash atraviesa las balas sin consumirlas.
        if (player.dashMs > 0 || player.leapMs > 0) {
          this.hitWall(bullet);
          continue;
        }
        bullet.active = false;
        if (bullet.hook > 0) this.pullPlayer(bullet.hook);
        this.hurtPlayer(bullet.damage);
        continue;
      }
      for (const enemy of this.enemies) {
        if (enemy.allyMs > 0 || enemy.spawnMs > 0 || bullet.hit.includes(enemy.id)) continue;
        const reach = ENEMIES[enemy.kind].radius + bullet.radius;
        if (segmentDistance(enemy, from, bullet) > reach) continue;
        bullet.hit.push(enemy.id);
        const angle = Math.atan2(bullet.vy, bullet.vx);
        if (this.blocks(enemy, angle)) {
          bullet.active = false;
          this.events.push({ type: 'blocked', x: bullet.x, y: bullet.y });
          break;
        }
        if (bullet.pierce > 0) bullet.pierce -= 1;
        // Las que aún tienen que volver atraviesan a la ida.
        else if ((bullet.turnAt ?? 0) <= 0) bullet.active = false;
        const intact = enemy.hp >= enemy.maxHp && enemy.shield >= enemy.maxShield;
        const damage = bullet.damage * (intact ? 1 + this.run.stats.firstStrike : 1);
        // Matar puede soltar balas que reutilizan este hueco: los efectos usan una copia.
        const shot = { ...bullet };
        this.damageEnemy(enemy, damage, angle, shot.knockback, shot.crit);
        if (!shot.pet) this.onHit(enemy, shot, angle);
        break;
      }
      this.hitWall(bullet);
    }
  }

  /** Balas que ganan daño en vuelo y balas que vuelven. */
  private shell(at: Point, damage: number): void {
    const blast = damage * PERK.shellDamage;
    this.explode(at.x, at.y, PERK.shellRadius, blast, blast);
  }

  private shapeBullet(bullet: Bullet, dt: number): void {
    if (bullet.wave !== undefined && bullet.wave > 0) {
      bullet.wave += dt;
      const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
      const push = (Math.cos(bullet.wave / 45) * PERK.waveSpeed * dt) / 1000;
      bullet.x -= (bullet.vy / speed) * push;
      bullet.y += (bullet.vx / speed) * push;
    }
    const { growth } = this.run.stats;
    if (growth > 0) bullet.damage *= 1 + (growth * dt) / 4000;
    const turnAt = bullet.turnAt ?? 0;
    if (turnAt <= 0 || bullet.lifeMs > turnAt) return;
    bullet.turnAt = 0;
    bullet.vx = -bullet.vx;
    bullet.vy = -bullet.vy;
    bullet.hit = [];
  }

  /** Efectos de los objetos al acertar con una bala propia. */
  private onHit(enemy: Enemy, bullet: Bullet, angle: number): void {
    this.onImpact(enemy, bullet.damage, angle, bullet.fx);
    this.split(enemy, bullet, angle);
    if (bullet.shell) {
      bullet.shell = false;
      this.shell(enemy, bullet.damage);
    }
  }

  /** Lo que se aplica con cualquier impacto propio, también con el rayo. */
  private onImpact(enemy: Enemy, damage: number, angle: number, carried?: ShotEffects): void {
    const { stats } = this.run;
    const fx = carried ?? stats;
    const alive = enemy.hp > 0;
    if (alive && fx.poison > 0) this.poison(enemy, fx.poison);
    // Hackeo por impacto: sin RAM ni calor.
    if (
      alive &&
      stats.hackShot > 0 &&
      enemy.exposedMs <= 0 &&
      !this.rule?.noHack &&
      this.isHackable(enemy) &&
      this.relicRng.chance(stats.hackShot)
    ) {
      this.run.tally.hacks += 1;
      this.applyHack({ type: 'enemy', enemy }, { x: this.player.x, y: this.player.y });
    }
    if (alive && fx.stunChance > 0 && ENEMIES[enemy.kind].boss !== true) {
      if (this.relicRng.chance(fx.stunChance)) this.stun(enemy, POISON.stunMs);
    }
    if (stats.chain > 0) {
      const next = this.hostiles
        .filter((e) => e !== enemy && e.spawnMs <= 0)
        .map((e) => ({ e, d: Math.hypot(e.x - enemy.x, e.y - enemy.y) }))
        .filter(({ d }) => d <= CHAIN_RANGE)
        .sort((a, b) => a.d - b.d)[0]?.e;
      if (next !== undefined) {
        this.events.push({ type: 'zap', x: enemy.x, y: enemy.y, toX: next.x, toY: next.y });
        this.damageEnemy(next, damage * stats.chain, angle, 0, false);
      }
    }
    if (fx.slowShot > 0 && this.relicRng.chance(fx.slowShot)) enemy.slowMs = PERK.slowMs;
    const weak = enemy.hp > 0 && enemy.hp <= enemy.maxHp * stats.execute;
    if (weak && ENEMIES[enemy.kind].boss !== true) {
      this.damageEnemy(enemy, enemy.hp + enemy.shield, angle, 0, true);
    }
    if (fx.explodeShot > 0 && this.relicRng.chance(fx.explodeShot)) {
      const blast = damage * PERK.hitBlast;
      this.explode(enemy.x, enemy.y, BLAST_RADIUS, blast, blast);
    }
  }

  private poison(enemy: Enemy, dps: number): void {
    enemy.poisonDps = enemy.poisonMs > 0 ? Math.max(enemy.poisonDps, dps) : dps;
    enemy.poisonMs = POISON.ms;
  }

  private split(enemy: Enemy, bullet: Bullet, angle: number): void {
    if (this.run.stats.splitShot <= 0) return;
    // La bala ya está apagada y la primera esquirla puede ocupar su hueco: se copia antes.
    const source = { ...bullet };
    const speed = Math.hypot(source.vx, source.vy);
    for (const side of [-1, 1]) {
      const turned = angle + (side * Math.PI) / 2;
      this.addBullet({
        ...source,
        fromX: source.x,
        fromY: source.y,
        vx: Math.cos(turned) * speed,
        vy: Math.sin(turned) * speed,
        radius: 2,
        damage: source.damage * PERK.splitDamage,
        lifeMs: PERK.splitMs,
        turnAt: 0,
        pierce: 0,
        hit: [enemy.id],
        shell: false,
        wave: 0,
        pet: true,
      });
    }
  }

  /** El escudo de los antidisturbios para lo que le llega de frente, salvo si está aturdido. */
  private blocks(enemy: Enemy, angle: number): boolean {
    const arc = ENEMIES[enemy.kind].frontArcDeg;
    if (arc === undefined || enemy.stunMs > 0 || enemy.thrownMs > 0) return false;
    const gap = angle + Math.PI - enemy.angle;
    return Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap))) <= (arc * DEG) / 2;
  }

  /** Gira la bala hacia el enemigo más cercano que tiene delante. */
  private steer(bullet: Bullet, dt: number): void {
    const heading = Math.atan2(bullet.vy, bullet.vx);
    let turn: number | null = null;
    let best = 180;
    for (const enemy of this.enemies) {
      if (enemy.allyMs > 0 || enemy.spawnMs > 0 || bullet.hit.includes(enemy.id)) continue;
      const distance = Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y);
      if (distance >= best) continue;
      const gap = Math.atan2(enemy.y - bullet.y, enemy.x - bullet.x) - heading;
      const wrapped = Math.atan2(Math.sin(gap), Math.cos(gap));
      if (Math.abs(wrapped) > Math.PI / 2 || !this.grid.hasLineOfSight(bullet, enemy)) continue;
      best = distance;
      turn = wrapped;
    }
    if (turn === null) return;
    const max = (bullet.homing * dt) / 1000;
    const angle = heading + Math.min(max, Math.max(-max, turn));
    const speed = Math.hypot(bullet.vx, bullet.vy);
    bullet.vx = Math.cos(angle) * speed;
    bullet.vy = Math.sin(angle) * speed;
  }

  /** Solo paran las balas las celdas que tapan la vista: el agua y el mostrador no. */
  private hitWall(bullet: Bullet): void {
    if (!bullet.active || !this.grid.isOpaqueAt(bullet.x, bullet.y)) return;
    const { x, y } = bullet;
    if (bullet.ghost && x > 0 && y > 0 && x < this.grid.width && y < this.grid.height) return;
    if (bullet.bounces > 0) {
      this.bounce(bullet);
      return;
    }
    bullet.active = false;
    this.events.push({ type: 'impact', x: bullet.x, y: bullet.y, color: bullet.color });
    if (bullet.shell) this.shell({ x: bullet.x, y: bullet.y }, bullet.damage);
    // Las que estallan siempre lo hacen también contra la pared.
    else if ((bullet.fx?.explodeShot ?? 0) >= 1) {
      const blast = bullet.damage * PERK.hitBlast;
      this.explode(bullet.x, bullet.y, BLAST_RADIUS, blast, blast);
    }
  }

  /** Devuelve la bala a fuera de la pared e invierte el eje por el que ha entrado. */
  private bounce(bullet: Bullet): void {
    bullet.bounces -= 1;
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
    const back = { x: bullet.x, y: bullet.y };
    for (let i = 0; i < 24 && this.grid.isOpaqueAt(back.x, back.y); i++) {
      back.x -= (bullet.vx / speed) * 2;
      back.y -= (bullet.vy / speed) * 2;
    }
    const sideways = this.grid.isOpaqueAt(bullet.x, back.y);
    const vertical = this.grid.isOpaqueAt(back.x, bullet.y);
    if (sideways || !vertical) bullet.vx = -bullet.vx;
    if (vertical || !sideways) bullet.vy = -bullet.vy;
    bullet.x = bullet.fromX = back.x;
    bullet.y = bullet.fromY = back.y;
    bullet.damage *= 1 + this.run.stats.bounceDamage;
    if (this.run.stats.bounceSeek > 0) this.redirect(bullet, speed);
  }

  /** Lanza la bala hacia el enemigo más cercano que tiene a la vista y aún no ha herido. */
  private redirect(bullet: Bullet, speed: number): void {
    const target = this.enemies
      .filter((e) => e.allyMs <= 0 && e.spawnMs <= 0 && !bullet.hit.includes(e.id))
      .map((e) => ({ e, d: Math.hypot(e.x - bullet.x, e.y - bullet.y) }))
      .sort((a, b) => a.d - b.d)
      .find(({ e }) => this.grid.hasLineOfSight(bullet, e))?.e;
    if (target === undefined) return;
    const angle = Math.atan2(target.y - bullet.y, target.x - bullet.x);
    bullet.vx = Math.cos(angle) * speed;
    bullet.vy = Math.sin(angle) * speed;
  }

  private updateMissiles(dt: number): void {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const missile = this.missiles[i];
      // Si uno acaba con el jefe (Placas reactivas), los demás desaparecen a mitad del recorrido.
      if (missile === undefined) continue;
      missile.t += dt;
      if (missile.t < missile.delayMs) continue;
      this.missiles.splice(i, 1);
      this.land(missile);
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hazard = this.hazards[i] as Hazard;
      hazard.ms -= dt;
      if (hazard.ms <= 0) this.hazards.splice(i, 1);
      else if (hazard.kind === 'fire' && !hazard.friendly && this.inHazard(hazard, this.player)) {
        this.hurtPlayer(HAZARDS.fireDamage);
      }
    }
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const trail = this.trails[i] as EmpTrail;
      trail.ms -= dt;
      if (trail.ms <= 0) this.trails.splice(i, 1);
    }
  }

  private land(missile: Missile): void {
    const { x, y, radius, effect } = missile;
    if (effect === 'blast') this.events.push({ type: 'explosion', x, y, radius, friendly: false });
    else {
      const ms = effect === 'net' ? HAZARDS.netMs : HAZARDS.fireMs;
      this.hazards.push({ kind: effect, x, y, radius, ms, friendly: missile.friendly });
      this.events.push({ type: 'impact', x, y, color: effect === 'net' ? 0x9fe8d8 : 0xff7a2b });
    }
    if (missile.friendly) {
      for (const enemy of [...this.enemies]) {
        if (enemy.allyMs > 0 || enemy.spawnMs > 0) continue;
        if (Math.hypot(enemy.x - x, enemy.y - y) > radius + ENEMIES[enemy.kind].radius) continue;
        this.damageEnemy(
          enemy,
          missile.damage * 4,
          Math.atan2(enemy.y - y, enemy.x - x),
          160,
          false,
        );
      }
      return;
    }
    const distance = Math.hypot(this.player.x - x, this.player.y - y);
    if (missile.damage > 0 && distance <= radius + PLAYER.radius / 2)
      this.hurtPlayer(missile.damage);
    if (missile.volatile) this.scorch(x, y);
  }

  /** La carga de un explosivo también hiere a los demás enemigos, aunque hayan cambiado de bando. */
  private scorch(x: number, y: number): void {
    for (const enemy of [...this.enemies]) {
      if (enemy.spawnMs > 0) continue;
      const reach = VOLATILE.radius + ENEMIES[enemy.kind].radius;
      if (Math.hypot(enemy.x - x, enemy.y - y) > reach) continue;
      const angle = Math.atan2(enemy.y - y, enemy.x - x);
      this.damageEnemy(enemy, VOLATILE.enemyDamage, angle, 160, false);
    }
  }

  private drop(kind: PickupKind, amount: number, at: Point): void {
    const angle = this.lootRng.float(0, Math.PI * 2);
    const speed = this.lootRng.float(30, 90);
    this.pickups.push({
      kind,
      amount,
      x: at.x,
      y: at.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      magnet: false,
    });
  }

  private updatePickups(dt: number): void {
    const { player, run } = this;
    const seconds = dt / 1000;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i] as Pickup;
      const dx = player.x - pickup.x;
      const dy = player.y - pickup.y;
      const distance = Math.hypot(dx, dy) || 1;
      // Con la integridad al máximo, la reparación se queda en el suelo.
      const useless = pickup.kind === 'heal' && run.integrity >= run.maxIntegrity;
      if (useless) pickup.magnet = false;
      else if (this.cleared || distance < PLAYER.magnetRadius * run.stats.magnet) {
        pickup.magnet = true;
      }
      if (pickup.magnet) {
        const speed = 260 + Math.max(0, 200 - distance);
        const amount = Math.min(distance, speed * seconds);
        pickup.x += (dx / distance) * amount;
        pickup.y += (dy / distance) * amount;
      } else {
        this.grid.move(pickup, 3, pickup.vx * seconds, pickup.vy * seconds);
        pickup.vx *= Math.exp(-dt / 160);
        pickup.vy *= Math.exp(-dt / 160);
      }
      if (useless || distance > 12) continue;
      this.pickups.splice(i, 1);
      this.collect(pickup);
    }
  }

  private collect({ kind, amount }: Pickup): void {
    const { run } = this;
    if (kind === 'credit') {
      const gained = Math.round(amount * run.stats.creditBonus);
      run.credits += gained;
      run.tally.credits += gained;
    } else if (kind === 'fragment') run.fragments += amount;
    else if (kind === 'heal') run.heal(amount);
    else run.refill(amount);
    this.events.push({ type: 'pickup', kind });
  }

  // --- Progreso de la sala ---------------------------------------------------------------------

  private updateProgress(dt: number): void {
    if (this.victoryMs !== null) {
      this.victoryMs -= dt;
      if (this.victoryMs > 0) return;
      this.finished = 'victory';
      this.events.push({ type: 'victory' });
      return;
    }
    if (this.cleared) {
      this.checkDoors();
      return;
    }
    if (this.reinforcementMs !== null) {
      // Si el jugador ya está hackeando la cámara, los refuerzos esperan al resultado.
      if (this.hack?.target.type === 'camera') return;
      this.reinforcementMs -= dt;
      if (this.reinforcementMs > 0) return;
      this.reinforcementMs = null;
      if (this.camera !== null) this.camera.active = false;
      this.spawnWave(this.waves.reinforcements);
      return;
    }
    if (this.hostiles.length > 0) return;
    // Sin nadie más a quien atacar, los enloquecidos vuelven en sí: hay que acabar con ellos.
    const maddened = this.enemies.filter((e) => ENEMIES[e.kind].hack !== 'ally');
    for (const enemy of maddened) {
      enemy.allyMs = 0;
      this.stun(enemy, PSYCHOSIS.wakeStunMs);
    }
    if (maddened.length > 0) return;
    if (this.camera?.active) {
      this.reinforcementMs = RUN.reinforcementDelayMs;
      this.events.push({ type: 'notice', text: 'LA CÁMARA PIDE REFUERZOS', danger: true });
      return;
    }
    this.clear();
  }

  private clear(): void {
    const { run } = this;
    // Las torretas aliadas se desactivan al terminar el combate.
    for (const ally of [...this.enemies]) this.kill(ally, true);
    for (const bullet of this.bullets) if (!bullet.friendly) bullet.active = false;
    // Con la sala ganada ya no cae ni estalla nada de lo que quedaba pendiente.
    this.missiles.length = 0;
    this.hazards.length = 0;
    this.player.pullMs = 0;
    this.cleared = true;
    run.refill(RUN.clearAmmoFraction);
    if (run.stats.clearHeal > 0) run.heal(run.stats.clearHeal);
    if (run.node.kind === 'elite') this.drop('fragment', RUN.eliteFragments, this.player);
    run.credits += run.stats.clearCredits;
    if (run.pets.includes('moth') && ++run.mothRooms >= PET_LIMITS.healRooms) {
      run.mothRooms = 0;
      run.heal(1);
    }
    if (run.node.reward !== null) {
      const rng = run.rng.stream(`reward_${run.node.id}`);
      const { reward, interference } = run.node;
      // Con interferencia: curas, créditos y fragmentos dobles, y el objeto sale seguro.
      const doubled = interference !== null && reward !== 'implant' && reward !== 'weapon';
      const main = doubled
        ? (doubleOffers(rng, run, reward)[0] ?? [])
        : rewardOffers(rng, run, reward);
      const bonusRng = run.rng.stream(`bonus_${run.node.id}`);
      if (run.node.kind === 'elite') {
        // Las élite premian el doble: una elección de implantes y otra de objetos, de 2 cada una.
        const relics = eliteRelics(bonusRng, run).map((id) => ({
          offer: { type: 'relic', id } as const,
          price: 0,
        }));
        const implants = main.slice(0, REWARD_CHOICES + run.setup.catalog);
        this.placeOffers(implants, true, this.grid.height * 0.36, 'choice');
        this.placeOffers(relics, true, this.grid.height * 0.66, 'relics');
      } else {
        const bonus = bonusOffers(bonusRng, run);
        const starter = reward === 'implant' && run.node.step === 0;
        const choice = rewardChoice(main, bonus, run.setup.catalog, starter);
        this.placeOffers(choice, true, this.grid.height * 0.5);
      }
    }
    this.events.push({ type: 'clear' });
  }

  private placeOffers(
    offers: readonly PricedOffer[],
    exclusive: boolean,
    y: number,
    group = 'choice',
  ): void {
    const gap = offers.length > 3 ? 90 : 96;
    offers.forEach(({ offer, price, loose }, i) => {
      const x = this.grid.width / 2 + (i - (offers.length - 1) / 2) * gap;
      const spot = this.openSpot(x, y, true);
      this.pedestals.push({
        ...spot,
        offer,
        price,
        group: exclusive && loose !== true ? group : null,
      });
    });
  }

  /**
   * Centro de la celda libre y accesible más cercana a un punto; con `avoidPedestals`, además,
   * lejos de los pedestales que ya hay.
   */
  openSpot(x: number, y: number, avoidPedestals = false): Point {
    const distances = this.grid.distancesTo(this.room.player);
    let best: Point = this.room.player;
    let bestDistance = Infinity;
    for (let index = 0; index < distances.length; index++) {
      if ((distances[index] as number) < 0) continue;
      const center = this.grid.center(index);
      const crowded = this.pedestals.some(
        (p) => Math.hypot(p.x - center.x, p.y - center.y) < CELL * 1.5,
      );
      if (avoidPedestals && crowded) continue;
      const distance = Math.hypot(center.x - x, center.y - y);
      if (distance < bestDistance) {
        best = center;
        bestDistance = distance;
      }
    }
    return best;
  }

  private interact(): void {
    const pedestal = this.nearbyPedestal;
    if (pedestal === null) return;
    const blocker = this.run.blocker(pedestal.offer, pedestal.price);
    if (blocker !== null) {
      this.events.push({ type: 'denied', text: blocker.toUpperCase() });
      return;
    }
    const shieldBefore = this.run.stats.roomShield;
    const before = { ...this.run.implants };
    const levels = { ...this.run.levels };
    const synergies = this.run.synergies;
    this.run.take(pedestal.offer, pedestal.price);
    for (const slot of ABILITY_SLOTS) {
      const changed = before[slot] !== this.run.implants[slot];
      if (changed || levels[slot] !== this.run.levels[slot]) this.resetAbility(slot);
    }
    this.player.shield += Math.max(0, this.run.stats.roomShield - shieldBefore);
    this.adoptPets();
    for (let i = this.pedestals.length - 1; i >= 0; i--) {
      const other = this.pedestals[i] as Pedestal;
      const sameGroup = pedestal.group !== null && other.group === pedestal.group;
      if (other === pedestal || sameGroup) this.pedestals.splice(i, 1);
    }
    this.events.push({ type: 'taken' });
    for (const id of this.run.synergies) {
      if (!synergies.includes(id)) this.events.push({ type: 'synergy', id });
    }
  }

  /** Pone junto al jugador las mascotas que aún no están en la sala. */
  adoptPets(): void {
    const missing = this.run.pets.filter((id) => !this.pets.some((p) => p.id === id));
    this.pets.push(...createPets(missing, this.player));
  }

  /** Un implante recién puesto llega con la habilidad lista. */
  resetAbility(slot: AbilitySlot): void {
    this.player.cooldowns[slot] = 0;
    this.player.charges[slot] = chargesOf(this.run, slot);
  }

  private checkDoors(): void {
    const { player } = this;
    const inReach = player.y <= CELL + PLAYER.radius + 4;
    const door = inReach
      ? this.doors.find((d) => Math.abs(d.x - player.x) < CELL * 0.6)
      : undefined;
    if (door === undefined) {
      this.doorsArmed = true;
      return;
    }
    if (!this.doorsArmed || this.chosenExit !== null) return;
    this.chosenExit = door.exit;
    // Lo que quede por el suelo se cobra al salir.
    for (const pickup of this.pickups) this.collect(pickup);
    this.pickups.length = 0;
  }

  // --- Depuración ------------------------------------------------------------------------------

  /** Elimina a todos los enemigos y anula los refuerzos. Solo con ?debug=1 y en tests. */
  debugClear(): void {
    if (this.camera !== null) this.camera.active = false;
    this.reinforcementMs = null;
    for (const enemy of [...this.enemies]) this.kill(enemy);
  }
}
