// En qué se gastan los fragmentos de datos entre partidas (GDD §4.3): implantes y armas que pasan a
// salir en las ofertas, y unas pocas mejoras pequeñas. Precios provisionales.
import type { WeaponId } from './balance';
import type { ImplantId } from './implants';

export type UnlockDef =
  { kind: 'implant'; id: ImplantId; cost: number } | { kind: 'weapon'; id: WeaponId; cost: number };

export const UNLOCKS: readonly UnlockDef[] = [
  { kind: 'implant', id: 'mines', cost: 10 },
  { kind: 'weapon', id: 'sniper', cost: 10 },
  { kind: 'implant', id: 'incendiary', cost: 12 },
  { kind: 'weapon', id: 'bouncer', cost: 12 },
  { kind: 'implant', id: 'transfuser', cost: 15 },
  { kind: 'weapon', id: 'flamer', cost: 15 },
  { kind: 'implant', id: 'overflow', cost: 18 },
  { kind: 'implant', id: 'splitter', cost: 20 },
];

export type UpgradeId = 'stash' | 'catalog' | 'reinforced';

export interface UpgradeDef {
  name: string;
  text: string;
  /** Precio de cada nivel. */
  costs: readonly number[];
}

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  stash: { name: 'Fondo de emergencia', text: 'Empiezas con 15 créditos más', costs: [8, 14, 22] },
  catalog: { name: 'Catálogo ampliado', text: 'Las salas ofrecen 3 implantes, no 2', costs: [24] },
  reinforced: { name: 'Copia reforzada', text: '+1 de integridad máxima', costs: [30] },
};

export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];
export const STASH_CREDITS = 15;
