import type { WeaponId } from '../../data/balance';
import { IMPLANTS, type ImplantId } from '../../data/implants';
import type { PetId } from '../../data/pets';
import type { RelicId } from '../../data/relics';
import { SYNERGIES, SYNERGY_IDS, type SynergyId } from '../../data/synergies';
import type { Loadout } from './stats';

/** Lo que además se lleva y puede formar sinergias. */
export interface Carried {
  relics?: readonly RelicId[];
  pets?: readonly PetId[];
  /** Implantes que se llevan fuera de las ranuras. */
  implants?: readonly ImplantId[];
}

export type Piece =
  { implant: ImplantId } | { weapon: WeaponId } | { relic: RelicId } | { pet: PetId };

/** Sinergias activas con lo que se lleva puesto. */
export function activeSynergies(
  loadout: Loadout,
  weapon: WeaponId | readonly WeaponId[] | null = null,
  { relics = [], pets = [], implants = [] }: Carried = {},
): SynergyId[] {
  const weapons = typeof weapon === 'string' ? [weapon] : (weapon ?? []);
  return SYNERGY_IDS.filter((id) => {
    const def = SYNERGIES[id];
    if (def.weapon !== undefined && !weapons.includes(def.weapon)) return false;
    return (
      def.implants.every(
        (implant) => loadout[IMPLANTS[implant].slot] === implant || implants.includes(implant),
      ) &&
      (def.relics ?? []).every((r) => relics.includes(r)) &&
      (def.pets ?? []).every((p) => pets.includes(p))
    );
  });
}

/** Sinergias nuevas que se conseguirían con una pieza más. */
export function synergiesWith(
  loadout: Loadout,
  weapon: WeaponId | readonly WeaponId[] | null,
  piece: Piece,
  carried: Carried = {},
): SynergyId[] {
  const { relics = [], pets = [], implants = [] } = carried;
  const weapons = typeof weapon === 'string' ? [weapon] : (weapon ?? []);
  const now = activeSynergies(loadout, weapons, carried);
  const after = activeSynergies(loadout, 'weapon' in piece ? [...weapons, piece.weapon] : weapons, {
    relics: 'relic' in piece ? [...relics, piece.relic] : relics,
    pets: 'pet' in piece ? [...pets, piece.pet] : pets,
    implants: 'implant' in piece ? [...implants, piece.implant] : implants,
  });
  return after.filter((id) => !now.includes(id));
}
