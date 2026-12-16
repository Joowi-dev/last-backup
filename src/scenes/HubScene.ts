import Phaser from 'phaser';
import { GAME_WIDTH, SceneKey } from '../core/constants';
import { WEAPONS } from '../data/balance';
import { IMPLANTS, SLOT_NAMES } from '../data/implants';
import { GUN_FRAMES, ICON_RES } from '../data/sprites';
import { SYNERGIES, SYNERGY_IDS } from '../data/synergies';
import { pet } from '../data/pets';
import { relic } from '../data/relics';
import { UNLOCKS, UPGRADE_IDS, UPGRADES, type UnlockDef, type UpgradeId } from '../data/unlocks';
import { unlockAudio } from '../systems/fx/audio';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { Tex } from '../systems/fx/textures';
import { damageText } from '../systems/run/offers';
import { buy, loadMeta, upgradeCost, type MetaProgress } from '../systems/save/meta';
import { bindSoundKeys } from '../ui/soundKeys';
import { bindFullscreen, fitMenu } from '../ui/viewport';
import { IconPool, label } from '../ui/widgets';
import { markActiveScene } from './sceneHelpers';

const TILE = 56;
const GAP = 14;
const COLUMNS = 4;
const LEFT = 44;
const TOP = 78;
const UPGRADE = { x: 352, width: 244, height: 36, gap: 9 } as const;
const BUTTON = { x: GAME_WIDTH / 2, y: 306, width: 170, height: 24 } as const;
const PINK = 0xff2bd6;
const CYAN = 0x28f0ff;
const YELLOW = 0xffe14d;

type Item = UnlockDef | UpgradeId;

/** Entre partidas: gastar fragmentos en que salgan implantes y armas nuevos, y en mejoras pequeñas. */
export class HubScene extends Phaser.Scene {
  private readonly items: readonly Item[] = [...UNLOCKS, ...UPGRADE_IDS];
  private index = 0;
  private leaving = false;
  private meta!: MetaProgress;
  private g!: Phaser.GameObjects.Graphics;
  private icons!: IconPool;
  private guns: (Phaser.GameObjects.Image | null)[] = [];
  private costs: Phaser.GameObjects.Text[] = [];
  private names: Phaser.GameObjects.Text[] = [];
  private balance!: Phaser.GameObjects.Text;
  private title!: Phaser.GameObjects.Text;
  private detail!: Phaser.GameObjects.Text;
  private button!: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Hub);
  }

  init(): void {
    this.index = 0;
    this.leaving = false;
  }

  create(): void {
    this.meta = loadMeta();
    this.g = this.add.graphics();
    this.icons = new IconPool(this);
    label(this, LEFT, 18, 'DESBLOQUEOS', { size: 18, color: '#ff2bd6' }).setLetterSpacing(2);
    label(this, LEFT, 56, 'SALDRÁN EN TUS PARTIDAS', { size: 8, color: '#8f95c4' });
    label(this, UPGRADE.x, 56, 'MEJORAS PERMANENTES', { size: 8, color: '#8f95c4' });
    this.balance = label(this, GAME_WIDTH - LEFT - 22, 20, '', {
      align: 'right',
      size: 16,
      color: '#28f0ff',
    });
    this.guns = UNLOCKS.map((item, i) => {
      if (item.kind !== 'weapon') return null;
      const { x, y } = this.tileAt(i);
      const frame = GUN_FRAMES[item.id];
      return this.add.image(x + TILE / 2, y + 22, Tex.guns, frame).setScale(1.5 / ICON_RES);
    });
    this.costs = this.items.map(() => label(this, 0, 0, '', { size: 9, align: 'center' }));
    this.names = UPGRADE_IDS.map((id) => label(this, 0, 0, UPGRADES[id].name, { size: 10 }));
    const center = GAME_WIDTH / 2;
    this.title = label(this, center, 234, '', { align: 'center', size: 13, color: '#ffffff' });
    this.detail = label(this, center, 252, '', { align: 'center', size: 10 }).setLineSpacing(2);
    this.button = label(this, BUTTON.x, BUTTON.y - 7, '', { align: 'center', size: 11 });
    label(this, center, 338, 'Flechas o ratón: elegir   ·   Enter: comprar   ·   Esc: volver', {
      align: 'center',
      size: 9,
      color: '#8f95c4',
    });

    this.bindInput();
    bindSoundKeys(this);
    bindFullscreen(this);
    music.play('title');
    music.setPaused(false);
    this.show();
    fitMenu(this);
    markActiveScene(this);
  }

  private tileAt(i: number): { x: number; y: number } {
    return {
      x: LEFT + (i % COLUMNS) * (TILE + GAP),
      y: TOP + Math.floor(i / COLUMNS) * (TILE + GAP),
    };
  }

  private areaAt(i: number): { x: number; y: number; width: number; height: number } {
    if (i < UNLOCKS.length) return { ...this.tileAt(i), width: TILE, height: TILE };
    const row = i - UNLOCKS.length;
    return {
      x: UPGRADE.x,
      y: TOP + row * (UPGRADE.height + UPGRADE.gap),
      width: UPGRADE.width,
      height: UPGRADE.height,
    };
  }

  private costOf(item: Item): number | null {
    if (typeof item === 'string') return upgradeCost(this.meta, item);
    return this.meta.unlocks.includes(item.id) ? null : item.cost;
  }

  private show(): void {
    const g = this.g.clear();
    this.icons.begin();
    this.balance.setText(`${this.meta.fragments}`);
    this.icons.draw('fragments', GAME_WIDTH - LEFT - 8, 30, 1.2);
    this.items.forEach((item, i) => {
      const { x, y, width, height } = this.areaAt(i);
      const cost = this.costOf(item);
      const chosen = i === this.index;
      const affordable = cost !== null && cost <= this.meta.fragments;
      const owned = cost === null;
      g.fillStyle(chosen ? 0x2a1046 : 0x121030).fillRect(x, y, width, height);
      g.lineStyle(chosen ? 2 : 1, chosen ? PINK : owned ? CYAN : 0x3a3768);
      g.strokeRect(x, y, width, height);
      const text = this.costs[i];
      const status = owned ? 'LISTO' : `${cost}`;
      text?.setText(status).setColor(owned ? '#28f0ff' : affordable ? '#ffe14d' : '#8f95c4');
      if (typeof item === 'string') {
        this.names[i - UNLOCKS.length]?.setPosition(x + 12, y + 6);
        const total = UPGRADES[item].costs.length;
        for (let n = 0; n < total; n++) {
          g.fillStyle(n < (this.meta.upgrades[item] ?? 0) ? YELLOW : 0x3a3768);
          g.fillRect(x + 12 + n * 14, y + 24, 11, 4);
        }
        text?.setPosition(x + width - 34, y + 12);
        if (!owned) this.icons.draw('fragments', x + width - 14, y + 18, 0.8);
        return;
      }
      if (item.kind === 'implant') {
        this.icons.draw({ implant: item.id }, x + TILE / 2, y + 22, 2, owned ? 1 : 0.75);
      } else this.guns[i]?.setAlpha(owned ? 1 : 0.75);
      text?.setPosition(x + TILE / 2 - (owned ? 0 : 6), y + TILE - 14);
      if (!owned) this.icons.draw('fragments', x + TILE / 2 + 10, y + TILE - 8, 0.7);
    });
    this.icons.end();
    this.describe();
  }

  private describe(): void {
    const item = this.items[this.index];
    if (item === undefined) return;
    const cost = this.costOf(item);
    if (typeof item === 'string') {
      this.title.setText(UPGRADES[item].name);
      this.detail.setText(UPGRADES[item].text);
    } else if (item.kind === 'implant') {
      const { name, text, slot } = IMPLANTS[item.id];
      this.title.setText(`${name} · ${SLOT_NAMES[slot]}`);
      this.detail.setText([text, this.synergyOf(item)].filter((line) => line !== ''));
    } else {
      const { name, pierce, bounces } = WEAPONS[item.id];
      const extra = pierce !== undefined ? ', atraviesa' : bounces !== undefined ? ', rebota' : '';
      this.title.setText(`${name} · Arma`);
      this.detail.setText(
        [`Daño ${damageText(item.id)}${extra}`, this.synergyOf(item)].filter((l) => l !== ''),
      );
    }
    const missing = cost === null ? 0 : cost - this.meta.fragments;
    const ready = cost !== null && missing <= 0;
    this.button.setText(
      cost === null ? 'Ya lo tienes' : ready ? `Comprar por ${cost}` : `Te faltan ${missing}`,
    );
    this.button.setColor(ready ? '#ffffff' : '#8f95c4');
    const { x, y, width, height } = BUTTON;
    this.g.fillStyle(ready ? PINK : 0x2a2750, ready ? 0.45 : 0.6);
    this.g.fillRect(x - width / 2, y - height / 2, width, height);
    this.g.lineStyle(1, ready ? PINK : 0x3a3768);
    this.g.strokeRect(x - width / 2, y - height / 2, width, height);
  }

  /** Sinergia en la que entra la pieza, para saber con qué combina antes de pagarla. */
  private synergyOf(item: UnlockDef): string {
    const id = SYNERGY_IDS.find((key) => {
      const { implants, weapon } = SYNERGIES[key];
      return item.kind === 'weapon' ? weapon === item.id : implants.includes(item.id);
    });
    if (id === undefined) return '';
    const { name, implants, weapon, relics = [], pets = [] } = SYNERGIES[id];
    const others = implants.filter((other) => other !== item.id).map((o) => IMPLANTS[o].name);
    others.push(...relics.map((r) => relic(r).name), ...pets.map((p) => pet(p).name));
    if (weapon !== undefined && weapon !== item.id) others.push(WEAPONS[weapon].name);
    return `Sinergia «${name}» con ${others.join(' y ')}`;
  }

  // --- Entrada ---------------------------------------------------------------------------------

  private bindInput(): void {
    const pressed = new Set<string>();
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      const { code, repeat } = event;
      // La D que abre esta pantalla desde el resumen no mueve la selección hasta soltarla.
      if (!repeat) pressed.add(code);
      else if (!pressed.has(code)) return;
      if (code === 'ArrowLeft' || code === 'KeyA') this.move(-1, 0);
      else if (code === 'ArrowRight' || code === 'KeyD') this.move(1, 0);
      else if (code === 'ArrowUp' || code === 'KeyW') this.move(0, -1);
      else if (code === 'ArrowDown' || code === 'KeyS') this.move(0, 1);
      else if (repeat) return;
      else if (['Enter', 'NumpadEnter', 'Space'].includes(code)) this.purchase();
      else if (code === 'Escape') this.leave();
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0) return;
      const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const hit = this.items.findIndex((_, i) => {
        const area = this.areaAt(i);
        return x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height;
      });
      if (hit >= 0) this.select(hit);
      else if (Math.abs(x - BUTTON.x) < BUTTON.width / 2 && Math.abs(y - BUTTON.y) < 14) {
        this.purchase();
      }
    });
  }

  /** Salta a lo más cercano en la dirección pedida. */
  private move(dx: number, dy: number): void {
    const center = (i: number): { x: number; y: number } => {
      const { x, y, width, height } = this.areaAt(i);
      return { x: Math.min(x + width / 2, x + TILE / 2), y: y + height / 2 };
    };
    const from = center(this.index);
    let best = -1;
    let bestScore = Infinity;
    this.items.forEach((_, i) => {
      const to = center(i);
      const along = (to.x - from.x) * dx + (to.y - from.y) * dy;
      const across = Math.abs((to.x - from.x) * dy) + Math.abs((to.y - from.y) * dx);
      if (along < 8) return;
      const score = along + across * 3;
      if (score < bestScore) {
        best = i;
        bestScore = score;
      }
    });
    if (best >= 0) this.select(best);
  }

  private select(index: number): void {
    unlockAudio();
    sfx.play('pickup');
    this.index = index;
    this.show();
  }

  private purchase(): void {
    const item = this.items[this.index];
    if (item === undefined || this.leaving) return;
    unlockAudio();
    const done = buy(item);
    sfx.play(done ? 'clear' : 'denied');
    if (!done) return;
    this.meta = loadMeta();
    this.show();
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start(SceneKey.Title);
  }
}
