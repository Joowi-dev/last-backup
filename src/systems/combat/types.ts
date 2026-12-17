import type { TransformId } from '../../data/relics';
import type { HeroId } from '../../data/heroes';
import type { AbilitySlot } from '../../data/abilities';
import type { EnemyKind, ShotShape, WeaponId } from '../../data/balance';
import type { SynergyId } from '../../data/synergies';
import type { VariantId } from '../../data/variants';
import type { Point } from '../rooms/Grid';
import type { Offer } from '../run/RunState';

export type EnemyState =
  | 'move'
  | 'aim'
  | 'fire'
  | 'cover'
  | 'strafe'
  | 'charge'
  | 'recover'
  | 'idle'
  | 'sweepAim'
  | 'sweep'
  | 'missiles'
  /** Aviso de un golpe cuerpo a cuerpo o de un pisotón: un círculo o un arco en el suelo. */
  | 'windup';

export interface Enemy {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly variant: VariantId | null;
  /** Escudo de los blindados: se rompe antes de herirlos. */
  shield: number;
  maxShield: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  /** Hacia dónde apunta, en radianes. */
  angle: number;
  state: EnemyState;
  /** Tiempo en el estado actual. */
  t: number;
  /** Tiempo hasta terminar de aparecer: ni actúa ni recibe daño. */
  spawnMs: number;
  stunMs: number;
  /** Tiempo restante en el bando del jugador. */
  allyMs: number;
  /** Duración total de ese cambio de bando. */
  allyTotalMs: number;
  /** Tiempo que sigue expuesto tras un hackeo. */
  exposedMs: number;
  hurtMs: number;
  knockX: number;
  knockY: number;
  cooldownMs: number;
  shots: number;
  /** Sentido de giro o de desplazamiento lateral. */
  side: 1 | -1;
  orbit: number;
  path: Point[];
  /** El jugador lo ve (o no necesita línea de visión). */
  visible: boolean;
  /** Dron invocado por el jefe: orbita a su alrededor. */
  escort: boolean;
  phaseTwo: boolean;
  /** Último patrón del jefe, para alternarlos. */
  pattern: number;
  summonMs: number;
  /** Último dash que lo golpeó, para no dañarlo dos veces. */
  lastDash: number;
  /** Tiempo que le queda volando por un puñetazo, y en qué dirección. */
  thrownMs: number;
  thrownAngle: number;
  /** Veneno: lo que le queda y cuánto lleva desde el último daño. */
  poisonMs: number;
  poisonTickMs: number;
  poisonDps: number;
  slowMs: number;
  /** Cobrador de Halcyon. */
  collector: boolean;
  /** Líder de una sala élite: más vida y barra propia. */
  miniboss: boolean;
  /** Eco de un personaje: se pinta con su cuerpo. */
  echo: HeroId | null;
  /** Balas que echa en cada disparo (el eco, según su build). */
  volley: number;
}

/** Efectos que la bala lleva consigo desde que sale, aunque luego se cambie de arma. */
export interface ShotEffects {
  poison: number;
  stunChance: number;
  slowShot: number;
  explodeShot: number;
}

export interface Bullet {
  fx?: ShotEffects;
  active: boolean;
  x: number;
  y: number;
  /** Posición anterior: el impacto se comprueba en todo el tramo recorrido. */
  fromX: number;
  fromY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  lifeMs: number;
  friendly: boolean;
  crit: boolean;
  color: number;
  /** Enemigos que aún puede atravesar, y los que ya ha herido. */
  pierce: number;
  hit: number[];
  bounces: number;
  homing: number;
  /** Atraviesa las paredes. */
  ghost: boolean;
  /** Arpón: arrastra al jugador hacia el enemigo con este id; 0 = no. */
  hook: number;
  /** Vida a la que da media vuelta; 0 o sin definir = no vuelve. */
  turnAt?: number;
  /** Obús: estalla al dar en algo. */
  shell?: boolean;
  /** Milisegundos de serpenteo; 0 o sin definir = va recta. */
  wave?: number;
  /** De mascota o esquirla: sin efectos de objetos. */
  pet?: boolean;
  /** Forma con la que se pinta; sin definir, trazadora. */
  shot?: ShotShape;
}

export type MissileEffect = 'blast' | 'fire' | 'net';

/** Algo que cae donde se marca en el suelo: misil, granada, cóctel incendiario o red. */
export interface Missile {
  x: number;
  y: number;
  t: number;
  delayMs: number;
  radius: number;
  damage: number;
  effect: MissileEffect;
  /** Carga de un enemigo explosivo: hiere a los dos bandos. */
  volatile: boolean;
  /** Lanzado por un enemigo que está de tu lado: solo hiere a los enemigos. */
  friendly: boolean;
}

/** Fuego o red que se queda un rato en el suelo. */
export interface Hazard {
  kind: 'fire' | 'net';
  x: number;
  y: number;
  radius: number;
  ms: number;
  /** Lo dejó un enemigo que ha cambiado de bando: no afecta al jugador. */
  friendly: boolean;
}

/** Granada del jugador: vuela por encima de todo y estalla donde cae. Una mina no se mueve. */
export interface Grenade {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  flightMs: number;
  radius: number;
  damage: number;
  bossDamage: number;
  multiplier: number;
}

export interface EmpTrail {
  x: number;
  y: number;
  ms: number;
}

export type PickupKind = 'credit' | 'heal' | 'ammo' | 'fragment';

export interface Pickup {
  kind: PickupKind;
  amount: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  magnet: boolean;
}

export interface Pedestal {
  x: number;
  y: number;
  offer: Offer;
  price: number;
  /** Coger uno retira los demás del mismo grupo; `null` = independiente. */
  group: string | null;
}

export interface Door {
  x: number;
  /** Índice de la salida en `run.exits`. */
  exit: number;
}

export type HackTarget =
  | { type: 'enemy'; enemy: Enemy }
  | { type: 'camera'; x: number; y: number }
  | { type: 'door'; x: number; y: number };

export interface PlayerBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aim: number;
  invulnMs: number;
  dashMs: number;
  dashX: number;
  dashY: number;
  dashCharges: number;
  dashRechargeMs: number;
  dashCount: number;
  fireMs: number;
  slowMs: number;
  /** Golpes que aún anula la Dermis en esta sala. */
  shield: number;
  /** Cargas disponibles de la habilidad de cada ranura. */
  charges: Record<AbilitySlot, number>;
  /** Tiempo de cadencia extra tras una baja. */
  boostMs: number;
  /** Recarga pendiente de la habilidad de cada ranura. */
  cooldowns: Record<AbilitySlot, number>;
  /** Salto de las cuchillas en curso, en la dirección de dashX/dashY. */
  leapMs: number;
  leapMultiplier: number;
  frenzyMs: number;
  overchargeMs: number;
  /** Carga de la Lente de descarga, en milisegundos. */
  beamMs: number;
  camoMs: number;
  /** Último dash que activó el Reflejo de combate. */
  reflexDash: number;
  /** Arrastre de un arpón: tiempo restante y dirección. */
  pullMs: number;
  pullX: number;
  pullY: number;
}

export interface WorldInput {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  fire: boolean;
  dash: boolean;
  hack: boolean;
  /** Teclas de habilidad: brazos, sistema nervioso y piel. */
  arms: boolean;
  nerves: boolean;
  skin: boolean;
  interact: boolean;
}

export type WorldEvent =
  | { type: 'shot'; x: number; y: number; angle: number; weapon: WeaponId }
  | { type: 'enemyShot'; x: number; y: number }
  | { type: 'telegraph'; x: number; y: number }
  | { type: 'impact'; x: number; y: number; color: number }
  | { type: 'hit'; x: number; y: number; damage: number; crit: boolean }
  /** `defeated` es falso cuando se retira sin pelear (un aliado al despejar la sala). */
  | { type: 'kill'; x: number; y: number; kind: EnemyKind; defeated: boolean }
  | { type: 'blocked'; x: number; y: number }
  | { type: 'hooked'; x: number; y: number; fromX: number; fromY: number }
  | { type: 'slam'; x: number; y: number; radius: number }
  | { type: 'sectorClear' }
  | { type: 'echoDown' }
  | { type: 'transform'; id: TransformId }
  | { type: 'explosion'; x: number; y: number; radius: number; friendly: boolean }
  | { type: 'hurt'; x: number; y: number }
  | { type: 'shield'; x: number; y: number }
  | { type: 'dash'; x: number; y: number }
  | { type: 'hackStart' }
  | { type: 'hackDone'; x: number; y: number; fromX: number; fromY: number }
  | { type: 'hackBroken' }
  | { type: 'overheat' }
  | { type: 'slow' }
  | {
      type: 'slash';
      style: 'blades' | 'wire' | 'fists' | 'saber';
      x: number;
      y: number;
      angle: number;
      arcDeg: number;
      radius: number;
    }
  | { type: 'launch' }
  | { type: 'zap'; x: number; y: number; toX: number; toY: number }
  /** `quiet`: tramos extra del mismo disparo, sin sonido ni temblor; `end`: el último, que salpica. */
  | {
      type: 'beam';
      x: number;
      y: number;
      toX: number;
      toY: number;
      quiet?: boolean;
      end?: boolean;
    }
  | { type: 'beamReady' }
  | { type: 'overcharge' }
  | { type: 'shock'; x: number; y: number; radius: number }
  | { type: 'frenzy' }
  | { type: 'absorbed'; x: number; y: number }
  | { type: 'camo'; on: boolean }
  | { type: 'crash'; x: number; y: number }
  | { type: 'pickup'; kind: PickupKind }
  | { type: 'taken' }
  | { type: 'synergy'; id: SynergyId }
  | { type: 'shieldBreak'; x: number; y: number }
  | { type: 'denied'; text: string }
  | { type: 'notice'; text: string; danger?: boolean }
  | { type: 'clear' }
  | { type: 'secret' }
  | { type: 'bossPhase' }
  | { type: 'empty' }
  | { type: 'playerDead' }
  | { type: 'victory' };
