import Phaser from 'phaser';
import { pet } from '../data/pets';
import { QUESTS, type QuestStat } from '../data/quests';
import { relic } from '../data/relics';
import { currentQuest, stepOf } from '../systems/run/quests';
import { questLine } from '../systems/run/quests';
import { acceptQuest, loadMeta } from '../systems/save/meta';
import { GAME_WIDTH, SceneKey } from '../core/constants';
import { HEROES, heroById, type HeroId } from '../data/heroes';
import {
  FLICKER,
  FLICKER_MS,
  HOME_TILE,
  homeOf,
  inspectable,
  type Home,
  type HomeProp,
} from '../data/homes';
import { ACTORS, directionRow } from '../data/sprites';
import { unlockAudio } from '../systems/fx/audio';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { heroTexture, homeTexture, portraitFrame, Tex } from '../systems/fx/textures';
import {
  colliders,
  FOOT_RADIUS,
  moveCircle,
  nearestProp,
  nextLine,
  NPC_RADIUS,
  propAt,
  propRect,
  ROOM_WIDTH,
  TALK_REACH,
  type Point,
  type Rect,
} from '../systems/homes/homeMap';
import {
  isSeen,
  loadSeen,
  type HomeSeen,
  markSeen,
  progress,
  saveSeen,
} from '../systems/save/homes';
import { loadHero } from '../systems/save/meta';
import { bindSoundKeys } from '../ui/soundKeys';
import { bindFullscreen, fitMenu } from '../ui/viewport';
import { label } from '../ui/widgets';
import { markActiveScene } from './sceneHelpers';

export interface HomeSceneData {
  hero: HeroId;
}

/** Esquina de la habitación en pantalla. */
const ROOM = { x: (GAME_WIDTH - ROOM_WIDTH) / 2, y: 38 } as const;
const SPEED = 125;
const QUEST_GOALS: Record<QuestStat, string> = {
  kills: 'bajas',
  hacks: 'hackeos',
  credits: 'créditos',
  overheats: 'sobrecalentamientos',
  bosses: 'jefes',
  damageTaken: 'integridad perdida',
};
const IDLE_MS = 520;
/** Letras reveladas por segundo en el diálogo. */
const TYPE_RATE = 70;
const BOX = { x: 20, y: 258, width: GAME_WIDTH - 40, height: 84 } as const;
const FACE_SIZE = 64;
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

type Target = { kind: 'npc' } | { kind: 'prop'; prop: HomeProp };

interface Dialog {
  title: string;
  body: string;
  color: number;
  /** Cara del personaje, o `null` para un objeto. */
  face: HeroId | null;
  icon: HomeProp | null;
  fresh: boolean;
  shown: number;
}

/** Un hogar: se anda, se habla con quien vive allí y se examinan sus cosas. Sin combate. */
export class HomeScene extends Phaser.Scene {
  private heroId: HeroId = 'ronin';
  private visitorId: HeroId = 'nomad';
  private leaving = false;
  private pos: Point = { x: 0, y: 0 };
  private heading = Math.PI / 2;
  private walked = 0;
  private moving = false;
  private clock = 0;
  private said = 0;
  private seen: HomeSeen = {};
  private dialog: Dialog | null = null;
  private keys!: Record<
    'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd',
    Phaser.Input.Keyboard.Key
  >;
  private rects: Rect[] = [];
  private visitor!: Phaser.GameObjects.Image;
  private visitorShadow!: Phaser.GameObjects.Ellipse;
  private owner!: Phaser.GameObjects.Image;
  private marks!: Phaser.GameObjects.Graphics;
  private heights: Record<string, number> = {};
  private alerts = new Map<string, Phaser.GameObjects.Text>();
  private prompt!: Phaser.GameObjects.Text;
  private counter!: Phaser.GameObjects.Text;
  private questText!: Phaser.GameObjects.Text;
  private panel!: Phaser.GameObjects.Graphics;
  private face!: Phaser.GameObjects.Image;
  private icon!: Phaser.GameObjects.Image;
  private nameText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Home);
  }

  private propImages = new Map<string, Phaser.GameObjects.Image>();

  init(data: Partial<HomeSceneData>): void {
    this.heroId = HEROES.some(({ id }) => id === data.hero) ? (data.hero ?? 'ronin') : 'ronin';
    const own = loadHero();
    this.visitorId =
      own !== this.heroId ? own : (HEROES.find(({ id }) => id !== this.heroId)?.id ?? 'nomad');
    this.leaving = false;
    this.dialog = null;
    this.said = 0;
    this.walked = 0;
    this.moving = false;
    this.clock = 0;
    this.heading = Math.PI / 2;
    this.alerts = new Map();
    this.seen = loadSeen();
  }

  preload(): void {
    const key = homeTexture(this.heroId);
    if (this.textures.exists(key)) return;
    this.load.atlas(key, `assets/sprites/${key}.png`, `assets/sprites/${key}.json`);
  }

  /** Humo, neones que fallan y brillos que laten sobre algunos objetos del hogar. */
  private addAmbient(home: Home): void {
    const { ambient } = home;
    if (ambient === undefined) return;
    const top = (id: string): { x: number; y: number; depth: number } | null => {
      const image = this.propImages.get(id);
      if (image === undefined) return null;
      return { x: image.x, y: image.y - image.height, depth: image.depth + 0.5 };
    };
    for (const id of ambient.smoke ?? []) {
      const at = top(id);
      if (at === null) continue;
      this.add
        .particles(at.x, at.y + 4, Tex.glow, {
          frequency: 260,
          lifespan: 1900,
          speedY: { min: -22, max: -12 },
          speedX: { min: -4, max: 4 },
          scale: { start: 0.12, end: 0.42 },
          alpha: { start: 0.28, end: 0 },
          tint: 0x9a96b0,
        })
        .setDepth(at.depth + 1);
    }
    (ambient.glow ?? []).forEach(({ prop, color }, i) => {
      const at = top(prop);
      if (at === null) return;
      const glow = this.add
        .image(at.x, at.y + 6, Tex.glow)
        .setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.9)
        .setAlpha(0.3)
        .setDepth(at.depth);
      this.tweens.add({
        targets: glow,
        alpha: 0.55,
        duration: 900 + i * 170,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut',
      });
    });
    const flickering = (ambient.flicker ?? [])
      .map((id) => this.propImages.get(id))
      .filter((image) => image !== undefined);
    if (flickering.length === 0) return;
    let tick = 0;
    this.time.addEvent({
      delay: FLICKER_MS,
      loop: true,
      callback: () => {
        tick++;
        flickering.forEach((image, i) => {
          image.setAlpha(FLICKER[(tick + i * 7) % FLICKER.length] ?? 1);
        });
      },
    });
  }

  create(): void {
    this.propImages = new Map();
    const home = homeOf(this.heroId);
    const owner = heroById(this.heroId);
    this.rects = colliders(home);
    const npcAt = { x: home.npc.x * HOME_TILE, y: home.npc.y * HOME_TILE };
    // El que vive allí también estorba.
    this.rects.push({
      x: npcAt.x - NPC_RADIUS,
      y: npcAt.y - NPC_RADIUS,
      w: NPC_RADIUS * 2,
      h: NPC_RADIUS * 2,
    });
    this.pos = { x: home.spawn.x * HOME_TILE, y: home.spawn.y * HOME_TILE };

    const atlas = homeTexture(this.heroId);
    this.add.image(ROOM.x, ROOM.y, atlas, 'bg').setOrigin(0).setDepth(0);
    this.heights = {};
    for (const p of home.props) {
      const r = propRect(p);
      // Cada dibujo apoya su borde inferior en el borde inferior de la huella.
      const image = this.add
        .image(ROOM.x + r.x + r.w / 2, ROOM.y + r.y + r.h, atlas, p.id)
        .setOrigin(0.5, 1);
      image.setDepth(p.flat === true ? 1 : ROOM.y + r.y + r.h);
      this.heights[p.id] = image.height;
      this.propImages.set(p.id, image);
    }
    this.addAmbient(home);

    const sheet = ACTORS.player;
    const feet = sheet.groundY / sheet.height;
    this.owner = this.add
      .image(ROOM.x + npcAt.x, ROOM.y + npcAt.y, heroTexture(this.heroId), 0)
      .setOrigin(0.5, feet)
      .setDepth(ROOM.y + npcAt.y);
    this.add
      .ellipse(ROOM.x + npcAt.x, ROOM.y + npcAt.y + 1, 16, 6, 0x000000, 0.32)
      .setDepth(ROOM.y + npcAt.y - 0.5);
    this.visitorShadow = this.add.ellipse(0, 0, 16, 6, 0x000000, 0.32);
    this.visitor = this.add.image(0, 0, heroTexture(this.visitorId), 0).setOrigin(0.5, feet);

    this.marks = this.add.graphics().setDepth(5000);
    for (const p of inspectable(home)) {
      const r = propRect(p);
      this.alerts.set(
        p.id,
        label(this, ROOM.x + r.x + r.w / 2, ROOM.y + r.y - 12, '!', {
          align: 'center',
          size: 11,
          color: '#ffe14d',
        })
          .setOrigin(0.5)
          .setDepth(5001),
      );
    }
    this.prompt = label(this, 0, 0, '', { align: 'center', size: 9, color: '#ffffff' })
      .setOrigin(0.5, 1)
      .setDepth(5100)
      .setVisible(false);

    label(this, 24, 10, home.title.toUpperCase(), { size: 13, color: css(owner.color) });
    label(this, 24, 26, home.place, { size: 8, color: '#8f95c4' });
    this.questText = label(this, GAME_WIDTH / 2, 320, '', {
      align: 'center',
      size: 9,
      color: '#ffe14d',
    })
      .setOrigin(0.5)
      .setDepth(5002);
    this.refreshQuest();
    this.counter = label(this, GAME_WIDTH - 24, 14, '', {
      align: 'right',
      size: 10,
      color: '#28f0ff',
    });
    label(
      this,
      GAME_WIDTH / 2,
      346,
      'WASD o flechas: moverse   ·   E o clic: examinar y hablar   ·   Esc: salir',
      { align: 'center', size: 9, color: '#8f95c4' },
    );
    this.buildDialog();
    this.refreshCounter();

    const kb = this.input.keyboard;
    if (kb !== null) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.keys = {
        up: kb.addKey(K.UP),
        down: kb.addKey(K.DOWN),
        left: kb.addKey(K.LEFT),
        right: kb.addKey(K.RIGHT),
        w: kb.addKey(K.W),
        a: kb.addKey(K.A),
        s: kb.addKey(K.S),
        d: kb.addKey(K.D),
      };
      kb.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => this.onKey(event));
    }
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.onClick(pointer);
    });
    bindSoundKeys(this);
    bindFullscreen(this);
    music.play('title');
    music.setPaused(false);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.setDefaultCursor('default');
      const { dataset } = this.game.canvas;
      delete dataset.home;
      delete dataset.dialog;
      delete dataset.homeSeen;
    });
    fitMenu(this);
    markActiveScene(this);
    this.game.canvas.dataset.home = this.heroId;
    this.syncDataset();
    this.place();
  }

  override update(_time: number, delta: number): void {
    this.clock += delta;
    const home = homeOf(this.heroId);
    if (this.dialog === null) this.walk(delta);
    else this.moving = false;
    this.updateHover();
    this.place();
    this.faceNpc();

    const target = this.dialog === null ? this.target(home.npc) : null;
    this.drawMarks(target);
    if (this.dialog !== null && this.dialog.shown < this.dialog.body.length) {
      this.dialog.shown = Math.min(
        this.dialog.body.length,
        this.dialog.shown + (delta / 1000) * TYPE_RATE,
      );
      this.bodyText.setText(this.dialog.body.slice(0, Math.floor(this.dialog.shown)));
    }
  }

  // --- Movimiento -------------------------------------------------------------------------------

  private walk(delta: number): void {
    const { keys } = this;
    const dx =
      Number(keys.right.isDown || keys.d.isDown) - Number(keys.left.isDown || keys.a.isDown);
    const dy = Number(keys.down.isDown || keys.s.isDown) - Number(keys.up.isDown || keys.w.isDown);
    this.moving = dx !== 0 || dy !== 0;
    if (!this.moving) return;
    const length = Math.hypot(dx, dy);
    const step = (SPEED * delta) / 1000;
    const before = this.pos;
    this.pos = moveCircle(
      this.pos,
      (dx / length) * step,
      (dy / length) * step,
      FOOT_RADIUS,
      this.rects,
    );
    this.heading = Math.atan2(dy, dx);
    this.walked += Math.hypot(this.pos.x - before.x, this.pos.y - before.y);
    if (this.pos.x === before.x && this.pos.y === before.y) this.moving = false;
  }

  private place(): void {
    const sheet = ACTORS.player;
    const x = ROOM.x + this.pos.x;
    const y = ROOM.y + this.pos.y;
    const column = this.moving
      ? (sheet.walk[
          Math.floor((this.walked / sheet.stride) * sheet.walk.length) % sheet.walk.length
        ] ?? 0)
      : (sheet.idle[Math.floor(this.clock / IDLE_MS) % sheet.idle.length] ?? 0);
    this.visitor
      .setPosition(Math.round(x), Math.round(y))
      .setFrame(directionRow(this.heading, sheet.directions) * sheet.columns + column)
      .setDepth(y);
    this.visitorShadow.setPosition(Math.round(x), Math.round(y) + 1).setDepth(y - 0.5);
  }

  /** Quien vive allí te mira mientras te acercas. */
  private faceNpc(): void {
    const home = homeOf(this.heroId);
    const sheet = ACTORS.player;
    const dx = this.pos.x - home.npc.x * HOME_TILE;
    const dy = this.pos.y - home.npc.y * HOME_TILE;
    const near = Math.hypot(dx, dy) < 110;
    const angle = near ? Math.atan2(dy, dx) : Math.PI / 2;
    const column = sheet.idle[Math.floor(this.clock / IDLE_MS) % sheet.idle.length] ?? 0;
    this.owner.setFrame(directionRow(angle, sheet.directions) * sheet.columns + column);
  }

  // --- Qué se puede examinar --------------------------------------------------------------------

  private target(npc: { x: number; y: number }): Target | null {
    const home = homeOf(this.heroId);
    const talk = Math.hypot(this.pos.x - npc.x * HOME_TILE, this.pos.y - npc.y * HOME_TILE);
    const near = nearestProp(this.pos, home.props);
    if (talk <= TALK_REACH && (near === null || talk < near.distance + 6)) return { kind: 'npc' };
    if (near !== null) {
      const prop = home.props.find((p) => p.id === near.id);
      if (prop !== undefined) return { kind: 'prop', prop };
    }
    return null;
  }

  private drawMarks(target: Target | null): void {
    const home = homeOf(this.heroId);
    const g = this.marks.clear();
    const bob = Math.sin(this.clock / 260) * 2;
    for (const p of inspectable(home)) {
      const text = this.alerts.get(p.id);
      if (text === undefined) continue;
      const r = propRect(p);
      const seen = isSeen(this.seen, this.heroId, p.id);
      text.setVisible(!seen && this.dialog === null);
      text.setPosition(ROOM.x + r.x + r.w / 2, this.topOf(p) + bob);
    }
    if (target === null) {
      this.prompt.setVisible(false);
      return;
    }
    if (target.kind === 'prop') {
      const r = propRect(target.prop);
      g.lineStyle(1, 0xffffff, 0.9).strokeRect(
        ROOM.x + r.x - 2,
        ROOM.y + r.y - 2,
        r.w + 4,
        r.h + 4,
      );
      this.showPrompt(
        ROOM.x + r.x + r.w / 2,
        this.topOf(target.prop) - 2,
        `${target.prop.name}  [E]`,
      );
    } else {
      this.showPrompt(
        ROOM.x + home.npc.x * HOME_TILE,
        ROOM.y + home.npc.y * HOME_TILE - 54,
        `Hablar con ${heroById(this.heroId).name}  [E]`,
      );
    }
  }

  /** Altura en pantalla justo encima del dibujo de un objeto, sin salirse de la habitación. */
  private topOf(p: HomeProp): number {
    const bottom = ROOM.y + (p.y + p.h) * HOME_TILE;
    return Math.max(ROOM.y + 6, bottom - (this.heights[p.id] ?? p.h * HOME_TILE) - 5);
  }

  private showPrompt(x: number, y: number, text: string): void {
    this.prompt
      .setText(text)
      .setPosition(Math.max(70, Math.min(GAME_WIDTH - 70, x)), Math.max(48, y))
      .setVisible(true);
  }

  // --- Diálogo ----------------------------------------------------------------------------------

  private buildDialog(): void {
    this.panel = this.add.graphics().setDepth(6000).setVisible(false);
    this.icon = this.add
      .image(BOX.x + 10 + FACE_SIZE / 2, BOX.y + 10 + FACE_SIZE / 2, homeTexture(this.heroId), 'bg')
      .setDepth(6001)
      .setVisible(false);
    this.face = this.add
      .image(BOX.x + 10, BOX.y + 10, Tex.faces, 0)
      .setOrigin(0)
      .setDepth(6001)
      .setVisible(false);
    const textX = BOX.x + FACE_SIZE + 24;
    this.nameText = label(this, textX, BOX.y + 8, '', { size: 12 })
      .setDepth(6002)
      .setVisible(false);
    this.bodyText = label(this, textX, BOX.y + 26, '', { size: 10, color: '#e8fbff' })
      .setWordWrapWidth(BOX.width - FACE_SIZE - 44)
      .setLineSpacing(3)
      .setDepth(6002)
      .setVisible(false);
    this.hintText = label(this, BOX.x + BOX.width - 10, BOX.y + BOX.height - 14, '', {
      align: 'right',
      size: 8,
      color: '#8f95c4',
    })
      .setDepth(6002)
      .setVisible(false);
  }

  /** La misión en curso del dueño, bajo la habitación. */
  private refreshQuest(): void {
    const quests = loadMeta().quests;
    const total = QUESTS[this.heroId].length;
    const quest = currentQuest(quests, this.heroId);
    const state = quests[this.heroId];
    if (quest === null) {
      this.questText.setText(`Misiones ${total}/${total} · todo desbloqueado`);
      return;
    }
    const { reward } = quest;
    const prize =
      reward.relic !== undefined
        ? relic(reward.relic).name
        : `empiezas con ${pet(reward.pet ?? 'guard').name}`;
    const bar =
      state === undefined
        ? 'habla para aceptarla'
        : `${'█'.repeat(Math.round((10 * state.progress) / quest.goal)).padEnd(10, '░')} ${state.progress}/${quest.goal}`;
    this.questText.setText(
      `Misión ${stepOf(quests, this.heroId) + 1}/${total}: ${quest.title} (${QUEST_GOALS[quest.stat]} ${quest.goal}) · ${bar}\nPremio: ${prize}`,
    );
  }

  private open(target: Target): void {
    const home = homeOf(this.heroId);
    const owner = heroById(this.heroId);
    unlockAudio();
    if (target.kind === 'npc') {
      // Lo primero de cada visita es el encargo; después, sus historias.
      let line = home.npc.lines[nextLine(home.npc.lines.length, this.said - 1)] ?? '';
      if (this.said === 0) {
        line = questLine(loadMeta().quests, this.heroId);
        acceptQuest(this.heroId);
        this.refreshQuest();
      }
      this.said += 1;
      sfx.play('pickup');
      this.dialog = {
        title: owner.name,
        body: line,
        color: owner.color,
        face: this.heroId,
        icon: null,
        fresh: false,
        shown: 0,
      };
    } else {
      const { prop } = target;
      const fresh = !isSeen(this.seen, this.heroId, prop.id);
      if (fresh) {
        this.seen = markSeen(this.seen, this.heroId, prop.id);
        saveSeen(this.seen);
        this.refreshCounter();
      }
      sfx.play(fresh ? 'clear' : 'pickup');
      this.dialog = {
        title: prop.name,
        body: prop.text ?? '',
        color: prop.accent,
        face: null,
        icon: prop,
        fresh,
        shown: 0,
      };
    }
    this.showDialog();
  }

  private showDialog(): void {
    const d = this.dialog;
    if (d === null) return;
    this.panel.setVisible(true).clear();
    this.panel.fillStyle(0x07061a, 0.94).fillRect(BOX.x, BOX.y, BOX.width, BOX.height);
    this.panel.lineStyle(2, d.color, 1).strokeRect(BOX.x, BOX.y, BOX.width, BOX.height);
    this.panel.fillStyle(d.color, 0.9).fillRect(BOX.x + 8, BOX.y + 8, FACE_SIZE + 4, FACE_SIZE + 4);
    this.face.setVisible(d.face !== null);
    this.icon.setVisible(d.icon !== null);
    if (d.face !== null) {
      this.face.setFrame(portraitFrame(d.face)).setPosition(BOX.x + 10, BOX.y + 10);
    }
    if (d.icon !== null) {
      // Fondo oscuro para que el dibujo se lea con cualquier color de marco.
      this.panel.fillStyle(0x1a1836).fillRect(BOX.x + 10, BOX.y + 10, FACE_SIZE, FACE_SIZE);
      this.icon.setFrame(d.icon.id);
      // El dibujo del objeto, entero dentro del recuadro y sin ampliar más del doble.
      this.icon.setScale(Math.min(2, FACE_SIZE / Math.max(this.icon.width, this.icon.height)));
    }
    this.nameText
      .setText(d.fresh ? `${d.title.toUpperCase()}  · NUEVO` : d.title.toUpperCase())
      .setColor(css(d.color))
      .setVisible(true);
    this.bodyText.setText('').setVisible(true);
    this.hintText.setText('E o clic: seguir   ·   Esc: cerrar').setVisible(true);
    this.syncDataset();
  }

  private closeDialog(): void {
    this.dialog = null;
    for (const object of [
      this.panel,
      this.icon,
      this.face,
      this.nameText,
      this.bodyText,
      this.hintText,
    ]) {
      object.setVisible(false);
    }
    this.syncDataset();
  }

  /** Primero acaba de escribirse el texto; después se cierra. */
  private advance(): void {
    const d = this.dialog;
    if (d === null) return;
    if (d.shown < d.body.length) {
      d.shown = d.body.length;
      this.bodyText.setText(d.body);
    } else {
      this.closeDialog();
    }
  }

  // --- Entrada ----------------------------------------------------------------------------------

  private onKey(event: KeyboardEvent): void {
    if (event.repeat || this.leaving) return;
    const { code } = event;
    if (code === 'Escape') {
      if (this.dialog !== null) this.closeDialog();
      else this.leave();
    } else if (code === 'KeyE' || code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      if (this.dialog !== null) this.advance();
      else {
        const target = this.target(homeOf(this.heroId).npc);
        if (target !== null) this.open(target);
      }
    }
  }

  private roomPoint(pointer: Phaser.Input.Pointer): Point {
    return { x: pointer.worldX - ROOM.x, y: pointer.worldY - ROOM.y };
  }

  private onClick(pointer: Phaser.Input.Pointer): void {
    if (this.leaving) return;
    if (this.dialog !== null) {
      this.advance();
      return;
    }
    const home = homeOf(this.heroId);
    const at = this.roomPoint(pointer);
    // El personaje ocupa de los pies hasta unos 50 píxeles más arriba.
    const npc = { x: home.npc.x * HOME_TILE, y: home.npc.y * HOME_TILE };
    if (Math.abs(at.x - npc.x) <= 16 && at.y >= npc.y - 52 && at.y <= npc.y + 6) {
      this.open({ kind: 'npc' });
      return;
    }
    const prop = propAt(at, home.props, this.heights);
    if (prop !== null) this.open({ kind: 'prop', prop });
  }

  /** Qué hay bajo el ratón, también cuando quien anda se mueve y el ratón no. */
  private updateHover(): void {
    const pointer = this.input.activePointer;
    const home = homeOf(this.heroId);
    const at = this.roomPoint(pointer);
    const npc = { x: home.npc.x * HOME_TILE, y: home.npc.y * HOME_TILE };
    const overNpc = Math.abs(at.x - npc.x) <= 16 && at.y >= npc.y - 52 && at.y <= npc.y + 6;
    const over = this.dialog === null && (overNpc || propAt(at, home.props, this.heights) !== null);
    this.input.setDefaultCursor(over ? 'pointer' : 'default');
  }

  // --- Varios -----------------------------------------------------------------------------------

  private refreshCounter(): void {
    const { seen, total } = progress(this.seen, this.heroId);
    this.counter.setText(`OBJETOS ${seen}/${total}`);
    this.counter.setColor(seen === total ? '#5dffb0' : '#28f0ff');
  }

  private syncDataset(): void {
    const { dataset } = this.game.canvas;
    dataset.dialog = this.dialog === null ? '' : this.dialog.title;
    dataset.homeSeen = String(progress(this.seen, this.heroId).seen);
  }

  private leave(): void {
    this.leaving = true;
    this.scene.start(SceneKey.Homes);
  }
}
