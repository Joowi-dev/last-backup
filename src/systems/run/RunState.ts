// Estado de la partida que pasa de una sala a otra. Lógica pura.
import { CONTRACT, PLAYER, RUN, WEAPONS, type WeaponId } from '../../data/balance';
import { heroById, type HeroId, type Protagonist } from '../../data/heroes';
import { IMPLANTS, MAX_LEVEL, type ImplantId, type PlayerStats } from '../../data/implants';
import type { SynergyId } from '../../data/synergies';
import { SYNERGIES } from '../../data/synergies';
import { STASH_CREDITS } from '../../data/unlocks';
import type { Rng } from '../../core/rng';
import type { Echo } from './echo';
import { PET_LIMITS, type PetId } from '../../data/pets';
import {
  activeTransformations,
  relic,
  TRANSFORMATIONS,
  type RelicId,
  type TransformId,
} from '../../data/relics';
import { HeatSystem } from '../heat/HeatSystem';
import { RamSystem } from '../hack/RamSystem';
import { atLevel, computeStats, type Levels, type Loadout } from '../implants/stats';
import { activeSynergies, type Carried } from '../implants/synergies';
import { generateRun, sectorOf, type RoomNode } from '../rooms/runGenerator';

export type Offer =
  | { type: 'implant'; id: ImplantId }
  | { type: 'relic'; id: RelicId }
  | { type: 'pet'; id: PetId }
  | { type: 'payDebt'; amount: number }
  | { type: 'weapon'; id: WeaponId }
  | { type: 'heal'; amount: number }
  | { type: 'ammo' }
  | { type: 'credits'; amount: number }
  | { type: 'fragments'; amount: number }
  /** Trato del terminal: se paga con integridad. */
  | { type: 'deal'; integrity: number; gain: Offer }
  /** Contrato: un implante ya al nivel máximo a cambio de algo que no se recupera en la partida. */
  | { type: 'contract'; id: ImplantId; cost: ContractCost };

export type ContractCost = 'integrity' | 'debt';

/** Lo conseguido entre partidas que cambia cómo se empieza una. */
export interface RunSetup {
  /** Implantes y armas que aún no salen en las ofertas. */
  locked: ReadonlySet<ImplantId | WeaponId | RelicId>;
  stash: number;
  catalog: number;
  reinforced: number;
  /** Deuda acumulada al empezar. */
  debt: number;
  echo: Echo | null;
  /** Mascota ganada en las misiones de cada personaje. */
  startPets?: Partial<Record<HeroId, PetId>>;
}

/** Todo desbloqueado y sin mejoras: los tests y la depuración. */
export const OPEN_SETUP: RunSetup = {
  locked: new Set(),
  stash: 0,
  catalog: 0,
  reinforced: 0,
  debt: 0,
  echo: null,
};

export interface CarriedWeapon {
  id: WeaponId;
  /** `null` = munición infinita. */
  ammo: number | null;
}

export class RunState {
  readonly steps: RoomNode[][];
  node: RoomNode;
  readonly visited: RoomNode[] = [];

  /** Los contratos la bajan y la Copia reforzada la sube. */
  maxIntegrity: number = PLAYER.maxIntegrity;
  integrity: number = PLAYER.maxIntegrity;
  credits = 0;
  fragments = 0;
  /** Deuda firmada en contratos durante la partida. */
  debt = 0;
  /** Deuda saldada en esta partida, y la parte que ya se ha apuntado en el guardado. */
  debtPaid = 0;
  private debtClaimed = 0;
  /** Contratos firmados a cambio de integridad máxima. */
  integrityContracts = 0;
  /** El eco ya ha aparecido; el cobrador, por nivel. */
  echoSeen = false;
  readonly collected = new Set<number>();
  /** Bajas desde la última cura de la Bomba hemática. */
  blood = 0;
  synergies: SynergyId[] = [];
  readonly relics: RelicId[] = [];
  readonly pets: PetId[] = [];
  transformations: TransformId[] = [];
  /** Chatarra que gira alrededor (Rey de la chatarra). */
  scrap = 0;
  leech = 0;
  /** Transformaciones ya anunciadas: solo se celebran una vez por partida. */
  readonly announced = new Set<TransformId>();
  /** Veces que ya se ha revivido. */
  revives = 0;
  /** Salas despejadas desde la última cura de la Polilla médica. */
  mothRooms = 0;
  /** Veces que ha salido cada implante en una oferta durante la partida. */
  readonly offered: Partial<Record<ImplantId, number>> = {};
  /** El implante que manda en cada ranura: el que responde a su tecla. */
  implants: Loadout = {};
  levels: Levels = {};
  /** Los demás que se llevan, con su nivel: todos cuentan (stats y sinergias). */
  readonly stored = new Map<ImplantId, number>();
  stats: PlayerStats = computeStats({});
  /** Protagonista elegido; `null` = sin pasiva (tests). */
  readonly hero: Protagonist | null;
  readonly heat = new HeatSystem();
  readonly ram = new RamSystem();

  /** El arma de serie ocupa la ranura 1; la 2 es para la encontrada que se elija. */
  readonly weapons: CarriedWeapon[] = [{ id: 'pistol', ammo: null }];
  activeWeapon = 0;

  readonly tally = {
    kills: 0,
    hacks: 0,
    overheats: 0,
    damageTaken: 0,
    timeMs: 0,
    credits: 0,
    bosses: 0,
  };

  constructor(
    readonly rng: Rng,
    forced: RoomNode | null = null,
    heroId: HeroId | null = null,
    readonly setup: RunSetup = OPEN_SETUP,
  ) {
    this.maxIntegrity += setup.reinforced;
    this.integrity = this.maxIntegrity;
    this.credits = setup.stash * STASH_CREDITS;
    this.hero = heroId === null ? null : heroById(heroId);
    this.steps = generateRun(rng);
    this.node = forced ?? ((this.steps[0] as RoomNode[])[0] as RoomNode);
    this.visited.push(this.node);
    this.updateStats();
    const start = this.hero?.passive.start;
    if (start?.implant !== undefined) this.equip(start.implant);
    const companion = this.hero === null ? undefined : setup.startPets?.[this.hero.id];
    if (companion !== undefined) this.addPet(companion);
    if (this.hero !== null) this.weapons[0] = { id: this.hero.weapon, ammo: null };
  }

  private updateStats(): void {
    this.synergies = activeSynergies(this.implants, this.foundWeapons, this.carried);
    this.transformations = activeTransformations(this.relics, this.pets.length);
    const passive = this.hero?.passive.modifiers ?? [];
    const extra = [
      ...this.synergies.flatMap((id) => SYNERGIES[id].modifiers),
      ...this.relics.flatMap((id) => relic(id).modifiers),
      ...this.transformations.flatMap((tag) => TRANSFORMATIONS[tag].modifiers),
    ];
    const spare = [...this.stored].flatMap(([id, level]) =>
      IMPLANTS[id].modifiers.map((m) => ({ ...m, value: atLevel(m.value, level) })),
    );
    const held = WEAPONS[this.weapon.id].modifiers ?? [];
    const all = [...passive, ...extra, ...spare, ...held];
    this.stats = computeStats(this.implants, all, this.levels);
  }

  get foundWeapons(): WeaponId[] {
    return this.weapons.slice(1).map((w) => w.id);
  }

  /** Lo que además de las ranuras puede formar sinergias. */
  get carried(): Carried {
    return { relics: this.relics, pets: this.pets, implants: [...this.stored.keys()] };
  }

  /** Todos los implantes que se llevan. */
  get ownedImplants(): ImplantId[] {
    return [...Object.values(this.implants), ...this.stored.keys()];
  }

  /** Fragmentos que quedan al acabar: cada contrato con deuda se lleva la mitad. */
  get keptFragments(): number {
    const signed = this.debt / CONTRACT.debt;
    return Math.floor(this.fragments * CONTRACT.fragmentShare ** signed);
  }

  /** Deuda que queda por pagar, contando lo ya abonado. */
  get owed(): number {
    return Math.max(0, this.setup.debt - this.debtPaid);
  }

  /** Lo abonado que aún no se ha guardado. */
  claimDebtPaid(): number {
    const pending = this.debtPaid - this.debtClaimed;
    this.debtClaimed = this.debtPaid;
    return pending;
  }

  /** Multiplicador de daño y cadencia por el calor. */
  get power(): number {
    return this.heat.power + (this.heat.overclocked ? this.stats.overclockBonus : 0);
  }

  /** Multiplicador de daño por la integridad que falta. */
  get fury(): number {
    return 1 + this.stats.fury * (this.maxIntegrity - this.integrity);
  }

  get weapon(): CarriedWeapon {
    return this.weapons[this.activeWeapon] ?? (this.weapons[0] as CarriedWeapon);
  }

  get dead(): boolean {
    return this.integrity <= 0;
  }

  /** Salas a las que se puede ir desde la actual. */
  get exits(): RoomNode[] {
    return this.steps[this.node.step + 1] ?? [];
  }

  enter(node: RoomNode): void {
    this.node = node;
    this.visited.push(node);
  }

  /** Nivel del implante si ya se lleva; 0 si no. */
  levelOf(id: ImplantId): number {
    const { slot } = IMPLANTS[id];
    if (this.implants[slot] === id) return this.levels[slot] ?? 1;
    return this.stored.get(id) ?? 0;
  }

  /**
   * Suma un implante; si ya se llevaba, lo sube de nivel. Las pasivas se acumulan todas, pero cada
   * tecla tiene una sola habilidad: coger otra sustituye a la que hubiera.
   */
  equip(id: ImplantId): void {
    const def = IMPLANTS[id];
    const { slot } = def;
    const current = this.implants[slot];
    const level = Math.min(MAX_LEVEL, this.levelOf(id) + 1);
    const keyed = current !== undefined && IMPLANTS[current].active !== undefined;
    if (this.stored.has(id) || (current !== id && keyed && def.active === undefined)) {
      this.stored.set(id, level);
    } else {
      // Una habilidad desplazada se pierde; una pasiva sigue contando.
      if (current !== undefined && current !== id && !keyed) {
        this.stored.set(current, this.levels[slot] ?? 1);
      }
      this.implants[slot] = id;
      this.levels[slot] = level;
    }
    this.updateStats();
  }

  /** Integridad máxima que los objetos devuelven por cada contrato de integridad. */
  get contractRefund(): number {
    const refund = this.relics.reduce((sum, id) => sum + (relic(id).contractRefund ?? 0), 0);
    return Math.min(CONTRACT.integrity, refund);
  }

  addRelic(id: RelicId): void {
    if (this.relics.includes(id)) return;
    const refund = this.contractRefund;
    this.relics.push(id);
    // Lo que devuelve por los contratos ya firmados se suma al momento.
    const returned = (this.contractRefund - refund) * this.integrityContracts;
    const bonus = (relic(id).maxIntegrity ?? 0) + returned;
    this.maxIntegrity = Math.max(1, this.maxIntegrity + bonus);
    if (bonus > 0) this.integrity += bonus;
    this.integrity = Math.min(this.integrity, this.maxIntegrity);
    this.updateStats();
  }

  addPet(id: PetId): void {
    if (this.pets.includes(id) || this.pets.length >= PET_LIMITS.max) return;
    this.pets.push(id);
    this.updateStats();
  }

  giveWeapon(id: WeaponId): void {
    this.weapons[1] = { id, ammo: WEAPONS[id].ammo };
    this.activeWeapon = 1;
    this.updateStats();
  }

  selectWeapon(slot: number): boolean {
    if (slot === this.activeWeapon || this.weapons[slot] === undefined) return false;
    this.activeWeapon = slot;
    this.updateStats();
    return true;
  }

  heal(amount: number): void {
    this.integrity = Math.min(this.maxIntegrity, this.integrity + amount);
  }

  /** Repone una fracción de la munición máxima de las armas encontradas. */
  refill(fraction: number): void {
    for (const weapon of this.weapons) {
      if (weapon.ammo === null) continue;
      const max = WEAPONS[weapon.id].ammo ?? 0;
      weapon.ammo = Math.min(max, weapon.ammo + Math.ceil(max * fraction));
    }
  }

  /** Motivo por el que no se puede coger una oferta, o `null` si se puede. */
  blocker(offer: Offer, price: number): string | null {
    if (this.credits < price) return 'Créditos insuficientes';
    if (offer.type === 'heal' && this.integrity >= this.maxIntegrity) return 'Integridad al máximo';
    if (offer.type === 'ammo' && !this.weapons.some((w) => w.ammo !== null))
      return 'No llevas un arma con munición';
    if (offer.type === 'relic' && this.relics.includes(offer.id)) return 'Ya lo llevas';
    if (offer.type === 'pet' && this.pets.includes(offer.id)) return 'Ya la llevas';
    if (offer.type === 'pet' && this.pets.length >= PET_LIMITS.max) return 'No caben más mascotas';
    if (offer.type === 'deal' && this.integrity <= offer.integrity)
      return 'Integridad insuficiente';
    if (
      offer.type === 'contract' &&
      offer.cost === 'integrity' &&
      this.maxIntegrity - (CONTRACT.integrity - this.contractRefund) < CONTRACT.minIntegrity
    ) {
      return 'No puedes perder más integridad máxima';
    }
    return null;
  }

  take(offer: Offer, price = 0): boolean {
    if (this.blocker(offer, price) !== null) return false;
    this.credits -= price;
    switch (offer.type) {
      case 'implant':
        this.equip(offer.id);
        break;
      case 'relic':
        this.addRelic(offer.id);
        break;
      case 'payDebt':
        this.debtPaid += offer.amount;
        break;
      case 'pet':
        this.addPet(offer.id);
        break;
      case 'weapon':
        this.giveWeapon(offer.id);
        break;
      case 'heal':
        this.heal(offer.amount);
        break;
      case 'ammo':
        this.refill(1);
        break;
      case 'credits':
        this.credits += offer.amount;
        break;
      case 'fragments':
        this.fragments += offer.amount;
        break;
      case 'deal':
        this.integrity -= offer.integrity;
        this.take(offer.gain);
        break;
      case 'contract':
        if (offer.cost === 'integrity') {
          this.integrityContracts++;
          this.maxIntegrity -= CONTRACT.integrity - this.contractRefund;
          this.integrity = Math.min(this.integrity, this.maxIntegrity);
        } else this.debt += CONTRACT.debt;
        while (this.levelOf(offer.id) < MAX_LEVEL) this.equip(offer.id);
        break;
    }
    return true;
  }

  /** Nivel y sala dentro de él en los que se ha llegado. */
  get progress(): string {
    const total = RUN.rooms + 1;
    const { sector } = this.node;
    return `Nivel ${sector + 1} (${sectorOf(this.node).name}) · Sala ${this.node.local + 1}/${total}`;
  }
}
