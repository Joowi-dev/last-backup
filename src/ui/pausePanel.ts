// Menú de pausa: el cuerpo con un implante en cada parte. Solo se describe lo que se señala;
// los controles y las opciones van en pantallas aparte.
import Phaser from 'phaser';
import { FormLayers } from '../systems/fx/forms';
import { decimal } from '../core/format';
import { WEAPONS } from '../data/balance';
import { VARIANTS } from '../data/variants';
import { IMPLANT_IDS, IMPLANTS, MAX_LEVEL, SLOT_NAMES, type Slot } from '../data/implants';
import { ACTORS, ICON_RES } from '../data/sprites';
import { SYNERGIES, type SynergyId } from '../data/synergies';
import { pet } from '../data/pets';
import { relic, TRANSFORMATIONS } from '../data/relics';
import { heroTexture, Tex } from '../systems/fx/textures';
import { damageText } from '../systems/run/offers';
import type { RunState } from '../systems/run/RunState';
import { OptionsPanel } from './optionsPanel';
import { IconPool, label, paint, type Art } from './widgets';

export type PauseView = 'body' | 'controls' | 'options';
export type PauseAction = 'resume' | 'body' | 'controls' | 'options' | 'exit';

const DEPTH = 6;
const PINK = 0xff2bd6;
const YELLOW = 0xffe14d;
const TILE = 52;
/** Fila de la hoja del protagonista en la que mira al frente. */
const FRONT = 2;

/** Sitio de cada ficha y punto del cuerpo al que apunta su línea, sobre 640x360. */
const PLACES: Record<Slot, { x: number; y: number; toX: number; toY: number }> = {
  eyes: { x: 130, y: 62, toX: 313, toY: 119 },
  arms: { x: 130, y: 134, toX: 299, toY: 150 },
  legs: { x: 130, y: 206, toX: 312, toY: 188 },
  deck: { x: 458, y: 62, toX: 328, toY: 92 },
  nerves: { x: 458, y: 134, toX: 322, toY: 138 },
  skin: { x: 458, y: 206, toX: 330, toY: 158 },
};
/** Orden en que las recorren las flechas. */
const ORDER: readonly Slot[] = ['eyes', 'arms', 'legs', 'deck', 'nerves', 'skin'];

const FOOTER: readonly { text: string; action: PauseAction }[] = [
  { text: 'ESC continuar', action: 'resume' },
  { text: 'C controles', action: 'controls' },
  { text: 'O opciones', action: 'options' },
  { text: 'T salir', action: 'exit' },
];

const CONTROLS: readonly (readonly [string, string])[] = [
  ['WASD', 'Moverse'],
  ['Ratón', 'Apuntar y disparar'],
  ['Espacio', 'Dash'],
  ['Q', 'Hackear lo que señalas'],
  ['V', 'Purgar el calor en una onda'],
  ['X', 'Descarga de RAM: borra balas'],
  ['Clic dcho', 'Habilidad de brazos'],
  ['F', 'Habilidad del s. nervioso'],
  ['R', 'Habilidad de piel'],
  ['E', 'Coger, comprar, firmar'],
  ['1, 2, rueda', 'Cambiar de arma'],
  ['M / N', 'Silenciar todo / la música'],
  ['P', 'Pantalla completa'],
];

type Target = { slot: Slot } | { synergy: SynergyId } | { extra: number };

/** Un objeto, una mascota o una transformación, tal como se enseña en la tira. */
interface Extra {
  art: Art;
  name: string;
  text: string;
  kind: string;
}

function extrasOf(run: RunState): Extra[] {
  return [
    ...[...run.stored.keys()].map((id) => ({
      art: { implant: id },
      name: IMPLANTS[id].name,
      text: [IMPLANTS[id].text, IMPLANTS[id].upgrades[run.levelOf(id) - 2]]
        .filter(Boolean)
        .join(' · '),
      kind: `Implante Nv ${run.levelOf(id)} · ${SLOT_NAMES[IMPLANTS[id].slot]}`,
    })),
    ...run.pets.map((id) => ({ art: { pet: id }, ...pet(id), kind: 'Mascota' })),
    ...run.relics.map((id) => {
      const { name, text, tag } = relic(id);
      const family = tag === undefined ? '' : ` · familia de ${TRANSFORMATIONS[tag].name}`;
      return { art: { relic: id }, name, text, kind: `Objeto${family}` };
    }),
  ];
}

/** Separación de los iconos de la tira: se aprietan si hay muchos. */
const stripStep = (count: number): number => Math.min(20, 600 / Math.max(1, count));

interface Tile {
  slot: Slot;
  icon: Phaser.GameObjects.Image;
  name: Phaser.GameObjects.Text;
}

export class PausePanel {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hero: Phaser.GameObjects.Image;
  private readonly forms: FormLayers;
  private readonly tiles: Tile[];
  private readonly synergyTexts: Phaser.GameObjects.Text[];
  private readonly detailName: Phaser.GameObjects.Text;
  private readonly detailText: Phaser.GameObjects.Text;
  private readonly detailNext: Phaser.GameObjects.Text;
  private readonly footer: Phaser.GameObjects.Text[];
  private readonly controls: Phaser.GameObjects.Text[];
  private readonly variants: Phaser.GameObjects.Text[];
  private readonly weapons: Phaser.GameObjects.Text;
  private readonly options: OptionsPanel;
  private readonly extraIcons: IconPool;
  private extras: Extra[] = [];
  private target: Target = { slot: 'arms' };
  private shown = true;
  private view: PauseView = 'body';
  private synergies: readonly SynergyId[] = [];
  private x0 = 0;
  private y0 = 0;

  constructor(scene: Phaser.Scene) {
    const text = (
      size: number,
      color: string,
      align: 'left' | 'center' | 'right' = 'center',
    ): Phaser.GameObjects.Text => label(scene, 0, 0, '', { size, color, align }).setDepth(DEPTH);
    this.graphics = scene.add.graphics().setDepth(DEPTH - 0.4);
    this.title = text(16, '#ff2bd6').setLetterSpacing(3);
    this.hero = scene.add
      .image(0, 0, Tex.portraits)
      .setScale(3)
      .setDepth(DEPTH - 0.45);
    this.forms = new FormLayers(scene);
    this.tiles = ORDER.map((slot) => ({
      slot,
      icon: scene.add
        .image(0, 0, Tex.implants)
        .setScale(2 / ICON_RES)
        .setDepth(DEPTH),
      name: text(8, '#8f95c4', PLACES[slot].x < 320 ? 'right' : 'left').setText(
        SLOT_NAMES[slot].toUpperCase(),
      ),
    }));
    this.synergyTexts = Array.from({ length: 4 }, () => text(9, '#ffe14d'));
    this.extraIcons = new IconPool(scene);
    this.detailName = text(13, '#ffffff');
    this.detailText = text(10, '#c9d4ff').setLineSpacing(2);
    this.detailNext = text(9, '#ffe14d');
    this.footer = FOOTER.map((item) => text(9, '#8f95c4').setText(item.text));
    this.controls = CONTROLS.flatMap(([key, what]) => [
      text(10, '#28f0ff', 'right').setText(key),
      text(10, '#e8fbff', 'left').setText(what),
    ]);
    this.variants = Object.values(VARIANTS).map(({ name }) =>
      text(9, '#e8fbff', 'left').setText(name),
    );
    this.weapons = text(9, '#8f95c4').setLineSpacing(4);
    this.options = new OptionsPanel(scene, DEPTH);
    this.hide();
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.graphics.clear();
    this.setGroup('none');
    this.title.setVisible(false);
    for (const item of this.footer) item.setVisible(false);
  }

  private setGroup(view: PauseView | 'none'): void {
    const body = view === 'body';
    this.hero.setVisible(body);
    this.forms.each((image) => image.setVisible(body));
    for (const { icon, name } of this.tiles) {
      icon.setVisible(body);
      name.setVisible(body);
    }
    for (const item of [this.detailName, this.detailText, this.detailNext, ...this.synergyTexts]) {
      item.setVisible(body);
    }
    if (!body) {
      this.extraIcons.begin();
      this.extraIcons.end();
    }
    for (const item of [...this.controls, ...this.variants, this.weapons])
      item.setVisible(view === 'controls');
    this.options.setVisible(view === 'options');
  }

  draw(run: RunState, view: PauseView, width: number, height: number): void {
    if (!this.shown || view !== this.view) {
      this.shown = true;
      this.view = view;
      this.title.setVisible(true);
      for (const item of this.footer) item.setVisible(true);
      this.setGroup(view);
    }
    this.x0 = Math.round((width - 640) / 2);
    this.y0 = Math.round((height - 360) / 2);
    const g = this.graphics.clear();
    this.title.setPosition(this.x0 + 320, this.y0 + 10);
    this.title.setText(view === 'controls' ? 'CONTROLES' : view === 'body' ? 'PAUSA' : '');
    this.drawFooter();
    if (view === 'body') this.drawBody(g, run);
    else if (view === 'controls') this.drawControls(g, run);
    else this.options.draw(this.x0 + 320, this.y0 + 180);
  }

  private drawFooter(): void {
    const gap = 26;
    const total = this.footer.reduce((sum, item) => sum + item.width, 0) + gap * 3;
    let x = this.x0 + 320 - total / 2;
    this.footer.forEach((item, i) => {
      const back = i === 0 && this.view !== 'body';
      item.setText(back ? 'ESC volver' : (FOOTER[i]?.text ?? ''));
      item.setPosition(x + item.width / 2, this.y0 + 340);
      x += item.width + gap;
    });
  }

  private drawBody(g: Phaser.GameObjects.Graphics, run: RunState): void {
    const { x0, y0 } = this;
    this.synergies = run.synergies;
    this.extras = extrasOf(run);
    const { target } = this;
    if ('extra' in target && target.extra >= this.extras.length) this.target = { slot: 'arms' };
    if ('synergy' in target && !run.synergies.includes(target.synergy)) {
      this.target = { slot: 'arms' };
    }
    this.hero
      .setTexture(heroTexture(run.hero?.id ?? 'ronin'), FRONT * ACTORS.player.columns)
      .setPosition(x0 + 320, y0 + 140);
    this.forms.set(run.transformations, run.hero?.id ?? 'ronin');
    const { groundY, height } = ACTORS.player;
    const feet = y0 + 140 + (groundY - height / 2) * 3;
    this.forms.place(x0 + 320, feet, FRONT, DEPTH - 0.45, 3);
    this.forms.each((image) => image.setVisible(true));
    for (const { slot, icon, name } of this.tiles) {
      const { x, y, toX, toY } = PLACES[slot];
      const left = x < 320;
      const id = run.implants[slot];
      const chosen = 'slot' in this.target && this.target.slot === slot;
      const middle = y0 + y + TILE / 2;
      const edge = x0 + (left ? x + TILE : x);
      const bend = edge + (left ? 30 : -30);
      const color = chosen ? PINK : 0x4a4690;
      g.lineStyle(chosen ? 1.5 : 1, color, id === undefined ? 0.4 : 1).beginPath();
      g.moveTo(edge, middle).lineTo(bend, middle);
      g.lineTo(x0 + toX, y0 + toY).strokePath();
      g.fillStyle(chosen ? PINK : 0x8f95c4).fillCircle(x0 + toX, y0 + toY, 2);
      if (chosen) g.fillStyle(PINK, 0.2).fillRect(x0 + x - 2, y0 + y - 2, TILE + 4, TILE + 4);
      g.fillStyle(chosen ? 0x2a1046 : 0x121030).fillRect(x0 + x, y0 + y, TILE, TILE);
      g.lineStyle(1, chosen ? PINK : 0x3a3768).strokeRect(x0 + x, y0 + y, TILE, TILE);
      const side = x0 + (left ? x - 8 : x + TILE + 8);
      name.setPosition(side, y0 + y + 14);
      icon.setVisible(id !== undefined);
      if (id === undefined) continue;
      icon.setFrame(IMPLANT_IDS.indexOf(id)).setPosition(x0 + x + TILE / 2, middle);
      const level = run.levelOf(id);
      for (let n = 0; n < MAX_LEVEL; n++) {
        g.fillStyle(n < level ? YELLOW : 0x3a3768);
        const step = left ? -(MAX_LEVEL - n) * 11 + 2 : n * 11;
        g.fillRect(side + step, y0 + y + 29, 9, 4);
      }
    }
    this.drawSynergies(g);
    this.drawExtras(g);
    this.describe(run);
  }

  private drawSynergies(g: Phaser.GameObjects.Graphics): void {
    // Caben cuatro: la ventana sigue a la elegida.
    const shown = this.shownSynergies();
    const count = shown.length;
    this.synergyTexts.forEach((text, i) => {
      const id = shown[i];
      text.setVisible(id !== undefined);
      if (id === undefined) return;
      const x = this.x0 + 320 + (i - (count - 1) / 2) * 130;
      const chosen = 'synergy' in this.target && this.target.synergy === id;
      g.fillStyle(chosen ? 0x4a3a10 : 0x1c1838).fillRect(x - 61, this.y0 + 34, 122, 16);
      g.lineStyle(1, YELLOW, chosen ? 1 : 0.4).strokeRect(x - 61, this.y0 + 34, 122, 16);
      text.setPosition(x, this.y0 + 36).setText(SYNERGIES[id].name);
    });
  }

  private shownSynergies(): readonly SynergyId[] {
    const slots = this.synergyTexts.length;
    const at = 'synergy' in this.target ? this.synergies.indexOf(this.target.synergy) : -1;
    const first = Math.max(0, Math.min(at - 1, this.synergies.length - slots));
    return this.synergies.slice(first, first + slots);
  }

  /** Tira de mascotas y objetos, bajo las fichas del cuerpo. */
  private drawExtras(g: Phaser.GameObjects.Graphics): void {
    const step = stripStep(this.extras.length);
    const left = this.x0 + 320 - ((this.extras.length - 1) * step) / 2;
    this.extraIcons.begin();
    this.extras.forEach(({ art }, i) => {
      const x = left + i * step;
      const y = this.y0 + 264;
      const chosen = 'extra' in this.target && this.target.extra === i;
      if (chosen) g.fillStyle(PINK, 0.45).fillRect(x - 9, y - 9, 18, 18);
      this.extraIcons.draw(art, x, y, 1, 1, DEPTH);
    });
    this.extraIcons.end();
  }

  private describe(run: RunState): void {
    const { target, x0, y0 } = this;
    this.detailName.setPosition(x0 + 320, y0 + 276);
    this.detailText.setPosition(x0 + 320, y0 + 294);
    this.detailNext.setPosition(x0 + 320, y0 + 322);
    if ('extra' in target) {
      const extra = this.extras[target.extra];
      this.detailName.setText(extra?.name ?? '');
      this.detailText.setText(extra?.text ?? '');
      this.detailNext.setText(extra?.kind ?? '');
      return;
    }
    if ('synergy' in target) {
      const { name, text, implants, weapon, relics = [], pets = [] } = SYNERGIES[target.synergy];
      const parts = implants.map((id) => IMPLANTS[id].name);
      parts.push(...relics.map((id) => relic(id).name), ...pets.map((id) => pet(id).name));
      if (weapon !== undefined) parts.push(WEAPONS[weapon].name);
      this.detailName.setText(name);
      this.detailText.setText(text);
      this.detailNext.setText(`Sinergia: ${parts.join(' + ')}`);
      return;
    }
    const { slot } = target;
    const id = run.implants[slot];
    if (id === undefined) {
      this.detailName.setText(SLOT_NAMES[slot]);
      this.detailText.setText('Sin implante');
      this.detailNext.setText('');
      return;
    }
    const { name, text, upgrades } = IMPLANTS[id];
    const level = run.levelOf(id);
    const gained = upgrades[level - 2];
    const next = upgrades[level - 1];
    this.detailName.setText(name);
    this.detailText.setText(gained === undefined ? text : `${text}\n${gained}`);
    this.detailNext.setText(next === undefined ? 'Nivel máximo' : `Siguiente nivel: ${next}`);
  }

  private drawControls(g: Phaser.GameObjects.Graphics, run: RunState): void {
    const { x0, y0 } = this;
    CONTROLS.forEach((_, i) => {
      const y = y0 + 40 + i * 16;
      if (i % 2 === 0) g.fillStyle(0x121030).fillRect(x0 + 150, y - 2, 340, 16);
      this.controls[i * 2]?.setPosition(x0 + 290, y);
      this.controls[i * 2 + 1]?.setPosition(x0 + 310, y);
    });
    const { id } = run.weapon;
    const { name, intervalMs } = WEAPONS[id];
    const others = run.weapons.filter((w) => w.id !== id).map((w) => WEAPONS[w.id].name);
    this.weapons
      .setPosition(x0 + 320, y0 + 236)
      .setWordWrapWidth(600)
      .setText([
        `${name}: daño ${damageText(id)}, ${decimal(1000 / intervalMs, 1)} disparos/s`,
        ...(others.length > 0 ? [`También: ${others.join(', ')}`] : []),
        'Enemigos especiales, por su color:',
      ]);
    const kinds = Object.values(VARIANTS);
    kinds.forEach(({ color }, i) => {
      g.fillStyle(color).fillRect(x0 + 168 + i * 112, y0 + 292, 8, 8);
    });
    this.variants.forEach((text, i) => text.setPosition(x0 + 180 + i * 112, y0 + 290));
  }

  // --- Entrada ---------------------------------------------------------------------------------

  key(code: string, repeat: boolean): void {
    if (this.view === 'options') {
      this.options.key(code, repeat);
      return;
    }
    if (this.view !== 'body') return;
    const list: Target[] = [
      ...ORDER.map((slot) => ({ slot })),
      ...this.synergies.map((synergy) => ({ synergy })),
      ...this.extras.map((_, extra) => ({ extra })),
    ];
    const at = list.findIndex((item) => JSON.stringify(item) === JSON.stringify(this.target));
    const steps: Record<string, number> = {
      ArrowUp: -1,
      KeyW: -1,
      ArrowDown: 1,
      KeyS: 1,
      ArrowLeft: -3,
      KeyA: -3,
      ArrowRight: 3,
      KeyD: 3,
    };
    const step = steps[code];
    if (step === undefined) return;
    this.target = list[(at + step + list.length * 3) % list.length] ?? this.target;
  }

  /** Señala lo que hay bajo el ratón. Con un clic, devuelve lo que se ha pedido, si algo. */
  pointer(x: number, y: number, click: boolean): PauseAction | null {
    const left = x - this.x0;
    const top = y - this.y0;
    if (this.view === 'body') {
      for (const slot of ORDER) {
        const place = PLACES[slot];
        const from = place.x < 320 ? place.x - 80 : place.x;
        if (left < from || left > from + TILE + 80) continue;
        if (top >= place.y && top <= place.y + TILE) this.target = { slot };
      }
      const step = stripStep(this.extras.length);
      const first = 320 - ((this.extras.length - 1) * step) / 2;
      this.extras.forEach((_, extra) => {
        if (Math.abs(left - first - extra * step) > step / 2) return;
        if (top >= 255 && top <= 273) this.target = { extra };
      });
      const shown = this.shownSynergies();
      this.synergyTexts.forEach((text, i) => {
        const synergy = shown[i];
        if (synergy === undefined || Math.abs(x - text.x) > 61) return;
        if (top >= 34 && top <= 50) this.target = { synergy };
      });
    }
    if (this.view === 'options' && this.options.pointer(x, y, click)) return null;
    let over: PauseAction | null = null;
    this.footer.forEach((item, i) => {
      const inside =
        Math.abs(x - item.x) < item.width / 2 + 8 && y > item.y - 6 && y < item.y + item.height + 6;
      paint(item, inside ? '#ffffff' : '#8f95c4');
      if (inside) over = i === 0 && this.view !== 'body' ? 'body' : (FOOTER[i]?.action ?? null);
    });
    return click ? over : null;
  }
}
