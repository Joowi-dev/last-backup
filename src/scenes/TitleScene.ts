import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../core/constants';
import { generateSeed, Rng } from '../core/rng';
import { unlockAudio } from '../systems/fx/audio';
import { music } from '../systems/fx/music';
import { Tex } from '../systems/fx/textures';
import { sfx } from '../systems/fx/sfx';
import type { HeroId } from '../data/heroes';
import { hasHero, loadHero, loadMeta } from '../systems/save/meta';
import { MenuList } from '../ui/menuList';
import { OptionsPanel } from '../ui/optionsPanel';
import { bindSoundKeys } from '../ui/soundKeys';
import {
  ART,
  createTitleTextures,
  LOGO_SCALE,
  SIGN_PAD,
  SIGNS,
  TitleTex,
  titleHeroFrame,
} from '../ui/titleArt';
import { bindFullscreen, fitMenu } from '../ui/viewport';
import { label } from '../ui/widgets';
import type { RunSceneData } from './RunScene';
import type { SelectSceneData } from './SelectScene';
import { markActiveScene, readDebugParams } from './sceneHelpers';

type View = 'menu' | 'options' | 'credits';

const CREDITS = [
  ['Diseño, código y arte', 'Joel Mendoza Acosta'],
  ['Música del título y de los jefes', 'ansimuz · CC0'],
  ['Música de la partida', 'Tsorthan Grove · CC0'],
  ['Motor', 'Phaser'],
] as const;

const HERO_FRAME_MS = 240;
const DROPS = 260;
const CARS = 5;
/** Cuánto se mueve cada capa con el ratón, en píxeles. */
const DEPTHS = { sky: 1, tower: 2, middle: 4, near: 7, roof: 11 } as const;
/** Anillo de la Torre Halcyon: semiejes en píxeles y tramos con que se dibuja cada mitad. */
const RING = { rx: 40, ry: 7, steps: 24 } as const;
type Layer = keyof typeof DEPTHS;

/** Portada: azotea frente a la torre, con el menú principal. */
export class TitleScene extends Phaser.Scene {
  private leaving = false;
  private view: View = 'menu';
  private menu!: MenuList;
  private panel!: OptionsPanel;
  private credits: Phaser.GameObjects.Text[] = [];
  private shade!: Phaser.GameObjects.Graphics;
  private layers: { image: Phaser.GameObjects.Image; x: number; y: number; layer: Layer }[] = [];
  private signs: Phaser.GameObjects.Image[] = [];
  private hero!: Phaser.GameObjects.Image;
  private heroId: HeroId = 'ronin';
  private logo!: Phaser.GameObjects.Image;
  /** Mitad del anillo que queda detrás de la torre, y la de delante con el resto del cielo. */
  private ringBack!: Phaser.GameObjects.Graphics;
  private ring!: Phaser.GameObjects.Graphics;
  private rain!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  private drops: { x: number; y: number; length: number; speed: number }[] = [];
  private cars: { y: number; speed: number; offset: number; color: number }[] = [];
  private drift = { x: 0, y: 0 };

  constructor() {
    super(SceneKey.Title);
  }

  init(): void {
    this.leaving = false;
    this.view = 'menu';
    this.layers = [];
    this.signs = [];
    this.drift = { x: 0, y: 0 };
  }

  create(): void {
    createTitleTextures(this);
    this.buildScenery();

    this.logo = this.add
      .image(22, 36, TitleTex.logo)
      .setOrigin(0)
      .setScale(1 / LOGO_SCALE)
      .setDepth(20);
    label(this, 33, 168, 'NUEVA MERIDIA · 2097', { size: 8, color: '#ffb9dc' })
      .setDepth(20)
      .setLetterSpacing(2);

    this.menu = new MenuList(
      this,
      30,
      190,
      [
        { text: 'JUGAR', action: () => this.play() },
        { text: 'PERSONAJE', action: () => this.openSelect() },
        { text: 'DESBLOQUEOS', action: () => this.leave(() => this.scene.start(SceneKey.Hub)) },
        { text: 'BESTIARIO', action: () => this.leave(() => this.scene.start(SceneKey.Bestiary)) },
        { text: 'HOGARES', action: () => this.leave(() => this.scene.start(SceneKey.Homes)) },
        { text: 'OPCIONES', action: () => this.show('options') },
        { text: 'CRÉDITOS', action: () => this.show('credits') },
      ],
      21,
    );
    const meta = loadMeta();
    const { seed } = readDebugParams(this);
    label(
      this,
      31,
      GAME_HEIGHT - 20,
      [
        'Alpha',
        ...(meta.runs > 0 ? [`Partidas ${meta.runs}`, `Victorias ${meta.wins}`] : []),
        ...(meta.debt > 0 ? [`Deuda ${meta.debt.toLocaleString('es-ES')}`] : []),
        ...(seed === null ? [] : [`Semilla ${seed}`]),
      ].join(' · '),
      { size: 8, color: '#8f86b8' },
    ).setDepth(20);

    this.shade = this.add.graphics().setDepth(29).setVisible(false);
    this.shade.fillStyle(0x060414, 0.9).fillRect(-ART.left, -300, ART.width, ART.height + 600);
    this.panel = new OptionsPanel(this, 30);
    this.credits = this.buildCredits();
    this.hint = label(this, GAME_WIDTH / 2, 322, 'Esc o clic fuera: volver', {
      align: 'center',
      size: 9,
      color: '#8f95c4',
    })
      .setDepth(31)
      .setVisible(false);

    this.bindInput();
    bindSoundKeys(this);
    bindFullscreen(this);
    music.play('title');
    // No puede sonar hasta la primera pulsación: que para entonces ya esté descargada.
    music.preload('title');
    music.setPaused(false);
    fitMenu(this);
    markActiveScene(this);
    this.game.canvas.dataset.view = this.view;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => delete this.game.canvas.dataset.view);
  }

  // --- Escena ----------------------------------------------------------------------------------

  private addLayer(key: string, x: number, y: number, layer: Layer): Phaser.GameObjects.Image {
    const image = this.add.image(0, 0, key).setOrigin(0);
    this.layers.push({ image, x: x - ART.left, y: y - ART.top, layer });
    return image;
  }

  private buildScenery(): void {
    const rng = new Rng('lluvia');
    this.addLayer(TitleTex.sky, 0, 0, 'sky').setScale(1.01);
    this.ringBack = this.add.graphics();
    this.addLayer(TitleTex.tower, 541, 0, 'tower');
    this.ring = this.add.graphics();
    this.addLayer(TitleTex.middle, 0, 0, 'middle');
    SIGNS.forEach(({ x, y }, i) => {
      this.signs.push(this.addLayer(`${TitleTex.sign}${i}`, x - SIGN_PAD, y - SIGN_PAD, 'middle'));
    });
    this.addLayer(TitleTex.near, 0, 0, 'near');
    this.addLayer(TitleTex.roof, 0, 0, 'roof');
    // De espaldas en la azotea: el protagonista elegido.
    this.heroId = loadHero();
    this.hero = this.addLayer(Tex.titleHeroes, 588, 161, 'roof');
    this.hero.setFrame(titleHeroFrame(this.heroId, 0));
    // En pantallas casi cuadradas se ve por debajo del dibujo: se prolongan la ciudad y la azotea.
    const floor = ART.height - ART.top - 8;
    const below = this.add.graphics();
    below.fillStyle(0x0e0828).fillRect(-ART.left, floor, ART.width, 300);
    below.fillStyle(0x060413).fillRect(560 - ART.left, floor, ART.width, 300);
    this.rain = this.add.graphics();
    this.add.image(-ART.left, -ART.top, TitleTex.veil).setOrigin(0).setScale(1, 2);
    this.drops = Array.from({ length: DROPS }, () => ({
      x: rng.float(0, ART.width + 60),
      y: rng.float(0, ART.height),
      length: rng.int(5, 12),
      speed: rng.float(0.35, 0.6),
    }));
    this.cars = Array.from({ length: CARS }, (_, i) => ({
      y: rng.int(150, 250),
      speed: rng.float(0.02, 0.05) * (i % 2 === 0 ? 1 : -1),
      offset: rng.float(0, ART.width),
      color: i % 2 === 0 ? 0xffe9a8 : 0xff3b5c,
    }));
  }

  override update(time: number, delta: number): void {
    const pointer = this.input.activePointer;
    const { width, height } = this.scale;
    // Las capas siguen un poco al ratón; las lejanas, menos.
    const ease = Math.min(1, delta / 260);
    this.drift.x += ((pointer.x / width - 0.5) * 2 - this.drift.x) * ease;
    this.drift.y += ((pointer.y / height - 0.5) * 2 - this.drift.y) * ease;
    for (const { image, x, y, layer } of this.layers) {
      image.setPosition(x - this.drift.x * DEPTHS[layer], y - (this.drift.y * DEPTHS[layer]) / 3);
    }
    this.hero.setFrame(titleHeroFrame(this.heroId, Math.floor(time / HERO_FRAME_MS)));
    this.signs.forEach((sign, i) => {
      // Cada rótulo falla a su ritmo.
      const beat = Math.sin(time / (310 + i * 70) + i * 2) + Math.sin(time / 47 + i * 5) * 0.4;
      sign.setAlpha(beat > 1.15 ? 0.35 : 0.9 + beat * 0.07);
    });
    // Fallo breve del logotipo cada pocos segundos.
    const glitch = time % 5200 < 110;
    this.logo.setX(glitch ? 22 + (Math.floor(time / 30) % 2 === 0 ? 4 : -3) : 22);
    this.drawSky(time);
    this.drawRain(time);
    this.menu.draw(delta);
    this.panel.draw(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 8);
  }

  /** Tramo de la elipse del anillo entre dos ángulos, como una línea quebrada. */
  private arc(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    from: number,
    to: number,
  ): void {
    g.beginPath();
    for (let i = 0; i <= RING.steps; i++) {
      const angle = from + ((to - from) * i) / RING.steps;
      const px = x + Math.cos(angle) * RING.rx;
      const py = y + Math.sin(angle) * RING.ry;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.strokePath();
  }

  private drawSky(time: number): void {
    const g = this.ring.clear();
    const back = this.ringBack.clear();
    const x = 601 - ART.left - this.drift.x * DEPTHS.tower;
    const y = 152 - ART.top;
    // Se mira desde abajo: la mitad de arriba es la cercana y la de abajo pasa por detrás de la torre.
    const glow = 0.75 + 0.25 * Math.sin(time / 700);
    this.arc(back.lineStyle(2, 0x49e3ff, glow * 0.6), x, y, 0, Math.PI);
    this.arc(g.lineStyle(2, 0x49e3ff, glow), x, y, Math.PI, Math.PI * 2);
    // Luz que da vueltas al anillo: por detrás, la tapa la torre.
    const turn = time / 900;
    const near = Math.sin(turn) < 0;
    (near ? g : back)
      .fillStyle(0xffffff, near ? 1 : 0.6)
      .fillRect(x + Math.cos(turn) * RING.rx - 1, y + Math.sin(turn) * RING.ry - 1, 3, 2);
    g.fillStyle(0xff3b5c, time % 1800 < 900 ? 1 : 0.25).fillRect(x - 3, y - 85, 4, 3);
    for (const { y: lane, speed, offset, color } of this.cars) {
      const span = ART.width + 40;
      const at = (((offset + time * speed) % span) + span) % span;
      const left = at - 20 - ART.left;
      const tail = speed > 0 ? -7 : 2;
      g.fillStyle(color, 0.35).fillRect(left + tail, lane - ART.top, 7, 1);
      g.fillStyle(color).fillRect(left, lane - ART.top, 2, 1);
    }
  }

  private drawRain(time: number): void {
    const g = this.rain.clear();
    this.drops.forEach(({ x, y, length, speed }, i) => {
      const fall = (y + time * speed) % (ART.height + 20);
      const left = x - fall * 0.12 - ART.left;
      g.fillStyle(0xbfe9ff, 0.2 + (i % 5) * 0.07).fillRect(left, fall - 20 - ART.top, 1, length);
    });
  }

  private buildCredits(): Phaser.GameObjects.Text[] {
    const center = GAME_WIDTH / 2;
    const title = label(this, center, 84, 'CRÉDITOS', {
      align: 'center',
      size: 16,
      color: '#ff2bd6',
    });
    const lines = CREDITS.flatMap(([role, who], i) => [
      label(this, center - 10, 130 + i * 30, role, { align: 'right', size: 10, color: '#8f95c4' }),
      label(this, center + 10, 129 + i * 30, who, { size: 11, color: '#ffffff' }),
    ]);
    return [title, ...lines].map((text) => text.setDepth(30).setVisible(false));
  }

  // --- Menú ------------------------------------------------------------------------------------

  private show(view: View): void {
    this.view = view;
    const open = view !== 'menu';
    this.shade.setVisible(open);
    this.hint.setVisible(open);
    this.panel.setVisible(view === 'options');
    for (const text of this.credits) text.setVisible(view === 'credits');
    this.game.canvas.dataset.view = view;
    sfx.play('pickup');
  }

  private bindInput(): void {
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      const { code, repeat } = event;
      unlockAudio();
      if (this.view !== 'menu') {
        if (code === 'Escape' && !repeat) this.show('menu');
        else if (this.view === 'options') this.panel.key(code, repeat);
        return;
      }
      if (code === 'ArrowDown' || code === 'KeyS') this.step(1);
      else if (code === 'ArrowUp' || code === 'KeyW') this.step(-1);
      // Se ignora la autorrepetición: una tecla mantenida desde otra pantalla no debe entrar sola.
      else if (!repeat && ['Enter', 'NumpadEnter', 'Space'].includes(code)) this.menu.activate();
    });
    const place = (pointer: Phaser.Input.Pointer): { x: number; y: number } =>
      this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      const { x, y } = place(pointer);
      if (this.view === 'options') this.panel.pointer(x, y, false);
      const over = this.view === 'menu' && this.menu.point(x, y);
      this.input.setDefaultCursor(over ? 'pointer' : 'default');
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      unlockAudio();
      if (pointer.button !== 0) return;
      const { x, y } = place(pointer);
      if (this.view === 'menu') {
        if (this.menu.point(x, y)) this.menu.activate();
      } else if (this.view !== 'options' || !this.panel.pointer(x, y, true)) this.show('menu');
    });
  }

  private step(by: number): void {
    this.menu.move(by);
    sfx.play('telegraph');
  }

  /** Con un personaje ya elegido se entra directamente; la primera vez se pasa por el menú. */
  private play(): void {
    if (!hasHero()) {
      this.openSelect();
      return;
    }
    this.leave(() => {
      const seed = readDebugParams(this).seed ?? generateSeed();
      const data: RunSceneData = { seed, room: null };
      this.scene.start(SceneKey.Run, data);
    });
  }

  private openSelect(): void {
    const data: SelectSceneData = { room: null };
    this.leave(() => this.scene.start(SceneKey.Select, data));
  }

  /** Solo se sale una vez, aunque lleguen dos pulsaciones en el mismo frame. */
  private leave(action: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    this.input.setDefaultCursor('default');
    sfx.play('taken');
    action();
  }
}
