import Phaser from 'phaser';
import { GAME_WIDTH, Palette, SceneKey } from '../core/constants';
import { generateSeed } from '../core/rng';
import { WEAPONS } from '../data/balance';
import { heroById, HEROES, type HeroId } from '../data/heroes';
import { ACTORS } from '../data/sprites';
import { unlockAudio } from '../systems/fx/audio';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { heroTexture, portraitFrame, Tex } from '../systems/fx/textures';
import { loadHero, saveHero } from '../systems/save/meta';
import { soundFooter } from '../ui/soundKeys';
import { bindFullscreen, fitMenu } from '../ui/viewport';
import { label } from '../ui/widgets';
import type { RunSceneData } from './RunScene';
import { markActiveScene, readDebugParams } from './sceneHelpers';

const WALK_FRAME_MS = 110;
/** Fila de la hoja en la que camina en diagonal hacia la cámara. */
const THREE_QUARTERS = 1;
const CARD = { y: 69, width: 84, height: 80, gap: 99 } as const;
const PANEL = { x: 24, y: 116, width: GAME_WIDTH - 48, height: 188 } as const;
/** Retrato grande. */
const FACE = { x: 34, y: 128, size: 144 } as const;
const BUTTON = { x: GAME_WIDTH / 2, y: 321, width: 190, height: 22 } as const;
const TEXT = { x: 194, width: 322 } as const;
/** Caja del modelo que camina, a la derecha de la ficha. */
const WALKER_BOX = { x: 532, width: PANEL.x + PANEL.width - 532 } as const;

const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

export interface SelectSceneData {
  /** Sala a la que entrar (?room=); `null` = partida normal. */
  room: string | null;
}

/** Selección de personaje antes de la partida: los seis a la vista y la ficha del elegido. */
export class SelectScene extends Phaser.Scene {
  private index = 0;
  private room: string | null = null;
  private leaving = false;
  private cards: Phaser.GameObjects.Image[] = [];
  private frames!: Phaser.GameObjects.Graphics;
  private portrait!: Phaser.GameObjects.Image;
  private walker!: Phaser.GameObjects.Image;
  private nameText!: Phaser.GameObjects.Text;
  private loreText!: Phaser.GameObjects.Text;
  private passiveName!: Phaser.GameObjects.Text;
  private passiveText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Select);
  }

  init({ room }: SelectSceneData): void {
    this.room = room;
    this.leaving = false;
    this.cards = [];
    const saved = loadHero();
    this.index = Math.max(
      0,
      HEROES.findIndex(({ id }) => id === saved),
    );
  }

  create(): void {
    label(this, GAME_WIDTH / 2, 8, 'ELIGE PERSONAJE', {
      align: 'center',
      size: 16,
      color: Palette.magentaCss,
    });
    this.frames = this.add.graphics();

    HEROES.forEach(({ id, name }, i) => {
      const x = this.cardX(i);
      const face = this.add.image(x, CARD.y - 7, Tex.portraits, portraitFrame(id));
      this.cards.push(face.setDisplaySize(60, 60));
      label(this, x, CARD.y + CARD.height / 2 - 15, name, { align: 'center', size: 9 });
      // El primer clic elige; sobre el que ya está elegido, empieza.
      this.button(x, CARD.y, CARD.width, CARD.height, () => {
        if (i === this.index) this.startRun();
        else this.select(i);
      });
    });

    this.portrait = this.add
      .image(FACE.x, FACE.y, Tex.portraits)
      .setOrigin(0)
      .setDisplaySize(FACE.size, FACE.size);
    // La figura queda medio píxel a la izquierda y arriba del centro de su fotograma.
    const walkerX = WALKER_BOX.x + WALKER_BOX.width / 2 + 1;
    const walkerY = PANEL.y + PANEL.height / 2 + 1;
    this.walker = this.add.image(walkerX, walkerY, heroTexture(this.heroId)).setScale(2);
    const top = PANEL.y;
    this.nameText = label(this, TEXT.x, top + 9, '', { size: 20 });
    this.loreText = label(this, TEXT.x, top + 36, '', { size: 10 });
    this.passiveName = label(this, TEXT.x, top + 116, '', { size: 12 });
    this.weaponText = label(this, TEXT.x, top + 96, '', { size: 10, color: '#ffe14d' });
    this.passiveText = label(this, TEXT.x, top + 133, '', { size: 10, color: '#ffffff' });
    // Sin interlineado extra en la historia: las de cuatro líneas no llegan al arma de serie.
    this.loreText.setWordWrapWidth(TEXT.width).setLineSpacing(0);
    this.passiveText.setWordWrapWidth(TEXT.width).setLineSpacing(3);

    label(this, BUTTON.x, BUTTON.y - 7, 'EMPEZAR (Enter)', { align: 'center', size: 11 });
    this.button(BUTTON.x, BUTTON.y, BUTTON.width, BUTTON.height, () => this.startRun());
    soundFooter(this, GAME_WIDTH / 2, 341, '← → o 1-6: elegir   ·   Esc: volver al título   ·   ');

    this.bindKeys();
    this.show();
    music.play('title');
    music.setPaused(false);
    // La de la partida se descarga mientras se elige.
    music.preload('combat');
    bindFullscreen(this);
    fitMenu(this);
    markActiveScene(this);
  }

  /** El elegido camina junto a su ficha. */
  override update(time: number): void {
    const { walk, columns } = ACTORS.player;
    const step = walk[Math.floor(time / WALK_FRAME_MS) % walk.length] ?? 0;
    this.walker.setFrame(THREE_QUARTERS * columns + step);
  }

  private get heroId(): HeroId {
    return (HEROES[this.index] ?? HEROES[0]).id;
  }

  private cardX(i: number): number {
    return GAME_WIDTH / 2 + (i - (HEROES.length - 1) / 2) * CARD.gap;
  }

  private button(x: number, y: number, width: number, height: number, action: () => void): void {
    this.add
      .zone(x, y, width, height)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
        if (pointer.button === 0) action();
      });
  }

  private bindKeys(): void {
    const pressed = new Set<string>();
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      const { code, repeat } = event;
      // Una flecha que ya venía pulsada del título no cambia de personaje hasta soltarla.
      if (!repeat) pressed.add(code);
      else if (!pressed.has(code)) return;
      if (code === 'ArrowLeft' || code === 'KeyA') this.select(this.index - 1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.select(this.index + 1);
      else if (repeat) return;
      else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.startRun();
      else if (code === 'Escape') this.leave(() => this.scene.start(SceneKey.Title));
      else {
        const digit = Number(event.key);
        if (digit >= 1 && digit <= HEROES.length) this.select(digit - 1);
      }
    });
  }

  private select(index: number): void {
    if (this.leaving) return;
    this.index = (index + HEROES.length) % HEROES.length;
    saveHero(this.heroId);
    unlockAudio();
    sfx.play('pickup');
    this.show();
  }

  private show(): void {
    const id = this.heroId;
    const { name, lore, color, passive } = heroById(id);
    this.portrait.setFrame(portraitFrame(id));
    this.walker.setTexture(heroTexture(id));
    this.nameText.setText(name.toUpperCase()).setColor(css(color));
    this.loreText.setText(lore);
    this.passiveName.setText(`PASIVA · ${passive.name}`).setColor(css(color));
    this.passiveText.setText(passive.text);
    this.weaponText.setText(`ARMA DE SERIE · ${WEAPONS[heroById(id).weapon].name}`);

    const g = this.frames.clear();
    HEROES.forEach((hero, i) => {
      const chosen = i === this.index;
      const left = this.cardX(i) - CARD.width / 2;
      const top = CARD.y - CARD.height / 2;
      g.fillStyle(hero.color, chosen ? 0.22 : 0.05).fillRect(left, top, CARD.width, CARD.height);
      g.lineStyle(chosen ? 2 : 1, chosen ? hero.color : 0x4a4780, 1);
      g.strokeRect(left, top, CARD.width, CARD.height);
    });
    g.fillStyle(0x121030, 0.9).fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    g.fillStyle(color).fillRect(FACE.x - 2, FACE.y - 2, FACE.size + 4, FACE.size + 4);
    g.fillStyle(color, 0.12).fillRect(WALKER_BOX.x, PANEL.y, WALKER_BOX.width, PANEL.height);
    g.fillStyle(color, 0.12).fillRect(TEXT.x - 8, PANEL.y + 110, 340, 72);
    g.lineStyle(1, color, 0.9).strokeRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    const { x, y, width, height } = BUTTON;
    g.fillStyle(color, 0.3).fillRect(x - width / 2, y - height / 2, width, height);
    g.lineStyle(1, color, 1).strokeRect(x - width / 2, y - height / 2, width, height);
    this.cards.forEach((card, i) => card.setAlpha(i === this.index ? 1 : 0.55));
    this.game.canvas.dataset.hero = id;
  }

  private startRun(): void {
    this.leave(() => {
      saveHero(this.heroId);
      unlockAudio();
      sfx.play('taken');
      const seed = readDebugParams(this).seed ?? generateSeed();
      const data: RunSceneData = { seed, room: this.room };
      this.scene.start(SceneKey.Run, data);
    });
  }

  /** Solo se sale una vez, aunque lleguen dos pulsaciones en el mismo frame. */
  private leave(action: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    action();
  }
}
