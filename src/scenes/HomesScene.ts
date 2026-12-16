import Phaser from 'phaser';
import { GAME_WIDTH, SceneKey } from '../core/constants';
import { HEROES, type HeroId } from '../data/heroes';
import { HOMES, homeOf } from '../data/homes';
import { unlockAudio } from '../systems/fx/audio';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { portraitFrame, Tex } from '../systems/fx/textures';
import { loadSeen, progress } from '../systems/save/homes';
import { loadHero } from '../systems/save/meta';
import { bindSoundKeys } from '../ui/soundKeys';
import { bindFullscreen, fitMenu } from '../ui/viewport';
import { label } from '../ui/widgets';
import type { HomeSceneData } from './HomeScene';
import { markActiveScene } from './sceneHelpers';

const COLS = 3;
const CARD = { width: 192, height: 132, gap: 12, top: 50 } as const;
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** Elegir a quién visitar: una tarjeta por personaje, con lo que llevas descubierto de su hogar. */
export class HomesScene extends Phaser.Scene {
  private index = 0;
  private leaving = false;
  private g!: Phaser.GameObjects.Graphics;

  constructor() {
    super(SceneKey.Homes);
  }

  init(): void {
    this.leaving = false;
    const saved = HEROES.findIndex(({ id }) => id === loadHero());
    this.index = Math.max(0, saved);
  }

  create(): void {
    this.g = this.add.graphics();
    label(this, 24, 14, 'HOGARES', { size: 18, color: '#ff2bd6' }).setLetterSpacing(2);
    label(this, GAME_WIDTH - 24, 22, 'ELIGE A QUIÉN VISITAR', {
      align: 'right',
      size: 10,
      color: '#28f0ff',
    });
    const seen = loadSeen();
    HEROES.forEach(({ id, name, color }, i) => {
      const { x, y } = this.cardAt(i);
      const home = homeOf(id);
      this.add
        .image(x + 8, y + 8, Tex.portraits, portraitFrame(id))
        .setOrigin(0)
        .setScale(0.8);
      label(this, x + 92, y + 10, name.toUpperCase(), { size: 13, color: css(color) });
      label(this, x + 92, y + 30, home.place, { size: 8, color: '#c9d4ff' })
        .setWordWrapWidth(CARD.width - 100)
        .setLineSpacing(2);
      const { seen: found, total } = progress(seen, id);
      label(this, x + CARD.width - 8, y + 12, `${found}/${total}`, {
        align: 'right',
        size: 10,
        color: found === total ? '#5dffb0' : '#8f95c4',
      });
      label(this, x + 8, y + 88, home.title, { size: 9, color: '#ffffff' }).setWordWrapWidth(
        CARD.width - 16,
      );
      label(this, x + 8, y + 104, home.blurb, { size: 8, color: '#8f95c4' })
        .setWordWrapWidth(CARD.width - 16)
        .setLineSpacing(2);
      this.add
        .zone(x + CARD.width / 2, y + CARD.height / 2, CARD.width, CARD.height)
        .setInteractive({ useHandCursor: true })
        .on(Phaser.Input.Events.POINTER_OVER, () => this.pick(i, false))
        .on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
          if (pointer.button === 0) this.enter(i);
        });
    });
    label(
      this,
      GAME_WIDTH / 2,
      338,
      'Flechas o ratón: elegir   ·   Enter o clic: entrar   ·   Esc: volver',
      {
        align: 'center',
        size: 9,
        color: '#8f95c4',
      },
    );
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      const { code, repeat } = event;
      if (code === 'ArrowLeft' || code === 'KeyA') this.pick(this.index - 1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.pick(this.index + 1);
      else if (code === 'ArrowUp' || code === 'KeyW') this.pick(this.index - COLS);
      else if (code === 'ArrowDown' || code === 'KeyS') this.pick(this.index + COLS);
      else if (repeat) return;
      else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space')
        this.enter(this.index);
      else if (code === 'Escape') this.leave(() => this.scene.start(SceneKey.Title));
    });
    bindSoundKeys(this);
    bindFullscreen(this);
    music.play('title');
    music.setPaused(false);
    this.draw();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => delete this.game.canvas.dataset.home);
    fitMenu(this);
    markActiveScene(this);
  }

  private cardAt(i: number): { x: number; y: number } {
    const left = (GAME_WIDTH - (COLS * CARD.width + (COLS - 1) * CARD.gap)) / 2;
    return {
      x: left + (i % COLS) * (CARD.width + CARD.gap),
      y: CARD.top + Math.floor(i / COLS) * (CARD.height + CARD.gap),
    };
  }

  private pick(index: number, sound = true): void {
    const next = Math.max(0, Math.min(HEROES.length - 1, index));
    if (next === this.index || this.leaving) return;
    this.index = next;
    if (sound) {
      unlockAudio();
      sfx.play('pickup');
    }
    this.draw();
  }

  private draw(): void {
    const g = this.g.clear();
    HEROES.forEach(({ color }, i) => {
      const { x, y } = this.cardAt(i);
      const chosen = i === this.index;
      g.fillStyle(chosen ? color : 0x121030, chosen ? 0.2 : 0.9).fillRect(
        x,
        y,
        CARD.width,
        CARD.height,
      );
      g.lineStyle(chosen ? 2 : 1, chosen ? color : 0x4a4780, 1).strokeRect(
        x,
        y,
        CARD.width,
        CARD.height,
      );
    });
    this.game.canvas.dataset.home = HOMES[this.index]?.hero ?? '';
  }

  private enter(i: number): void {
    const hero = HEROES[i]?.id as HeroId | undefined;
    if (hero === undefined) return;
    this.leave(() => {
      unlockAudio();
      sfx.play('taken');
      const data: HomeSceneData = { hero };
      this.scene.start(SceneKey.Home, data);
    });
  }

  private leave(action: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    action();
  }
}
