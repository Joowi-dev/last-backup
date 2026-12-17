import Phaser from 'phaser';
import { Palette, SceneKey } from '../core/constants';
import { Rng } from '../core/rng';
import { worldZoom } from '../core/viewport';
import { ENEMIES, FOUND_WEAPONS, FX, HACK, WEAPONS } from '../data/balance';
import { ABILITY_SLOTS, CAMO, FRENZY, OVERCHARGE } from '../data/abilities';
import { IMPLANT_IDS, IMPLANTS } from '../data/implants';
import { roomTrack } from '../data/music';
import { BULLET_RISE, isBossArtKind, PROP, SEAMSTRESS, TILE, ICON_RES } from '../data/sprites';
import { BOSS_INTRO } from '../systems/fx/bossIntro';
import { SeamstressTalk } from '../systems/run/seamstressTalk';
import { World } from '../systems/combat/World';
import { telegraphOf } from '../systems/combat/telegraphs';
import type { Enemy, HackTarget, Hazard, Missile, WorldEvent } from '../systems/combat/types';
import { ActorView } from '../systems/fx/ActorView';
import { Blackout } from '../systems/fx/Blackout';
import { VisionShadow } from '../systems/fx/VisionShadow';
import {
  actorTexture,
  DECAL_FRAMES,
  heroTexture,
  DEBRIS_FRAMES,
  neonAnim,
  petAnim,
  SHOT_FRAME,
  Tex,
  WALL,
} from '../systems/fx/textures';
import { unlockAudio } from '../systems/fx/audio';
import { music } from '../systems/fx/music';
import { sfx } from '../systems/fx/sfx';
import { KillTally } from '../systems/save/bestiary';
import { clearEcho, loadHero, loadMeta, payDebt, setupFrom } from '../systems/save/meta';
import { options } from '../systems/save/options';
import { BLACKOUT_RADIUS, INTERFERENCES } from '../data/interferences';
import { SYNERGIES } from '../data/synergies';
import { VARIANTS } from '../data/variants';
import { CELL } from '../systems/rooms/Grid';
import {
  findRoom,
  KIND_NAMES,
  REWARD_NAMES,
  sectorOf,
  type RoomNode,
} from '../systems/rooms/runGenerator';
import { describeOffer } from '../systems/run/offers';
import { PET_IDS } from '../data/pets';
import { RELIC_IDS, relic, TRANSFORM_AT, TRANSFORMATIONS, type TransformId } from '../data/relics';
import { OPEN_SETUP, RunState, type RunSetup } from '../systems/run/RunState';
import type { PauseAction, PauseView } from '../ui/pausePanel';
import { bindSoundKeys } from '../ui/soundKeys';
import { bindFullscreen, onViewport } from '../ui/viewport';
import { ICON_COLORS, IconPool, label, nodeIcon, offerArt, offerColor, paint } from '../ui/widgets';
import type { GameOverData } from './GameOverScene';
import type { HudSceneData, RunView } from './HudScene';
import { markActiveScene, readDebugParams } from './sceneHelpers';

export interface RunSceneData {
  /** Semilla de la partida, ya normalizada. */
  seed: string;
  /** Sala inicial forzada con ?room=; `null` para la generación normal. */
  room: string | null;
}

type ActionKey = 'dash' | 'hack' | 'arms' | 'nerves' | 'skin' | 'interact';

/** Tajo, latigazo o puñetazo que se está pintando. */
type Slash = Extract<WorldEvent, { type: 'slash' }> & { ms: number };

const YELLOW = 0xffe14d;
/** Parte de las baldosas de suelo con un detalle encima (solo decoración). */
const DECAL_CHANCE = 0.12;
/** Parte de techos y frentes con detalle; el neón sale en la parte más baja del reparto. */
const WALL_DETAIL = { roof: 0.22, neon: 0.08, front: 0.38 } as const;
/** Impactos que pueden verse a la vez. */
const IMPACT_POOL = 24;
const ALLY = 0x5dffb0;
const DEG = Math.PI / 180;
/** Implantes con los que se entra directamente en el jefe de cada nivel. */
const BOSS_KIT = [3, 5, 7] as const;
const MISSILE_COLORS: Record<Missile['effect'], number> = {
  blast: YELLOW,
  fire: 0xff7a2b,
  net: 0x9fe8d8,
};
const FADE_MS = 160;
const HUD_TOP = 44;
/** Sitio bajo la sala para que la barra de habilidades no tape al jugador. */
const HUD_BOTTOM = 30;
/** La sombra de visión queda por encima de los personajes y por debajo de los avisos. */
const SHADOW_DEPTH = 12;
const SLASH_MS = 190;
const SLASH_COLORS = {
  blades: 0x9dfcff,
  wire: 0xff4fd0,
  fists: 0xffb14d,
  saber: 0xff6b6b,
} as const;

/** Partida: traduce la entrada, avanza la simulación y la pinta. Las reglas están en World. */
export class RunScene extends Phaser.Scene implements RunView {
  run!: RunState;
  world!: World;
  paused = false;
  pauseView: PauseView = 'body';
  hackTarget: HackTarget | null = null;

  private keys!: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key[]>;
  private readonly pressed = new Set<ActionKey>();
  private debug = false;
  private god = false;
  private debugStep = 0;
  private freezeMs = 0;
  /** Mientras dura, la cámara mira a la fachada en vez de al jugador. */
  private facadeMs = 0;
  private leaving = false;
  private wasHot = false;

  private roomObjects: Phaser.GameObjects.GameObject[] = [];
  private seamstress: {
    x: number;
    y: number;
    talk: SeamstressTalk;
    bubble: Phaser.GameObjects.Container;
    box: Phaser.GameObjects.Graphics;
    text: Phaser.GameObjects.Text;
  } | null = null;
  private doorImages: Phaser.GameObjects.Sprite[] = [];
  /** Si las puertas ya se abrieron en esta sala. */
  private doorsOpen = false;
  private pedestalImages: Phaser.GameObjects.Image[] = [];
  private cameraImage: Phaser.GameObjects.Image | null = null;
  private icons!: IconPool;
  private doorLabels: Phaser.GameObjects.Text[] = [];
  private pedestalLabels: Phaser.GameObjects.Text[] = [];
  private floorFx!: Phaser.GameObjects.Graphics;
  /** Avisos de ataque: van en el suelo, pero se ven también a través del apagón. */
  private warnFx!: Phaser.GameObjects.Graphics;
  private topFx!: Phaser.GameObjects.Graphics;
  private playerView!: ActorView;
  private muzzle!: Phaser.GameObjects.Sprite;
  /** Impactos animados, reutilizados por turno. */
  private impacts: Phaser.GameObjects.Sprite[] = [];
  private nextImpact = 0;
  private muzzleMs = 0;
  private playerGlow!: Phaser.GameObjects.Image;
  private enemyViews = new Map<number, { actor: ActorView; glow: Phaser.GameObjects.Image }>();
  /** Enemigos caídos: su figura se queda en el suelo hasta salir de la sala. */
  private corpses: ActorView[] = [];
  private explosions = new Set<Phaser.GameObjects.Sprite>();
  /** Explosiones de este frame, para no pintar otra encima al retirar a quien ha estallado. */
  private blasts: { x: number; y: number }[] = [];
  private bulletViews: Phaser.GameObjects.Image[] = [];
  private petViews: Phaser.GameObjects.Sprite[] = [];
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private debris!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dashTrail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private rings: { x: number; y: number; r: number; max: number; ms: number; color: number }[] = [];
  private slashes: Slash[] = [];
  /** Holograma que se queda en el sitio al camuflarse. */
  private decoyView!: ActorView;
  /** El clic que empieza o reanuda la partida no dispara: hay que soltarlo antes. */
  private fireArmed = false;
  private shadow!: VisionShadow;
  private blackout!: Blackout;
  private beams: { x: number; y: number; toX: number; toY: number; ms: number }[] = [];
  private links: { x1: number; y1: number; x2: number; y2: number; ms: number }[] = [];
  private readonly bestiary = new KillTally();

  constructor() {
    super(SceneKey.Run);
  }

  init(data: RunSceneData): void {
    const rng = new Rng(data.seed);
    const forced = data.room === null ? null : findRoom(data.room, rng);
    if (data.room !== null && forced === null) {
      console.warn(`[params] room="${data.room}" no existe; se empieza por la primera sala`);
    }
    this.run = new RunState(rng, forced, loadHero(), this.loadSetup(data.room));
    if (forced?.kind === 'boss') this.equipForBoss(rng, forced.sector);
    this.paused = false;
    this.god = false;
    this.leaving = false;
    this.wasHot = false;
    this.freezeMs = 0;
    this.facadeMs = 0;
    this.seamstress = null;
    this.pressed.clear();
    this.roomObjects = [];
    this.enemyViews = new Map();
    this.corpses = [];
    this.explosions = new Set();
    this.blasts = [];
    this.cameraImage = null;
    this.muzzleMs = 0;
    this.bulletViews = [];
    this.petViews = [];
    this.rings = [];
    this.links = [];
    this.slashes = [];
    this.beams = [];
    this.pauseView = 'body';
    this.fireArmed = false;
  }

  create(data: RunSceneData): void {
    this.debug = readDebugParams(this).debug;
    this.floorFx = this.add.graphics().setDepth(2);
    this.warnFx = this.add.graphics().setDepth(2);
    this.playerGlow = this.add
      .image(0, 0, Tex.glow)
      .setTint(Palette.cyan)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(4);
    const heroId = loadHero();
    const hero = heroTexture(heroId);
    this.playerView = new ActorView(this, 'player', hero);
    this.decoyView = new ActorView(this, 'player', hero);
    this.decoyView.setAlpha(0);
    this.icons = new IconPool(this);
    this.impacts = [];
    this.nextImpact = 0;
    this.muzzle = this.add
      .sprite(0, 0, Tex.shots, 5)
      .setOrigin(0, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(15)
      .setVisible(false);
    this.topFx = this.add.graphics().setDepth(20);
    this.shadow = new VisionShadow(this, SHADOW_DEPTH);
    this.blackout = new Blackout(this, SHADOW_DEPTH + 0.5);
    this.sparks = this.add
      .particles(0, 0, Tex.spark, {
        emitting: false,
        speed: { min: 40, max: 190 },
        lifespan: { min: 140, max: 380 },
        scale: { start: 0.8, end: 0 },
        blendMode: 'ADD',
      })
      .setDepth(15);
    // Piezas que saltan hacia arriba y caen: con la gravedad se leen como un arco sobre el suelo.
    this.debris = this.add
      .particles(0, 0, Tex.debris, {
        emitting: false,
        frame: DEBRIS_FRAMES,
        speed: { min: 50, max: 130 },
        angle: { min: 200, max: 340 },
        gravityY: 420,
        rotate: { start: 0, end: 540 },
        lifespan: { min: 380, max: 560 },
        alpha: { start: 1, end: 0, ease: 'Quad.easeIn' },
      })
      .setDepth(14);
    this.dashTrail = this.add
      .particles(0, 0, Tex.glow, {
        emitting: false,
        lifespan: 260,
        scale: { start: 0.5, end: 0.1 },
        alpha: { start: 0.7, end: 0 },
        tint: Palette.cyan,
        blendMode: 'ADD',
      })
      .setDepth(9);

    this.bindInput();
    bindFullscreen(this);
    bindSoundKeys(this);
    music.setPaused(false);
    music.preload('boss');
    this.enterRoom();
    onViewport(this, () => this.fitCamera());

    const hud: HudSceneData = { seed: data.seed, view: this };
    this.scene.launch(SceneKey.Hud, hud);

    const onBlur = (): void => {
      if (!this.leaving) this.setPaused(true);
    };
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.input.setDefaultCursor('none');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, onBlur);
      this.bestiary.flush();
      this.input.setDefaultCursor('default');
      this.scene.stop(SceneKey.Hud);
    });
    markActiveScene(this, { seed: data.seed, debug: this.debug });
    this.game.canvas.dataset.hero = heroId;
  }

  /**
   * Equipo de partida avanzada al entrar directamente en un jefe con ?room=boss (o dock_boss,
   * street_boss): más implantes cuanto más avanzado el nivel.
   */
  private equipForBoss(rng: Rng, sector: number): void {
    const r = rng.stream('boss_kit');
    const count = BOSS_KIT[sector] ?? BOSS_KIT[BOSS_KIT.length - 1];
    for (const id of r.shuffle(IMPLANT_IDS).slice(0, count)) this.run.equip(id);
    this.run.giveWeapon(r.pick(FOUND_WEAPONS));
  }

  // --- Entrada ---------------------------------------------------------------------------------

  private bindInput(): void {
    const { keyboard, mouse } = this.input;
    mouse?.disableContextMenu();
    if (keyboard === null) return;
    const { KeyCodes } = Phaser.Input.Keyboard;
    const key = (...codes: number[]): Phaser.Input.Keyboard.Key[] =>
      codes.map((code) => keyboard.addKey(code));
    this.keys = {
      up: key(KeyCodes.W, KeyCodes.UP),
      down: key(KeyCodes.S, KeyCodes.DOWN),
      left: key(KeyCodes.A, KeyCodes.LEFT),
      right: key(KeyCodes.D, KeyCodes.RIGHT),
    };
    keyboard.addCapture([KeyCodes.SPACE, KeyCodes.UP, KeyCodes.DOWN]);

    // Los listeners del teclado y del ratón de la escena se eliminan solos al cerrarla.
    const on = (name: string, action: () => void): void => {
      keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + name, (event: KeyboardEvent) => {
        if (!event.repeat) action();
      });
    };
    const play = (action: ActionKey) => (): void => {
      if (!this.paused && !this.leaving) this.pressed.add(action);
    };
    on('SPACE', play('dash'));
    on('Q', play('hack'));
    on('F', play('nerves'));
    on('R', play('skin'));
    on('E', play('interact'));
    on('ONE', () => this.selectWeapon(0));
    on('TWO', () => this.selectWeapon(1));
    on('ESC', () => {
      if (this.paused) this.pauseAction(this.pauseView === 'body' ? 'resume' : 'body');
      else if (!this.leaving) this.setPaused(true);
    });
    on('V', () => this.pauseAction('forms'));
    on('C', () => this.pauseAction('controls'));
    on('O', () => this.pauseAction('options'));
    on('T', () => this.pauseAction('exit'));
    if (this.debug) {
      on('G', () => {
        this.god = !this.god;
        this.world.god = this.god;
        this.notify(`INMORTAL: ${this.god ? 'SÍ' : 'NO'}`);
      });
      on('J', () => this.debugTransform());
      on('K', () => this.world.debugClear());
      on('Y', () => {
        const next = RELIC_IDS.find((id) => !this.run.relics.includes(id));
        if (next !== undefined) this.run.addRelic(next);
      });
      on('U', () => {
        const next = PET_IDS.find((id) => !this.run.pets.includes(id));
        if (next === undefined) return;
        this.run.addPet(next);
        this.world.adoptPets();
      });
      on('I', () => this.debugImplant());
      on('O', () => {
        if (this.paused) return;
        const at = FOUND_WEAPONS.findIndex((id) => id === this.run.weapon.id);
        this.run.giveWeapon(FOUND_WEAPONS[(at + 1) % FOUND_WEAPONS.length] ?? 'smg');
      });
    }
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, () => {
      this.selectWeapon((this.run.activeWeapon + 1) % this.run.weapons.length);
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      unlockAudio();
      if (!this.paused && pointer.button === 2 && !this.leaving) {
        this.pressed.add('arms');
      }
    });
  }

  /** Tecla I: va poniendo los implantes uno a uno, empezando por los que cambian la forma de jugar. */
  /** Con ?debug=1, J completa la siguiente transformación. */
  private debugTransform(): void {
    const next = (Object.keys(TRANSFORMATIONS) as TransformId[]).find(
      (id) => !this.run.transformations.includes(id),
    );
    if (next === undefined) return;
    if (next === 'pack') {
      for (const id of PET_IDS) this.run.addPet(id);
      this.world.adoptPets();
    } else {
      const own = RELIC_IDS.filter((id) => relic(id).tag === next && !this.run.relics.includes(id));
      own.slice(0, TRANSFORM_AT).forEach((id) => this.run.addRelic(id));
    }
  }

  private debugImplant(): void {
    const order = [...IMPLANT_IDS].sort(
      (a, b) => Number(IMPLANTS[b].signature ?? false) - Number(IMPLANTS[a].signature ?? false),
    );
    const id = order[this.debugStep++ % order.length];
    if (id === undefined) return;
    this.run.equip(id);
    for (const slot of ABILITY_SLOTS) this.world.resetAbility(slot);
    this.notify(`${IMPLANTS[id].name}\n${IMPLANTS[id].text}`);
  }

  private selectWeapon(slot: number): void {
    if (!this.paused && this.run.selectWeapon(slot)) sfx.play('pickup');
  }

  pauseAction(action: PauseAction): void {
    if (!this.paused) return;
    if (action === 'resume') this.setPaused(false);
    else if (action === 'exit') this.scene.start(SceneKey.Title);
    else this.pauseView = action;
  }

  /** Con ?debug=1 o ?room= está todo desbloqueado, para poder probarlo. */
  private loadSetup(room: string | null): RunSetup {
    const { debug } = readDebugParams(this);
    return debug || room !== null ? OPEN_SETUP : setupFrom(loadMeta());
  }

  private setPaused(paused: boolean): void {
    // Perder el foco con la pausa abierta no cambia de pantalla.
    if (paused && this.paused) return;
    this.paused = paused;
    this.fireArmed = false;
    // Al reanudar el disparo está desarmado: una carga guardada saldría sola, así que se pierde.
    if (paused) this.world.player.beamMs = 0;
    if (paused) this.pauseView = 'body';
    music.setPaused(paused);
    this.pressed.clear();
    if (paused) this.input.keyboard?.resetKeys();
    this.tweens.timeScale = paused ? 0 : 1;
    for (const { anims } of this.explosions) {
      if (paused) anims.pause();
      else anims.resume();
    }
    for (const emitter of [this.sparks, this.dashTrail]) {
      if (paused) emitter.pause();
      else emitter.resume();
    }
  }

  private notify(text: string, danger = false): void {
    this.events.emit('notice', text, danger);
  }

  // --- Salas -----------------------------------------------------------------------------------

  private enterRoom(): void {
    this.bestiary.flush();
    for (const object of this.roomObjects) object.destroy();
    this.roomObjects = [];
    this.seamstress = null;
    this.doorLabels = [];
    this.pedestalLabels = [];
    this.doorImages = [];
    this.doorsOpen = false;
    this.pedestalImages = [];
    this.cameraImage = null;
    for (const { actor, glow } of this.enemyViews.values()) {
      actor.destroy();
      glow.destroy();
    }
    this.enemyViews.clear();
    for (const corpse of this.corpses) corpse.destroy();
    for (const explosion of this.explosions) explosion.destroy();
    this.explosions.clear();
    this.corpses = [];
    this.rings = [];
    this.links = [];
    this.slashes = [];
    this.beams = [];
    this.world = new World(this.run);
    this.world.god = this.god;
    if (import.meta.env.DEV && this.debug) {
      (window as unknown as Record<string, unknown>).lastBackup = {
        world: this.world,
        run: this.run,
      };
    }

    this.drawRoom();
    this.fitCamera();
    const cam = this.cameras.main;
    cam.centerOn(this.world.player.x, this.world.player.y);
    // Presentación del jefe: el mundo espera quieto mientras se muestra su ilustración.
    const boss = this.world.enemies.find(({ kind }) => isBossArtKind(kind))?.kind;
    const intro = boss !== undefined && isBossArtKind(boss) ? BOSS_INTRO.totalMs : 0;
    this.freezeMs = intro;
    if (this.world.room.hasFacade) {
      // Plano de presentación: la fachada y el jefe primero, luego la cámara baja al jugador.
      // La presentación del jefe se ve encima de ese plano, no después.
      this.freezeMs = Math.max(intro, FX.facadeIntroMs);
      this.facadeMs = this.freezeMs - FX.facadePanMs;
      cam.centerOn(this.world.grid.width / 2, 0);
    }
    cam.fadeIn(FADE_MS, 7, 6, 26);

    const { kind, layout, interference, local } = this.run.node;
    const sector = sectorOf(this.run.node);
    const title =
      kind === 'combat' || kind === 'elite'
        ? `${KIND_NAMES[kind]} · ${layout.name}`
        : kind === 'boss'
          ? `${KIND_NAMES[kind]} · ${layout.name}`
          : KIND_NAMES[kind];
    const rule = interference === null ? null : INTERFERENCES[interference];
    // Al empezar cada nivel, su nombre en lugar del de la sala.
    const opening = local === 0 ? `${sector.name}\n${sector.intro}` : null;
    const text = rule === null ? (opening ?? title) : `${rule.name}\nRecompensa doble`;
    this.time.delayedCall(0, () => {
      if (boss !== undefined && isBossArtKind(boss)) this.events.emit('bossIntro', boss);
      else this.notify(text.toUpperCase(), kind === 'boss' || rule !== null);
    });
    if (kind === 'boss' || rule !== null) sfx.play('alarm');
    this.game.canvas.dataset.room = `${this.run.node.step}:${kind}:${layout.id}`;
  }

  /** La Costurera atiende detrás de su mostrador en todas las tiendas. */
  private addSeamstress(counter: { x: number; y: number }, start: number): void {
    const { x } = counter;
    // Detrás del mostrador: se le ve de cintura para arriba.
    const y = counter.y - 10;
    const anim = 'seamstress-sew';
    if (!this.anims.exists(anim)) {
      this.anims.create({
        key: anim,
        frames: this.anims.generateFrameNumbers(Tex.seamstress, { start: 0, end: 3 }),
        frameRate: 5,
        repeat: -1,
      });
    }
    const keeper = this.add
      .sprite(x, y, Tex.seamstress, start)
      .setOrigin(0.5, SEAMSTRESS.groundY / SEAMSTRESS.height)
      .setDepth(8 + y / 1000);
    keeper.play({ key: anim, startFrame: start });
    const desk = this.add
      .image(x, counter.y + 10, Tex.counter)
      .setOrigin(0.5, 44 / 64)
      .setDepth(8 + (counter.y + 10) / 1000);
    const text = label(this, 0, 0, '', { size: 8, color: '#1a1030', align: 'center' })
      .setStroke('#000000', 0)
      .setWordWrapWidth(150)
      .setLineSpacing(1);
    const box = this.add.graphics();
    const bubble = this.add
      .container(x, y - 40, [box, text])
      .setDepth(60)
      .setVisible(false);
    this.roomObjects.push(keeper, desk, bubble);
    this.seamstress = { x, y, talk: new SeamstressTalk(start), bubble, box, text };
  }

  /** Bocadillo de la Costurera: aparece al acercarse al mostrador. */
  private updateSeamstress(): void {
    const keeper = this.seamstress;
    if (keeper === null) return;
    const { player } = this.world;
    if (!keeper.talk.update(Math.hypot(player.x - keeper.x, player.y - keeper.y))) return;
    const line = keeper.talk.line;
    keeper.bubble.setVisible(line !== null);
    if (line === null) return;
    keeper.text.setText(line);
    const width = Math.ceil(keeper.text.width) + 10;
    const height = Math.ceil(keeper.text.height) + 6;
    keeper.text.setPosition(0, -height + 3);
    keeper.box
      .clear()
      .fillStyle(0xf4f0e6, 0.96)
      .lineStyle(1, 0x1a1030, 1)
      .fillRoundedRect(-width / 2, -height, width, height, 3)
      .strokeRoundedRect(-width / 2, -height, width, height, 3)
      .fillTriangle(-4, 0, 4, 0, 0, 6)
      .lineBetween(-4, 0, 0, 6)
      .lineBetween(4, 0, 0, 6);
    sfx.play('pickup');
  }

  /** La sala cubre siempre toda la pantalla; arriba queda sitio para el HUD. */
  private fitCamera(): void {
    const { width, height } = this.world.grid;
    const total = height + HUD_TOP + HUD_BOTTOM;
    const zoom = worldZoom(this.scale.width, this.scale.height, width, total);
    this.cameras.main.setZoom(zoom).setBounds(0, -HUD_TOP, width, total);
    for (const text of [...this.doorLabels, ...this.pedestalLabels]) text.setResolution(zoom);
  }

  private leaveRoom(next: RoomNode): void {
    this.leaving = true;
    this.cameras.main.fadeOut(FADE_MS, 7, 6, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.run.enter(next);
      this.enterRoom();
      this.leaving = false;
    });
  }

  private drawRoom(): void {
    const { grid, room } = this.world;
    const sector = sectorOf(this.run.node);
    const boss = this.run.node.kind === 'boss';
    const accent = boss ? '#ff3c64' : sector.accent;
    const row = sector.tileRow * TILE.columns;
    // Solo decoración: un flujo propio para no alterar la partida.
    const decor = this.run.rng.stream(`decor_${this.run.node.step}_${this.run.node.layout.id}`);
    if (this.textures.exists(Tex.room)) this.textures.remove(Tex.room);
    const canvas = this.textures.createCanvas(Tex.room, grid.width, grid.height);
    if (canvas === null) return;
    const context = canvas.getContext();
    const sealed = this.world.sealedDoor;
    const sealedCell = sealed === null ? -1 : grid.indexAt(sealed.x, sealed.y);
    const isWall = (cx: number, cy: number): boolean =>
      cx < 0 || cy < 0 || cx >= grid.cols || cy >= grid.rows || room.isWall(cx, cy);
    for (let cy = 0; cy < grid.rows; cy++) {
      for (let cx = 0; cx < grid.cols; cx++) {
        const x = cx * CELL;
        const y = cy * CELL;
        if (room.isWater(cx, cy)) {
          // Bajo el borde de los tablones el agua queda en sombra.
          const edge = !room.isWater(cx, cy - 1) && !isWall(cx, cy - 1);
          const frame = edge ? TILE.waterEdge : decor.pick(TILE.water);
          canvas.drawFrame(Tex.tiles, row + frame, x, y, false);
          continue;
        }
        if (!isWall(cx, cy)) {
          const plain = decor.chance(sector.plainFloor);
          canvas.drawFrame(
            Tex.tiles,
            row + (plain ? decor.int(0, 1) : decor.pick(sector.floors)),
            x,
            y,
            false,
          );
          // Grietas, cables, charcos y manchas sueltas para romper la cuadrícula.
          if (decor.chance(DECAL_CHANCE))
            canvas.drawFrame(
              Tex.decals,
              sector.tileRow * DECAL_FRAMES + decor.int(0, DECAL_FRAMES - 1),
              x,
              y,
              false,
            );
          // Sombra al pie de los muros.
          if (isWall(cx, cy - 1)) {
            context.fillStyle = 'rgba(7,6,26,0.45)';
            context.fillRect(x, y, CELL, 5);
            context.fillStyle = 'rgba(7,6,26,0.22)';
            context.fillRect(x, y + 5, CELL, 5);
          }
          const car = room.carHalf(cx, cy);
          if (car === 0) {
            this.roomObjects.push(
              this.add
                .image(x + CELL, y + CELL / 2, Tex.cars, decor.int(0, 1))
                .setOrigin(0.5, 44 / 64)
                .setDepth(8 + (y + CELL / 2 + 8) / 1000),
            );
          }
          // El mostrador se dibuja entero con la Costurera.
          if (car !== null || room.isCounter(cx, cy)) continue;
          if (grid.isSolidCell(cx, cy) && cy * grid.cols + cx !== sealedCell) {
            const prop = decor.pick(sector.props);
            this.roomObjects.push(
              this.add
                .image(x + CELL / 2, y + CELL / 2, Tex.props, prop)
                .setOrigin(0.5, 46 / 64)
                .setDepth(8 + (y + CELL / 2 + 8) / 1000),
            );
          }
          continue;
        }
        const front = !isWall(cx, cy + 1);
        // Techos y frentes con detalle de walls.png de vez en cuando; algunos frentes llevan un
        // neón animado encima.
        const walls = sector.tileRow * WALL.columns;
        const look = decor.float(0, 1);
        if (!front && look < WALL_DETAIL.roof)
          canvas.drawFrame(Tex.walls, walls + decor.pick(WALL.roofs), x, y, false);
        else if (front && look < WALL_DETAIL.neon) {
          canvas.drawFrame(Tex.walls, walls + WALL.neonOff, x, y, false);
          this.roomObjects.push(
            this.add
              .sprite(x, y, Tex.walls, walls + WALL.neonOn)
              .setOrigin(0)
              .setDepth(1)
              .play({ key: neonAnim(sector.tileRow), startFrame: decor.int(0, 3) }),
          );
        } else if (front && look < WALL_DETAIL.front)
          canvas.drawFrame(Tex.walls, walls + decor.pick(WALL.fronts), x, y, false);
        else
          canvas.drawFrame(
            Tex.tiles,
            row + (front ? decor.pick(TILE.fronts) : TILE.roof),
            x,
            y,
            false,
          );
        // Tubo de neón en el borde del techo que da al suelo.
        context.fillStyle = accent;
        if (front) context.fillRect(x, y + 8, CELL, 1);
        if (!isWall(cx, cy - 1)) context.fillRect(x, y, CELL, 1);
        if (!isWall(cx + 1, cy)) context.fillRect(x + CELL - 1, y, 1, front ? 9 : CELL);
        if (!isWall(cx - 1, cy)) context.fillRect(x, y, 1, front ? 9 : CELL);
      }
    }
    canvas.refresh();
    this.roomObjects.push(this.add.image(0, 0, Tex.room).setOrigin(0).setDepth(0));
    // La fachada de la torre tapa los muros de arriba en la entrada de Halcyon.
    if (room.hasFacade) {
      this.roomObjects.push(this.add.image(0, 0, Tex.facade).setOrigin(0).setDepth(0.5));
    }
    if (room.counter !== null) this.addSeamstress(room.counter, decor.int(0, 3));
    if (this.world.camera !== null) {
      const { x, y } = this.world.camera;
      this.cameraImage = this.add
        .image(x, y + 4, Tex.props, PROP.camera)
        .setOrigin(0.5, 46 / 64)
        .setDepth(8 + (y + 6) / 1000);
      this.roomObjects.push(this.cameraImage);
    }

    for (const door of this.world.doors) {
      const node = this.run.exits[door.exit] as RoomNode;
      const name =
        node.reward === null || node.kind === 'boss'
          ? KIND_NAMES[node.kind]
          : `${node.kind === 'elite' ? 'Élite: ' : ''}${REWARD_NAMES[node.reward]}`;
      const strange = node.interference !== null;
      const text =
        node.interference === null ? name : `${INTERFERENCES[node.interference].name}\n${name} x2`;
      const color = strange
        ? '#ff9d3c'
        : `#${ICON_COLORS[nodeIcon(node)].toString(16).padStart(6, '0')}`;
      const object = label(this, door.x, CELL + 4, text, {
        align: 'center',
        color,
      }).setDepth(SHADOW_DEPTH + 1);
      const image = this.add.sprite(door.x, 0, Tex.doors, 0).setOrigin(0.5, 0).setDepth(1);
      this.doorImages.push(image);
      this.roomObjects.push(image);
      this.doorLabels.push(object);
      this.roomObjects.push(object);
    }
  }

  // --- Bucle -----------------------------------------------------------------------------------

  override update(_time: number, delta: number): void {
    const { world } = this;
    const pointer = this.input.activePointer;
    const cam = this.cameras.main;
    const aim = cam.getWorldPoint(pointer.x, pointer.y);
    // Las balas se ven a la altura de las manos: se compensa para que pasen justo por el cursor.
    aim.y += BULLET_RISE;

    if (!pointer.leftButtonDown()) this.fireArmed = true;
    if (!this.paused && !this.leaving) {
      if (this.freezeMs > 0) {
        this.freezeMs -= delta;
        // Lo pulsado durante la presentación no se acumula para el primer fotograma.
        this.pressed.clear();
      } else {
        const held = (list: Phaser.Input.Keyboard.Key[]): number =>
          list.some((k) => k.isDown) ? 1 : 0;
        // Tras una pausa larga del navegador no se simula todo el tiempo perdido.
        world.update(Math.min(delta, 50), {
          moveX: held(this.keys.right) - held(this.keys.left),
          moveY: held(this.keys.down) - held(this.keys.up),
          aimX: aim.x,
          aimY: aim.y,
          fire: this.fireArmed && pointer.leftButtonDown(),
          dash: this.pressed.has('dash'),
          hack: this.pressed.has('hack'),
          arms: this.pressed.has('arms'),
          nerves: this.pressed.has('nerves'),
          skin: this.pressed.has('skin'),
          interact: this.pressed.has('interact'),
        });
        this.pressed.clear();
      }
      this.handleEvents();
      if (world.finished !== null) this.finish(world.finished);
      else if (world.chosenExit !== null) {
        const next = this.run.exits[world.chosenExit];
        if (next !== undefined) this.leaveRoom(next);
      }
    }

    this.updateSeamstress();
    music.play(roomTrack(this.run.node.kind, world.cleared));
    const offline = world.rule?.noHack === true;
    this.hackTarget = offline ? null : (world.hack?.target ?? world.hackTargetAt(aim.x, aim.y));
    const follow = 1 - Math.pow(1 - FX.cameraLerp, delta / 16.7);
    let targetX = world.player.x + (aim.x - world.player.x) * FX.cameraLookAhead;
    let targetY = world.player.y + (aim.y - world.player.y) * FX.cameraLookAhead;
    if (this.facadeMs > 0) {
      if (!this.paused) this.facadeMs -= delta;
      targetX = world.grid.width / 2;
      targetY = 0;
    }
    const view = cam.midPoint;
    cam.centerOn(view.x + (targetX - view.x) * follow, view.y + (targetY - view.y) * follow);

    this.syncViews(this.paused ? 0 : delta);
  }

  private finish(result: 'dead' | 'victory'): void {
    this.leaving = true;
    this.bestiary.flush();
    const data: GameOverData = { run: this.run, victory: result === 'victory' };
    this.cameras.main.fadeOut(700, 7, 6, 26);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SceneKey.GameOver, data);
    });
  }

  private shake(ms: number, intensity: number): void {
    // Phaser multiplica la sacudida por el zoom: se divide para que se note igual en cualquier pantalla.
    const cam = this.cameras.main;
    if (options.effects) cam.shake(ms, intensity / cam.zoom);
  }

  private freeze(ms: number): void {
    if (options.effects) this.freezeMs = Math.max(this.freezeMs, ms);
  }

  private burst(x: number, y: number, count: number, color: number): void {
    this.sparks.setParticleTint(color);
    this.sparks.explode(count, x, y);
  }

  /** Muerte de un enemigo: chispas de su color y piezas sueltas, más en los jefes. */
  private shatter(x: number, y: number, color: number, big: boolean): void {
    if (!options.effects) return;
    this.burst(x, y - BULLET_RISE, big ? 26 : 9, color);
    this.debris.setParticleTint(color);
    this.debris.explode(big ? 16 : 5, x, y - BULLET_RISE);
  }

  /** Destello y anillo de un impacto contra pared u obstáculo. */
  private impact(x: number, y: number, color: number): void {
    let sprite = this.impacts[this.nextImpact];
    if (sprite === undefined) {
      sprite = this.add.sprite(0, 0, Tex.shots, 8).setBlendMode(Phaser.BlendModes.ADD).setDepth(15);
      this.impacts[this.nextImpact] = sprite;
    }
    this.nextImpact = (this.nextImpact + 1) % IMPACT_POOL;
    sprite.setPosition(x, y).setTint(color).setVisible(true).play(Tex.impact);
  }

  private explode(x: number, y: number, scale: number): void {
    const sprite = this.add
      .sprite(x, y - BULLET_RISE, Tex.explosion)
      .setScale(scale)
      .setDepth(13);
    sprite.play(Tex.explosion);
    this.explosions.add(sprite);
    sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.explosions.delete(sprite);
      sprite.destroy();
    });
  }

  private handleEvents(): void {
    const events: WorldEvent[] = this.world.events;
    this.world.events = [];
    for (const event of events) {
      switch (event.type) {
        case 'shot':
          sfx.play(WEAPONS[event.weapon].sound);
          this.burst(event.x, event.y - BULLET_RISE, 2, WEAPONS[event.weapon].color);
          this.muzzle
            .setPosition(event.x, event.y - BULLET_RISE)
            .setRotation(event.angle)
            .setScale(FX.shakeShot[event.weapon] >= FX.shakeShot.revolver ? 1.2 : 0.8)
            .setTint(WEAPONS[event.weapon].color)
            .play(Tex.muzzle);
          this.muzzleMs = 75;
          this.shake(50, FX.shakeShot[event.weapon]);
          break;
        case 'enemyShot':
          sfx.play('enemyShot');
          break;
        case 'telegraph':
          sfx.play('telegraph');
          break;
        case 'impact':
          this.impact(event.x, event.y - BULLET_RISE, event.color);
          this.burst(event.x, event.y - BULLET_RISE, 2, event.color);
          break;
        case 'hit':
          sfx.play('hit');
          this.burst(
            event.x,
            event.y - BULLET_RISE,
            event.crit ? 10 : 3,
            event.crit ? YELLOW : 0xffffff,
          );
          break;
        case 'kill':
          sfx.play('kill');
          this.burst(event.x, event.y, 18, ENEMIES[event.kind].color);
          this.freeze(ENEMIES[event.kind].boss === true ? FX.hitStopBossMs : FX.hitStopKillMs);
          if (event.defeated) this.bestiary.add(event.kind);
          break;
        case 'explosion': {
          const { x, y, radius, friendly } = event;
          sfx.play('explosion');
          const color = friendly ? 0x00e5ff : 0xff6a2b;
          this.rings.push({ x, y, r: 4, max: radius, ms: 260, color });
          this.burst(x, y, 26, color);
          this.explode(x, y, radius / 26);
          this.blasts.push({ x, y });
          this.shake(160, FX.shakeExplosion);
          break;
        }
        case 'hurt':
          sfx.play('hurt');
          this.burst(event.x, event.y, 14, 0xff2b4d);
          this.shake(180, FX.shakeHurt);
          this.freeze(FX.hitStopHurtMs);
          this.events.emit('hurt');
          break;
        case 'shield':
          sfx.play('shield');
          this.rings.push({ x: event.x, y: event.y, r: 8, max: 30, ms: 260, color: 0xffffff });
          break;
        case 'dash':
          sfx.play('dash');
          break;
        case 'hackStart':
          sfx.play('hackStart');
          break;
        case 'hackDone':
          sfx.play('hackDone');
          this.links.push({ x1: event.fromX, y1: event.fromY, x2: event.x, y2: event.y, ms: 280 });
          this.burst(event.x, event.y, 12, Palette.magenta);
          break;
        case 'hackBroken':
          sfx.play('denied');
          this.notify('HACKEO INTERRUMPIDO', true);
          break;
        case 'overheat':
          sfx.play('overheat');
          this.shake(260, FX.shakeHurt);
          this.burst(this.world.player.x, this.world.player.y, 24, 0xff6a2b);
          this.notify(this.run.stats.purge > 0 ? 'PURGA TÉRMICA' : '¡SOBRECALENTAMIENTO!', true);
          break;
        case 'slash':
          sfx.play(event.style);
          this.slashes.push({ ...event, ms: SLASH_MS });
          // El tajo del dash es constante: sin sacudida para no cansar.
          if (event.style !== 'saber') {
            this.shake(90, event.style === 'fists' ? FX.shakeExplosion : FX.shakeShot.shotgun);
          }
          break;
        case 'beam':
          this.beams.push({ x: event.x, y: event.y, toX: event.toX, toY: event.toY, ms: 200 });
          if (event.end !== false) this.burst(event.toX, event.toY - BULLET_RISE, 14, 0x9dfcff);
          if (event.quiet === true) break;
          sfx.play('shock');
          this.shake(120, FX.shakeExplosion);
          break;
        case 'zap':
          this.beams.push({ x: event.x, y: event.y, toX: event.toX, toY: event.toY, ms: 90 });
          break;
        case 'launch':
          sfx.play('launch');
          this.shake(60, FX.shakeShot.shotgun);
          break;
        case 'crash':
          sfx.play('crash');
          this.burst(event.x, event.y - BULLET_RISE, 16, SLASH_COLORS.fists);
          this.shake(140, FX.shakeExplosion);
          this.freeze(FX.hitStopKillMs);
          break;
        case 'shock':
          sfx.play('shock');
          this.rings.push({ ...event, r: 6, max: event.radius, ms: 260, color: 0x58ff8a });
          this.burst(event.x, event.y - BULLET_RISE, 18, 0x58ff8a);
          break;
        case 'frenzy':
          sfx.play('frenzy');
          this.shake(260, FX.shakeHurt);
          this.notify('FRENESÍ', true);
          break;
        case 'overcharge':
          sfx.play('frenzy');
          this.shake(200, FX.shakeExplosion);
          this.notify('SOBRECARGA', true);
          break;
        case 'beamReady':
          sfx.play('pickup');
          break;
        case 'absorbed':
          sfx.play('shield');
          this.burst(event.x, event.y - BULLET_RISE, 8, 0xff2b4d);
          break;
        case 'camo':
          sfx.play(event.on ? 'camo' : 'reveal');
          this.burst(this.world.player.x, this.world.player.y - BULLET_RISE, 14, 0x8fd8ff);
          break;
        case 'slow':
          sfx.play('slow');
          break;
        case 'pickup':
          sfx.play('pickup');
          break;
        case 'echoDown':
          clearEcho();
          break;
        case 'taken':
          payDebt(this.run.claimDebtPaid());
          sfx.play('taken');
          break;
        case 'transform': {
          const { name, text, color } = TRANSFORMATIONS[event.id];
          sfx.play('clear');
          this.cameras.main.flash(260, (color >> 16) & 255, (color >> 8) & 255, color & 255);
          this.notify(`¡TRANSFORMACIÓN! ${name.toUpperCase()}\n${text}`, true);
          break;
        }
        case 'synergy': {
          const { name, text } = SYNERGIES[event.id];
          sfx.play('clear');
          this.notify(`SINERGIA: ${name.toUpperCase()}\n${text}`, true);
          break;
        }
        case 'shieldBreak':
          sfx.play('shield');
          this.burst(event.x, event.y - BULLET_RISE, 16, VARIANTS.shielded.color);
          break;
        case 'denied':
          sfx.play('denied');
          this.notify(event.text, true);
          break;
        case 'notice':
          if (event.danger) sfx.play('alarm');
          this.notify(event.text, event.danger);
          break;
        case 'clear':
          sfx.play('clear');
          this.notify('SALA DESPEJADA');
          break;
        case 'bossPhase':
          this.shake(400, FX.shakeHurt);
          this.freeze(FX.hitStopBossMs);
          break;
        case 'secret':
          sfx.play('explosion');
          break;
        case 'empty':
          sfx.play('denied');
          this.notify('SIN MUNICIÓN', true);
          break;
        case 'playerDead':
          sfx.play('dead');
          break;
        case 'victory':
          sfx.play('victory');
          break;
        case 'blocked':
          sfx.play('shield');
          this.burst(event.x, event.y - BULLET_RISE, 4, 0x8ab0e0);
          break;
        case 'hooked':
          sfx.play('crash');
          this.links.push({ x1: event.fromX, y1: event.fromY, x2: event.x, y2: event.y, ms: 380 });
          this.notify('¡ARPONEADO! DASH PARA SOLTARTE', true);
          break;
        case 'slam': {
          sfx.play('crash');
          const { x, y, radius } = event;
          this.rings.push({ x, y, r: 6, max: radius, ms: 240, color: 0xff6a2b });
          this.shake(140, FX.shakeExplosion);
          break;
        }
        case 'sectorClear':
          sfx.play('victory');
          this.notify(`NIVEL ${this.run.node.sector + 1} SUPERADO`);
          break;
      }
    }
    const hot = this.run.heat.overclocked;
    if (hot && !this.wasHot) sfx.play('hot');
    this.wasHot = hot;
  }

  // --- Pintado ---------------------------------------------------------------------------------

  private syncViews(delta: number): void {
    this.syncPlayer(delta);
    this.syncEnemies(delta);
    for (const corpse of this.corpses) corpse.fall(delta);
    this.syncBullets();
    this.syncPets();
    const { player, grid, room, sealedDoor } = this.world;
    const key = `${this.game.canvas.dataset.room ?? ''}/${sealedDoor === null}`;
    this.shadow.update(grid, player, room.isWall, key);
    // Con el escáner térmico la sombra es más suave: deja ver las siluetas.
    // Sin enemigos no hay nada que esconder: que no tape las recompensas.
    const shade = this.world.cleared ? 0.3 : this.run.stats.thermalVision > 0 ? 0.4 : 0.68;
    this.shadow.setAlpha(shade);
    const dark = this.world.rule?.dark === true;
    this.blackout.update(player.x, player.y - BULLET_RISE, dark, delta);
    this.drawFloorFx();
    this.drawTopFx(delta);
  }

  private syncPlayer(delta: number): void {
    const { player } = this.world;
    const dead = this.world.finished === 'dead';
    const blink = !dead && player.invulnMs > 0 && Math.floor(player.invulnMs / 70) % 2 === 0;
    const dashing = !dead && (player.dashMs > 0 || player.leapMs > 0);
    const view = this.playerView;
    if (dead) view.fall(delta);
    else {
      view.setGun(this.run.weapons[this.run.activeWeapon]?.id ?? 'pistol');
      view.setForms(this.run.transformations, this.run.hero?.id ?? 'ronin');
      view.sync(player.x, player.y, player.aim, delta, dashing);
    }
    const hidden = !dead && player.camoMs > 0;
    view.setAlpha(hidden ? 0.28 : blink ? 0.35 : 1);
    const frenzied = !dead && player.frenzyMs > 0;
    if (dashing) view.setTint(0xffffff, true);
    else view.setTint(frenzied ? 0xffb0b0 : hidden ? 0x8fd8ff : 0xffffff, false);
    this.syncDecoy(delta);
    const heat = this.run.heat;
    this.playerGlow
      .setPosition(player.x, player.y)
      .setVisible(!dead)
      .setScale(heat.overclocked ? 1.5 : 1)
      .setAlpha(0.7)
      .setTint(
        frenzied
          ? 0xff2b4d
          : heat.locked
            ? 0xff6a2b
            : heat.overclocked
              ? Palette.magenta
              : Palette.cyan,
      );
    if (dashing && !this.paused) this.dashTrail.emitParticleAt(player.x, player.y - 6, 1);
    this.muzzleMs = Math.max(0, this.muzzleMs - delta);
    this.muzzle.setVisible(this.muzzleMs > 0);
  }

  private syncDecoy(delta: number): void {
    const { decoy, player } = this.world;
    const view = this.decoyView;
    if (decoy === null) {
      view.setAlpha(0);
      return;
    }
    view.setForms(this.run.transformations, this.run.hero?.id ?? 'ronin');
    view.sync(decoy.x, decoy.y, player.aim, delta, false);
    // Parpadea al final, para avisar de que se acaba.
    const ending = player.camoMs < CAMO.ms * 0.25;
    const flicker = Math.floor(this.time.now / (ending ? 60 : 130)) % 2 === 0;
    view.setAlpha(flicker ? 0.8 : 0.6);
    view.setTint(Palette.cyan, true);
  }

  private syncEnemies(delta: number): void {
    const alive = new Set<number>();
    for (const enemy of this.world.enemies) {
      alive.add(enemy.id);
      const def = ENEMIES[enemy.kind];
      let view = this.enemyViews.get(enemy.id);
      if (view === undefined) {
        const glow = this.add
          .image(enemy.x, enemy.y, Tex.glow)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale((def.radius * 4) / 64)
          .setDepth(4);
        view = {
          actor:
            enemy.echo === null
              ? new ActorView(this, enemy.kind, actorTexture(enemy.kind), def.flying)
              : new ActorView(this, 'player', heroTexture(enemy.echo)),
          glow,
        };
        view.actor.setAlpha(0);
        this.enemyViews.set(enemy.id, view);
      }
      const { actor, glow } = view;
      const ally = enemy.allyMs > 0;
      const variant = enemy.variant === null ? null : VARIANTS[enemy.variant];
      const crouched = enemy.kind === 'hound' && enemy.state === 'aim';
      const recoil = def.fixed === true && enemy.state === 'fire' && enemy.t % 90 < 45;
      // Aturdido: se queda congelado en la postura que tenía.
      const time = enemy.stunMs > 0 ? 0 : delta;
      if (enemy.hurtMs > 0 && enemy.stunMs <= 0) actor.flinch();
      actor.setWindup(
        enemy.state === 'windup' ? Math.min(1, enemy.t / ENEMIES[enemy.kind].telegraphMs) : null,
      );
      actor.sync(enemy.x, enemy.y, enemy.angle, time, crouched || recoil);
      const thermal = !enemy.visible && this.run.stats.thermalVision > 0;
      const spawning = enemy.spawnMs > 0;
      const wanted = spawning ? 0.3 : enemy.visible ? 1 : thermal ? 0.45 : 0;
      const alpha = actor.alpha + (wanted - actor.alpha) * Math.min(1, delta / 70);
      actor.setAlpha(alpha);
      glow
        .setPosition(enemy.x, enemy.y)
        .setAlpha(alpha * 0.7)
        .setTint(ally ? ALLY : (variant?.color ?? def.color));
      if (variant !== null) glow.setScale((def.radius * (6 + Math.sin(this.time.now / 170))) / 64);
      if (enemy.hurtMs > 0 || thermal) actor.setTint(thermal ? 0xff5a2b : 0xffffff, true);
      else
        actor.setTint(
          ally ? ALLY : enemy.stunMs > 0 ? 0x6a8cff : (variant?.color ?? 0xffffff),
          false,
        );
    }
    for (const [id, { actor, glow }] of [...this.enemyViews]) {
      if (alive.has(id)) continue;
      glow.destroy();
      this.enemyViews.delete(id);
      const big = actor.kind !== 'player' && ENEMIES[actor.kind].boss === true;
      if (actor.kind !== 'player') this.shatter(actor.x, actor.y, ENEMIES[actor.kind].color, big);
      if (actor.canFall) {
        actor.setTint(0xffffff, false);
        actor.setAlpha(1);
        this.corpses.push(actor);
      } else {
        const shown = this.blasts.some((b) => Math.hypot(b.x - actor.x, b.y - actor.y) < 30);
        if (!shown) this.explode(actor.x, actor.y, big ? 2.4 : 0.8);
        actor.destroy();
      }
    }
    this.blasts = [];
  }

  private syncPets(): void {
    const { pets } = this.world;
    for (let i = 0; i < Math.max(pets.length, this.petViews.length); i++) {
      const body = pets[i];
      let view = this.petViews[i];
      if (body === undefined) {
        view?.setVisible(false);
        continue;
      }
      if (view === undefined) {
        view = this.add.sprite(0, 0, Tex.petAnim, 0).setDepth(13);
        this.petViews[i] = view;
      }
      const hover = Math.sin(this.time.now / 220 + i * 2) * 1.5;
      const anim = petAnim(PET_IDS.indexOf(body.id));
      if (view.anims.currentAnim?.key !== anim) view.play({ key: anim, startFrame: i % 4 });
      view
        .setScale((this.run.stats.petFrenzy > 0 ? 1.8 : 1.25) / ICON_RES)
        .setPosition(body.x, body.y - BULLET_RISE + hover)
        .setFlipX(body.x > this.world.player.x)
        .setVisible(true);
    }
  }

  private syncBullets(): void {
    const { bullets } = this.world;
    for (let i = 0; i < Math.max(bullets.length, this.bulletViews.length); i++) {
      const bullet = bullets[i];
      let view = this.bulletViews[i];
      if (bullet === undefined || !bullet.active) {
        view?.setVisible(false);
        continue;
      }
      if (view === undefined) {
        view = this.add.image(0, 0, Tex.shots, 0).setDepth(14);
        this.bulletViews[i] = view;
      }
      const big = bullet.friendly
        ? (bullet.crit ? 1.6 : 1) * Math.min(1.4, Math.max(0.7, bullet.radius / 3))
        : 1;
      view
        .setVisible(true)
        .setFrame(bullet.friendly ? SHOT_FRAME[bullet.shot ?? 'tracer'] : SHOT_FRAME.enemy)
        .setPosition(bullet.x, bullet.y - BULLET_RISE)
        .setRotation(Math.atan2(bullet.vy, bullet.vx))
        .setScale(bullet.friendly ? big : 1.3)
        .setTint(bullet.crit ? YELLOW : bullet.color);
    }
  }

  /** Lo que se ve de las transformaciones: charcos, aura, motas y chatarra. */
  private drawPerks(g: Phaser.GameObjects.Graphics, now: number): void {
    const { world } = this;
    const { x, y } = world.player;
    for (const puddle of world.puddles) {
      const alpha = Math.min(0.45, puddle.ms / 2000);
      g.fillStyle(0x8ef05a, alpha).fillEllipse(puddle.x, puddle.y + 2, 24, 14);
    }
    this.run.transformations.forEach((id, i) => {
      const { color } = TRANSFORMATIONS[id];
      const beat = 0.5 + 0.5 * Math.sin(now / 200 + i);
      g.lineStyle(2, color, 0.45 + 0.4 * beat);
      g.strokeEllipse(x, y + 4, 22 + i * 6 + beat * 3, 11 + i * 3 + beat * 2);
      for (let k = 0; k < 3; k++) {
        const t = (now / 900 + k / 3 + i * 0.17) % 1;
        const px = x + Math.sin((k + i) * 2.4 + now / 400) * 9;
        g.fillStyle(color, 1 - t).fillRect(px - 1, y - t * 30, 2, 2);
      }
    });
    for (const spot of world.scrapSpots) {
      g.fillStyle(0x151226, 1).fillRect(spot.x - 4, spot.y - 10, 8, 8);
      g.fillStyle(0xc8c4d8, 1).fillRect(spot.x - 3, spot.y - 9, 6, 6);
      g.fillStyle(0xffa24d, 1).fillRect(spot.x - 1, spot.y - 7, 2, 2);
    }
  }

  /** Avisos de ataque, puertas, pedestales y objetos: todo lo que va a ras de suelo. */
  private drawFloorFx(): void {
    const g = this.floorFx;
    const { world } = this;
    const now = this.time.now;
    const pulse = 0.5 + 0.5 * Math.sin(now / 160);
    g.clear();
    this.icons.begin();
    this.drawPerks(g, now);

    if (world.cleared !== this.doorsOpen) {
      this.doorsOpen = world.cleared;
      for (const image of this.doorImages) {
        if (world.cleared) image.play(Tex.doorOpen);
        else image.stop().setFrame(0);
      }
    }
    world.doors.forEach((door, i) => {
      const node = this.run.exits[door.exit] as RoomNode;
      const icon = nodeIcon(node);
      const alpha = world.cleared ? 1 : 0.35;
      const color = world.cleared ? ICON_COLORS[icon] : 0x4a4780;
      g.fillStyle(color, alpha).fillRect(door.x - 14, 2, 28, 2);
      if (world.cleared) {
        g.fillStyle(color, 0.12 + 0.18 * pulse).fillRect(door.x - 15, CELL, 30, 14);
        g.fillStyle(color, 0.1 + 0.1 * pulse).fillRect(door.x - 13, CELL + 14, 26, 8);
      }
      this.icons.draw(icon, door.x, CELL / 2 + 2, 1, world.cleared ? 1 : 0.55, 3);
      this.doorLabels[i]?.setAlpha(world.cleared ? 1 : 0.5);
    });

    if (world.sealedDoor !== null) {
      const { x, y } = world.sealedDoor;
      g.fillStyle(0x3a1048).fillRect(x - 16, y - 16, 32, 32);
      g.lineStyle(2, Palette.magenta, 0.5 + 0.5 * pulse).strokeRect(x - 14, y - 14, 28, 28);
      g.fillStyle(Palette.magenta).fillRect(x - 4, y - 5, 8, 10);
    }
    if (world.camera !== null) {
      const { x, y, active } = world.camera;
      this.cameraImage?.setTint(active ? 0xffffff : 0x6a6a90);
      if (active) g.lineStyle(1, 0xff2b4d, 0.5).strokeCircle(x, y, 10 + pulse * 4);
    }

    for (const trail of world.trails) {
      g.fillStyle(0x4d7bff, Math.min(0.45, trail.ms / 1500)).fillCircle(trail.x, trail.y, 10);
    }
    for (const hazard of world.hazards) this.drawHazard(g, hazard, now);
    for (const grenade of world.grenades) {
      const { toX, toY, radius } = grenade;
      g.lineStyle(1, 0x00e5ff, 0.8).strokeCircle(toX, toY, radius);
    }
    const dark = world.rule?.dark === true;
    this.warnFx.clear().setDepth(dark ? SHADOW_DEPTH + 0.7 : 2);
    for (const enemy of world.enemies) this.drawTelegraph(this.warnFx, enemy);

    for (const pickup of world.pickups) {
      const { x, y } = pickup;
      g.fillStyle(0x07061a, 0.45).fillEllipse(x, y + 5, 9, 4);
      const hover = Math.sin(now / 220 + x) * 1.5;
      if (pickup.kind === 'credit') this.icons.draw('credits', x, y + hover, 0.6, 1, 9.2);
      else if (pickup.kind === 'fragment') this.icons.draw('fragments', x, y + hover, 0.9, 1, 9.2);
      else this.icons.draw(pickup.kind, x, y + hover, 0.8, 1, 9.2);
    }
    this.drawPedestals(g, pulse);
    this.icons.end();
  }

  /** Fuego que parpadea o red tendida en el suelo; se desvanecen al acabarse. */
  private drawHazard(g: Phaser.GameObjects.Graphics, hazard: Hazard, now: number): void {
    const { x, y, radius, ms, kind, friendly } = hazard;
    const fade = Math.min(1, ms / 400);
    if (kind === 'fire') {
      // El de un enemigo enloquecido arde en el color de los aliados: a ti no te quema.
      const flicker = 0.75 + 0.25 * Math.sin(now / 60 + x);
      g.fillStyle(friendly ? 0x1a8f6a : 0xff4a1a, 0.22 * fade * flicker).fillCircle(x, y, radius);
      const core = friendly ? 0x5dffb0 : 0xffa030;
      g.fillStyle(core, 0.28 * fade * flicker).fillCircle(x, y, radius * 0.6);
      g.lineStyle(1, friendly ? ALLY : 0xffd04a, 0.6 * fade).strokeCircle(x, y, radius);
      return;
    }
    g.fillStyle(0x0c2a26, 0.35 * fade).fillCircle(x, y, radius);
    g.lineStyle(1, friendly ? ALLY : 0x9fe8d8, 0.55 * fade);
    for (let k = -radius + 6; k < radius; k += 8) {
      const span = Math.sqrt(radius * radius - k * k);
      g.lineBetween(x - span, y + k, x + span, y + k);
      g.lineBetween(x + k, y - span, x + k, y + span);
    }
    g.strokeCircle(x, y, radius);
  }

  private drawPedestals(g: Phaser.GameObjects.Graphics, pulse: number): void {
    const { world } = this;
    const near = world.nearbyPedestal;
    world.pedestals.forEach((pedestal, i) => {
      const { x, y, offer, price } = pedestal;
      const color = offerColor(offer);
      const selected = pedestal === near;
      let base = this.pedestalImages[i];
      if (base === undefined) {
        base = this.add
          .image(0, 0, Tex.props, PROP.pedestal)
          .setOrigin(0.5, 46 / 64)
          .setDepth(3);
        this.pedestalImages[i] = base;
        this.roomObjects.push(base);
      }
      // Con un mueble justo debajo, la peana se pinta delante para que no la tape.
      const blocked = world.grid.isSolidAt(x, y + CELL);
      base
        .setPosition(x, y + 4)
        .setDepth(blocked ? 9 : 3)
        .setVisible(true);
      g.lineStyle(selected ? 2 : 1, selected ? 0xffffff : color, selected ? 1 : 0.5);
      g.strokeEllipse(x, y + 4, 32 + (selected ? pulse * 4 : 0), 30 + (selected ? pulse * 4 : 0));
      const hover = Math.sin(this.time.now / 300 + i) * 1.5;
      this.icons.draw(offerArt(offer), x, y - 11 + hover, 1.2, 1, 9.5);
      let text = this.pedestalLabels[i];
      if (text === undefined) {
        text = label(this, 0, 0, '', { align: 'center', size: 9 })
          .setDepth(16)
          .setResolution(this.cameras.main.zoom);
        this.pedestalLabels[i] = text;
        this.roomObjects.push(text);
      }
      const cost =
        price > 0
          ? `\n${price} cr`
          : offer.type === 'deal'
            ? `\n-${offer.integrity} int.`
            : offer.type === 'contract'
              ? '\nCONTRATO'
              : '';
      // Títulos en dos líneas para que no se pisen entre pedestales.
      const title = describeOffer(offer, this.run).title.replace(' ', '\n');
      const value = `${title}${cost}`;
      if (text.text !== value) text.setText(value);
      text.setPosition(x, y + 21).setVisible(true);
      const warn = price > this.run.credits || offer.type === 'contract';
      paint(text, warn ? '#ff5d73' : '#e8fbff');
    });
    for (let i = world.pedestals.length; i < this.pedestalLabels.length; i++) {
      this.pedestalLabels[i]?.setVisible(false);
      this.pedestalImages[i]?.setVisible(false);
    }
  }

  private drawTelegraph(g: Phaser.GameObjects.Graphics, enemy: Enemy): void {
    const def = ENEMIES[enemy.kind];
    const { x, y, angle } = enemy;
    if (enemy.spawnMs > 0) {
      const r = def.radius + 4 + Math.min(20, enemy.spawnMs / 40);
      g.lineStyle(1, def.color, 0.8).strokeCircle(x, y, r);
      return;
    }
    const shape = telegraphOf(enemy);
    if (shape === null || enemy.stunMs > 0) return;
    // Las marcas del suelo (golpes y embestidas) se ven aunque quien ataca quede a oscuras.
    const ground = shape.type === 'area' || (shape.type === 'line' && shape.ground);
    if (!enemy.visible && enemy.allyMs <= 0 && !ground) return;
    const color = enemy.allyMs > 0 ? ALLY : YELLOW;
    const progress = Math.min(1, enemy.t / def.telegraphMs);
    const alpha = 0.25 + 0.55 * progress;
    switch (shape.type) {
      case 'cone': {
        const half = (shape.arcDeg * DEG) / 2;
        const { radius } = shape;
        g.fillStyle(color, 0.08 + 0.14 * progress);
        g.slice(x, y - BULLET_RISE, radius, angle - half, angle + half, false).fillPath();
        g.lineStyle(1, color, alpha);
        g.slice(x, y - BULLET_RISE, radius, angle - half, angle + half, false).strokePath();
        return;
      }
      case 'area': {
        // Se llena a medida que se acerca el golpe.
        const { radius, arcDeg } = shape;
        g.fillStyle(color, 0.06 + 0.16 * progress);
        g.lineStyle(1, color, alpha);
        if (arcDeg >= 360) {
          g.fillCircle(x, y, radius * progress).strokeCircle(x, y, radius);
          return;
        }
        const half = (arcDeg * DEG) / 2;
        g.slice(x, y, radius * progress, angle - half, angle + half, false).fillPath();
        g.slice(x, y, radius, angle - half, angle + half, false).strokePath();
        return;
      }
      case 'line': {
        const reach = this.world.grid.raycast(x, y, angle, shape.length);
        const from = shape.ground ? y : y - BULLET_RISE;
        g.lineStyle(shape.width, color, shape.ground ? alpha * 0.5 : alpha);
        g.lineBetween(x, from, x + Math.cos(angle) * reach, from + Math.sin(angle) * reach);
      }
    }
  }

  /** Barras de vida, hackeo, ondas, enlaces y cursor: todo lo que va por encima. */
  private drawTopFx(delta: number): void {
    const g = this.topFx;
    const { world } = this;
    const { player } = world;
    g.clear();

    for (const enemy of world.enemies) {
      if (ENEMIES[enemy.kind].boss === true || enemy.spawnMs > 0) continue;
      const hidden =
        world.rule?.dark === true &&
        Math.hypot(enemy.x - player.x, enemy.y - player.y) > BLACKOUT_RADIUS;
      const seen = !hidden && (enemy.visible || this.run.stats.thermalVision > 0);
      const { radius } = ENEMIES[enemy.kind];
      const top = enemy.y - radius - 26;
      if (seen && enemy.shield > 0) {
        const center = enemy.y - BULLET_RISE;
        const left = enemy.shield / enemy.maxShield;
        const { color } = VARIANTS.shielded;
        g.fillStyle(color, 0.1).fillCircle(enemy.x, center, radius + 9);
        g.lineStyle(2, color, 0.85).beginPath();
        g.arc(enemy.x, center, radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
        g.strokePath();
      }
      if (seen && enemy.hp < enemy.maxHp) {
        const width = radius * 2 + 4;
        g.fillStyle(0x07061a, 0.8).fillRect(enemy.x - width / 2, top, width, 3);
        g.fillStyle(0xff5d73).fillRect(
          enemy.x - width / 2,
          top,
          (width * enemy.hp) / enemy.maxHp,
          3,
        );
      }
      if (enemy.allyMs > 0) {
        const end = -Math.PI / 2 + (Math.PI * 2 * enemy.allyMs) / enemy.allyTotalMs;
        g.lineStyle(2, ALLY, 0.9).beginPath();
        g.arc(enemy.x, enemy.y, radius + 6, -Math.PI / 2, end).strokePath();
      }
      if (seen && enemy.stunMs > 0) {
        g.lineStyle(1, 0x8fb0ff, 0.9).strokeCircle(enemy.x, enemy.y, radius + 4);
      }
    }

    for (const { fromX, fromY, toX, toY, t, flightMs } of world.grenades) {
      const k = t / flightMs;
      const x = fromX + (toX - fromX) * k;
      // Una mina se queda en el suelo, parpadeando.
      const mine = fromX === toX && fromY === toY;
      const rise = mine ? 0 : BULLET_RISE + Math.sin(k * Math.PI) * 34;
      const y = fromY + (toY - fromY) * k - rise;
      if (mine && Math.floor(t / 80) % 2 === 0) {
        g.fillStyle(0xff4a5c).fillCircle(x, y, 4);
        continue;
      }
      g.fillStyle(0x07061a).fillCircle(x, y, 5);
      g.fillStyle(0x7df9ff).fillCircle(x, y, 3);
    }
    // Caen por encima de las paredes: el aviso se ve aunque la zona esté a oscuras.
    for (const missile of world.missiles) {
      const r = missile.radius;
      const color = missile.volatile ? VARIANTS.volatile.color : MISSILE_COLORS[missile.effect];
      const progress = missile.t / missile.delayMs;
      g.fillStyle(color, 0.1 + 0.2 * progress).fillCircle(missile.x, missile.y, r * progress);
      g.lineStyle(2, color, 0.9).strokeCircle(missile.x, missile.y, r);
      g.lineBetween(missile.x - 5, missile.y, missile.x + 5, missile.y);
      g.lineBetween(missile.x, missile.y - 5, missile.x, missile.y + 5);
    }
    this.drawSlashes(g, delta);
    for (const beam of this.beams) {
      beam.ms -= delta;
      const left = Math.max(0, beam.ms / 200);
      for (const [width, color] of [
        [12 * left, 0x00e5ff],
        [4 * left, 0xffffff],
      ] as const) {
        g.lineStyle(width, color, left);
        g.lineBetween(beam.x, beam.y - BULLET_RISE, beam.toX, beam.toY - BULLET_RISE);
      }
    }
    this.beams = this.beams.filter(({ ms }) => ms > 0);
    if (player.frenzyMs > 0) {
      const end = -Math.PI / 2 + (Math.PI * 2 * player.frenzyMs) / FRENZY.ms;
      g.lineStyle(2, 0xff2b4d, 0.9).beginPath();
      g.arc(player.x, player.y, 17, -Math.PI / 2, end).strokePath();
    }

    if (player.overchargeMs > 0) {
      const end = -Math.PI / 2 + (Math.PI * 2 * player.overchargeMs) / OVERCHARGE.ms;
      g.lineStyle(2, 0xffb03a, 0.9).beginPath();
      g.arc(player.x, player.y, 20, -Math.PI / 2, end).strokePath();
    }
    // Carga de la Condensador: un círculo que se cierra y una guía hacia el cursor.
    if (player.beamMs > 0) {
      const charge = Math.min(1, player.beamMs / this.world.beamChargeMs);
      const full = charge >= 1;
      const color = full ? 0xffffff : 0x9dfcff;
      g.lineStyle(full ? 2 : 1, color, 0.9).beginPath();
      g.arc(player.x, player.y - BULLET_RISE, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      g.strokePath();
      const reach = 40 + 60 * charge;
      g.lineStyle(1, color, 0.25 + 0.4 * charge).lineBetween(
        player.x,
        player.y - BULLET_RISE,
        player.x + Math.cos(player.aim) * reach,
        player.y - BULLET_RISE + Math.sin(player.aim) * reach,
      );
    }

    if (player.shield > 0) g.lineStyle(1, 0xffffff, 0.7).strokeCircle(player.x, player.y, 13);
    if (player.slowMs > 0) g.lineStyle(1, 0x8fb0ff, 0.8).strokeCircle(player.x, player.y, 18);

    const target = this.hackTarget;
    if (target !== null) {
      const spot = target.type === 'enemy' ? target.enemy : target;
      // Todo lo que tiene altura se marca por el centro de la figura, no por los pies.
      const at = { x: spot.x, y: target.type === 'door' ? spot.y : spot.y - BULLET_RISE };
      const radius = target.type === 'enemy' ? ENEMIES[target.enemy.kind].radius + 8 : 18;
      const ready = this.run.ram.charges > 0 && !this.run.heat.locked;
      const color = ready ? Palette.magenta : 0x6b668f;
      const casting = world.hack !== null;
      const s = radius;
      g.lineStyle(2, color, 0.95);
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        g.lineBetween(at.x + sx * s, at.y + sy * s, at.x + sx * (s - 5), at.y + sy * s);
        g.lineBetween(at.x + sx * s, at.y + sy * s, at.x + sx * s, at.y + sy * (s - 5));
      }
      if (casting && world.hack !== null) {
        const progress = (world.hack.ms / HACK.castMs) * this.run.stats.hackTime;
        g.lineStyle(1, Palette.magenta, 0.8).lineBetween(player.x, player.y, at.x, at.y);
        g.lineStyle(3, Palette.magenta).beginPath();
        g.arc(at.x, at.y, radius - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        g.strokePath();
      }
    }

    for (const ring of this.rings) {
      ring.ms -= delta;
      ring.r += (ring.max - ring.r) * Math.min(1, delta / 60);
      g.fillStyle(ring.color, Math.max(0, ring.ms / 900)).fillCircle(ring.x, ring.y, ring.r);
      g.lineStyle(3, ring.color, Math.max(0, ring.ms / 260)).strokeCircle(ring.x, ring.y, ring.r);
    }
    this.rings = this.rings.filter((ring) => ring.ms > 0);
    for (const link of this.links) {
      link.ms -= delta;
      g.lineStyle(2, Palette.magenta, Math.max(0, link.ms / 280));
      g.lineBetween(link.x1, link.y1, link.x2, link.y2);
    }
    this.links = this.links.filter((link) => link.ms > 0);
  }

  /** Barrido que se desvanece: media luna para cuchillas y puños, y una hebra para el hilo. */
  private drawSlashes(g: Phaser.GameObjects.Graphics, delta: number): void {
    for (const slash of this.slashes) {
      slash.ms -= delta;
      const left = Math.max(0, slash.ms / SLASH_MS);
      const done = Math.min(1, (1 - left) * 1.8);
      const color = SLASH_COLORS[slash.style];
      const { x, radius, angle } = slash;
      const y = slash.y - BULLET_RISE;
      const from = angle - (slash.arcDeg * DEG) / 2;
      const to = from + slash.arcDeg * DEG * done;
      const thin = slash.style === 'wire';
      g.fillStyle(color, 0.16 * left);
      g.slice(x, y, radius, from, to, false).fillPath();
      for (const [width, alpha, inset] of [
        [thin ? 4 : 9, 0.35, 0],
        [thin ? 1.5 : 3, 1, 1],
      ] as const) {
        g.lineStyle(width, inset === 0 ? color : 0xffffff, alpha * left).beginPath();
        g.arc(x, y, radius - 3, from, to).strokePath();
      }
      if (thin) {
        g.lineStyle(1.5, color, left);
        g.lineBetween(x, y, x + Math.cos(to) * radius, y + Math.sin(to) * radius);
      }
    }
    this.slashes = this.slashes.filter(({ ms }) => ms > 0);
  }
}
