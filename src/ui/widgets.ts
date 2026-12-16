import { ICON_RES } from '../data/sprites';
import type Phaser from 'phaser';
import { Tex } from '../systems/fx/textures';
import { IMPLANT_IDS, type ImplantId } from '../data/implants';
import { PET_IDS, type PetId } from '../data/pets';
import { RELIC_IDS, type RelicId } from '../data/relics';
import type { Offer } from '../systems/run/RunState';
import type { RewardKind, RoomKind, RoomNode } from '../systems/rooms/runGenerator';

export type IconName = RewardKind | Exclude<RoomKind, 'combat'> | 'combat' | 'ammo';

export const ICON_COLORS: Record<IconName, number> = {
  implant: 0xff2bd6,
  weapon: 0xffb14d,
  heal: 0x5dffb0,
  credits: 0xffe14d,
  fragments: 0x00e5ff,
  ammo: 0xa6ff4d,
  combat: 0xff5d73,
  elite: 0xc05cff,
  shop: 0xffe14d,
  clinic: 0xff2bd6,
  terminal: 0x00e5ff,
  rest: 0x5dffb0,
  boss: 0xff2b4d,
};

/** Fuente de todo el texto: VT323 (OFL, docs/CREDITS.md), cargada en PreloadScene. */
export const FONT_FAMILY = 'VT323';
export const FONT_FILE = 'assets/fonts/VT323-Regular.ttf';
/** VT323 es más pequeña que una monoespaciada normal al mismo tamaño: se agranda para igualarla. */
const FONT_SCALE = 1.35;

export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  options: { size?: number; color?: string; align?: 'left' | 'center' | 'right' } = {},
): Phaser.GameObjects.Text {
  const { size = 10, color = '#c9d4ff', align = 'left' } = options;
  const object = scene.add.text(x, y, text, {
    fontFamily: `"${FONT_FAMILY}", Consolas, monospace`,
    fontSize: `${Math.round(size * FONT_SCALE)}px`,
    color,
    align,
    stroke: '#07061a',
    strokeThickness: 2,
  });
  return object.setOrigin(align === 'left' ? 0 : align === 'center' ? 0.5 : 1, 0);
}

/** Cambia el color solo si es otro: `setColor` vuelve a dibujar el texto entero. */
export function paint(text: Phaser.GameObjects.Text, color: string): void {
  if (text.style.color !== color) text.setColor(color);
}

export function offerIcon(offer: Offer): IconName {
  if (offer.type === 'contract' || offer.type === 'relic' || offer.type === 'pet') return 'implant';
  if (offer.type === 'payDebt') return 'credits';
  return offer.type === 'deal' ? offerIcon(offer.gain) : offer.type;
}

/** Dibujo de una oferta: el icono propio del implante o el de su tipo. */
export type Art = IconName | { implant: ImplantId } | { relic: RelicId } | { pet: PetId };

export function offerArt(offer: Offer): Art {
  if (offer.type === 'implant' || offer.type === 'contract') return { implant: offer.id };
  if (offer.type === 'relic') return { relic: offer.id };
  if (offer.type === 'pet') return { pet: offer.id };
  return offerIcon(offer);
}

/** Los contratos se marcan en rojo para distinguirlos de una oferta normal. */
export function offerColor(offer: Offer): number {
  if (offer.type === 'contract') return 0xff2b4d;
  if (offer.type === 'relic') return 0xffa24d;
  if (offer.type === 'pet') return 0x5dffb0;
  return ICON_COLORS[offerIcon(offer)];
}

/** Icono principal de una sala: su recompensa o, si no tiene, su tipo. */
export function nodeIcon(node: RoomNode): IconName {
  // El jefe se anuncia siempre como jefe, aunque al vencerlo dé un implante.
  if (node.kind === 'boss') return 'boss';
  return node.reward ?? node.kind;
}

/** Orden de los iconos en icons.png. */
const ICON_FRAMES: readonly IconName[] = [
  'implant',
  'weapon',
  'heal',
  'credits',
  'fragments',
  'ammo',
  'combat',
  'elite',
  'shop',
  'clinic',
  'terminal',
  'rest',
  'boss',
];

/** Iconos que se vuelven a colocar en cada frame reutilizando siempre las mismas imágenes. */
export class IconPool {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private used = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  begin(): void {
    this.used = 0;
  }

  draw(icon: Art, x: number, y: number, scale = 1, alpha = 1, depth = 0): void {
    let image = this.images[this.used];
    if (image === undefined) {
      image = this.scene.add.image(0, 0, Tex.icons);
      this.images.push(image);
    }
    this.used++;
    if (typeof icon === 'string') image.setTexture(Tex.icons, ICON_FRAMES.indexOf(icon));
    else if ('implant' in icon) image.setTexture(Tex.implants, IMPLANT_IDS.indexOf(icon.implant));
    else if ('relic' in icon) image.setTexture(Tex.relics, RELIC_IDS.indexOf(icon.relic));
    else image.setTexture(Tex.pets, PET_IDS.indexOf(icon.pet));
    image
      .setPosition(x, y)
      .setScale(scale / ICON_RES)
      .setAlpha(alpha)
      .setDepth(depth)
      .setVisible(true);
  }

  end(): void {
    for (let i = this.used; i < this.images.length; i++) this.images[i]?.setVisible(false);
  }
}
