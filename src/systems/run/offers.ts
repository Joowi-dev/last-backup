// Qué se ofrece en cada sala: recompensas, tienda, clínica, terminal y descanso.
import { decimal } from '../../core/format';
import { CONTRACT, FOUND_WEAPONS, PLAYER, RUN, WEAPONS, type WeaponId } from '../../data/balance';
import { IMPLANT_IDS, IMPLANTS, MAX_LEVEL, SLOT_NAMES, type ImplantId } from '../../data/implants';
import { SYNERGIES } from '../../data/synergies';
import { pet, PET_IDS, PET_LIMITS, type PetId } from '../../data/pets';
import {
  relic,
  RELIC_IDS,
  tagCount,
  TRANSFORM_AT,
  TRANSFORMATIONS,
  type RelicId,
} from '../../data/relics';
import type { Rng } from '../../core/rng';
import { synergiesWith } from '../implants/synergies';
import type { RewardKind, RoomNode } from '../rooms/runGenerator';
import type { ContractCost, Offer, RunState } from './RunState';

/** Objetos y mascotas. [PROV] */
export const LOOT = {
  relicChance: 0.45,
  relicLuck: 0.15,
  /** Sala de cada nivel (empezando en 0) en la que se elige mascota. */
  petRoom: 1,
  relicPrice: 22,
  petPrice: 40,
} as const;

/** La deuda se paga con créditos de la partida. [PROV] */
export const DEBT = {
  price: 30,
  payment: 12500,
  /** Con esta deuda, Halcyon manda cobradores. */
  collectorFrom: 50000,
  /** Primera sala de cada nivel en la que puede aparecer. */
  collectorRoom: 3,
  collectorHp: 1.3,
  collectorCredits: 40,
} as const;

export interface PricedOffer {
  /** No forma parte de la elección: cogerlo no retira las demás. */
  loose?: boolean;
  offer: Offer;
  price: number;
}

/** Peso de cada implante al sortear. `otherArms` se reparte entre todos los brazos que no se llevan. */
export const OFFER_WEIGHTS = {
  empty: 1,
  upgrade: 1.2,
  replace: 0.55,
  otherArms: 0.15,
  /** Multiplicador de lo que completa una sinergia. */
  synergy: 1.6,
  /** Un objeto de una familia que ya se ha empezado. */
  family: 1.8,
  /** Cada vez que un implante ya se ha ofrecido en la partida, pesa esto menos (1 / (1 + n·x)). */
  seen: 0.9,
  /** Un objeto que sube la integridad máxima, si se ha perdido por debajo de la inicial. */
  mend: 2,
} as const;

const ARMS = IMPLANT_IDS.filter((id) => IMPLANTS[id].slot === 'arms').length;

function offerWeight(run: RunState, id: ImplantId): number {
  const { slot } = IMPLANTS[id];
  const current = run.implants[slot];
  if (run.setup.locked.has(id)) return 0;
  const level = run.levelOf(id);
  if (level > 0) return level < MAX_LEVEL ? OFFER_WEIGHTS.upgrade : 0;
  const bonus =
    synergiesWith(run.implants, run.foundWeapons, { implant: id }, run.carried).length > 0
      ? OFFER_WEIGHTS.synergy
      : 1;
  // Lo que ya ha salido en otras salas sale menos, para que no se repitan siempre los mismos.
  const fresh = 1 / (1 + (run.offered[id] ?? 0) * OFFER_WEIGHTS.seen);
  if (current === undefined) return OFFER_WEIGHTS.empty * bonus * fresh;
  // Cambiar de brazo es raro siempre, aunque complete una sinergia.
  return slot === 'arms'
    ? (OFFER_WEIGHTS.otherArms / (ARMS - 1)) * fresh
    : OFFER_WEIGHTS.replace * bonus * fresh;
}

/** Sorteo con pesos y sin repetir. */
function draw(rng: Rng, run: RunState, ids: ImplantId[], count: number): ImplantId[] {
  const pool = ids
    .map((id) => ({ id, weight: offerWeight(run, id) }))
    .filter(({ weight }) => weight > 0);
  const picked: ImplantId[] = [];
  while (picked.length < count && pool.length > 0) {
    let roll = rng.float(
      0,
      pool.reduce((sum, { weight }) => sum + weight, 0),
    );
    let index = pool.findIndex(({ weight }) => (roll -= weight) < 0);
    if (index < 0) index = pool.length - 1;
    picked.push(...pool.splice(index, 1).map(({ id }) => id));
  }
  return picked;
}

/** `except`: los que ya salen en otro pedestal de la misma sala. */
export function rollImplants(
  rng: Rng,
  run: RunState,
  count: number,
  except: readonly ImplantId[] = [],
): ImplantId[] {
  const ids = IMPLANT_IDS.filter((id) => !except.includes(id));
  const picked = draw(rng, run, ids, count);
  // Siempre hay al menos uno de los que cambian la forma de jugar, en un puesto al azar.
  if (count > 1 && !picked.some((id) => IMPLANTS[id].signature)) {
    const rest = ids.filter((id) => IMPLANTS[id].signature && !picked.includes(id));
    const signature = draw(rng, run, rest, 1)[0];
    if (signature !== undefined) picked[rng.int(0, picked.length - 1)] = signature;
  }
  for (const id of picked) run.offered[id] = (run.offered[id] ?? 0) + 1;
  return picked;
}

/** Tras la primera sala se eligen los brazos, para que cada partida empiece distinta. */
function starterArms(rng: Rng, run: RunState): ImplantId[] {
  // Quien ya empieza con un brazo elige entre el resto de implantes.
  if (run.implants.arms !== undefined) return rollImplants(rng, run, 3);
  return rng
    .shuffle(
      IMPLANT_IDS.filter(
        (id) => IMPLANTS[id].slot === 'arms' && IMPLANTS[id].active && !run.setup.locked.has(id),
      ),
    )
    .slice(0, 3);
}

/** Contratos: implantes que cambian la forma de jugar, ya al nivel máximo. */
function rollContracts(
  rng: Rng,
  run: RunState,
  costs: readonly ContractCost[],
  except: readonly ImplantId[] = [],
): Offer[] {
  const ids = IMPLANT_IDS.filter((id) => IMPLANTS[id].signature && !except.includes(id));
  return draw(rng, run, ids, costs.length).map((id, i) => ({
    type: 'contract',
    id,
    cost: costs[i] ?? 'debt',
  }));
}

/** Objetos que aún no se llevan; los de una familia empezada salen más. */
export function rollRelics(rng: Rng, run: RunState, count: number): RelicId[] {
  const tags = new Set(run.relics.flatMap((id) => relic(id).tag ?? []));
  // Tras perder integridad máxima (contratos, objetos malditos) salen más los que la devuelven.
  const hurt = run.maxIntegrity < PLAYER.maxIntegrity + run.setup.reinforced;
  const pool = RELIC_IDS.filter((id) => {
    const { hero, needs } = relic(id);
    if (hero !== undefined && hero !== run.hero?.id) return false;
    if (needs !== undefined && !run.ownedImplants.includes(needs)) return false;
    return !run.relics.includes(id) && !run.setup.locked.has(id);
  }).map((id) => {
    const { tag, maxIntegrity = 0, contractRefund = 0 } = relic(id);
    const family = tag !== undefined && tags.has(tag) ? OFFER_WEIGHTS.family : 1;
    const mend = hurt && (maxIntegrity > 0 || contractRefund > 0) ? OFFER_WEIGHTS.mend : 1;
    return { id, weight: family * mend };
  });
  const picked: RelicId[] = [];
  while (picked.length < count && pool.length > 0) {
    let roll = rng.float(
      0,
      pool.reduce((sum, { weight }) => sum + weight, 0),
    );
    let index = pool.findIndex(({ weight }) => (roll -= weight) < 0);
    if (index < 0) index = pool.length - 1;
    picked.push(...pool.splice(index, 1).map(({ id }) => id));
  }
  return picked;
}

export function rollPets(rng: Rng, run: RunState, count: number): PetId[] {
  if (run.pets.length >= PET_LIMITS.max) return [];
  return rng.shuffle(PET_IDS.filter((id) => !run.pets.includes(id))).slice(0, count);
}

/**
 * Lo que aparece además de la recompensa al despejar una sala: en las élite siempre hay un objeto
 * y en el resto a veces; en la segunda sala de cada nivel se elige mascota. Las salas de armas
 * solo ofrecen armas: ahí no sale nada de más, salvo el objeto seguro de las que tienen
 * interferencia.
 */
export function bonusOffers(
  rng: Rng,
  run: RunState,
): { relics: PricedOffer[]; pets: PricedOffer[] } {
  // En las salas con interferencias el objeto sale siempre (las élite tienen su propia elección).
  const sure = run.node.interference !== null;
  if (run.node.reward === 'weapon') {
    const relics = sure ? rollRelics(rng, run, 1).map((id) => free({ type: 'relic', id })) : [];
    return { relics, pets: [] };
  }
  const chance = sure ? 1 : LOOT.relicChance + run.stats.luck * LOOT.relicLuck;
  return {
    relics: rng.chance(chance)
      ? rollRelics(rng, run, 1).map((id) => free({ type: 'relic', id }))
      : [],
    pets:
      run.node.local === LOOT.petRoom
        ? rollPets(rng, run, 2).map((id) => free({ type: 'pet', id }))
        : [],
  };
}

/** Opciones al despejar una sala: se coge solo una. [PROV] */
export const REWARD_CHOICES = 2;

/**
 * Junta la recompensa de la sala y lo que sale de más (mascota u objeto) en una sola elección de
 * `REWARD_CHOICES` opciones (una más con el Catálogo ampliado). Lo de más ocupa una plaza, salvo
 * en la primera sala (`starter`), que siempre ofrece brazos.
 */
export function rewardChoice(
  main: readonly PricedOffer[],
  bonus: { relics: readonly PricedOffer[]; pets: readonly PricedOffer[] },
  catalog: number,
  starter = false,
): PricedOffer[] {
  const size = REWARD_CHOICES + catalog;
  const extra = starter ? undefined : (bonus.pets[0] ?? bonus.relics[0]);
  if (extra === undefined) return main.slice(0, size);
  return [...main.slice(0, size - 1), extra];
}

/** Segunda elección de las salas élite: dos objetos, se coge uno. */
export function eliteRelics(rng: Rng, run: RunState): RelicId[] {
  return rollRelics(rng, run, REWARD_CHOICES);
}

/** Abonar un trozo de la deuda, si queda algo. */
function debtOffer(run: RunState): PricedOffer[] {
  if (run.owed <= 0) return [];
  const amount = Math.min(DEBT.payment, run.owed);
  return [{ offer: { type: 'payDebt', amount }, price: DEBT.price, loose: true }];
}

function rollWeapon(rng: Rng, run: RunState, except?: WeaponId): WeaponId {
  return rollWeapons(rng, run, 1, except === undefined ? [] : [except])[0] ?? 'smg';
}

/** Armas distintas entre sí y de la que se lleva. */
export function rollWeapons(
  rng: Rng,
  run: RunState,
  count: number,
  except: readonly WeaponId[] = [],
): WeaponId[] {
  const carried = run.weapons[1]?.id;
  const options = FOUND_WEAPONS.filter(
    (id) => id !== carried && !except.includes(id) && !run.setup.locked.has(id),
  );
  return rng.shuffle(options).slice(0, count);
}

const free = (offer: Offer): PricedOffer => ({ offer, price: 0 });

export function rewardOffers(rng: Rng, run: RunState, reward: RewardKind): PricedOffer[] {
  switch (reward) {
    case 'implant':
      return (
        run.node.step === 0 ? starterArms(rng, run) : rollImplants(rng, run, 2 + run.setup.catalog)
      ).map((id) => free({ type: 'implant', id }));
    case 'weapon':
      // Solo armas: la elección entera sale de su pool.
      return rollWeapons(rng, run, REWARD_CHOICES + run.setup.catalog).map((id) =>
        free({ type: 'weapon', id }),
      );
    case 'heal':
      return [free({ type: 'heal', amount: RUN.rewardHeal })];
    case 'credits':
      return [free({ type: 'credits', amount: RUN.rewardCredits })];
    case 'fragments':
      return [free({ type: 'fragments', amount: RUN.rewardFragments })];
  }
}

/** Recompensa doble de las salas con interferencias: de cada grupo se coge una. */
export function doubleOffers(rng: Rng, run: RunState, reward: RewardKind): PricedOffer[][] {
  switch (reward) {
    case 'implant': {
      const each = 2 + run.setup.catalog;
      const first = rollImplants(rng, run, each);
      const second = rollImplants(rng, run, each, first);
      return [first, second]
        .filter((group) => group.length > 0)
        .map((group) => group.map((id) => free({ type: 'implant', id })));
    }
    case 'weapon': {
      const first = rollWeapon(rng, run);
      const second = rollWeapon(rng, run, first);
      return [
        [free({ type: 'weapon', id: first }), free({ type: 'weapon', id: second })],
        [free({ type: 'credits', amount: RUN.rewardCredits })],
      ];
    }
    case 'heal':
      return [[free({ type: 'heal', amount: RUN.rewardHeal * 2 })]];
    case 'credits':
      return [[free({ type: 'credits', amount: RUN.rewardCredits * 2 })]];
    case 'fragments':
      return [[free({ type: 'fragments', amount: RUN.rewardFragments * 2 })]];
  }
}

/** Ofertas de las salas sin combate. `exclusive` = solo se puede coger una. */
export function roomOffers(
  rng: Rng,
  run: RunState,
  node: RoomNode,
): { offers: PricedOffer[]; exclusive: boolean } {
  switch (node.kind) {
    case 'shop': {
      const price = (base: number): number => Math.floor(base * run.stats.price);
      return {
        exclusive: false,
        offers: [
          ...rollImplants(rng, run, 2).map((id) => ({
            offer: { type: 'implant', id } as const,
            price: price(RUN.implantPrice),
          })),
          { offer: { type: 'weapon', id: rollWeapon(rng, run) }, price: price(RUN.weaponPrice) },
          { offer: { type: 'heal', amount: RUN.shopHeal }, price: price(RUN.healPrice) },
          { offer: { type: 'ammo' }, price: price(RUN.ammoPrice) },
          ...rollRelics(rng, run, 2).map((id) => ({
            offer: { type: 'relic', id } as const,
            price: price(LOOT.relicPrice),
          })),
          ...rollPets(rng, run, 1).map((id) => ({
            offer: { type: 'pet', id } as const,
            price: price(LOOT.petPrice),
          })),
          ...debtOffer(run),
        ],
      };
    }
    case 'clinic': {
      const implants = rollImplants(rng, run, 3);
      const offers = implants.map((id) => free({ type: 'implant', id }));
      if (rng.chance(CONTRACT.clinicChance)) {
        offers.push(...rollContracts(rng, run, ['integrity'], implants).map(free));
      }
      return { exclusive: true, offers };
    }
    case 'rest':
      return { exclusive: true, offers: [free({ type: 'heal', amount: RUN.restHeal })] };
    case 'terminal': {
      const deals: Offer[] = [
        { type: 'deal', integrity: 1, gain: { type: 'fragments', amount: 3 } },
        { type: 'deal', integrity: 1, gain: { type: 'credits', amount: 20 } },
      ];
      deals.push(...rollContracts(rng, run, ['integrity', 'debt']));
      return { exclusive: true, offers: [...deals.map(free), ...debtOffer(run)] };
    }
    default:
      return { exclusive: true, offers: [] };
  }
}

/** Sinergias que se conseguirían al coger una oferta. */
function synergyLine(offer: Offer, run: RunState): string {
  const piece =
    offer.type === 'weapon'
      ? { weapon: offer.id }
      : offer.type === 'implant' || offer.type === 'contract'
        ? { implant: offer.id }
        : offer.type === 'relic'
          ? { relic: offer.id }
          : offer.type === 'pet'
            ? { pet: offer.id }
            : null;
  if (piece === null) return '';
  return synergiesWith(run.implants, run.foundWeapons, piece, run.carried)
    .map((id) => `\nSinergia ${SYNERGIES[id].name}: ${SYNERGIES[id].text}`)
    .join('');
}

/** Daño por disparo de un arma, con sus proyectiles si lleva varios. */
export function damageText(id: WeaponId): string {
  const { damage, pellets } = WEAPONS[id];
  return pellets > 1 ? `${decimal(damage)}x${pellets}` : decimal(damage);
}

/** Título y descripción de una oferta, para los carteles y el HUD. */
export function describeOffer(offer: Offer, run: RunState): { title: string; text: string } {
  const { title, text } = describe(offer, run);
  return { title, text: text + synergyLine(offer, run) };
}

function describe(offer: Offer, run: RunState): { title: string; text: string } {
  switch (offer.type) {
    case 'implant': {
      const def = IMPLANTS[offer.id];
      const level = run.levelOf(offer.id);
      if (level > 0) {
        const next = Math.min(MAX_LEVEL, level + 1);
        return {
          title: `${def.name} Nv${next}`,
          text: `Mejora: ${def.upgrades[next - 2] ?? def.text} (${SLOT_NAMES[def.slot]})`,
        };
      }
      const current = run.implants[def.slot];
      const lost =
        current !== undefined && def.active !== undefined && IMPLANTS[current].active !== undefined
          ? ` · sustituye a ${IMPLANTS[current].name}`
          : '';
      return { title: def.name, text: `${def.text} (${SLOT_NAMES[def.slot]}${lost})` };
    }
    case 'payDebt':
      return {
        title: 'Abonar deuda',
        text: `Salda ${offer.amount.toLocaleString('es-ES')} de tu deuda (quedan ${run.owed.toLocaleString('es-ES')})`,
      };
    case 'relic': {
      const def = relic(offer.id);
      const { tag } = def;
      const family =
        tag === undefined
          ? ''
          : ` · ${TRANSFORMATIONS[tag].name} ${Math.min(TRANSFORM_AT, tagCount(run.relics, tag) + 1)}/${TRANSFORM_AT}`;
      return { title: def.name, text: `${def.text} (Objeto${family})` };
    }
    case 'pet': {
      const def = pet(offer.id);
      return {
        title: def.name,
        text: `${def.text} (${
          run.pets.length < TRANSFORM_AT
            ? `${TRANSFORMATIONS.pack.name} ${run.pets.length + 1}/${TRANSFORM_AT}`
            : `mascota ${run.pets.length + 1} de ${PET_LIMITS.max}`
        })`,
      };
    }
    case 'weapon': {
      const def = WEAPONS[offer.id];

      const current = run.weapons[1];
      const swap = current === undefined ? '' : ` · sustituye a ${WEAPONS[current.id].name}`;
      return {
        title: def.name,
        text: `Daño ${damageText(offer.id)}, munición ${def.ammo ?? 'infinita'}${def.note === undefined ? '' : ` · ${def.note}`}${swap}`,
      };
    }
    case 'heal':
      return { title: 'Reparación', text: `+${decimal(offer.amount)} de integridad` };
    case 'ammo':
      return { title: 'Munición', text: 'Rellena las armas que llevas' };
    case 'credits':
      return { title: 'Créditos', text: `+${offer.amount} créditos` };
    case 'fragments':
      return { title: 'Fragmentos de datos', text: `+${offer.amount} fragmentos` };
    case 'deal': {
      const gain = describeOffer(offer.gain, run);
      return { title: gain.title, text: `Pierdes ${offer.integrity} de integridad. ${gain.text}` };
    }
    case 'contract': {
      const { name, text, upgrades, slot } = IMPLANTS[offer.id];
      const lost = CONTRACT.integrity - run.contractRefund;
      const price =
        offer.cost === 'integrity'
          ? lost > 0
            ? `-${decimal(lost)} de integridad máxima`
            : 'sin coste de integridad (Póliza)'
          : `+${CONTRACT.debt.toLocaleString('es-ES')} de deuda y pierdes la mitad de los fragmentos`;
      return {
        title: `${name} Nv${MAX_LEVEL}`,
        text: `Contrato: ${price}.\n${text}. ${upgrades[1]} (${SLOT_NAMES[slot]})`,
      };
    }
  }
}
